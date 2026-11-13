export type PayrollSummary = {
  employeeCount: number;
  basicSalary: number;
  allowances: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  overtimePay: number;
  adjustments: number;
  grossPay: number;
  deductions: number;
  absentDeduction?: number;
  lateDeduction?: number;
  unpaidDeduction?: number;
  absentDays?: number;
  gosiEmployee: number;
  gosiEmployer: number;
  totalAdditions: number;
  totalDeductions: number;
  netPay: number;
};

export type PayrollRunListItem = {
  id: string;
  status: string;
  runType: string;
  notes?: string | null;
  createdAt: string;
  approvedAt?: string | null;
  lockedAt?: string | null;
  issueDate?: string | null;
  period?: {
    id: string;
    year: number;
    month: number;
    label: string;
    status: string;
  } | null;
  company?: {
    code: string;
    nameEn: string;
    nameAr?: string | null;
  } | null;
  summary?: PayrollSummary;
  _count?: { items: number; payslips: number };
};

export function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function monthTitle(year?: number, month?: number, ar = false) {
  if (!year || !month) return ar ? "مسير رواتب" : "Payroll";
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString(ar ? "ar-SA" : "en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function periodCode(year?: number, month?: number) {
  if (!year || !month) return "—";
  return `${String(month).padStart(2, "0")}-${year}`;
}

export function fmtShortDate(iso?: string | null, ar = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ar ? "ar-SA" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function runTypeLabel(runType?: string, ar = false) {
  const t = (runType || "REGULAR").toUpperCase();
  if (t === "REGULAR") return ar ? "مسير عام" : "General Payroll";
  if (t === "OFF_CYCLE") return ar ? "خارج الدورة" : "Off-cycle";
  if (t === "BONUS") return ar ? "مكافآت" : "Bonus";
  if (t === "ADJUSTMENT") return ar ? "تسوية" : "Adjustment";
  if (t === "FINAL_SETTLEMENT") return ar ? "تسوية نهائية" : "Final settlement";
  return t.replaceAll("_", " ");
}

/** Map internal status → Malachite-style badge */
export function statusBadge(status?: string) {
  const s = (status || "").toUpperCase();
  if (s === "LOCKED" || s === "EXPORTED" || s === "CLOSED") {
    return { label: "Issued", className: "status-chip status-chip--success" };
  }
  if (s === "APPROVED") {
    return { label: "Approved", className: "status-chip status-chip--info" };
  }
  if (s === "CALCULATED" || s === "IN_REVIEW") {
    return { label: "Pending", className: "bg-[var(--semantic-info-bg)] text-[var(--semantic-info-fg)]" };
  }
  if (s === "CANCELLED") {
    return { label: "Cancelled", className: "bg-pink-100 text-pink-700" };
  }
  return { label: s || "Draft", className: "bg-amber-100 text-amber-800" };
}
