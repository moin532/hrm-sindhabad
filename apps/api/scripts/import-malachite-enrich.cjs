#!/usr/bin/env node
/**
 * Enrich Electi with everything else Malachite's public API exposes:
 * company CR/GOSI, leave types, leave balances, salary packages.
 *
 * Note: employee photos / document files are NOT available on the public
 * Malachite API (swagger). avatarId exists in hierarchy but file download
 * requires a Malachite web login session, not the API token.
 */
require("dotenv").config();
const { PrismaClient } = require("../src/generated/prisma");

const API_BASE = (process.env.MALACHITE_API_BASE || "https://sindibad.malhr.com").replace(/\/$/, "");
const TOKEN = process.env.MALACHITE_API_TOKEN || "";
const COMPANY_CODE = process.env.ELECTI_COMPANY_CODE || "SINDABAD";
const YEAR = Number(process.env.LEAVE_YEAR || new Date().getFullYear());
const PAUSE = Number(process.env.PAGE_PAUSE_MS || 80);

if (!TOKEN) {
  console.error("Set MALACHITE_API_TOKEN");
  process.exit(1);
}

const prisma = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loc(v, lang = "english") {
  if (!v) return null;
  if (typeof v === "string") return v.trim() || null;
  const en = v.english ?? v.nameEn ?? null;
  const ar = v.arabic ?? v.nameAr ?? null;
  return ((lang === "arabic" ? ar : en) || en || ar || null)?.toString().trim() || null;
}

