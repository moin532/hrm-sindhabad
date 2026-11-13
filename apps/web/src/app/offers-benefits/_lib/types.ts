export type BenefitPlan = {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  category: string;
  employeeCost: string | number;
  employerCost: string | number;
  payrollDeduct?: boolean;
  isActive: boolean;
  _count?: { enrollments: number };
};

export type BenefitEnrollment = {
  id: string;
  status: string;
  effectiveFrom?: string;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn?: string;
  } | null;
  plan?: { id?: string; code: string; nameEn: string } | null;
};

export type EmployeeOption = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

export const BENEFIT_CATEGORIES = [
  "MEDICAL",
  "INSURANCE",
  "ALLOWANCE",
  "LIFE",
  "OTHER",
] as const;

export function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const fieldClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";
