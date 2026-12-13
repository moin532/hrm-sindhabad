#!/usr/bin/env node
/**
 * Polish Sindabad after Malachite import:
 * - fix job positions (Malachite uses title.english, not name)
 * - re-link every employee to the correct position by Malachite jobTitle.id
 * - soft-hide demo/sample employees so the directory looks production-ready
 * - import pending Leave requests from Malachite
 * - wire department parent hierarchy from Malachite org tree
 *
 * Photos/files remain unavailable via the public API token.
 */
require("dotenv").config();
const { PrismaClient } = require("../src/generated/prisma");

const API_BASE = (process.env.MALACHITE_API_BASE || "https://sindibad.malhr.com").replace(/\/$/, "");
const TOKEN = process.env.MALACHITE_API_TOKEN || "";
const COMPANY_CODE = process.env.ELECTI_COMPANY_CODE || "SINDABAD";
const PAUSE = Number(process.env.PAGE_PAUSE_MS || 50);

if (!TOKEN) {
  console.error("MALACHITE_API_TOKEN required");
  process.exit(1);
}

const prisma = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loc(v, lang = "english") {
  if (!v) return null;
  if (typeof v === "string") return v.trim() || null;
  const en = v.english ?? v.nameEn ?? v.en ?? null;
  const ar = v.arabic ?? v.nameAr ?? v.ar ?? null;
  return ((lang === "arabic" ? ar : en) || en || ar || null)?.toString().trim() || null;
}

function entityName(e, lang = "english") {
  if (!e) return null;
  if (typeof e === "string") return e.trim() || null;
  const fromTitle = loc(e.title, lang);
  if (fromTitle) return fromTitle;
  if (lang === "arabic") {
    return (
      e.nameAr ||
      e.name?.arabic ||
      e.title?.arabic ||
      e.nameEn ||
      e.name?.english ||
      e.title?.english ||
      null
    )
      ?.toString()
      .trim() || null;
  }
  return (
    e.nameEn ||
    e.name?.english ||
    e.title?.english ||
    e.nameAr ||
    e.name?.arabic ||
    e.title?.arabic ||
    null
  )
    ?.toString()
    .trim() || null;
}

async function malGet(path, query = {}) {
  const url = new URL(API_BASE + path);
  for (const [k, v] of Object.entries(query)) if (v != null && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/json" },
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    throw new Error(
      `${res.status} ${path}: ${typeof body === "object" ? JSON.stringify(body).slice(0, 300) : String(body).slice(0, 300)}`,
    );
  }
  return body;
}

async function fetchAll(listPath) {
  const all = [];
  let page = 1;
  let pageCount = 1;
  while (page <= pageCount) {
    const data = await malGet(listPath, { pageNumber: page });
    const records = data?.records || data?.items || (Array.isArray(data) ? data : []);
    all.push(...records);
    pageCount = Number(data?.pageCount || 1);
    page += 1;
    if (!records.length) break;
    if (PAUSE) await sleep(PAUSE);
  }
  return all;
}

function malPositionCode(id) {
  return `MAL_${String(id || "").replace(/-/g, "").slice(0, 28)}`;
}

async function fixPositions(companyId) {
  const jobs = await fetchAll("/v1/jobtitle/list");
  const posByMalId = new Map();
  let upserted = 0;
  for (const j of jobs) {
    const titleEn = entityName(j) || loc(j.title) || loc(j.name) || "Job";
    const titleAr = entityName(j, "arabic") || loc(j.title, "arabic") || loc(j.name, "arabic") || titleEn;
    const code = malPositionCode(j.id);
    const row = await prisma.position.upsert({
      where: { companyId_code: { companyId, code } },
      update: { titleEn, titleAr, isActive: true },
      create: { companyId, code, titleEn, titleAr, isActive: true },
    });
    if (j.id) posByMalId.set(j.id, row.id);
    posByMalId.set(titleEn.toLowerCase(), row.id);
    upserted += 1;
  }

  // Deactivate the broken single "Job title" catch-all from the first import
  await prisma.position.updateMany({
    where: { companyId, code: "J_JOB_TITLE" },
    data: { isActive: false, titleEn: "Deprecated (Malachite import)", titleAr: "ملغى" },
  });

  const employees = await prisma.employee.findMany({
    where: { companyId, deletedAt: null, notes: { contains: "Imported from Malachite" } },
    select: { id: true, employeeNumber: true, notes: true, jobTitleEn: true, positionId: true },
  });

  let linked = 0;
  let fail = 0;
  for (let i = 0; i < employees.length; i++) {
    const e = employees[i];
    const malId = (e.notes.match(/id=([0-9a-f-]{36})/i) || [])[1];
    let jobId = null;
    let titleHint = e.jobTitleEn;
    if (malId) {
      try {
        const detail = await malGet(`/v1/employee/${malId}`);
        jobId = detail?.jobTitle?.id || null;
        titleHint = entityName(detail?.jobTitle) || titleHint;
        if (PAUSE) await sleep(PAUSE);
      } catch (err) {
        fail += 1;
        if (fail <= 3) console.warn(`employee detail ${e.employeeNumber}: ${err.message}`);
      }
    }
    const pid =
      (jobId && posByMalId.get(jobId)) ||
      (titleHint && posByMalId.get(String(titleHint).trim().toLowerCase())) ||
      null;
    if (pid && e.positionId !== pid) {
      await prisma.employee.update({
        where: { id: e.id },
        data: {
          positionId: pid,
          jobTitleEn: titleHint || e.jobTitleEn,
        },
      });
      linked += 1;
    } else if (pid && e.positionId === pid) {
      linked += 1;
    }
    if ((i + 1) % 15 === 0 || i === employees.length - 1) {
      console.log(`  position link ${i + 1}/${employees.length}`);
    }
  }
  console.log(`Positions: ${upserted} upserted, ${linked} employees correctly linked, ${fail} detail failures`);
  return posByMalId;
}