function money(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  const n = Number(String(v).replace(/,/g, "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function slugCode(name, fallback) {
  const base = (name || fallback || "X")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .toUpperCase()
    .slice(0, 28);
  return (base || fallback || "X").slice(0, 40);
}

async function malGet(path, query = {}) {
  const url = new URL(API_BASE + path);
  for (const [k, v] of Object.entries(query)) {
    if (v != null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: {
      Authorization: TOKEN.startsWith("Bearer ") ? TOKEN : `Bearer ${TOKEN}`,
      Accept: "application/json",
    },
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${path}: ${typeof body === "object" ? JSON.stringify(body).slice(0, 300) : String(body).slice(0, 300)}`);
  }
  return body;
}

async function main() {
  const company = await prisma.company.findFirst({ where: { code: COMPANY_CODE } });
  if (!company) throw new Error(`Company ${COMPANY_CODE} not found`);
  console.log(`Enriching ${company.nameEn} (${company.id})`);

  // ── Company profile ──────────────────────────────────────────────────────
  const companies = (await malGet("/v1/company/list")).records || [];
  const malCo =
    companies.find((c) => /sindibad|سندباد/i.test(loc(c.name) || "")) ||
    companies.find((c) => c.crNumber === "1010355620") ||
    companies[0];
  if (malCo) {
    const addressBits = [
      loc(malCo.address),
      loc(malCo.city),
      malCo.postalCode ? `PO ${malCo.postalCode}` : null,
      malCo.gosiNumber ? `GOSI ${malCo.gosiNumber}` : null,
    ].filter(Boolean);
    await prisma.company.update({
      where: { id: company.id },
      data: {
        nameEn: loc(malCo.name) || company.nameEn,
        nameAr: loc(malCo.name, "arabic") || company.nameAr,
        tradeNameEn: loc(malCo.name) || company.tradeNameEn,
        tradeNameAr: loc(malCo.name, "arabic") || company.tradeNameAr,
        crNumber: malCo.crNumber || company.crNumber,
        email: malCo.email || company.email,
        phone: malCo.telephone || company.phone,
        nationalAddress: addressBits.join(" · ") || company.nationalAddress,
      },
    });
    console.log(`Company updated CR=${malCo.crNumber} GOSI=${malCo.gosiNumber} email=${malCo.email}`);
  }

  // ── Leave types ──────────────────────────────────────────────────────────
  const leaveTypes = (await malGet("/v1/leavetype/list")).records || [];
  const leaveTypeMap = new Map(); // malId -> electiId
  for (const lt of leaveTypes) {
    const nameEn = loc(lt.name) || "Leave";
    const nameAr = loc(lt.name, "arabic") || nameEn;
    const code = slugCode(nameEn, lt.id.slice(0, 8));
    const paid = !/unpaid|بدون/i.test(nameEn + nameAr);
    const row = await prisma.leaveType.upsert({
      where: { companyId_code: { companyId: company.id, code } },
      update: { nameEn, nameAr, paid, isActive: true },
      create: { companyId: company.id, code, nameEn, nameAr, paid, isActive: true },
    });
    leaveTypeMap.set(lt.id, row.id);
  }
  console.log(`Leave types: ${leaveTypeMap.size}`);

  // ── Employees already imported ───────────────────────────────────────────
  const employees = await prisma.employee.findMany({
    where: { companyId: company.id, deletedAt: null, notes: { contains: "Imported from Malachite" } },
    select: { id: true, employeeNumber: true, notes: true },
  });
  console.log(`Employees to enrich: ${employees.length}`);

  let salaryOk = 0;
  let balanceOk = 0;
  let salaryFail = 0;
  let balanceFail = 0;

  for (let i = 0; i < employees.length; i++) {
    const emp = employees[i];
    const malId = (emp.notes.match(/id=([0-9a-f-]{36})/i) || [])[1];
    if (!malId) continue;

    // Salary package
    try {
      const [pkg, comps] = await Promise.all([
        malGet(`/v1/salarycomponent/${malId}`),
        malGet(`/v1/salarycomponent/employeesalarycomponents/${malId}`).catch(() => []),
      ]);
      const total = money(pkg?.totalPackage);
      let housing = 0;
      let transport = 0;
      let other = 0;
      for (const c of comps || []) {
        const name = loc(c.salaryComponent?.name) || "";
        const amt = money(c.amount) || 0;
        if (/hous|سكن/i.test(name)) housing += amt;
        else if (/transport|مواصل/i.test(name)) transport += amt;
        else if (/social|gosi|تأمين/i.test(name)) continue;
        else if (amt > 0 && c.salaryComponent?.type === 1) other += amt;
      }
      let basic = total != null ? Math.max(0, total - housing - transport - other) : null;
      // If total missing but housing exists, keep allowances only
      await prisma.employee.update({
        where: { id: emp.id },
        data: {
          ...(basic != null ? { basicSalary: basic } : {}),
          ...(housing ? { housingAllowance: housing } : {}),
          ...(transport ? { transportAllowance: transport } : {}),
          ...(other ? { otherAllowances: other } : {}),
          salaryCurrency: "SAR",
          ...(malCo?.gosiNumber ? { gosiNumber: String(malCo.gosiNumber) } : {}),
        },
      });
      salaryOk += 1;
    } catch (e) {
      salaryFail += 1;
      if (salaryFail <= 3) console.warn(`salary ${emp.employeeNumber}: ${e.message}`);
    }

    // Leave balances for each type
    for (const [malLeaveId, electiLeaveId] of leaveTypeMap) {
      try {
        const bal = await malGet(`/v1/employee/${encodeURIComponent(emp.employeeNumber)}/leave-balance`, {
          leaveTypeId: malLeaveId,
        });
        const entitled = Number(bal?.totalEntitlements ?? bal?.currentBalance ?? 0) || 0;
        const used = Number(bal?.takenDays ?? 0) || 0;
        const pending = Number(bal?.pendingDays ?? 0) || 0;
        // Prefer currentBalance as remaining → entitled = used+pending+current if total missing
        let ent = entitled;
        const current = Number(bal?.currentBalance ?? 0) || 0;
        if (!bal?.totalEntitlements && (current || used || pending)) {
          ent = current + used + pending;
        }
        await prisma.leaveBalance.upsert({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: emp.id,
              leaveTypeId: electiLeaveId,
              year: YEAR,
            },
          },
          update: { entitled: ent, used, pending },
          create: {
            companyId: company.id,
            employeeId: emp.id,
            leaveTypeId: electiLeaveId,
            year: YEAR,
            entitled: ent,
            used,
            pending,
          },
        });
        balanceOk += 1;
      } catch (e) {
        balanceFail += 1;
        if (balanceFail <= 3) console.warn(`balance ${emp.employeeNumber}: ${e.message}`);
      }
      if (PAUSE) await sleep(PAUSE);
    }

    if ((i + 1) % 10 === 0 || i === employees.length - 1) {
      console.log(`  enriched ${i + 1}/${employees.length} (salary ok=${salaryOk} bal ok=${balanceOk})`);
    }
    if (PAUSE) await sleep(PAUSE);
  }

  console.log(`\nDone.`);
  console.log(`  Salary packages: ${salaryOk} ok / ${salaryFail} fail`);
  console.log(`  Leave balances:  ${balanceOk} rows / ${balanceFail} fail`);
  console.log(`\nPhotos & document files: not available via Malachite public API token.`);
  console.log(`Hierarchy shows avatarId for a few people, but file download needs a web login session.`);
}

main()
  .catch((e) => {
    console.error("FAILED:", e.message || e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
