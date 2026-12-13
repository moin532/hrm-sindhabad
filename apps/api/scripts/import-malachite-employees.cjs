#!/usr/bin/env node
/**
 * Import employees (and org units) from Malachite public API into Electi HR.
 *
 * Source: https://sindibad.malhr.com/swagger/index.html
 * Auth:   Bearer token from https://sindibad.malhr.com/en/malachiteapisettings
 *
 * Usage:
 *   MALACHITE_API_TOKEN=... \
 *   MALACHITE_API_BASE=https://sindibad.malhr.com \
 *   ELECTI_COMPANY_CODE=SINDABAD \
 *   DRY_RUN=1 \
 *   node scripts/import-malachite-employees.mjs
 *
 * Omit DRY_RUN=1 to write into the database.
 */
require("dotenv").config();
const { PrismaClient, EmploymentStatus, WorkforceType } = require("../src/generated/prisma");

const API_BASE = (process.env.MALACHITE_API_BASE || "https://sindibad.malhr.com").replace(/\/$/, "");
const TOKEN = process.env.MALACHITE_API_TOKEN || process.env.MALACHITE_BEARER || "";
const COMPANY_CODE = process.env.ELECTI_COMPANY_CODE || "SINDABAD";
const DRY = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
const FETCH_DETAIL = process.env.FETCH_DETAIL !== "0";
const PAGE_PAUSE_MS = Number(process.env.PAGE_PAUSE_MS || 120);

if (!TOKEN) {
  console.error(`
Missing MALACHITE_API_TOKEN.

1. Sign in at https://sindibad.malhr.com
2. Open https://sindibad.malhr.com/en/malachiteapisettings
3. Copy the API token / key
4. Re-run:

   MALACHITE_API_TOKEN='paste-token-here' node scripts/import-malachite-employees.mjs
`);
  process.exit(1);
}

const prisma = new PrismaClient();

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function loc(v, lang = "english") {
  if (!v) return null;
  if (typeof v === "string") return v.trim() || null;
  const en = v.english ?? v.nameEn ?? v.en ?? null;
  const ar = v.arabic ?? v.nameAr ?? v.ar ?? null;
  if (lang === "arabic") return (ar || en || null)?.toString().trim() || null;
  return (en || ar || null)?.toString().trim() || null;
}

function entityName(e, lang = "english") {
  if (!e) return null;
  if (typeof e === "string") return e.trim() || null;
  // Job titles use `title.{english|arabic}`; most other entities use nameEn/name.
  const fromTitle = loc(e.title, lang);
  if (fromTitle) return fromTitle;
  if (lang === "arabic") {
    return (e.nameAr || e.name?.arabic || e.title?.arabic || e.nameEn || e.name?.english || e.title?.english || null)
      ?.toString()
      .trim() || null;
  }
  return (e.nameEn || e.name?.english || e.title?.english || e.nameAr || e.name?.arabic || e.title?.arabic || null)
    ?.toString()
    .trim() || null;
}

