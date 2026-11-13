"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type ReportId =
  | "leave"
  | "leave-balance"
  | "additions-deductions"
  | "social-security"
  | "eos"
  | "eos-entitlement"
  | "payrolls"
  | "payrolls-diff"
  | "loans"
  | "expenses"
  | "attendance"
  | "attendance-summary"
  | "overtime"
  | "work-hours"
  | "attendance-deductions"
  | "expired-iqamas"
  | "expired-documents"
  | "contracts"
  | "evaluations"
  | "requests"
  | "purchase"
  | "custodies"
  | "social-insurance"
  | "activity"
  | "applicants";

type CatalogItem = {
  id: ReportId;
  en: string;
  ar: string;
};

type CatalogGroup = {
  en: string;
  ar: string;
  items: CatalogItem[];
};

const CATALOG: CatalogGroup[] = [
  {
    en: "Leaves Reports",
    ar: "تقارير الإجازات",
    items: [
      { id: "leave", en: "Leave Report", ar: "تقرير الإجازات" },
      { id: "leave-balance", en: "Leave Balance Report", ar: "تقرير أرصدة الإجازات" },
    ],
  },
  {
    en: "Financial Reports",
    ar: "التقارير المالية",
    items: [
      { id: "additions-deductions", en: "Additions/Deductions Report", ar: "تقرير الإضافات والخصومات" },
      { id: "social-security", en: "Social Security Deductions", ar: "خصومات التأمينات الاجتماعية" },
      { id: "eos", en: "End of Service Report", ar: "تقرير إنهاء الخدمة" },
      {
        id: "eos-entitlement",
        en: "End of Service Entitlement Report",
        ar: "تقرير مستحقات نهاية الخدمة",
      },
      { id: "payrolls", en: "Payrolls Reports", ar: "تقارير الرواتب" },
      { id: "payrolls-diff", en: "Payrolls Difference Report", ar: "تقرير فروقات الرواتب" },
      { id: "loans", en: "Loans & Receivables Report", ar: "تقرير السلف والذمم" },
      { id: "expenses", en: "Expense Reports", ar: "تقارير المصروفات" },
    ],
  },
  {
    en: "Attendance Reports",
    ar: "تقارير الحضور",
    items: [
      { id: "attendance", en: "Attendance Report", ar: "تقرير الحضور" },
      { id: "attendance-summary", en: "Attendance Summary Report", ar: "ملخص الحضور" },
      { id: "overtime", en: "Overtime Report", ar: "تقرير العمل الإضافي" },
      {
        id: "work-hours",
        en: "Employee Work Hours by Cost Center Report",
        ar: "ساعات العمل حسب مركز التكلفة",
      },
      {
        id: "attendance-deductions",
        en: "Attendance Deductions Report",
        ar: "تقرير خصومات الحضور",
      },
    ],
  },
  {
    en: "Employees",
    ar: "الموظفون",
    items: [
      { id: "expired-iqamas", en: "Expired Iqamas Report", ar: "تقرير الإقامات المنتهية" },
      { id: "expired-documents", en: "Expired Documents Report", ar: "تقرير المستندات المنتهية" },
      { id: "contracts", en: "Contract Report", ar: "تقرير العقود" },
      { id: "evaluations", en: "Employee Evaluation Report", ar: "تقرير تقييم الموظفين" },
    ],
  },
  {
    en: "Self Services",
    ar: "الخدمة الذاتية",
    items: [
      { id: "requests", en: "Requests Report", ar: "تقرير الطلبات" },
      { id: "purchase", en: "Purchase Request Report", ar: "تقرير طلبات الشراء" },
    ],
  },
  {
    en: "Other",
    ar: "أخرى",
    items: [
      { id: "custodies", en: "Custodies Report", ar: "تقرير العهد" },
      { id: "social-insurance", en: "Social Insurance Reports", ar: "تقارير التأمينات" },
      { id: "activity", en: "Activity Report", ar: "تقرير النشاط" },
    ],
  },
  {
    en: "Applicants Report",
    ar: "تقرير المتقدمين",
    items: [{ id: "applicants", en: "Applicants Report", ar: "تقرير المتقدمين" }],
  },
];

type Employee = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  status: string;
  hireDate?: string | null;
  iqamaNumber?: string | null;
  nationalId?: string | null;
  contractType?: string | null;
  workforceType?: string | null;
  department?: { id: string; nameEn: string; nameAr?: string | null } | null;
  branch?: { id: string; nameEn: string } | null;
};

type LeaveRow = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  days: number;
  reason?: string | null;
  employee?: {
    id: string;
    firstNameEn: string;
    lastNameEn: string;
    employeeNumber?: string;
    department?: { id: string; nameEn: string } | null;
  } | null;
  leaveType?: { nameEn: string; nameAr?: string | null } | null;
};

type LeaveBalance = {
  id: string;
  year: number;
  entitled: number;
  used: number;
  pending: number;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
  leaveType?: { nameEn: string; nameAr?: string | null } | null;
};