async function hideDemoEmployees(companyId) {
  // Soft-delete seed/demo rows. Avoid Prisma NOT+contains on nullable notes (excludes nulls).
  const demos = await prisma.employee.findMany({
    where: {
      companyId,
      deletedAt: null,
      OR: [{ employeeNumber: { startsWith: "SB-" } }, { employeeNumber: "123456" }],
    },
    select: { id: true, notes: true },
  });
  const ids = demos.filter((e) => !String(e.notes || "").includes("Imported from Malachite")).map((e) => e.id);
  const res = ids.length
    ? await prisma.employee.updateMany({
        where: { id: { in: ids } },
        data: { deletedAt: new Date(), status: "TERMINATED" },
      })
    : { count: 0 };
  console.log(`Hid demo employees: ${res.count}`);
}

async function fixDepartmentParents(companyId) {
  const tree = await malGet("/v1/employee/gethirachycompany");
  const malDepts = await fetchAll("/v1/department/list");
  const byMalId = new Map();
  for (const d of malDepts) {
    const nameEn = entityName(d) || loc(d.name) || "Department";
    const nameAr = entityName(d, "arabic") || loc(d.name, "arabic") || nameEn;
    const code = `D_${String(d.id || "").replace(/-/g, "").slice(0, 28)}`;
    // Prefer match by existing Malachite-imported codes (D_NAME_xxx) or recreate stable id codes
    let row = await prisma.department.findFirst({
      where: {
        companyId,
        OR: [
          { code },
          { nameEn: { equals: nameEn, mode: "insensitive" } },
          ...(d.id ? [{ code: { contains: d.id.slice(0, 8) } }] : []),
        ],
      },
    });
    if (!row) {
      row = await prisma.department.upsert({
        where: { companyId_code: { companyId, code } },
        update: { nameEn, nameAr, isActive: true },
        create: { companyId, code, nameEn, nameAr, isActive: true },
      });
    } else {
      await prisma.department.update({
        where: { id: row.id },
        data: { nameEn, nameAr, isActive: true },
      });
    }
    if (d.id) byMalId.set(d.id, row.id);
  }

  let parents = 0;
  for (const node of tree || []) {
    const childId = byMalId.get(node.id);
    const parentId = node.parentId ? byMalId.get(node.parentId) : null;
    if (childId && parentId && childId !== parentId) {
      await prisma.department.update({ where: { id: childId }, data: { parentId } });
      parents += 1;
    }
  }
  console.log(`Departments: ${byMalId.size} mapped, ${parents} parent links set`);
}

function parseLeaveDetails(en) {
  const text = String(en || "");
  const type = (text.match(/Leave Type:\s*([^\r\n]+)/i) || [])[1]?.trim() || null;
  const days = Number((text.match(/Number of days:\s*([0-9.]+)/i) || [])[1] || 0) || 0;
  const startRaw = (text.match(/Start Date:\s*([0-9]{1,2}\s+\w+,\s+[0-9]{4})/i) || [])[1];
  const endRaw = (text.match(/End Date:\s*([0-9]{1,2}\s+\w+,\s+[0-9]{4})/i) || [])[1];
  const startDate = startRaw ? new Date(`${startRaw} UTC`) : null;
  const endDate = endRaw ? new Date(`${endRaw} UTC`) : null;
  const notes = (text.match(/Notes:\s*([^\r\n]+)/i) || [])[1]?.trim() || null;
  return { type, days, startDate, endDate, notes };
}