function parseDate(v) {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const s = String(v).trim();
  if (!s) return null;
  // Malachite examples sometimes use dd-mm-yyyy
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (m) {
    const d = new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function mapStatus(raw) {
  const s = String(raw || "").toLowerCase();
  if (s === "active") return EmploymentStatus.ACTIVE;
  if (s === "terminated" || s === "deleted") return EmploymentStatus.TERMINATED;
  if (s === "pending") return EmploymentStatus.DRAFT;
  return EmploymentStatus.ACTIVE;
}

function mapGender(raw) {
  const s = String(raw || "").toUpperCase();
  if (s === "M" || s === "MALE") return "MALE";
  if (s === "F" || s === "FEMALE") return "FEMALE";
  return null;
}

function mapWorkforce(nationalityName, idType) {
  const n = String(nationalityName || "").toLowerCase();
  const t = String(idType || "").toLowerCase();
  if (t === "nationalid" || n.includes("saudi") || n.includes("سعود")) return WorkforceType.SAUDI;
  return WorkforceType.EXPAT;
}

function slugCode(prefix, name, fallback) {
  const base = (name || fallback || "X")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .toUpperCase()
    .slice(0, 24);
  return `${prefix}_${base || fallback || "X"}`.slice(0, 40);
}

async function malGet(path, query = {}) {
  const url = new URL(API_BASE + path);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: {
      Authorization: TOKEN.startsWith("Bearer ") ? TOKEN : `Bearer ${TOKEN}`,
      Accept: "application/json",
    },
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const msg = typeof body === "object" ? JSON.stringify(body).slice(0, 400) : String(body).slice(0, 400);
    throw new Error(`Malachite ${res.status} ${path}: ${msg}`);
  }
  return body;
}

async function fetchAllPages(listPath) {
  const all = [];
  let page = 1;
  let pageCount = 1;
  while (page <= pageCount) {
    const data = await malGet(listPath, { pageNumber: page });
    const records = data?.records || data?.items || (Array.isArray(data) ? data : []);
    all.push(...records);
    pageCount = Number(data?.pageCount || 1);
    const total = data?.totalRecordsCount;
    console.log(`  ${listPath} page ${page}/${pageCount} (+${records.length})${total != null ? ` total=${total}` : ""}`);
    page += 1;
    if (PAGE_PAUSE_MS) await sleep(PAGE_PAUSE_MS);
    if (!records.length) break;
  }
  return all;
}

async function upsertDepartment(companyId, src) {
  const nameEn = entityName(src, "english") || loc(src?.name) || "Department";
  const nameAr = entityName(src, "arabic") || loc(src?.name, "arabic") || nameEn;
  const code = slugCode("D", nameEn, src.id?.slice(0, 8) || "X");
  if (DRY) return { id: `dry-${code}`, code, nameEn, nameAr, externalId: src.id };
  return prisma.department.upsert({
    where: { companyId_code: { companyId, code } },
    update: { nameEn, nameAr, isActive: true },
    create: { companyId, code, nameEn, nameAr, isActive: true },
  });
}

async function upsertBranch(companyId, src) {
  const nameEn = entityName(src, "english") || loc(src?.name) || "Location";
  const nameAr = entityName(src, "arabic") || loc(src?.name, "arabic") || nameEn;
  const code = slugCode("L", nameEn, src.id?.slice(0, 8) || "X");
  if (DRY) return { id: `dry-${code}`, code, nameEn, nameAr, externalId: src.id };
  return prisma.branch.upsert({
    where: { companyId_code: { companyId, code } },
    update: { nameEn, nameAr, isActive: true },
    create: { companyId, code, nameEn, nameAr, isActive: true },
  });
}

async function upsertPosition(companyId, src) {
  const nameEn = entityName(src, "english") || loc(src?.name) || "Job title";
  const nameAr = entityName(src, "arabic") || loc(src?.name, "arabic") || nameEn;
  const code = slugCode("J", nameEn, src.id?.slice(0, 8) || "X");
  if (DRY) return { id: `dry-${code}`, code, titleEn: nameEn, titleAr: nameAr, externalId: src.id };
  return prisma.position.upsert({
    where: { companyId_code: { companyId, code } },
    update: { titleEn: nameEn, titleAr: nameAr, isActive: true },
    create: { companyId, code, titleEn: nameEn, titleAr: nameAr, isActive: true },
  });
}

function mapEmployeeRow(src, ctx) {
  const firstNameEn = loc(src.firstName) || loc(src.name)?.split(/\s+/)[0] || "Employee";
  const lastNameEn =
    loc(src.lastName) ||
    loc(src.name)?.split(/\s+/).slice(-1)[0] ||
    firstNameEn;
  const firstNameAr = loc(src.firstName, "arabic");
  const lastNameAr = loc(src.lastName, "arabic");
  const email = src.contact?.email || null;
  const phone = src.contact?.mobile || src.contact?.telephone || null;
  const idCard = src.identityCard || {};
  const idType = idCard.type || "";
  const idNumber = idCard.number || null;
  const nationalityName = entityName(src.nationality) || loc(src.nationality?.name);
  const workforceType = mapWorkforce(nationalityName, idType);
  const idTypeNorm = String(idType).toLowerCase();
  const iqamaNumber = idTypeNorm === "iqama" ? idNumber : null;
  const nationalId = idTypeNorm === "nationalid" ? idNumber : null;
  // Electi has iqamaExpiry but no nationalIdExpiry — only map expiry for Iqama.
  const iqamaExpiry = idTypeNorm === "iqama" ? parseDate(idCard.expireDate) : null;
  const deptKey = src.department?.id || entityName(src.department);
  const locKey = src.location?.id || entityName(src.location);
  const jobKey = src.jobTitle?.id || entityName(src.jobTitle);

  return {
    employeeNumber: String(src.employeeNumber || src.id).trim(),
    firstNameEn,
    lastNameEn,
    firstNameAr,
    lastNameAr,
    email: email?.trim() || null,
    phone: phone?.trim() || null,
    gender: mapGender(src.gender),
    dateOfBirth: parseDate(src.birthdate),
    hireDate: parseDate(src.joinedDate),
    status: mapStatus(src.status),
    nationality: nationalityName,
    nationalId,
    iqamaNumber,
    iqamaExpiry,
    iban: src.bankAccount?.iban || null,
    bankName: entityName(src.bankAccount?.bank) || null,
    jobTitleEn: entityName(src.jobTitle) || null,
    jobTitleAr: entityName(src.jobTitle, "arabic") || null,
    grade: entityName(src.grade) || null,
    costCenter: entityName(src.costCenter) || null,
    workLocation: entityName(src.location) || null,
    contractType: entityName(src.contract?.contractType) || null,
    contractStartDate: parseDate(src.contract?.startDate),
    contractEndDate: parseDate(src.contract?.endDate),
    workforceType,
    departmentId: deptKey ? ctx.deptByExt.get(deptKey) || null : null,
    branchId: locKey ? ctx.branchByExt.get(locKey) || null : null,
    positionId: jobKey ? ctx.posByExt.get(jobKey) || null : null,
    notes: `Imported from Malachite id=${src.id || ""}`,
    _extId: src.id || null,
    _managerExtId: src.manager?.id || null,
  };
}

async function main() {
  console.log(`Malachite → Electi import`);
  console.log(`  API base: ${API_BASE}`);
  console.log(`  Company:  ${COMPANY_CODE}`);
  console.log(`  Mode:     ${DRY ? "DRY RUN (no DB writes)" : "WRITE"}`);

  // Probe token
  const probe = await malGet("/v1/employee/list", { pageNumber: 1 });
  console.log(`Token OK. First page has ${probe?.records?.length ?? 0} employees (total ${probe?.totalRecordsCount ?? "?"}).`);

  const company = await prisma.company.findFirst({ where: { code: COMPANY_CODE } });
  if (!company) throw new Error(`Electi company code "${COMPANY_CODE}" not found`);
  console.log(`Target company: ${company.nameEn} (${company.id})`);

  console.log("\nFetching org lists…");
  const [departments, locations, jobTitles, employees] = await Promise.all([
    fetchAllPages("/v1/department/list").catch((e) => {
      console.warn("departments skipped:", e.message);
      return [];
    }),
    fetchAllPages("/v1/location/list").catch((e) => {
      console.warn("locations skipped:", e.message);
      return [];
    }),
    fetchAllPages("/v1/jobtitle/list").catch((e) => {
      console.warn("job titles skipped:", e.message);
      return [];
    }),
    fetchAllPages("/v1/employee/list"),
  ]);

  console.log(`\nFetched: dept=${departments.length} loc=${locations.length} jobs=${jobTitles.length} emp=${employees.length}`);

  const ctx = {
    deptByExt: new Map(),
    branchByExt: new Map(),
    posByExt: new Map(),
    empByExt: new Map(),
    empByNumber: new Map(),
  };

  for (const d of departments) {
    const row = await upsertDepartment(company.id, d);
    if (d.id) ctx.deptByExt.set(d.id, row.id);
    if (entityName(d)) ctx.deptByExt.set(entityName(d), row.id);
  }
  for (const l of locations) {
    const row = await upsertBranch(company.id, l);
    if (l.id) ctx.branchByExt.set(l.id, row.id);
    if (entityName(l)) ctx.branchByExt.set(entityName(l), row.id);
  }
  for (const j of jobTitles) {
    try {
      const row = await upsertPosition(company.id, j);
      if (j.id) ctx.posByExt.set(j.id, row.id);
      if (entityName(j)) ctx.posByExt.set(entityName(j), row.id);
    } catch (e) {
      console.warn("position upsert skip:", entityName(j), e.message);
    }
  }

  // Optionally enrich with per-employee detail (identity card, bank, etc.)
  const detailed = [];
  for (let i = 0; i < employees.length; i++) {
    let src = employees[i];
    if (FETCH_DETAIL && src.id) {
      try {
        src = await malGet(`/v1/employee/${src.id}`);
        if (PAGE_PAUSE_MS) await sleep(Math.min(PAGE_PAUSE_MS, 80));
      } catch (e) {
        console.warn(`detail ${src.employeeNumber || src.id}: ${e.message}`);
      }
    }
    detailed.push(src);
    if ((i + 1) % 20 === 0 || i === employees.length - 1) {
      console.log(`  enriched ${i + 1}/${employees.length}`);
    }
  }

  let created = 0;
  let updated = 0;
  let skipped = 0;
  const managerLinks = [];

  for (const src of detailed) {
    const mapped = mapEmployeeRow(src, ctx);
    if (!mapped.employeeNumber) {
      skipped += 1;
      continue;
    }

    const data = { ...mapped };
    delete data._extId;
    delete data._managerExtId;

    if (DRY) {
      console.log(`  DRY ${mapped.employeeNumber} ${mapped.firstNameEn} ${mapped.lastNameEn} [${mapped.status}]`);
      created += 1;
      continue;
    }

    const existing = await prisma.employee.findFirst({
      where: {
        companyId: company.id,
        deletedAt: null,
        OR: [
          { employeeNumber: mapped.employeeNumber },
          ...(mapped.email ? [{ email: mapped.email }] : []),
          ...(mapped.iqamaNumber ? [{ iqamaNumber: mapped.iqamaNumber }] : []),
          ...(mapped.nationalId ? [{ nationalId: mapped.nationalId }] : []),
        ],
      },
    });

    let row;
    if (existing) {
      row = await prisma.employee.update({
        where: { id: existing.id },
        data: {
          ...data,
          // keep existing notes if already set with more info
          notes: existing.notes?.includes("Malachite") ? data.notes : existing.notes || data.notes,
        },
      });
      updated += 1;
    } else {
      row = await prisma.employee.create({
        data: {
          companyId: company.id,
          ...data,
        },
      });
      created += 1;
    }

    if (mapped._extId) ctx.empByExt.set(mapped._extId, row.id);
    ctx.empByNumber.set(mapped.employeeNumber, row.id);
    if (mapped._managerExtId) {
      managerLinks.push({ employeeId: row.id, managerExtId: mapped._managerExtId });
    }
  }

  if (!DRY) {
    let managersSet = 0;
    for (const link of managerLinks) {
      const managerId = ctx.empByExt.get(link.managerExtId);
      if (!managerId || managerId === link.employeeId) continue;
      await prisma.employee.update({
        where: { id: link.employeeId },
        data: { managerId },
      });
      managersSet += 1;
    }
    console.log(`Manager links set: ${managersSet}`);
  }

  console.log(`\nDone. created=${created} updated=${updated} skipped=${skipped} dry=${DRY}`);
  if (DRY) console.log("Re-run without DRY_RUN=1 to write into the database.");
}

main()
  .catch((e) => {
    console.error("\nIMPORT FAILED:", e.message || e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
