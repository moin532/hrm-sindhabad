export type DecisionTypeCode =
  | "TERMINATE"
  | "SUSPEND_SALARY"
  | "CHANGE_SALARY"
  | "PROMOTION"
  | "ABSENT_LATE_DEDUCTION"
  | "TRANSFER";

export type DecisionConfig = {
  code: DecisionTypeCode;
  slug: string;
  listTitleEn: string;
  listTitleAr: string;
  addLabelEn: string;
  addLabelAr: string;
  descriptionEn: string;
  descriptionAr: string;
};

export const DECISION_CONFIGS: DecisionConfig[] = [
  {
    code: "TERMINATE",
    slug: "terminate",
    listTitleEn: "Terminated employees",
    listTitleAr: "الموظفون المنتهية خدمتهم",
    addLabelEn: "+ Terminate Employee",
    addLabelAr: "+ إنهاء خدمة موظف",
    descriptionEn: "End employment with last working day and end-of-service estimate.",
    descriptionAr: "إنهاء الخدمة مع آخر يوم عمل ومكافأة نهاية الخدمة.",
  },
  {
    code: "SUSPEND_SALARY",
    slug: "suspend-salary",
    listTitleEn: "Suspended salaries",
    listTitleAr: "رواتب موقوفة",
    addLabelEn: "+ Suspend salary",
    addLabelAr: "+ إيقاف راتب",
    descriptionEn: "Temporarily suspend employee salary payments.",
    descriptionAr: "إيقاف صرف راتب الموظف مؤقتاً.",
  },
  {
    code: "CHANGE_SALARY",
    slug: "change-salary",
    listTitleEn: "Change Salary",
    listTitleAr: "تغيير الراتب",
    addLabelEn: "+ Change Salary",
    addLabelAr: "+ تغيير راتب",
    descriptionEn: "Adjust basic salary and allowances with review of current package.",
    descriptionAr: "تعديل الراتب الأساسي والبدلات مع مراجعة الراتب الحالي.",
  },
  {
    code: "PROMOTION",
    slug: "promotion",
    listTitleEn: "Promotion decisions",
    listTitleAr: "قرارات الترقية",
    addLabelEn: "+ Promotion",
    addLabelAr: "+ ترقية",
    descriptionEn: "Promote with new title, grade, and compensation.",
    descriptionAr: "ترقية مع مسمى ودرجة وتعويض جديد.",
  },
  {
    code: "ABSENT_LATE_DEDUCTION",
    slug: "absent-late",
    listTitleEn: "Absent / Late deductions",
    listTitleAr: "خصومات غياب / تأخير",
    addLabelEn: "+ Deduction decision",
    addLabelAr: "+ قرار خصم",
    descriptionEn: "Attendance penalty with late duration and justifications.",
    descriptionAr: "خصم حضور مع مدة التأخير والمبررات.",
  },
  {
    code: "TRANSFER",
    slug: "transfer",
    listTitleEn: "Transfer decisions",
    listTitleAr: "قرارات النقل",
    addLabelEn: "+ Transfer Employee",
    addLabelAr: "+ نقل موظف",
    descriptionEn: "Transfer department, branch, manager, or position.",
    descriptionAr: "نقل القسم أو الفرع أو المدير أو المنصب.",
  },
];

export function configByCode(code: string) {
  return DECISION_CONFIGS.find((c) => c.code === code);
}

export function configBySlug(slug: string) {
  return DECISION_CONFIGS.find((c) => c.slug === slug);
}

export function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtLongDate(iso?: string | null, ar = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ar ? "ar-SA" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function initials(first?: string | null, last?: string | null) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "EE";
}

export const fieldClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

export type DecisionRow = {
  id: string;
  decisionType: string;
  titleEn: string;
  status: string;
  reason?: string | null;
  effectiveDate?: string | null;
  amount?: string | number | null;
  updatedAt: string;
  createdAt?: string;
  details?: Record<string, unknown> | null;
  employee?: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
    hireDate?: string | null;
    photoUrl?: string | null;
    basicSalary?: string | number | null;
    housingAllowance?: string | number | null;
    transportAllowance?: string | number | null;
    department?: { nameEn: string } | null;
  } | null;
  createdBy?: { id: string; name: string } | null;
  yearsOfService?: {
    years: number;
    months: number;
    days: number;
    label: string;
  } | null;
  endOfServiceReward?: number | null;
};
