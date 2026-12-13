#!/usr/bin/env node
/**
 * Full Malachite → Electi operational sync for Sindabad:
 * - recreate job positions from Malachite job titles
 * - import attendance (date range)
 * - import payroll runs + payslips
 * - soft-hide demo sample employees (SB-*) so directory looks production-ready
 *
 * Photos/files still unavailable via public API token.
 */
require("dotenv").config();
const { PrismaClient, PayrollRunStatus } = require("../src/generated/prisma");

const API_BASE = (process.env.MALACHITE_API_BASE || "https://sindibad.malhr.com").replace(/\/$/, "");
const TOKEN = process.env.MALACHITE_API_TOKEN || "";
const COMPANY_CODE = process.env.ELECTI_COMPANY_CODE || "SINDABAD";
const ATT_FROM = process.env.ATT_FROM || "2025-10-01";
const ATT_TO = process.env.ATT_TO || new Date().toISOString().slice(0, 10);
const PAY_MONTHS = (process.env.PAY_MONTHS || "2025-09,2025-10,2025-11,2025-12").split(",").map((s) => s.trim());
const PAUSE = Number(process.env.PAGE_PAUSE_MS || 60);
const HIDE_DEMO = process.env.HIDE_DEMO !== "0";

if (!TOKEN) {
  console.error("MALACHITE_API_TOKEN required");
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

function entityName(e, lang = "english") {
  if (!e) return null;
  if (typeof e === "string") return e.trim() || null;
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

async function malGet(path, query = {}) {
  const url = new URL(API_BASE + path);
  for (const [k, v] of Object.entries(query)) if (v != null && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/json" },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${res.status} ${path}: ${JSON.stringify(body).slice(0, 250)}`);
  return body;
}

async function malPost(path, body) {
  const res = await fetch(API_BASE + path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${res.status} POST ${path}: ${JSON.stringify(data).slice(0, 250)}`);
  return data;
}

async function fetchAll(listPath) {
  const all = [];
  let page = 1;
  let pages = 1;
  while (page <= pages) {
    const data = await malGet(listPath, { pageNumber: page });
    const records = data?.records || [];
    all.push(...records);
    pages = Number(data?.pageCount || 1);
    page += 1;
    if (!records.length) break;
    if (PAUSE) await sleep(PAUSE);
  }
  return all;
}

function parseDurationMinutes(v) {
  if (!v) return 0;
  const m = String(v).match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

function mapAttStatus(row) {
  if (row.isLeaveDay) return "LEAVE";
  if (row.isAbsent) return "ABSENT";
  if (row.isOffDay || row.isHoliday || row.isExemptionDay) return "OFF";
  if (row.firstCheckIn || row.lastCheckOut) return "PRESENT";
  const en = loc(row.status) || "";
  if (/absent/i.test(en)) return "ABSENT";
  if (/leave/i.test(en)) return "LEAVE";
  if (/not required|off|weekend|holiday/i.test(en)) return "OFF";
  return "PRESENT";
}

async function syncPositions(companyId) {
  const jobs = await fetchAll("/v1/jobtitle/list");
  const byMalId = new Map();
  let n = 0;
  for (const j of jobs) {
    const titleEn = entityName(j) || loc(j.title) || loc(j.name) || "Job";
    const titleAr = entityName(j, "arabic") || loc(j.title, "arabic") || loc(j.name, "arabic") || titleEn;
    const code = `MAL_${String(j.id || titleEn).replace(/-/g, "").slice(0, 28)}`;
    const row = await prisma.position.upsert({
      where: { companyId_code: { companyId, code } },
      update: { titleEn, titleAr, isActive: true },
      create: { companyId, code, titleEn, titleAr, isActive: true },
    });
    if (j.id) byMalId.set(j.id, row.id);
    byMalId.set(titleEn.toLowerCase(), row.id);
    n += 1;
  }
  await prisma.position.updateMany({
    where: { companyId, code: "J_JOB_TITLE" },
    data: { isActive: false },
  });

  const emps = await prisma.employee.findMany({
    where: { companyId, deletedAt: null, notes: { contains: "Imported from Malachite" } },
    select: { id: true, employeeNumber: true, notes: true, jobTitleEn: true, positionId: true },
  });
  let linked = 0;
  for (const e of emps) {
    const malId = (e.notes.match(/id=([0-9a-f-]{36})/i) || [])[1];
    let jobId = null;
    let titleHint = e.jobTitleEn;
    if (malId) {
      try {
        const detail = await malGet(`/v1/employee/${malId}`);
        jobId = detail?.jobTitle?.id || null;
        titleHint = entityName(detail?.jobTitle) || titleHint;
        if (PAUSE) await sleep(PAUSE);
      } catch {
        /* keep title fallback */
      }
    }
    const pid =
      (jobId && byMalId.get(jobId)) ||
      (titleHint && byMalId.get(String(titleHint).trim().toLowerCase())) ||
      null;
    if (pid && e.positionId !== pid) {
      await prisma.employee.update({
        where: { id: e.id },
        data: { positionId: pid, jobTitleEn: titleHint || e.jobTitleEn },
      });
      linked += 1;
    }
  }
  console.log(`Positions: ${n} upserted, ${linked} employees linked`);
}

async function syncAttendance(companyId, empByNumber) {
  let upserts = 0;
  let fail = 0;
  const numbers = [...empByNumber.keys()];
  for (let i = 0; i < numbers.length; i++) {
    const num = numbers[i];
    const employeeId = empByNumber.get(num);
    try {
      const rows = await malPost(`/v1/employee/${encodeURIComponent(num)}/attendance`, {
        from: ATT_FROM,
        to: ATT_TO,
      });
      for (const row of rows || []) {
        const workDate = new Date(String(row.date).slice(0, 10) + "T00:00:00.000Z");
        if (Number.isNaN(workDate.getTime())) continue;
        const status = mapAttStatus(row);
        const lateMinutes = parseDurationMinutes(row.lateDuration);
        const earlyLeaveMinutes = parseDurationMinutes(row.earlyCheckOutDuration);
        const workedMinutes = parseDurationMinutes(row.totalDuration);
        const checkInAt = row.firstCheckIn ? new Date(row.firstCheckIn) : null;
        const checkOutAt = row.lastCheckOut ? new Date(row.lastCheckOut) : null;
        // Skip pure empty OFF days without punches to keep DB lean? Keep them for fidelity.
        await prisma.attendanceRecord.upsert({
          where: { employeeId_workDate: { employeeId, workDate } },
          update: {
            checkInAt,
            checkOutAt,
            status,
            lateMinutes,
            earlyLeaveMinutes,
            workedMinutes,
            isRemote: Boolean(row.isRemoteWork),
            source: "MALACHITE",
            notes: loc(row.status) || null,
          },
          create: {
            companyId,
            employeeId,
            workDate,
            checkInAt,
            checkOutAt,
            status,
            lateMinutes,
            earlyLeaveMinutes,
            workedMinutes,
            isRemote: Boolean(row.isRemoteWork),
            source: "MALACHITE",
            notes: loc(row.status) || null,
          },
        });
        upserts += 1;
      }
    } catch (e) {
      fail += 1;
      if (fail <= 5) console.warn(`attendance ${num}: ${e.message}`);
    }
    if ((i + 1) % 10 === 0 || i === numbers.length - 1) {
      console.log(`  attendance employees ${i + 1}/${numbers.length} rows=${upserts}`);
    }
    if (PAUSE) await sleep(PAUSE);
  }
  console.log(`Attendance done: ${upserts} rows, ${fail} employee failures`);
}

async function syncPayroll(companyId, empByMalId, empByNumber) {
  const types = (await malGet("/v1/payrolltype/list")).records || [];
  // Prefer General Payroll
  const ordered = [
    ...types.filter((t) => /general/i.test(loc(t.name) || "")),
    ...types,
  ];
  let runs = 0;
  let slips = 0;

  for (const ym of PAY_MONTHS) {
    const [ys, ms] = ym.split("-");
    const year = Number(ys);
    const month = Number(ms);
    if (!year || !month) continue;

    let payroll = null;
    let usedType = null;
    for (const t of ordered) {
      try {
        payroll = await malGet("/v1/payroll/get", { Year: year, Month: month, typeID: t.id });
        usedType = t;
        break;
      } catch {
        /* try next type */
      }
    }
    if (!payroll?.payslips?.length) {
      console.log(`  payroll ${ym}: no data`);
      continue;
    }

    const label = `${year}-${String(month).padStart(2, "0")}`;
    const period = await prisma.payrollPeriod.upsert({
      where: { companyId_year_month: { companyId, year, month } },
      update: { label, status: "CLOSED" },
      create: { companyId, year, month, label, status: "CLOSED" },
    });

    // One imported run per period (replace prior MALACHITE note run items carefully)
    let run = await prisma.payrollRun.findFirst({
      where: { companyId, periodId: period.id, notes: { contains: "Malachite" } },
    });
    if (!run) {
      run = await prisma.payrollRun.create({
        data: {
          companyId,
          periodId: period.id,
          status: PayrollRunStatus.LOCKED,
          runType: "REGULAR",
          notes: `Imported from Malachite (${loc(usedType?.name) || usedType?.id})`,
          lockedAt: new Date(),
          approvedAt: new Date(),
        },
      });
    } else {
      await prisma.payrollRun.update({
        where: { id: run.id },
        data: { status: PayrollRunStatus.LOCKED, lockedAt: new Date(), approvedAt: new Date() },
      });
    }
    runs += 1;

    for (const slip of payroll.payslips) {
      const employeeId =
        empByMalId.get(slip.empId) ||
        // fallback: match by name is weak; skip if unknown
        null;
      if (!employeeId) continue;
      const d = slip.details || {};
      const basic = Number(d.basic || 0);
      const housing =
        (d.salaryComponents || []).find((c) => /hous|سكن/i.test(c.nameEnglish || c.nameArabic || ""))?.amount || 0;
      const transport =
        (d.salaryComponents || []).find((c) => /transport|مواصل/i.test(c.nameEnglish || c.nameArabic || ""))
          ?.amount || 0;
      const gross = Number(slip.totalGross ?? d.totalEarnings ?? basic);
      const net = Number(slip.totalNet ?? d.netPay ?? 0);
      const gosiEmp = Math.abs(Number(slip.totalEmployeeInsurance ?? d.gosiAmount ?? 0));
      const gosiEr = Math.abs(Number(slip.totalCompanyInsurance ?? d.companyGosiAmount ?? 0));
      const deductions = Math.max(0, gross - net);

      await prisma.payrollRunItem.upsert({
        where: { runId_employeeId: { runId: run.id, employeeId } },
        update: {
          basicSalary: basic,
          housingAllowance: housing,
          transportAllowance: transport,
          otherAllowances: Math.max(0, Number(d.totalPackageEarnings || 0) - Number(housing) - Number(transport)),
          grossPay: gross,
          deductions,
          gosiEmployee: gosiEmp,
          gosiEmployer: gosiEr,
          netPay: net,
          snapshot: slip,
        },
        create: {
          runId: run.id,
          employeeId,
          basicSalary: basic,
          housingAllowance: housing,
          transportAllowance: transport,
          otherAllowances: Math.max(0, Number(d.totalPackageEarnings || 0) - Number(housing) - Number(transport)),
          grossPay: gross,
          deductions,
          gosiEmployee: gosiEmp,
          gosiEmployer: gosiEr,
          netPay: net,
          snapshot: slip,
        },
      });

      const existingSlip = await prisma.payslip.findFirst({
        where: { companyId, runId: run.id, employeeId },
      });
      if (existingSlip) {
        await prisma.payslip.update({
          where: { id: existingSlip.id },
          data: { payload: slip, issuedAt: new Date(`${year}-${String(month).padStart(2, "0")}-28T00:00:00Z`) },
        });
      } else {
        await prisma.payslip.create({
          data: {
            companyId,
            runId: run.id,
            employeeId,
            payload: slip,
            issuedAt: new Date(`${year}-${String(month).padStart(2, "0")}-28T00:00:00Z`),
          },
        });
      }
      slips += 1;
    }
    console.log(`  payroll ${ym}: ${payroll.payslips.length} slips from Malachite, linked ${slips} cumulative`);
    if (PAUSE) await sleep(PAUSE);
  }
  console.log(`Payroll done: ${runs} runs, ${slips} payslip rows`);
}

async function hideDemoEmployees(companyId) {
  if (!HIDE_DEMO) return;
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

async function main() {
  const company = await prisma.company.findFirst({ where: { code: COMPANY_CODE } });
  if (!company) throw new Error(`Company ${COMPANY_CODE} not found`);
  console.log(`Full sync → ${company.nameEn}`);
  console.log(`Attendance ${ATT_FROM} → ${ATT_TO}`);
  console.log(`Payroll months: ${PAY_MONTHS.join(", ")}`);

  await hideDemoEmployees(company.id);
  await syncPositions(company.id);

  const employees = await prisma.employee.findMany({
    where: { companyId: company.id, deletedAt: null, notes: { contains: "Imported from Malachite" } },
    select: { id: true, employeeNumber: true, notes: true },
  });
  const empByNumber = new Map(employees.map((e) => [e.employeeNumber, e.id]));
  const empByMalId = new Map(
    employees
      .map((e) => {
        const id = (e.notes.match(/id=([0-9a-f-]{36})/i) || [])[1];
        return id ? [id, e.id] : null;
      })
      .filter(Boolean),
  );
  console.log(`Active imported employees: ${employees.length}`);

  await syncAttendance(company.id, empByNumber);
  await syncPayroll(company.id, empByMalId, empByNumber);

  const stats = await prisma.$transaction([
    prisma.employee.count({ where: { companyId: company.id, deletedAt: null } }),
    prisma.attendanceRecord.count({ where: { companyId: company.id, source: "MALACHITE" } }),
    prisma.payslip.count({ where: { companyId: company.id } }),
    prisma.position.count({ where: { companyId: company.id, code: { startsWith: "MAL_" } } }),
    prisma.leaveBalance.count({
      where: { companyId: company.id },
    }),
  ]);
  console.log("\nFinal Sindabad counts:");
  console.log(`  employees=${stats[0]} attendance=${stats[1]} payslips=${stats[2]} positions=${stats[3]} leaveBalances=${stats[4]}`);
  console.log("\nStill not importable via API key: employee photos & document files (need Malachite web login).");
}

main()
  .catch((e) => {
    console.error("FAILED:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