type AttendanceRow = {
  id: string;
  workDate: string;
  status: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  lateMinutes?: number;
  employee?: {
    id: string;
    employeeNumber?: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type OvertimeRow = {
  id: string;
  workDate: string;
  hours: number;
  reason?: string | null;
  status: string;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type PayrollRun = {
  id: string;
  status: string;
  createdAt: string;
  period?: { label?: string; year?: number; month?: number } | null;
  items?: Array<{
    basicSalary: string | number;
    housingAllowance: string | number;
    transportAllowance: string | number;
    overtimePay: string | number;
    deductions: string | number;
    gosiEmployee: string | number;
    gosiEmployer: string | number;
    netPay: string | number;
    employee: { employeeNumber?: string; firstNameEn: string; lastNameEn: string };
  }>;
};

type EosRow = {
  id: string;
  lastWorkingDay: string;
  yearsOfService: number | string;
  basicSalary: string | number;
  eosAmount: string | number;
  unpaidLeaveDays: number;
  unpaidLeaveDeduction: string | number;
  netPayable: string | number;
  formulaNotes?: string | null;
  employee: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  };
};

type ServiceRequest = {
  id: string;
  requestNumber: string;
  status: string;
  createdAt: string;
  serviceCode?: string;
  definition?: { code?: string; nameEn?: string; nameAr?: string | null } | null;
  employee?: { firstNameEn: string; lastNameEn: string; employeeNumber?: string } | null;
};

type Expense = {
  id: string;
  title: string;
  amount: string | number;
  currency: string;
  status: string;
  employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
};

type ComplianceDoc = {
  id: string;
  docType: string;
  documentNo?: string | null;
  expiresAt?: string | null;
  status: string;
  employee?: {
    firstNameEn: string;
    lastNameEn: string;
    employeeNumber: string;
  } | null;
};

type Goal = {
  id: string;
  title: string;
  cycle: string;
  progress: number;
  status: string;
  employee?: { firstNameEn: string; lastNameEn: string; employeeNumber?: string } | null;
};

type Asset = {
  id: string;
  assetTag: string;
  name: string;
  category: string;
  status: string;
  assignments?: Array<{ employee: { firstNameEn: string; lastNameEn: string } }>;
};

type Punch = {
  id: string;
  eventType: string;
  originalPunchedAt?: string;
  punchedAtUtc?: string;
  sourceSystem?: string;
  employee?: { firstNameEn: string; lastNameEn: string; employeeNumber?: string } | null;
};

type Candidate = {
  id: string;
  fullNameEn: string;
  email?: string | null;
  applications: Array<{
    id: string;
    status: string;
    job: { titleEn: string };
  }>;
};

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) =>
      r
        .map((cell) => {
          const v = String(cell ?? "");
          return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function n(v: string | number | null | undefined) {
  if (v == null || v === "") return 0;
  return Number(v);
}

function hoursBetween(checkIn?: string | null, checkOut?: string | null) {
  if (!checkIn || !checkOut) return 0;
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.round((ms / 3600000) * 100) / 100;
}

function findLabel(id: ReportId, ar: boolean) {
  for (const g of CATALOG) {
    const item = g.items.find((i) => i.id === id);
    if (item) return ar ? item.ar : item.en;
  }
  return id;
}

export default function ReportsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany } = useAuthStore();
  const [report, setReport] = useState<ReportId | null>(null);
  const [departmentId, setDepartmentId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [payrollDetail, setPayrollDetail] = useState<PayrollRun | null>(null);
  const [prevPayrollDetail, setPrevPayrollDetail] = useState<PayrollRun | null>(null);

  const needsEmployees = Boolean(
    report &&
      ["contracts", "work-hours", "attendance-summary"].includes(report),
  );
  const needsLeave = report === "leave";
  const needsBalances = report === "leave-balance";
  const needsAttendance = Boolean(
    report &&
      ["attendance", "attendance-summary", "work-hours", "attendance-deductions"].includes(
        report,
      ),
  );
  const needsOvertime = report === "overtime";
  const needsPayroll = Boolean(
    report &&
      ["payrolls", "payrolls-diff", "additions-deductions", "social-security", "social-insurance"].includes(
        report,
      ),
  );
  const needsEos = report === "eos" || report === "eos-entitlement";
  const needsRequests = report === "requests" || report === "purchase" || report === "loans";
  const needsExpenses = report === "expenses";
  const needsCompliance = report === "expired-iqamas" || report === "expired-documents";
  const needsPerf = report === "evaluations";
  const needsAssets = report === "custodies";
  const needsPunches = report === "activity";
  const needsApplicants = report === "applicants";

  const employees = useCompanyApi<Employee[]>(needsEmployees ? "/employees" : null);
  const leave = useCompanyApi<LeaveRow[]>(needsLeave ? "/leave/requests" : null);
  const balances = useCompanyApi<LeaveBalance[]>(needsBalances ? "/leave/balances" : null);
  const attendance = useCompanyApi<AttendanceRow[]>(needsAttendance ? "/attendance" : null);
  const overtime = useCompanyApi<OvertimeRow[]>(needsOvertime ? "/attendance/overtime" : null);
  const payroll = useCompanyApi<PayrollRun[]>(needsPayroll ? "/payroll/runs" : null);
  const eos = useCompanyApi<EosRow[]>(needsEos ? "/payroll/eos" : null);
  const requests = useCompanyApi<ServiceRequest[]>(needsRequests ? "/services/requests" : null);
  const expenses = useCompanyApi<Expense[]>(needsExpenses ? "/finance/expenses" : null);
  const compliance = useCompanyApi<ComplianceDoc[]>(
    needsCompliance ? "/compliance/expiring?withinDays=3650" : null,
  );
  const performance = useCompanyApi<Goal[]>(needsPerf ? "/performance" : null);
  const assets = useCompanyApi<Asset[]>(needsAssets ? "/assets" : null);
  const punches = useCompanyApi<Punch[]>(needsPunches ? "/attendance/punches" : null);
  const applicants = useCompanyApi<Candidate[]>(
    needsApplicants ? "/recruitment/candidates" : null,
  );

  useEffect(() => {
    let cancelled = false;
    async function loadPayrollItems() {
      if (
        !accessToken ||
        !activeCompany ||
        !payroll.data?.length ||
        !report ||
        !["additions-deductions", "social-security", "social-insurance", "payrolls-diff"].includes(
          report,
        )
      ) {
        setPayrollDetail(null);
        setPrevPayrollDetail(null);
        return;
      }
      try {
        const latest = await apiGet<PayrollRun>(
          `/payroll/runs/${payroll.data[0].id}`,
          accessToken,
          activeCompany.id,
        );
        if (cancelled) return;
        setPayrollDetail(latest);
        if (report === "payrolls-diff" && payroll.data[1]) {
          const prev = await apiGet<PayrollRun>(
            `/payroll/runs/${payroll.data[1].id}`,
            accessToken,
            activeCompany.id,
          );
          if (!cancelled) setPrevPayrollDetail(prev);
        } else {
          setPrevPayrollDetail(null);
        }
      } catch {
        if (!cancelled) {
          setPayrollDetail(null);
          setPrevPayrollDetail(null);
        }
      }
    }
    loadPayrollItems();
    return () => {
      cancelled = true;
    };
  }, [accessToken, activeCompany, payroll.data, report]);

  const departments = useMemo(() => {
    const map = new Map<string, { id: string; nameEn: string; nameAr?: string | null }>();
    for (const e of employees.data ?? []) {
      if (e.department?.id) map.set(e.department.id, e.department);
    }
    return Array.from(map.values()).sort((a, b) => a.nameEn.localeCompare(b.nameEn));
  }, [employees.data]);

  const empDept = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of employees.data ?? []) {
      map.set(e.id, e.department?.nameEn ?? e.branch?.nameEn ?? "—");
    }
    return map;
  }, [employees.data]);

  const filteredLeave = useMemo(() => {
    return (leave.data ?? []).filter((r) => {
      if (departmentId && r.employee?.department?.id !== departmentId) return false;
      if (from && r.startDate.slice(0, 10) < from) return false;
      if (to && r.endDate.slice(0, 10) > to) return false;
      return true;
    });
  }, [leave.data, departmentId, from, to]);

  const filteredAttendance = useMemo(() => {
    return (attendance.data ?? []).filter((r) => {
      if (from && r.workDate.slice(0, 10) < from) return false;
      if (to && r.workDate.slice(0, 10) > to) return false;
      return true;
    });
  }, [attendance.data, from, to]);

  const attendanceSummary = useMemo(() => {
    const map = new Map<
      string,
      { employee: string; present: number; absent: number; late: number; leave: number }
    >();
    for (const r of filteredAttendance) {
      const key = r.employee?.id ?? r.id;
      const name = r.employee
        ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
        : "—";
      const row = map.get(key) ?? { employee: name, present: 0, absent: 0, late: 0, leave: 0 };
      if (/PRESENT|HALF/i.test(r.status)) row.present += 1;
      if (/ABSENT/i.test(r.status)) row.absent += 1;
      if (/LATE/i.test(r.status) || (r.lateMinutes ?? 0) > 0) row.late += 1;
      if (/LEAVE/i.test(r.status)) row.leave += 1;
      map.set(key, row);
    }
    return Array.from(map.entries()).map(([id, v]) => ({ id, ...v }));
  }, [filteredAttendance]);

  const workHours = useMemo(() => {
    return filteredAttendance.map((r) => ({
      id: r.id,
      employee: r.employee
        ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
        : "—",
      costCenter: r.employee?.id ? empDept.get(r.employee.id) ?? "—" : "—",
      date: r.workDate.slice(0, 10),
      hours: hoursBetween(r.checkInAt, r.checkOutAt),
      status: r.status,
    }));
  }, [filteredAttendance, empDept]);

  const attendanceDeductions = useMemo(() => {
    return filteredAttendance.filter(
      (r) => /ABSENT|LATE|DEDUCT/i.test(r.status) || (r.lateMinutes ?? 0) > 0,
    );
  }, [filteredAttendance]);

  const loanRows = useMemo(() => {
    return (requests.data ?? []).filter((r) =>
      /ADVANCE|LOAN|RECEIVABLE/i.test(
        `${r.serviceCode ?? ""} ${r.definition?.code ?? ""} ${r.definition?.nameEn ?? ""}`,
      ),
    );
  }, [requests.data]);

  const purchaseRows = useMemo(() => {
    return (requests.data ?? []).filter((r) =>
      /PURCHASE|PO_|PROCURE/i.test(
        `${r.serviceCode ?? ""} ${r.definition?.code ?? ""} ${r.definition?.nameEn ?? ""}`,
      ),
    );
  }, [requests.data]);

  const expiredIqamas = useMemo(() => {
    return (compliance.data ?? []).filter((d) =>
      /IQAMA|إقامة|RESIDEN/i.test(`${d.docType} ${d.documentNo ?? ""}`),
    );
  }, [compliance.data]);

  const payrollDiff = useMemo(() => {
    if (!payrollDetail?.items?.length) return [];
    const prevMap = new Map(
      (prevPayrollDetail?.items ?? []).map((i) => [
        `${i.employee.firstNameEn}|${i.employee.lastNameEn}|${i.employee.employeeNumber ?? ""}`,
        i,
      ]),
    );
    return payrollDetail.items.map((cur) => {
      const key = `${cur.employee.firstNameEn}|${cur.employee.lastNameEn}|${cur.employee.employeeNumber ?? ""}`;
      const prev = prevMap.get(key);
      return {
        id: key,
        employee: `${cur.employee.employeeNumber ?? ""} ${cur.employee.firstNameEn} ${cur.employee.lastNameEn}`.trim(),
        currentNet: n(cur.netPay),
        previousNet: prev ? n(prev.netPay) : null,
        diff: prev ? n(cur.netPay) - n(prev.netPay) : null,
      };
    });
  }, [payrollDetail, prevPayrollDetail]);

  function exportCurrent() {
    if (!report) return;
    const title = findLabel(report, false).replace(/\s+/g, "-").toLowerCase();

    if (report === "leave") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Type", "From", "To", "Days", "Status", "Reason"],
        ...filteredLeave.map((r) => [
          r.employee ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}` : "",
          r.leaveType?.nameEn ?? "",
          r.startDate.slice(0, 10),
          r.endDate.slice(0, 10),
          String(r.days),
          r.status,
          r.reason ?? "",
        ]),
      ]);
      return;
    }
    if (report === "leave-balance") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Type", "Year", "Entitled", "Used", "Pending", "Remaining"],
        ...(balances.data ?? []).map((b) => [
          b.employee
            ? `${b.employee.employeeNumber} ${b.employee.firstNameEn} ${b.employee.lastNameEn}`
            : "",
          b.leaveType?.nameEn ?? "",
          String(b.year),
          String(b.entitled),
          String(b.used),
          String(b.pending),
          String(n(b.entitled) - n(b.used) - n(b.pending)),
        ]),
      ]);
      return;
    }
    if (report === "additions-deductions") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Basic", "Housing", "Transport", "Overtime", "Deductions", "Net"],
        ...(payrollDetail?.items ?? []).map((i) => [
          `${i.employee.employeeNumber ?? ""} ${i.employee.firstNameEn} ${i.employee.lastNameEn}`.trim(),
          String(i.basicSalary),
          String(i.housingAllowance),
          String(i.transportAllowance),
          String(i.overtimePay),
          String(i.deductions),
          String(i.netPay),
        ]),
      ]);
      return;
    }
    if (report === "social-security" || report === "social-insurance") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "GOSI Employee", "GOSI Employer", "Net"],
        ...(payrollDetail?.items ?? []).map((i) => [
          `${i.employee.employeeNumber ?? ""} ${i.employee.firstNameEn} ${i.employee.lastNameEn}`.trim(),
          String(i.gosiEmployee),
          String(i.gosiEmployer),
          String(i.netPay),
        ]),
      ]);
      return;
    }
    if (report === "eos" || report === "eos-entitlement") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Last day", "Years", "Basic", "EOS", "Unpaid leave", "Net payable"],
        ...(eos.data ?? []).map((r) => [
          `${r.employee.employeeNumber} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
          r.lastWorkingDay.slice(0, 10),
          String(r.yearsOfService),
          String(r.basicSalary),
          String(r.eosAmount),
          String(r.unpaidLeaveDeduction),
          String(r.netPayable),
        ]),
      ]);
      return;
    }
    if (report === "payrolls") {
      downloadCsv(`${title}.csv`, [
        ["Period", "Status", "Created"],
        ...(payroll.data ?? []).map((r) => [
          r.period?.label ??
            (r.period?.year && r.period?.month
              ? `${r.period.year}-${String(r.period.month).padStart(2, "0")}`
              : ""),
          r.status,
          r.createdAt.slice(0, 10),
        ]),
      ]);
      return;
    }
    if (report === "payrolls-diff") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Current net", "Previous net", "Difference"],
        ...payrollDiff.map((r) => [
          r.employee,
          String(r.currentNet),
          r.previousNet == null ? "" : String(r.previousNet),
          r.diff == null ? "" : String(r.diff),
        ]),
      ]);
      return;
    }
    if (report === "loans") {
      downloadCsv(`${title}.csv`, [
        ["Number", "Service", "Employee", "Status", "Created"],
        ...loanRows.map((r) => [
          r.requestNumber,
          r.definition?.nameEn ?? r.serviceCode ?? "",
          r.employee ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}` : "",
          r.status,
          r.createdAt.slice(0, 10),
        ]),
      ]);
      return;
    }
    if (report === "expenses") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Title", "Amount", "Currency", "Status"],
        ...(expenses.data ?? []).map((r) => [
          `${r.employee.employeeNumber} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
          r.title,
          String(r.amount),
          r.currency,
          r.status,
        ]),
      ]);
      return;
    }
    if (report === "attendance" || report === "attendance-deductions") {
      const rows =
        report === "attendance-deductions" ? attendanceDeductions : filteredAttendance;
      downloadCsv(`${title}.csv`, [
        ["Employee", "Date", "In", "Out", "Late min", "Status"],
        ...rows.map((r) => [
          r.employee
            ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
            : "",
          r.workDate.slice(0, 10),
          r.checkInAt ?? "",
          r.checkOutAt ?? "",
          String(r.lateMinutes ?? 0),
          r.status,
        ]),
      ]);
      return;
    }
    if (report === "attendance-summary") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Present", "Absent", "Late", "Leave"],
        ...attendanceSummary.map((r) => [
          r.employee,
          String(r.present),
          String(r.absent),
          String(r.late),
          String(r.leave),
        ]),
      ]);
      return;
    }
    if (report === "overtime") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Date", "Hours", "Reason", "Status"],
        ...(overtime.data ?? []).map((r) => [
          r.employee
            ? `${r.employee.employeeNumber} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
            : "",
          r.workDate.slice(0, 10),
          String(r.hours),
          r.reason ?? "",
          r.status,
        ]),
      ]);
      return;
    }
    if (report === "work-hours") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Cost center", "Date", "Hours", "Status"],
        ...workHours.map((r) => [
          r.employee,
          r.costCenter,
          r.date,
          String(r.hours),
          r.status,
        ]),
      ]);
      return;
    }
    if (report === "expired-iqamas" || report === "expired-documents") {
      const rows = report === "expired-iqamas" ? expiredIqamas : compliance.data ?? [];
      downloadCsv(`${title}.csv`, [
        ["Employee", "Doc type", "Document #", "Expires", "Status"],
        ...rows.map((r) => [
          r.employee
            ? `${r.employee.employeeNumber} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
            : "",
          r.docType,
          r.documentNo ?? "",
          r.expiresAt?.slice(0, 10) ?? "",
          r.status,
        ]),
      ]);
      return;
    }
    if (report === "contracts") {
      downloadCsv(`${title}.csv`, [
        ["Employee #", "Name", "Contract type", "Hire date", "Status"],
        ...(employees.data ?? []).map((e) => [
          e.employeeNumber,
          `${e.firstNameEn} ${e.lastNameEn}`,
          e.contractType ?? "",
          e.hireDate?.slice(0, 10) ?? "",
          e.status,
        ]),
      ]);
      return;
    }
    if (report === "evaluations") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Goal", "Cycle", "Progress", "Status"],
        ...(performance.data ?? []).map((r) => [
          r.employee
            ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
            : "",
          r.title,
          r.cycle,
          String(r.progress),
          r.status,
        ]),
      ]);
      return;
    }
    if (report === "requests" || report === "purchase") {
      const rows = report === "purchase" ? purchaseRows : requests.data ?? [];
      downloadCsv(`${title}.csv`, [
        ["Number", "Service", "Employee", "Status", "Created"],
        ...rows.map((r) => [
          r.requestNumber,
          r.definition?.nameEn ?? r.serviceCode ?? "",
          r.employee ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}` : "",
          r.status,
          r.createdAt.slice(0, 10),
        ]),
      ]);
      return;
    }
    if (report === "custodies") {
      downloadCsv(`${title}.csv`, [
        ["Tag", "Name", "Category", "Status", "Assigned"],
        ...(assets.data ?? []).map((r) => [
          r.assetTag,
          r.name,
          r.category,
          r.status,
          r.assignments?.[0]
            ? `${r.assignments[0].employee.firstNameEn} ${r.assignments[0].employee.lastNameEn}`
            : "",
        ]),
      ]);
      return;
    }
    if (report === "activity") {
      downloadCsv(`${title}.csv`, [
        ["Employee", "Event", "Time", "Source"],
        ...(punches.data ?? []).map((r) => [
          r.employee
            ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
            : "",
          r.eventType,
          r.originalPunchedAt ?? r.punchedAtUtc ?? "",
          r.sourceSystem ?? "",
        ]),
      ]);
      return;
    }
    if (report === "applicants") {
      downloadCsv(`${title}.csv`, [
        ["Name", "Email", "Job", "Status"],
        ...(applicants.data ?? []).flatMap((c) =>
          (c.applications.length ? c.applications : [{ id: c.id, status: "—", job: { titleEn: "—" } }]).map(
            (a) => [c.fullNameEn, c.email ?? "", a.job.titleEn, a.status],
          ),
        ),
      ]);
    }
  }

  const selectedLabel = report ? findLabel(report, ar) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "التقارير" : "Reports"}
        description={
          ar
            ? "كتالوج تقارير الموارد البشرية الكامل — اختر تقريراً للعرض أو التصدير."
            : "Full HR reports catalog — select a report to view or export."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {report ? (
              <button type="button" className="dash-chip" onClick={exportCurrent}>
                {ar ? "تصدير CSV" : "Export CSV"}
              </button>
            ) : null}
            <Link href="/analytics" className="dash-chip">
              {ar ? "التحليلات" : "Analytics"}
            </Link>
          </div>
        }
      />

      {!report ? (
        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          {CATALOG.map((group) => (
            <section key={group.en} className="hr-card p-5">
              <h2 className="mb-3 text-[15px] font-semibold text-[#071D27]">
                {ar ? group.ar : group.en}
              </h2>
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setReport(item.id)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-start text-[13px] text-[var(--charcoal)] transition hover:bg-[var(--charcoal)]/06"
                    >
                      <FileText size={15} className="shrink-0 text-[var(--charcoal)]/80" />
                      <span className="underline-offset-2 hover:underline">
                        {ar ? item.ar : item.en}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="dash-chip" onClick={() => setReport(null)}>
              {ar ? "← كل التقارير" : "← All reports"}
            </button>
            <h2 className="text-[16px] font-semibold text-[#071D27]">{selectedLabel}</h2>
          </div>

          <div className="hr-card grid gap-3 p-4 md:grid-cols-3">
            {(report === "leave" || report === "contracts") && departments.length ? (
              <label className="text-sm">
                <span className="mb-1 block opacity-70">{ar ? "القسم" : "Department"}</span>
                <select
                  className="ios-field w-full"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
                  <option value="">{ar ? "الكل" : "All"}</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {ar ? d.nameAr ?? d.nameEn : d.nameEn}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="text-sm">
              <span className="mb-1 block opacity-70">{ar ? "من تاريخ" : "From"}</span>
              <input
                type="date"
                className="ios-field w-full"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block opacity-70">{ar ? "إلى تاريخ" : "To"}</span>
              <input
                type="date"
                className="ios-field w-full"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>

          {report === "leave" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={leave.loading}
              rows={filteredLeave}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا نتائج" : "No results"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "t",
                  header: ar ? "النوع" : "Type",
                  render: (r) =>
                    ar
                      ? r.leaveType?.nameAr ?? r.leaveType?.nameEn ?? "—"
                      : r.leaveType?.nameEn ?? "—",
                },
                {
                  key: "d",
                  header: ar ? "الفترة" : "Dates",
                  render: (r) =>
                    `${r.startDate.slice(0, 10)} → ${r.endDate.slice(0, 10)}`,
                },
                { key: "days", header: ar ? "الأيام" : "Days", render: (r) => r.days },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "leave-balance" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={balances.loading}
              rows={balances.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا أرصدة" : "No balances"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "t",
                  header: ar ? "النوع" : "Type",
                  render: (r) =>
                    ar
                      ? r.leaveType?.nameAr ?? r.leaveType?.nameEn ?? "—"
                      : r.leaveType?.nameEn ?? "—",
                },
                { key: "y", header: ar ? "السنة" : "Year", render: (r) => r.year },
                {
                  key: "ent",
                  header: ar ? "المستحق" : "Entitled",
                  render: (r) => r.entitled,
                },
                { key: "u", header: ar ? "المستخدم" : "Used", render: (r) => r.used },
                {
                  key: "rem",
                  header: ar ? "المتبقي" : "Remaining",
                  render: (r) => n(r.entitled) - n(r.used) - n(r.pending),
                },
              ]}
            />
          ) : null}

          {report === "additions-deductions" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={payroll.loading || (!payrollDetail && Boolean(payroll.data?.length))}
              rows={(payrollDetail?.items ?? []).map((item, idx) => ({
                ...item,
                _key: `${item.employee.employeeNumber ?? item.employee.firstNameEn}-${idx}`,
              }))}
              rowKey={(r) => r._key}
              emptyTitle={ar ? "لا بيانات رواتب" : "No payroll line items"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim(),
                },
                {
                  key: "b",
                  header: ar ? "أساسي" : "Basic",
                  render: (r) => String(r.basicSalary),
                },
                {
                  key: "h",
                  header: ar ? "سكن" : "Housing",
                  render: (r) => String(r.housingAllowance),
                },
                {
                  key: "t",
                  header: ar ? "مواصلات" : "Transport",
                  render: (r) => String(r.transportAllowance),
                },
                {
                  key: "o",
                  header: ar ? "إضافي" : "Overtime",
                  render: (r) => String(r.overtimePay),
                },
                {
                  key: "d",
                  header: ar ? "خصومات" : "Deductions",
                  render: (r) => String(r.deductions),
                },
                {
                  key: "n",
                  header: ar ? "الصافي" : "Net",
                  render: (r) => String(r.netPay),
                },
              ]}
            />
          ) : null}

          {report === "social-security" || report === "social-insurance" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={payroll.loading || (!payrollDetail && Boolean(payroll.data?.length))}
              rows={(payrollDetail?.items ?? []).map((item, idx) => ({
                ...item,
                _key: `gosi-${item.employee.employeeNumber ?? idx}`,
              }))}
              rowKey={(r) => r._key}
              emptyTitle={ar ? "لا بيانات تأمينات" : "No GOSI lines"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim(),
                },
                {
                  key: "ge",
                  header: ar ? "حصة الموظف" : "Employee GOSI",
                  render: (r) => String(r.gosiEmployee),
                },
                {
                  key: "gr",
                  header: ar ? "حصة صاحب العمل" : "Employer GOSI",
                  render: (r) => String(r.gosiEmployer),
                },
                {
                  key: "n",
                  header: ar ? "الصافي" : "Net",
                  render: (r) => String(r.netPay),
                },
              ]}
            />
          ) : null}

          {report === "eos" || report === "eos-entitlement" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={eos.loading}
              rows={eos.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا حالات إنهاء خدمة" : "No EOS cases"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
                },
                {
                  key: "d",
                  header: ar ? "آخر يوم" : "Last day",
                  render: (r) => r.lastWorkingDay.slice(0, 10),
                },
                {
                  key: "y",
                  header: ar ? "سنوات الخدمة" : "Years",
                  render: (r) => r.yearsOfService,
                },
                {
                  key: "eos",
                  header: ar ? "المستحق" : "EOS amount",
                  render: (r) => String(r.eosAmount),
                },
                {
                  key: "net",
                  header: ar ? "صافي المستحق" : "Net payable",
                  render: (r) => String(r.netPayable),
                },
              ]}
            />
          ) : null}

          {report === "payrolls" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={payroll.loading}
              rows={payroll.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا دورات رواتب" : "No payroll runs"}
              columns={[
                {
                  key: "p",
                  header: ar ? "الفترة" : "Period",
                  render: (r) =>
                    r.period?.label ??
                    (r.period?.year && r.period?.month
                      ? `${r.period.year}-${String(r.period.month).padStart(2, "0")}`
                      : "—"),
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
                {
                  key: "c",
                  header: ar ? "أُنشئ" : "Created",
                  render: (r) => r.createdAt.slice(0, 10),
                },
              ]}
            />
          ) : null}

          {report === "payrolls-diff" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={payroll.loading || (!payrollDetail && Boolean(payroll.data?.length))}
              rows={payrollDiff}
              rowKey={(r) => r.id}
              emptyTitle={
                ar
                  ? "يلزم وجود دورتين رواتب على الأقل"
                  : "Need at least two payroll runs to compare"
              }
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) => r.employee,
                },
                {
                  key: "c",
                  header: ar ? "الصافي الحالي" : "Current net",
                  render: (r) => r.currentNet,
                },
                {
                  key: "p",
                  header: ar ? "الصافي السابق" : "Previous net",
                  render: (r) => (r.previousNet == null ? "—" : r.previousNet),
                },
                {
                  key: "d",
                  header: ar ? "الفرق" : "Difference",
                  render: (r) => (r.diff == null ? "—" : r.diff),
                },
              ]}
            />
          ) : null}

          {report === "loans" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={requests.loading}
              rows={loanRows}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا سلف" : "No loans / advances"}
              columns={[
                {
                  key: "n",
                  header: ar ? "الرقم" : "Number",
                  render: (r) => r.requestNumber,
                },
                {
                  key: "s",
                  header: ar ? "الخدمة" : "Service",
                  render: (r) => r.definition?.nameEn ?? r.serviceCode ?? "—",
                },
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "expenses" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={expenses.loading}
              rows={expenses.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا مصروفات" : "No expenses"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
                },
                { key: "t", header: ar ? "البند" : "Title", render: (r) => r.title },
                {
                  key: "a",
                  header: ar ? "المبلغ" : "Amount",
                  render: (r) => `${r.amount} ${r.currency}`,
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "attendance" || report === "attendance-deductions" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={attendance.loading}
              rows={
                report === "attendance-deductions"
                  ? attendanceDeductions
                  : filteredAttendance
              }
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا نتائج" : "No results"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
                      : "—",
                },
                {
                  key: "d",
                  header: ar ? "التاريخ" : "Date",
                  render: (r) => r.workDate.slice(0, 10),
                },
                {
                  key: "in",
                  header: ar ? "الحضور" : "In",
                  render: (r) =>
                    r.checkInAt
                      ? new Date(r.checkInAt).toLocaleTimeString(ar ? "ar-SA" : "en-SA", {
                          hour12: false,
                        })
                      : "—",
                },
                {
                  key: "out",
                  header: ar ? "الانصراف" : "Out",
                  render: (r) =>
                    r.checkOutAt
                      ? new Date(r.checkOutAt).toLocaleTimeString(ar ? "ar-SA" : "en-SA", {
                          hour12: false,
                        })
                      : "—",
                },
                {
                  key: "late",
                  header: ar ? "تأخير (د)" : "Late (min)",
                  render: (r) => r.lateMinutes ?? 0,
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "attendance-summary" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={attendance.loading}
              rows={attendanceSummary}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا ملخص" : "No summary"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) => r.employee,
                },
                {
                  key: "p",
                  header: ar ? "حضور" : "Present",
                  render: (r) => r.present,
                },
                {
                  key: "a",
                  header: ar ? "غياب" : "Absent",
                  render: (r) => r.absent,
                },
                { key: "l", header: ar ? "تأخير" : "Late", render: (r) => r.late },
                {
                  key: "lv",
                  header: ar ? "إجازة" : "Leave",
                  render: (r) => r.leave,
                },
              ]}
            />
          ) : null}

          {report === "overtime" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={overtime.loading}
              rows={overtime.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا عمل إضافي" : "No overtime"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "d",
                  header: ar ? "التاريخ" : "Date",
                  render: (r) => r.workDate.slice(0, 10),
                },
                { key: "h", header: ar ? "الساعات" : "Hours", render: (r) => r.hours },
                {
                  key: "r",
                  header: ar ? "السبب" : "Reason",
                  render: (r) => r.reason ?? "—",
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "work-hours" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={attendance.loading || employees.loading}
              rows={workHours}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا ساعات" : "No work hours"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) => r.employee,
                },
                {
                  key: "c",
                  header: ar ? "مركز التكلفة" : "Cost center",
                  render: (r) => r.costCenter,
                },
                { key: "d", header: ar ? "التاريخ" : "Date", render: (r) => r.date },
                { key: "h", header: ar ? "الساعات" : "Hours", render: (r) => r.hours },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "expired-iqamas" || report === "expired-documents" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={compliance.loading}
              rows={report === "expired-iqamas" ? expiredIqamas : compliance.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا مستندات" : "No documents"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "t",
                  header: ar ? "النوع" : "Type",
                  render: (r) => r.docType,
                },
                {
                  key: "n",
                  header: ar ? "الرقم" : "Document #",
                  render: (r) => r.documentNo ?? "—",
                },
                {
                  key: "x",
                  header: ar ? "الانتهاء" : "Expires",
                  render: (r) => r.expiresAt?.slice(0, 10) ?? "—",
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "contracts" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={employees.loading}
              rows={(employees.data ?? []).filter((e) =>
                departmentId ? e.department?.id === departmentId : true,
              )}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا موظفين" : "No employees"}
              columns={[
                {
                  key: "n",
                  header: ar ? "الرقم" : "#",
                  render: (r) => r.employeeNumber,
                },
                {
                  key: "name",
                  header: ar ? "الاسم" : "Name",
                  render: (r) => `${r.firstNameEn} ${r.lastNameEn}`,
                },
                {
                  key: "c",
                  header: ar ? "نوع العقد" : "Contract",
                  render: (r) => r.contractType ?? "—",
                },
                {
                  key: "h",
                  header: ar ? "التعيين" : "Hired",
                  render: (r) => r.hireDate?.slice(0, 10) ?? "—",
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "evaluations" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={performance.loading}
              rows={performance.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا تقييمات" : "No evaluations"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
                      : "—",
                },
                { key: "t", header: ar ? "الهدف" : "Goal", render: (r) => r.title },
                { key: "c", header: ar ? "الدورة" : "Cycle", render: (r) => r.cycle },
                {
                  key: "p",
                  header: ar ? "التقدم" : "Progress",
                  render: (r) => `${r.progress}%`,
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "requests" || report === "purchase" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={requests.loading}
              rows={report === "purchase" ? purchaseRows : requests.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا طلبات" : "No requests"}
              columns={[
                {
                  key: "n",
                  header: ar ? "الرقم" : "Number",
                  render: (r) => r.requestNumber,
                },
                {
                  key: "s",
                  header: ar ? "الخدمة" : "Service",
                  render: (r) =>
                    ar
                      ? r.definition?.nameAr ?? r.definition?.nameEn ?? r.serviceCode ?? "—"
                      : r.definition?.nameEn ?? r.serviceCode ?? "—",
                },
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
                {
                  key: "c",
                  header: ar ? "التاريخ" : "Created",
                  render: (r) => r.createdAt.slice(0, 10),
                },
              ]}
            />
          ) : null}

          {report === "custodies" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={assets.loading}
              rows={assets.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا عهد" : "No custodies"}
              columns={[
                {
                  key: "tag",
                  header: ar ? "الرمز" : "Tag",
                  render: (r) => r.assetTag,
                },
                { key: "n", header: ar ? "الاسم" : "Name", render: (r) => r.name },
                {
                  key: "c",
                  header: ar ? "الفئة" : "Category",
                  render: (r) => r.category,
                },
                {
                  key: "a",
                  header: ar ? "المُعهَد إليه" : "Assigned",
                  render: (r) =>
                    r.assignments?.[0]
                      ? `${r.assignments[0].employee.firstNameEn} ${r.assignments[0].employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}

          {report === "activity" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={punches.loading}
              rows={punches.data ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا نشاط" : "No activity"}
              columns={[
                {
                  key: "e",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber ?? ""} ${r.employee.firstNameEn} ${r.employee.lastNameEn}`.trim()
                      : "—",
                },
                {
                  key: "t",
                  header: ar ? "الحدث" : "Event",
                  render: (r) => <StatusBadge status={r.eventType} />,
                },
                {
                  key: "time",
                  header: ar ? "الوقت" : "Time",
                  render: (r) =>
                    (r.originalPunchedAt ?? r.punchedAtUtc ?? "").replace("T", " ").slice(0, 19) ||
                    "—",
                },
                {
                  key: "s",
                  header: ar ? "المصدر" : "Source",
                  render: (r) => r.sourceSystem ?? "—",
                },
              ]}
            />
          ) : null}

          {report === "applicants" ? (
            <EntityDataTable
              title={selectedLabel ?? ""}
              loading={applicants.loading}
              rows={(applicants.data ?? []).flatMap((c) =>
                (c.applications.length
                  ? c.applications
                  : [{ id: c.id, status: "NONE", job: { titleEn: "—" } }]
                ).map((a) => ({
                  id: a.id,
                  name: c.fullNameEn,
                  email: c.email ?? "—",
                  job: a.job.titleEn,
                  status: a.status,
                })),
              )}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا متقدمين" : "No applicants"}
              columns={[
                { key: "n", header: ar ? "الاسم" : "Name", render: (r) => r.name },
                { key: "e", header: ar ? "البريد" : "Email", render: (r) => r.email },
                { key: "j", header: ar ? "الوظيفة" : "Job", render: (r) => r.job },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