function matchLeaveType(leaveTypes, typeName) {
  if (!typeName) return leaveTypes.find((t) => /sick/i.test(t.nameEn)) || leaveTypes[0];
  const n = typeName.toLowerCase();
  return (
    leaveTypes.find((t) => t.nameEn.toLowerCase() === n) ||
    leaveTypes.find((t) => n.includes(t.nameEn.toLowerCase()) || t.nameEn.toLowerCase().includes(n)) ||
    leaveTypes.find((t) => /annual/i.test(n) && /annual/i.test(t.nameEn)) ||
    leaveTypes.find((t) => /sick/i.test(n) && /sick/i.test(t.nameEn)) ||
    leaveTypes.find((t) => /unpaid/i.test(n) && /unpaid/i.test(t.nameEn)) ||
    leaveTypes.find((t) => /admin/i.test(n) && /admin/i.test(t.nameEn)) ||
    leaveTypes[0]
  );
}

async function importPendingLeaves(companyId) {
  const leaveTypes = await prisma.leaveType.findMany({ where: { companyId, isActive: true } });
  if (!leaveTypes.length) {
    console.log("Leave requests: no leave types configured, skipped");
    return;
  }
  const employees = await prisma.employee.findMany({
    where: { companyId, deletedAt: null, notes: { contains: "Imported from Malachite" } },
    select: { id: true, employeeNumber: true },
  });
  const byNumber = new Map(employees.map((e) => [String(e.employeeNumber), e.id]));

  const pending = await fetchAll("/v1/request/pending");
  const leaves = pending.filter((r) => r.requestType === "LeaveRequest");
  let created = 0;
  let skipped = 0;
  for (const r of leaves) {
    const employeeId = byNumber.get(String(r.employeeNumber));
    if (!employeeId) {
      skipped += 1;
      continue;
    }
    const parsed = parseLeaveDetails(loc(r.details));
    if (!parsed.startDate || Number.isNaN(parsed.startDate.getTime()) || !parsed.endDate || Number.isNaN(parsed.endDate.getTime())) {
      skipped += 1;
      continue;
    }
    const marker = `Malachite#${r.requestNumber || r.id}`;
    const existing = await prisma.leaveRequest.findFirst({
      where: { companyId, employeeId, reason: { contains: marker } },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    const leaveType = matchLeaveType(leaveTypes, parsed.type);
    await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId,
        leaveTypeId: leaveType.id,
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        days: parsed.days || 1,
        reason: `${marker}\n${parsed.notes || loc(r.details) || ""}`.slice(0, 1900),
        status: "PENDING",
      },
    });
    created += 1;
  }
  console.log(`Leave requests: ${created} imported, ${skipped} skipped (of ${leaves.length} pending leaves)`);
}

async function main() {
  const company = await prisma.company.findFirst({ where: { code: COMPANY_CODE } });
  if (!company) throw new Error(`Company ${COMPANY_CODE} not found`);
  console.log(`Polish → ${company.nameEn}`);

  await hideDemoEmployees(company.id);
  await fixPositions(company.id);
  await fixDepartmentParents(company.id);
  await importPendingLeaves(company.id);

  const stats = await prisma.$transaction([
    prisma.employee.count({ where: { companyId: company.id, deletedAt: null } }),
    prisma.employee.count({
      where: { companyId: company.id, deletedAt: null, notes: { contains: "Imported from Malachite" } },
    }),
    prisma.position.count({ where: { companyId: company.id, code: { startsWith: "MAL_" }, isActive: true } }),
    prisma.attendanceRecord.count({ where: { companyId: company.id, source: "MALACHITE" } }),
    prisma.payslip.count({ where: { companyId: company.id } }),
    prisma.leaveBalance.count({ where: { companyId: company.id } }),
    prisma.leaveRequest.count({ where: { companyId: company.id, reason: { contains: "Malachite#" } } }),
    prisma.department.count({ where: { companyId: company.id, isActive: true } }),
  ]);

  // Sample position distribution
  const linked = await prisma.employee.groupBy({
    by: ["positionId"],
    where: { companyId: company.id, deletedAt: null, positionId: { not: null } },
    _count: true,
  });
  const pos = await prisma.position.findMany({
    where: { id: { in: linked.map((g) => g.positionId).filter(Boolean) } },
    select: { id: true, titleEn: true },
  });
  const byId = new Map(pos.map((p) => [p.id, p.titleEn]));
  console.log("\nPosition distribution (top):");
  linked
    .sort((a, b) => b._count - a._count)
    .slice(0, 12)
    .forEach((g) => console.log(`  ${g._count} × ${byId.get(g.positionId) || "?"}`));

  console.log("\nFinal Sindabad counts:");
  console.log(
    `  activeEmployees=${stats[0]} malachiteEmployees=${stats[1]} positions=${stats[2]} attendance=${stats[3]} payslips=${stats[4]} leaveBalances=${stats[5]} leaveRequests=${stats[6]} departments=${stats[7]}`,
  );
  console.log("\nStill not importable via API key: employee photos & document files (Malachite web login required).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
