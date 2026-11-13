"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { ImageUploadField } from "@/components/media/ImageUploadField";
import { apiGet, apiPost, apiSwitchCompany } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useToastStore } from "@/stores/toast-store";

type CompanyOption = {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
};

type DeptOption = { id: string; nameEn: string; code?: string };
type PositionOption = { id: string; code: string; titleEn: string };
type RoleOption = { id: string; code: string; nameEn: string; nameAr?: string | null };

const STEPS = [
  { id: "basic", labelEn: "Basic Information", labelAr: "المعلومات الأساسية" },
  { id: "job", labelEn: "Job", labelAr: "الوظيفة" },
  { id: "contract", labelEn: "Contract", labelAr: "العقد" },
  { id: "salary", labelEn: "Salary Information", labelAr: "الراتب" },
  { id: "bank", labelEn: "Bank Account", labelAr: "الحساب البنكي" },
  { id: "contact", labelEn: "Contact", labelAr: "التواصل" },
  { id: "address", labelEn: "National Address Information", labelAr: "العنوان الوطني" },
  { id: "review", labelEn: "Review Information", labelAr: "مراجعة البيانات" },
] as const;

const inputClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

function fmtDate(iso: string, ar: boolean) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(ar ? "ar-SA" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function money(n: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function addDays(iso: string, days: number) {
  if (!iso || !days) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function NewEmployeePage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const toastSuccess = useToastStore((s) => s.success);
  const ar = locale === "ar";
  const {
    accessToken,
    activeCompany,
    companies: sessionCompanies,
    can,
    patchCompany,
  } = useAuthStore();
  const canCreate = can("employees.create");

  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);

  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [departments, setDepartments] = useState<DeptOption[]>([]);
  const [positions, setPositions] = useState<PositionOption[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [roleId, setRoleId] = useState("");
  const [loginPassword, setLoginPassword] = useState("ChangeMe123!");

  const [companyId, setCompanyId] = useState(activeCompany?.id ?? "");
  const [form, setForm] = useState({
    photoUrl: "",
    firstNameEn: "",
    lastNameEn: "",
    firstNameAr: "",
    lastNameAr: "",
    nationality: "Saudi Arabia",
    workforceType: "SAUDI",
    dateOfBirth: "",
    gender: "Male",
    maritalStatus: "Single",
    nationalId: "",
    iqamaNumber: "",
    passportNumber: "",
    employeeNumber: "",
    jobTitleEn: "",
    positionId: "",
    departmentId: "",
    hireDate: "",
    contractType: "Basic Contract",
    contractStartDate: "",
    contractEndDate: "",
    probationDays: "30",
    basicSalary: "",
    housingEnabled: "no",
    housingAllowance: "",
    transportAllowance: "",
    otherAllowances: "",
    bankName: "",
    iban: "",
    bankAccountNumber: "",
    paymentMethod: "BANK_TRANSFER",
    email: "",
    phone: "",
    personalEmail: "",
    emergencyName: "",
    emergencyRelation: "",
    emergencyPhone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    region: "",
    postalCode: "",
    country: "Saudi Arabia",
  });

  const update = useCallback((key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const housingAmount = useMemo(() => {
    if (form.housingEnabled !== "yes") return 0;
    return Number(form.housingAllowance) || 0;
  }, [form.housingEnabled, form.housingAllowance]);

  const packagePay = useMemo(() => {
    const n = (v: string) => Number(v) || 0;
    return (
      n(form.basicSalary) +
      housingAmount +
      n(form.transportAllowance) +
      n(form.otherAllowances)
    );
  }, [
    form.basicSalary,
    housingAmount,
    form.transportAllowance,
    form.otherAllowances,
  ]);

  const selectedCompany =
    companies.find((c) => c.id === companyId) ||
    sessionCompanies.find((c) => c.id === companyId) ||
    activeCompany;

  const selectedDept = departments.find((d) => d.id === form.departmentId);

  const probationEnd = useMemo(() => {
    const start = form.contractStartDate || form.hireDate;
    return addDays(start, Number(form.probationDays) || 0);
  }, [form.contractStartDate, form.hireDate, form.probationDays]);

  /** Load company master — membership companies + any newly created ones the user can see. */
  const loadCompanies = useCallback(async () => {
    if (!accessToken) return;
    const fromSession = (sessionCompanies ?? []).map((c) => ({
      id: c.id,
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr ?? null,
    }));
    try {
      const rows = await apiGet<CompanyOption[]>(
        "/companies",
        accessToken,
        activeCompany?.id,
      );
      const map = new Map<string, CompanyOption>();
      for (const c of [...fromSession, ...rows]) map.set(c.id, c);
      const list = Array.from(map.values()).sort((a, b) =>
        a.nameEn.localeCompare(b.nameEn),
      );
      setCompanies(list);
      setCompanyId((prev) => prev || activeCompany?.id || list[0]?.id || "");
    } catch {
      setCompanies(fromSession);
      setCompanyId((prev) => prev || activeCompany?.id || "");
    }
  }, [accessToken, activeCompany?.id, sessionCompanies]);

  const loadOrgForCompany = useCallback(
    async (cid: string) => {
      if (!accessToken || !cid) return;
      try {
        const structure = await apiGet<{
          departments?: DeptOption[];
          positions?: PositionOption[];
        }>("/organization/structure", accessToken, cid);
        setDepartments(structure.departments ?? []);
        setPositions(structure.positions ?? []);
      } catch {
        try {
          const [deps, pos] = await Promise.all([
            apiGet<DeptOption[]>("/organization/departments", accessToken, cid),
            apiGet<PositionOption[]>(
              "/organization/positions",
              accessToken,
              cid,
            ),
          ]);
          setDepartments(deps);
          setPositions(pos);
        } catch {
          setDepartments([]);
          setPositions([]);
        }
      }
      try {
        const rows = await apiGet<RoleOption[]>(
          "/settings/roles",
          accessToken,
          cid,
        );
        setRoles(rows);
        setRoleId((prev) => {
          if (prev) return prev;
          return rows.find((r) => r.code === "EMPLOYEE")?.id ?? "";
        });
      } catch {
        setRoles([]);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    if (!accessToken || !canCreate) return;
    void loadCompanies();
  }, [accessToken, canCreate, loadCompanies]);

  useEffect(() => {
    if (!accessToken || !companyId || !canCreate) return;
    void loadOrgForCompany(companyId);
  }, [accessToken, companyId, canCreate, loadOrgForCompany]);

  useEffect(() => {
    if (!accessToken || !companyId || !canCreate) return;
    let cancelled = false;
    void (async () => {
      try {
        const emps = await apiGet<Array<{ employeeNumber: string }>>(
          "/employees?status=ACTIVE",
          accessToken,
          companyId,
        );
        if (cancelled) return;
        setForm((prev) => {
          if (prev.employeeNumber) return prev;
          const nums = emps
            .map((e) => parseInt(e.employeeNumber.replace(/\D/g, ""), 10))
            .filter((n) => Number.isFinite(n));
          const next = (nums.length ? Math.max(...nums) : 0) + 1;
          return { ...prev, employeeNumber: String(next).padStart(5, "0") };
        });
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken, companyId, canCreate]);

  async function onCompanyChange(nextId: string) {
    if (!accessToken || !nextId) return;
    setCompanyId(nextId);
    setForm((f) => ({
      ...f,
      departmentId: "",
      positionId: "",
      employeeNumber: "",
    }));
    if (nextId === activeCompany?.id) return;
    setSwitching(true);
    try {
      const result = await apiSwitchCompany(accessToken, nextId);
      patchCompany(result);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to switch company — pick a company you belong to",
      );
    } finally {
      setSwitching(false);
    }
  }

  function validateStep(idx: number): string | null {
    if (idx === 0) {
      if (!form.firstNameEn.trim() || !form.lastNameEn.trim()) {
        return ar ? "الاسم مطلوب" : "First and last name are required";
      }
    }
    if (idx === 1) {
      if (!companyId) return ar ? "اختر الشركة" : "Choose a company";
      if (!form.employeeNumber.trim()) {
        return ar ? "رقم الموظف مطلوب" : "Employee number is required";
      }
    }
    if (idx === 5 && roleId && !form.email.trim()) {
      return ar
        ? "البريد مطلوب عند تعيين دور دخول"
        : "Work email is required when assigning a login role";
    }
    return null;
  }

  function goNext() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function goPrev() {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  }

  async function onSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (!accessToken || !companyId) return;
    if (!canCreate) {
      setError("Missing employees.create permission");
      return;
    }
    for (let i = 0; i < STEPS.length - 1; i++) {
      const err = validateStep(i);
      if (err) {
        setError(err);
        setStep(i);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const n = (v: string) => (v.trim() ? Number(v) : undefined);
      const created = await apiPost<{ id: string }>(
        "/employees",
        accessToken,
        {
          employeeNumber: form.employeeNumber,
          firstNameEn: form.firstNameEn,
          lastNameEn: form.lastNameEn,
          firstNameAr: form.firstNameAr || undefined,
          lastNameAr: form.lastNameAr || undefined,
          email: form.email || undefined,
          personalEmail: form.personalEmail || undefined,
          phone: form.phone || undefined,
          photoUrl: form.photoUrl || undefined,
          nationality: form.nationality || undefined,
          workforceType: form.workforceType,
          nationalId: form.nationalId || undefined,
          iqamaNumber: form.iqamaNumber || undefined,
          passportNumber: form.passportNumber || undefined,
          gender: form.gender || undefined,
          maritalStatus: form.maritalStatus || undefined,
          dateOfBirth: form.dateOfBirth || undefined,
          hireDate: form.hireDate || undefined,
          contractType: form.contractType || undefined,
          contractStartDate: form.contractStartDate || undefined,
          contractEndDate: form.contractEndDate || undefined,
          probationStartDate:
            form.contractStartDate || form.hireDate || undefined,
          probationEndDate: probationEnd || undefined,
          jobTitleEn: form.jobTitleEn || undefined,
          positionId: form.positionId || undefined,
          departmentId: form.departmentId || undefined,
          basicSalary: n(form.basicSalary),
          housingAllowance:
            form.housingEnabled === "yes" ? n(form.housingAllowance) ?? 0 : 0,
          transportAllowance: n(form.transportAllowance),
          otherAllowances: n(form.otherAllowances),
          bankName: form.bankName || undefined,
          iban: form.iban || undefined,
          bankAccountNumber: form.bankAccountNumber || undefined,
          paymentMethod: form.paymentMethod || undefined,
          addressLine1: form.addressLine1 || undefined,
          addressLine2: form.addressLine2 || undefined,
          city: form.city || undefined,
          region: form.region || undefined,
          postalCode: form.postalCode || undefined,
          country: form.country || undefined,
          status: "ACTIVE",
          ...(roleId
            ? {
                roleId,
                loginPassword: loginPassword.trim() || "ChangeMe123!",
              }
            : {}),
          emergencyContacts:
            form.emergencyName && form.emergencyPhone
              ? [
                  {
                    name: form.emergencyName,
                    relation: form.emergencyRelation || "Emergency",
                    phone: form.emergencyPhone,
                    isPrimary: true,
                  },
                ]
              : undefined,
        },
        companyId,
      );
      toastSuccess(
        locale === "ar" ? "تمت إضافة الموظف بنجاح" : "Employee added successfully",
        locale === "ar"
          ? `${form.firstNameEn} ${form.lastNameEn}`.trim()
          : `${form.firstNameEn} ${form.lastNameEn}`.trim() || form.employeeNumber,
      );
      router.push(`/employees/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setLoading(false);
    }
  }

  if (!canCreate) {
    return (
      <div className="hr-card p-6 text-[13px] text-[var(--semantic-danger-fg)]">
        You do not have permission to create employees (`employees.create`).
      </div>
    );
  }

  const current = STEPS[step];
  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "موظف جديد" : "New employee"}
        description={
          ar
            ? "معالج إضافة موظف — اختر الشركة من سجل الشركات."
            : "Add-employee wizard — company is chosen from the company master."
        }
      />

      {/* Mobile step strip */}
      <div className="hr-card overflow-x-auto p-3 lg:hidden">
        <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-taupe)]">
          <span>
            {ar ? "الخطوة" : "Step"} {step + 1}/{STEPS.length}
          </span>
          <span>{progressPct}%</span>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-[#071D27]/08">
          <div
            className="h-full rounded-full bg-[#071D27] transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex min-w-max gap-2">
          {STEPS.map((s, i) => {
            const active = i === step;
            const done = i < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (i <= step) setStep(i);
                }}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                  active
                    ? "bg-[#071D27] text-white"
                    : done
                      ? "bg-[#071D27]/15 text-[#1a73e8]"
                      : "bg-[#071D27]/06 text-[var(--text-muted)]"
                }`}
              >
                {i + 1}. {ar ? s.labelAr : s.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Desktop sidebar — vertical progress rail */}
        <aside className="hidden lg:block">
          <div className="hr-card sticky top-24 overflow-hidden">
            <div className="border-b border-[#071D27]/06 bg-gradient-to-br from-[#1a73e8]/[0.08] to-transparent px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {ar ? "التقدم" : "Progress"}
              </p>
              <p className="mt-1 text-[15px] font-semibold text-[#071D27]">
                {ar ? current.labelAr : current.labelEn}
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#071D27]/08">
                  <div
                    className="h-full rounded-full bg-[#071D27] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="text-[12px] font-semibold tabular-nums text-[#1a73e8]">
                  {progressPct}%
                </span>
              </div>
            </div>

            <nav className="relative px-3 py-4" aria-label="Wizard steps">
              <ol className="relative space-y-0">
                {STEPS.map((s, i) => {
                  const active = i === step;
                  const done = i < step;
                  const isLast = i === STEPS.length - 1;
                  return (
                    <li key={s.id} className="relative">
                      {!isLast ? (
                        <span
                          aria-hidden
                          className={`absolute start-[1.35rem] top-9 h-[calc(100%-0.5rem)] w-px ${
                            done ? "bg-[#071D27]" : "bg-[#071D27]/12"
                          }`}
                        />
                      ) : null}
                      <button
                        type="button"
                        disabled={i > step}
                        onClick={() => {
                          if (i <= step) setStep(i);
                        }}
                        className={`relative z-[1] flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-start transition ${
                          active
                            ? "bg-[#071D27]/10 shadow-[inset_3px_0_0_0_#1a73e8]"
                            : done
                              ? "hover:bg-[#071D27]/[0.03]"
                              : "opacity-55"
                        } ${i > step ? "cursor-not-allowed" : "cursor-pointer"}`}
                      >
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-4 ring-white ${
                            active
                              ? "bg-[#071D27] text-white"
                              : done
                                ? "bg-[#071D27] text-white"
                                : "bg-white text-[var(--text-muted)] ring-[#071D27]/08 border border-[#071D27]/12"
                          }`}
                        >
                          {done && !active ? (
                            <svg
                              viewBox="0 0 20 20"
                              className="h-3.5 w-3.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                            >
                              <path
                                d="M5 10.5l3.2 3.2L15 6.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : (
                            i + 1
                          )}
                        </span>
                        <span className="min-w-0 flex-1 pt-0.5">
                          <span
                            className={`block text-[13px] leading-snug ${
                              active
                                ? "font-semibold text-[#1a73e8]"
                                : done
                                  ? "font-medium text-[#071D27]"
                                  : "font-medium text-[var(--text-taupe)]"
                            }`}
                          >
                            {ar ? s.labelAr : s.labelEn}
                          </span>
                          {active ? (
                            <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1a73e8]/80">
                              {ar ? "الخطوة الحالية" : "Current step"}
                            </span>
                          ) : done ? (
                            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.12em] text-[#071D27]/35">
                              {ar ? "مكتمل" : "Completed"}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </aside>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step === STEPS.length - 1) void onSubmit();
            else goNext();
          }}
          className="hr-card space-y-5 p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#071D27]/06 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#071D27]/4">
                {ar ? "الخطوة" : "Step"} {step + 1} {ar ? "من" : "of"}{" "}
                {STEPS.length}
              </p>
              <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-[#071D27]">
                {ar ? current.labelAr : current.labelEn}
              </h2>
            </div>
          </div>

          {current.id === "basic" ? (
            <div className="page-stack">
              <ImageUploadField
                purpose="AVATAR"
                ownerType="EMPLOYEE"
                label={ar ? "صورة الموظف" : "Employee photo"}
                value={form.photoUrl}
                onChange={(url) => update("photoUrl", url)}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={ar ? "الاسم الأول *" : "First name *"}
                  value={form.firstNameEn}
                  onChange={(v) => update("firstNameEn", v)}
                  required
                />
                <Field
                  label={ar ? "اسم العائلة *" : "Last name *"}
                  value={form.lastNameEn}
                  onChange={(v) => update("lastNameEn", v)}
                  required
                />
                <Field
                  label={ar ? "الاسم الأول (عربي)" : "First name (AR)"}
                  value={form.firstNameAr}
                  onChange={(v) => update("firstNameAr", v)}
                />
                <Field
                  label={ar ? "اسم العائلة (عربي)" : "Last name (AR)"}
                  value={form.lastNameAr}
                  onChange={(v) => update("lastNameAr", v)}
                />
                <label className="block text-[12px]">
                  <span className="label-caps mb-1 block">
                    {ar ? "سعودي / وافد" : "Saudi / Expat"}
                  </span>
                  <select
                    className={inputClass}
                    value={form.workforceType}
                    onChange={(e) => {
                      update("workforceType", e.target.value);
                      if (e.target.value === "SAUDI") {
                        update("nationality", "Saudi Arabia");
                      }
                    }}
                  >
                    <option value="SAUDI">Saudi</option>
                    <option value="EXPAT">Expat</option>
                  </select>
                </label>
                <Field
                  label={ar ? "الجنسية" : "Nationality"}
                  value={form.nationality}
                  onChange={(v) => update("nationality", v)}
                />
                <Field
                  label={ar ? "تاريخ الميلاد" : "Birthdate"}
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(v) => update("dateOfBirth", v)}
                />
                <label className="block text-[12px]">
                  <span className="label-caps mb-1 block">
                    {ar ? "الجنس" : "Gender"}
                  </span>
                  <select
                    className={inputClass}
                    value={form.gender}
                    onChange={(e) => update("gender", e.target.value)}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </label>
                <label className="block text-[12px]">
                  <span className="label-caps mb-1 block">
                    {ar ? "الحالة الاجتماعية" : "Marital Status"}
                  </span>
                  <select
                    className={inputClass}
                    value={form.maritalStatus}
                    onChange={(e) => update("maritalStatus", e.target.value)}
                  >
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Divorced">Divorced</option>
                    <option value="Widowed">Widowed</option>
                  </select>
                </label>
                <Field
                  label="National ID"
                  value={form.nationalId}
                  onChange={(v) => update("nationalId", v)}
                />
                <Field
                  label="Iqama number"
                  value={form.iqamaNumber}
                  onChange={(v) => update("iqamaNumber", v)}
                />
                <Field
                  label="Passport number"
                  value={form.passportNumber}
                  onChange={(v) => update("passportNumber", v)}
                />
              </div>
            </div>
          ) : null}

          {current.id === "job" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[12px] sm:col-span-2">
                <span className="label-caps mb-1 block">
                  {ar ? "الشركة *" : "Company Name *"}
                </span>
                <select
                  className={inputClass}
                  value={companyId}
                  disabled={switching}
                  onChange={(e) => void onCompanyChange(e.target.value)}
                >
                  <option value="">
                    {ar ? "اختر من سجل الشركات" : "Choose from company master"}
                  </option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn}
                      {c.code ? ` (${c.code})` : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {ar
                    ? "القائمة من سجل الشركات — أي شركة تُضاف غداً تظهر هنا تلقائياً."
                    : "Loaded from company master — new companies appear here automatically."}
                </p>
              </label>
              <Field
                label={ar ? "رقم الموظف *" : "Employee Number *"}
                value={form.employeeNumber}
                onChange={(v) => update("employeeNumber", v)}
                required
              />
              <label className="block text-[12px]">
                <span className="label-caps mb-1 block">
                  {ar ? "المنصب" : "Job position"}
                </span>
                <select
                  className={inputClass}
                  value={form.positionId}
                  onChange={(e) => {
                    const positionId = e.target.value;
                    const pos = positions.find((p) => p.id === positionId);
                    setForm((prev) => ({
                      ...prev,
                      positionId,
                      jobTitleEn: pos?.titleEn || prev.jobTitleEn,
                    }));
                  }}
                >
                  <option value="">
                    {ar ? "اختر المنصب" : "Select position"}
                  </option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.titleEn}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label={ar ? "المسمى الوظيفي" : "Job Title"}
                value={form.jobTitleEn}
                onChange={(v) => update("jobTitleEn", v)}
              />
              <label className="block text-[12px]">
                <span className="label-caps mb-1 block">
                  {ar ? "القسم / الإدارة" : "Department / Section"}
                </span>
                <select
                  className={inputClass}
                  value={form.departmentId}
                  onChange={(e) => update("departmentId", e.target.value)}
                >
                  <option value="">
                    {ar ? "اختر القسم" : "Select department"}
                  </option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameEn}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label={ar ? "تاريخ الالتحاق" : "Joined Date"}
                type="date"
                value={form.hireDate}
                onChange={(v) => update("hireDate", v)}
              />
            </div>
          ) : null}

          {current.id === "contract" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={ar ? "العقد" : "Contract"}
                value={form.contractType}
                onChange={(v) => update("contractType", v)}
              />
              <Field
                label={ar ? "تاريخ بداية العقد" : "Contract Start Date"}
                type="date"
                value={form.contractStartDate}
                onChange={(v) => update("contractStartDate", v)}
              />
              <Field
                label={ar ? "مدة العقد (تاريخ النهاية)" : "Contract Duration (end)"}
                type="date"
                value={form.contractEndDate}
                onChange={(v) => update("contractEndDate", v)}
              />
              <Field
                label={ar ? "فترة التجربة (أيام)" : "Probation (Days)"}
                value={form.probationDays}
                onChange={(v) => update("probationDays", v)}
              />
              {probationEnd ? (
                <p className="sm:col-span-2 text-[12px] text-[var(--text-taupe)]">
                  {ar ? "نهاية التجربة" : "Probation ends"}:{" "}
                  {fmtDate(probationEnd, ar)}
                </p>
              ) : null}
            </div>
          ) : null}

          {current.id === "salary" ? (
            <div className="page-stack">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={ar ? "الراتب الأساسي" : "Basic Salary"}
                  value={form.basicSalary}
                  onChange={(v) => update("basicSalary", v)}
                />
                <label className="block text-[12px]">
                  <span className="label-caps mb-1 block">
                    {ar ? "بدل السكن" : "Housing Allowance"}
                  </span>
                  <select
                    className={inputClass}
                    value={form.housingEnabled}
                    onChange={(e) => {
                      const enabled = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        housingEnabled: enabled,
                        housingAllowance:
                          enabled === "yes" ? prev.housingAllowance : "",
                      }));
                    }}
                  >
                    <option value="no">{ar ? "لا" : "No"}</option>
                    <option value="yes">{ar ? "نعم" : "Yes"}</option>
                  </select>
                </label>
                {form.housingEnabled === "yes" ? (
                  <Field
                    label={
                      ar ? "مبلغ بدل السكن" : "Housing Allowance Amount"
                    }
                    value={form.housingAllowance}
                    onChange={(v) => update("housingAllowance", v)}
                  />
                ) : null}
                <Field
                  label={ar ? "بدل النقل" : "Transport Allowance"}
                  value={form.transportAllowance}
                  onChange={(v) => update("transportAllowance", v)}
                />
                <Field
                  label={ar ? "بدلات أخرى" : "Other Allowances"}
                  value={form.otherAllowances}
                  onChange={(v) => update("otherAllowances", v)}
                />
              </div>
              <div className="rounded-xl bg-[#071D27]/10 px-4 py-3">
                <p className="text-[12px] text-[var(--text-taupe)]">
                  {ar ? "صافي الراتب (الحزمة)" : "Net Salary (package)"}
                </p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums text-[#1a73e8]">
                  {money(packagePay)}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {ar
                    ? "خصم الغياب = الحزمة ÷ 30 × أيام الغياب"
                    : "Absent deduction = package ÷ 30 × absent days"}
                </p>
              </div>
            </div>
          ) : null}

          {current.id === "bank" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={ar ? "اسم البنك" : "Bank Name"}
                value={form.bankName}
                onChange={(v) => update("bankName", v)}
              />
              <Field
                label="IBAN"
                value={form.iban}
                onChange={(v) => update("iban", v)}
              />
              <Field
                label={ar ? "رقم الحساب" : "Account Number"}
                value={form.bankAccountNumber}
                onChange={(v) => update("bankAccountNumber", v)}
              />
              <label className="block text-[12px]">
                <span className="label-caps mb-1 block">
                  {ar ? "طريقة الدفع" : "Payment Method"}
                </span>
                <select
                  className={inputClass}
                  value={form.paymentMethod}
                  onChange={(e) => update("paymentMethod", e.target.value)}
                >
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </label>
            </div>
          ) : null}

          {current.id === "contact" ? (
            <div className="page-stack">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={ar ? "الجوال" : "Mobile"}
                  value={form.phone}
                  onChange={(v) => update("phone", v)}
                />
                <Field
                  label={ar ? "البريد الوظيفي" : "Work email"}
                  value={form.email}
                  onChange={(v) => update("email", v)}
                />
                <Field
                  label={ar ? "بريد شخصي" : "Personal email"}
                  value={form.personalEmail}
                  onChange={(v) => update("personalEmail", v)}
                />
                <label className="block text-[12px]">
                  <span className="label-caps mb-1 block">
                    {ar ? "دور الدخول" : "Login role"}
                  </span>
                  <select
                    className={inputClass}
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                  >
                    <option value="">
                      {ar ? "بدون دخول" : "No system login"}
                    </option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {ar ? r.nameAr || r.nameEn : r.nameEn} ({r.code})
                      </option>
                    ))}
                  </select>
                </label>
                {roleId ? (
                  <Field
                    label={ar ? "كلمة مرور أولية" : "Initial password"}
                    value={loginPassword}
                    onChange={setLoginPassword}
                  />
                ) : null}
              </div>
              <p className="label-caps">{ar ? "جهة طوارئ" : "Emergency contact"}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  label={ar ? "الاسم" : "Name"}
                  value={form.emergencyName}
                  onChange={(v) => update("emergencyName", v)}
                />
                <Field
                  label={ar ? "العلاقة" : "Relation"}
                  value={form.emergencyRelation}
                  onChange={(v) => update("emergencyRelation", v)}
                />
                <Field
                  label={ar ? "الهاتف" : "Phone"}
                  value={form.emergencyPhone}
                  onChange={(v) => update("emergencyPhone", v)}
                />
              </div>
            </div>
          ) : null}

          {current.id === "address" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={ar ? "العنوان ١" : "Address line 1"}
                value={form.addressLine1}
                onChange={(v) => update("addressLine1", v)}
              />
              <Field
                label={ar ? "العنوان ٢" : "Address line 2"}
                value={form.addressLine2}
                onChange={(v) => update("addressLine2", v)}
              />
              <Field
                label={ar ? "المدينة" : "City"}
                value={form.city}
                onChange={(v) => update("city", v)}
              />
              <Field
                label={ar ? "المنطقة" : "Region / District"}
                value={form.region}
                onChange={(v) => update("region", v)}
              />
              <Field
                label={ar ? "الرمز البريدي" : "Postal code"}
                value={form.postalCode}
                onChange={(v) => update("postalCode", v)}
              />
              <Field
                label={ar ? "الدولة" : "Country"}
                value={form.country}
                onChange={(v) => update("country", v)}
              />
            </div>
          ) : null}

          {current.id === "review" ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="page-stack">
                <ReviewBlock title={ar ? "المعلومات الأساسية" : "Basic Information"}>
                  <Row
                    label={ar ? "الاسم" : "Name"}
                    value={`${form.firstNameEn} ${form.lastNameEn}`.trim()}
                  />
                  <Row
                    label={ar ? "الجنسية" : "Nationality"}
                    value={form.nationality}
                  />
                  <Row
                    label={ar ? "تاريخ الميلاد" : "Birthdate"}
                    value={fmtDate(form.dateOfBirth, ar)}
                  />
                  <Row label={ar ? "الجنس" : "Gender"} value={form.gender} />
                  <Row
                    label={ar ? "الحالة الاجتماعية" : "Marital Status"}
                    value={form.maritalStatus}
                  />
                </ReviewBlock>
                <ReviewBlock title={ar ? "العقد" : "Contract"}>
                  <Row
                    label={ar ? "العقد" : "Contract"}
                    value={form.contractType}
                  />
                  <Row
                    label={ar ? "بداية العقد" : "Contract Start Date"}
                    value={fmtDate(form.contractStartDate, ar)}
                  />
                  <Row
                    label={ar ? "مدة العقد" : "Contract Duration"}
                    value={fmtDate(form.contractEndDate, ar)}
                  />
                  <Row
                    label={ar ? "التجربة" : "Probation"}
                    value={`${form.probationDays || "0"} ${ar ? "يوم" : "Days"}`}
                  />
                </ReviewBlock>
                <ReviewBlock title={ar ? "التواصل" : "Contact"}>
                  <Row label={ar ? "الجوال" : "Mobile"} value={form.phone} />
                  <Row label={ar ? "البريد" : "Email"} value={form.email} />
                </ReviewBlock>
                <ReviewBlock title={ar ? "الحساب البنكي" : "Bank Account"}>
                  <Row
                    label={ar ? "البنك" : "Bank"}
                    value={form.bankName || "—"}
                  />
                  <Row label="IBAN" value={form.iban || "—"} />
                </ReviewBlock>
              </div>
              <div className="page-stack">
                <ReviewBlock title={ar ? "الوظيفة" : "Job"}>
                  <Row
                    label={ar ? "رقم الموظف" : "Employee Number"}
                    value={form.employeeNumber}
                  />
                  <Row
                    label={ar ? "المسمى" : "Job Title"}
                    value={form.jobTitleEn}
                  />
                  <Row
                    label={ar ? "تاريخ الالتحاق" : "Joined Date"}
                    value={fmtDate(form.hireDate, ar)}
                  />
                  <Row
                    label={ar ? "اسم الشركة" : "Company Name"}
                    value={
                      selectedCompany
                        ? "nameEn" in selectedCompany
                          ? selectedCompany.nameEn
                          : String(selectedCompany)
                        : "—"
                    }
                  />
                  <Row
                    label={ar ? "القسم" : "Department/Section"}
                    value={selectedDept?.nameEn || "—"}
                  />
                </ReviewBlock>
                <ReviewBlock title={ar ? "الراتب" : "Salary Information"}>
                  <Row
                    label={ar ? "الأساسي" : "Basic Salary"}
                    value={money(Number(form.basicSalary) || 0)}
                  />
                  <Row
                    label={ar ? "بدل السكن" : "Housing Allowance"}
                    value={
                      form.housingEnabled === "yes"
                        ? `${ar ? "نعم" : "Yes"} · ${money(housingAmount)}`
                        : ar
                          ? "لا"
                          : "No"
                    }
                  />
                  <div className="mt-2 rounded-lg bg-[#071D27]/10 px-3 py-2">
                    <p className="text-[11px] text-[var(--text-taupe)]">
                      {ar ? "صافي الراتب" : "Net Salary"}
                    </p>
                    <p className="text-[16px] font-semibold tabular-nums text-[#1a73e8]">
                      {money(packagePay)}
                    </p>
                  </div>
                </ReviewBlock>
                <ReviewBlock
                  title={ar ? "العنوان الوطني" : "National Address"}
                >
                  <Row
                    label={ar ? "العنوان" : "Address"}
                    value={
                      [form.addressLine1, form.addressLine2]
                        .filter(Boolean)
                        .join(", ") || "—"
                    }
                  />
                  <Row
                    label={ar ? "المدينة" : "City"}
                    value={form.city || "—"}
                  />
                  <Row
                    label={ar ? "المنطقة" : "Region"}
                    value={form.region || "—"}
                  />
                </ReviewBlock>
              </div>
            </div>
          ) : null}

          {error ? <p className="text-[12px] text-[var(--semantic-danger-fg)]">{error}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#071D27]/08 pt-5">
            <button
              type="button"
              className="h-11 rounded-[0.9rem] border border-[#071D27]/12 bg-white px-5 text-[12px] font-semibold text-[#071D27] transition hover:bg-[#071D27]/[0.03] disabled:opacity-40"
              disabled={step === 0 || loading}
              onClick={goPrev}
            >
              {ar ? "← السابق" : "← Previous"}
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                className="h-11 rounded-[0.9rem] bg-[#071D27] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#0a2a36]"
                onClick={goNext}
              >
                {ar ? "التالي →" : "Next →"}
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading || switching}
                className="h-11 rounded-[0.9rem] bg-[#071D27] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#1557b0] disabled:opacity-50"
              >
                {loading
                  ? ar
                    ? "جارٍ الحفظ…"
                    : "Saving…"
                  : ar
                    ? "حفظ الموظف"
                    : "Save employee"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block text-[12px] text-[#071D27]">
      <span className="label-caps mb-1 block">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </label>
  );
}

function ReviewBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <p className="mb-2 text-[13px] font-semibold text-[#071D27]">{title}</p>
      <div className="space-y-1.5 text-[13px]">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <span className="shrink-0 text-[var(--text-muted)]">{label}:</span>
      <span className="font-medium text-[#071D27]">{value || "—"}</span>
    </div>
  );
}
