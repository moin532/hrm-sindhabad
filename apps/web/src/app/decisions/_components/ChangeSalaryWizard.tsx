"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { fieldClass, money } from "../_lib/decision-config";

type EmployeeOpt = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

type CompensationPayload = {
  employee: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
    jobTitleEn?: string | null;
    hireDate?: string | null;
    department?: { nameEn: string; code: string } | null;
  };
  source: "employee" | "history" | "empty";
  currency: string;
  lastChange?: { effectiveFrom: string; reason?: string | null } | null;
  current: {
    basicSalary: number;
    housingAllowance: number;
    transportAllowance: number;
    otherAllowances: number;
    socialInsuranceRate: number;
    socialInsurance: number;
    totalSalary: number;
    netSalary: number;
  };
};

type Step = 1 | 2 | 3;

function n(v: unknown) {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}

export function ChangeSalaryWizard() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("decisions.write") || can("employees.update") || can("employees.write");

  const { data: employees } = useCompanyApi<EmployeeOpt[]>(
    canWrite ? "/employees?status=ACTIVE" : null,
  );

  const [step, setStep] = useState<Step>(1);
  const [employeeId, setEmployeeId] = useState("");
  const [comp, setComp] = useState<CompensationPayload | null>(null);
  const [loadingEmp, setLoadingEmp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [reason, setReason] = useState("");

  // New package — seeded only from this employee's live compensation
  const [basic, setBasic] = useState("");
  const [housingOn, setHousingOn] = useState(false);
  const [housingType, setHousingType] = useState<"FIXED" | "PERCENT">("FIXED");
  const [housingValue, setHousingValue] = useState("");
  const [transportOn, setTransportOn] = useState(false);
  const [transportType, setTransportType] = useState<"FIXED" | "PERCENT">(
    "FIXED",
  );
  const [transportValue, setTransportValue] = useState("");
  const [otherOn, setOtherOn] = useState(false);
  const [otherValue, setOtherValue] = useState("");
  const [socialOn, setSocialOn] = useState(true);

  useEffect(() => {
    if (!accessToken || !activeCompany || !employeeId) {
      setComp(null);
      return;
    }
    let cancelled = false;
    setLoadingEmp(true);
    setError(null);
    apiGet<CompensationPayload>(
      `/decisions/employees/${employeeId}/compensation`,
      accessToken,
      activeCompany.id,
    )
      .then((payload) => {
        if (cancelled) return;
        setComp(payload);
        const c = payload.current;
        // Seed editors from THIS employee only — never invent 25%/10% packages
        setBasic(String(c.basicSalary));
        setHousingOn(c.housingAllowance > 0);
        setHousingType("FIXED");
        setHousingValue(String(c.housingAllowance));
        setTransportOn(c.transportAllowance > 0);
        setTransportType("FIXED");
        setTransportValue(String(c.transportAllowance));
        setOtherOn(c.otherAllowances > 0);
        setOtherValue(String(c.otherAllowances));
        setSocialOn(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setComp(null);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load employee compensation",
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingEmp(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, activeCompany, employeeId]);

  const current = comp?.current ?? null;
  const socialRate = current?.socialInsuranceRate ?? 0.0975;

  const next = useMemo(() => {
    const b = n(basic);
    const hRaw = n(housingValue);
    const tRaw = n(transportValue);
    const oRaw = n(otherValue);
    const h = housingOn
      ? housingType === "PERCENT"
        ? round2(b * (hRaw / 100))
        : hRaw
      : 0;
    const t = transportOn
      ? transportType === "PERCENT"
        ? round2(b * (tRaw / 100))
        : tRaw
      : 0;
    const o = otherOn ? oRaw : 0;
    const social = socialOn ? round2(b * socialRate) : 0;
    const total = b + h + t + o;
    const net = round2(total - social);
    return { b, h, t, o, social, total, net };
  }, [
    basic,
    housingOn,
    housingType,
    housingValue,
    transportOn,
    transportType,
    transportValue,
    otherOn,
    otherValue,
    socialOn,
    socialRate,
  ]);

  async function submit() {
    if (!accessToken || !activeCompany || !employeeId || !current || !comp)
      return;
    setBusy(true);
    setError(null);
    try {
      const created = await apiPost<{ id: string }>(
        "/decisions",
        accessToken,
        {
          decisionType: "CHANGE_SALARY",
          employeeId,
          reason: reason || "Change salary",
          effectiveDate,
          amount: next.b,
          details: {
            basicSalary: next.b,
            housingAllowance: next.h,
            transportAllowance: next.t,
            otherAllowances: next.o,
            housingEnabled: housingOn,
            transportEnabled: transportOn,
            otherEnabled: otherOn,
            socialInsuranceEnabled: socialOn,
            socialInsuranceRate: socialRate,
            socialInsurance: next.social,
            totalSalary: next.total,
            netSalary: next.net,
            currency: comp.currency,
            previous: {
              basicSalary: current.basicSalary,
              housingAllowance: current.housingAllowance,
              transportAllowance: current.transportAllowance,
              otherAllowances: current.otherAllowances,
              socialInsurance: current.socialInsurance,
              totalSalary: current.totalSalary,
              netSalary: current.netSalary,
              source: comp.source,
            },
          },
        },
        activeCompany.id,
      );
      router.push(`/decisions/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!canWrite) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={ar ? "تغيير الراتب" : "Change Salary"}
          description={ar ? "لا صلاحية" : "No permission"}
        />
        <Link href="/decisions/change-salary" className="dash-chip">
          Back
        </Link>
      </div>
    );
  }

  const steps: Array<{ n: Step; title: string; sub: string }> = [
    {
      n: 1,
      title: ar ? "الموظف" : "Employee",
      sub: ar
        ? "اختر الموظف — يُحمَّل راتبه من ملفه"
        : "Select employee — salary loads from their record.",
    },
    {
      n: 2,
      title: ar ? "معلومات الراتب" : "Salary Info",
      sub: ar ? "تعديل الراتب الجديد" : "Edit the new package.",
    },
    {
      n: 3,
      title: ar ? "إكمال" : "Complete",
      sub: ar ? "مراجعة وإكمال" : "Review and Complete.",
    },
  ];

  const emp = comp?.employee;

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "تغيير الراتب" : "Change Salary"}
        description={
          ar
            ? "الراتب الحالي يُجلب ديناميكياً من بيانات الموظف المختار — بدون قيم ثابتة."
            : "Current salary is loaded dynamically from the selected employee — nothing hardcoded."
        }
        actions={
          <Link href="/decisions/change-salary" className="dash-chip">
            {ar ? "رجوع" : "Back"}
          </Link>
        }
      />

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="hr-card space-y-0 overflow-hidden p-0">
          {steps.map((s, i) => {
            const done = step > s.n;
            const active = step === s.n;
            return (
              <div
                key={s.n}
                className={`border-b border-[#071D27]/06 px-4 py-4 ${
                  active ? "bg-[#e8f0fe]" : done ? "bg-[#e8f5e9]" : "bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                      done
                        ? "bg-[#2e7d32] text-white"
                        : active
                          ? "bg-[#1a73e8] text-white"
                          : "bg-[#071D27]/1 text-[#071D27]/5"
                    }`}
                  >
                    {done ? <Check size={14} /> : i + 1}
                  </span>
                  <div>
                    <p
                      className={`text-[13px] font-semibold ${
                        active ? "text-[#1a73e8]" : "text-[#071D27]"
                      }`}
                    >
                      {s.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-taupe)]">
                      {s.sub}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </aside>

        <div className="space-y-4">
          {step === 1 ? (
            <div className="hr-card space-y-4 p-5">
              <h2 className="text-[15px] font-semibold">
                {ar ? "اختر الموظف" : "Select employee"}
              </h2>
              <select
                className={fieldClass}
                value={employeeId}
                onChange={(e) => {
                  setEmployeeId(e.target.value);
                  setComp(null);
                  setStep(1);
                }}
              >
                <option value="">
                  {ar ? "الموظف…" : "Employee…"}
                </option>
                {(employees ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                  </option>
                ))}
              </select>

              {loadingEmp ? (
                <p className="text-[13px] text-[var(--text-taupe)]">
                  {ar
                    ? "جاري تحميل راتب الموظف من النظام…"
                    : "Loading this employee’s salary from the system…"}
                </p>
              ) : null}

              {comp && current ? (
                <div className="rounded-xl border border-[var(--semantic-success)] bg-[var(--semantic-success-bg)]/70 p-4 text-[13px]">
                  <p className="font-semibold text-[var(--semantic-success-fg)]">
                    {comp.employee.employeeNumber} ·{" "}
                    {comp.employee.firstNameEn} {comp.employee.lastNameEn}
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--semantic-success-fg)]/80">
                    {comp.employee.jobTitleEn || "—"}
                    {comp.employee.department
                      ? ` · ${comp.employee.department.nameEn}`
                      : ""}
                  </p>
                  <div className="mt-3 grid gap-1 sm:grid-cols-2">
                    <span>
                      {ar ? "أساسي" : "Basic"}:{" "}
                      <strong>{money(current.basicSalary)}</strong>{" "}
                      {comp.currency}
                    </span>
                    <span>
                      {ar ? "سكن" : "Housing"}:{" "}
                      <strong>{money(current.housingAllowance)}</strong>
                    </span>
                    <span>
                      {ar ? "مواصلات" : "Transport"}:{" "}
                      <strong>{money(current.transportAllowance)}</strong>
                    </span>
                    <span>
                      {ar ? "أخرى" : "Other"}:{" "}
                      <strong>{money(current.otherAllowances)}</strong>
                    </span>
                    <span>
                      {ar ? "الإجمالي" : "Total"}:{" "}
                      <strong>{money(current.totalSalary)}</strong>
                    </span>
                    <span>
                      {ar ? "الصافي" : "Net"}:{" "}
                      <strong>{money(current.netSalary)}</strong>
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--semantic-success-fg)]/70">
                    {ar ? "المصدر" : "Source"}:{" "}
                    {comp.source === "employee"
                      ? ar
                        ? "سجل الموظف"
                        : "Employee record"
                      : comp.source === "history"
                        ? ar
                          ? "آخر سجل تعويضات"
                          : "Latest compensation history"
                        : ar
                          ? "لا راتب مسجّل بعد"
                          : "No salary stored yet"}
                    {comp.lastChange?.effectiveFrom
                      ? ` · ${String(comp.lastChange.effectiveFrom).slice(0, 10)}`
                      : ""}
                  </p>
                </div>
              ) : null}

              <label className="block text-sm">
                <span className="mb-1 block opacity-70">
                  {ar ? "تاريخ السريان" : "Effective date"}
                </span>
                <input
                  type="date"
                  className={fieldClass}
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                />
              </label>

              <button
                type="button"
                className="dash-primary-btn rounded-[0.9rem] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-40"
                disabled={!employeeId || loadingEmp || !comp}
                onClick={() => setStep(2)}
              >
                {ar ? "التالي — معلومات الراتب" : "Next — Salary Info"}
              </button>
            </div>
          ) : null}

          {step === 2 && comp && current && emp ? (
            <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
              <div className="hr-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[15px] font-semibold">
                    {ar ? "الراتب الجديد" : "New Salary"}
                  </h2>
                  <p className="text-[12px] text-[var(--text-taupe)]">
                    {emp.employeeNumber} · {emp.firstNameEn} {emp.lastNameEn}
                  </p>
                </div>
                <p className="rounded-lg bg-[#071D27]/04 px-3 py-2 text-[12px] text-[#071D27]/7">
                  {ar
                    ? "الحقول مملوءة من راتب هذا الموظف في النظام. غيّر فقط ما تريد تحديثه."
                    : "Fields are prefilled from this employee’s live salary. Change only what you need to update."}
                </p>

                <label className="block text-sm">
                  <span className="mb-1 block opacity-70">
                    {ar ? "الراتب الأساسي" : "Basic Salary"}
                  </span>
                  <input
                    className={fieldClass}
                    value={basic}
                    onChange={(e) => setBasic(e.target.value)}
                    inputMode="decimal"
                  />
                  <span className="mt-1 block text-[11px] opacity-50">
                    {ar ? "الحالي" : "Current"}: {money(current.basicSalary)}{" "}
                    {comp.currency}
                  </span>
                </label>

                <AllowanceRow
                  label={ar ? "بدل السكن" : "Housing Allowance"}
                  checked={housingOn}
                  onCheck={setHousingOn}
                  valueType={housingType}
                  onType={setHousingType}
                  value={housingValue}
                  onValue={setHousingValue}
                  currentLabel={`${ar ? "الحالي" : "Current"}: ${money(current.housingAllowance)}`}
                  ar={ar}
                />
                <AllowanceRow
                  label={ar ? "بدل المواصلات" : "Transportation Allowance"}
                  checked={transportOn}
                  onCheck={setTransportOn}
                  valueType={transportType}
                  onType={setTransportType}
                  value={transportValue}
                  onValue={setTransportValue}
                  currentLabel={`${ar ? "الحالي" : "Current"}: ${money(current.transportAllowance)}`}
                  ar={ar}
                />

                <div
                  className={`rounded-xl border px-3 py-3 ${
                    otherOn
                      ? "border-[#1a73e8]/25 bg-[#f5f9ff]"
                      : "border-[#071D27]/08"
                  }`}
                >
                  <label className="flex items-center gap-3 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={otherOn}
                      onChange={(e) => setOtherOn(e.target.checked)}
                    />
                    {ar ? "بدلات أخرى" : "Other Allowances"}
                  </label>
                  {otherOn ? (
                    <input
                      className={`${fieldClass} mt-3`}
                      value={otherValue}
                      onChange={(e) => setOtherValue(e.target.value)}
                      inputMode="decimal"
                    />
                  ) : null}
                  <p className="mt-1 text-[11px] opacity-50">
                    {ar ? "الحالي" : "Current"}:{" "}
                    {money(current.otherAllowances)}
                  </p>
                </div>

                <label
                  className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-sm ${
                    socialOn
                      ? "border-[#e91e8c]/35 bg-[#fce4ec]"
                      : "border-[#071D27]/08"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={socialOn}
                    onChange={(e) => setSocialOn(e.target.checked)}
                  />
                  <span>
                    {ar
                      ? `التأمينات الاجتماعية (${(socialRate * 100).toFixed(2)}%)`
                      : `Social Insurance (${(socialRate * 100).toFixed(2)}%)`}
                    <span className="ms-2 font-semibold text-[var(--semantic-danger-fg)]">
                      −{money(next.social)}
                    </span>
                  </span>
                </label>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    className="dash-chip"
                    onClick={() => setStep(1)}
                  >
                    {ar ? "السابق" : "Back"}
                  </button>
                  <button
                    type="button"
                    className="dash-primary-btn rounded-[0.9rem] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]"
                    onClick={() => setStep(3)}
                  >
                    {ar ? "التالي — إكمال" : "Next — Complete"}
                  </button>
                </div>
              </div>

              <SalaryCard
                title={ar ? "الراتب الحالي (من الملف)" : "Current Salary (from record)"}
                currency={comp.currency}
                package={{
                  b: current.basicSalary,
                  h: current.housingAllowance,
                  t: current.transportAllowance,
                  o: current.otherAllowances,
                  social: current.socialInsurance,
                  total: current.totalSalary,
                  net: current.netSalary,
                }}
                ar={ar}
                source={comp.source}
              />
            </div>
          ) : null}

          {step === 3 && comp && current && emp ? (
            <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
              <div className="hr-card space-y-4 p-5">
                <h2 className="text-[15px] font-semibold">
                  {ar ? "مراجعة وإكمال" : "Review and Complete"}
                </h2>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="opacity-55">{ar ? "الموظف" : "Employee"}</dt>
                    <dd className="font-medium">
                      {emp.employeeNumber} · {emp.firstNameEn} {emp.lastNameEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="opacity-55">
                      {ar ? "تاريخ السريان" : "Effective"}
                    </dt>
                    <dd className="font-medium">{effectiveDate}</dd>
                  </div>
                  <div>
                    <dt className="opacity-55">
                      {ar ? "أساسي (كان → يصبح)" : "Basic (was → new)"}
                    </dt>
                    <dd className="font-medium">
                      {money(current.basicSalary)} → {money(next.b)}
                    </dd>
                  </div>
                  <div>
                    <dt className="opacity-55">
                      {ar ? "صافي (كان → يصبح)" : "Net (was → new)"}
                    </dt>
                    <dd className="font-semibold text-[#1a73e8]">
                      {money(current.netSalary)} → {money(next.net)}
                    </dd>
                  </div>
                </dl>
                <label className="block text-sm">
                  <span className="mb-1 block opacity-70">
                    {ar ? "السبب / الملاحظات" : "Reason / notes"}
                  </span>
                  <textarea
                    className={`${fieldClass} h-24 py-2`}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={
                      ar ? "سبب تغيير الراتب" : "Salary change reason"
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="dash-chip"
                    onClick={() => setStep(2)}
                  >
                    {ar ? "السابق" : "Back"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="rounded-lg bg-[#e91e8c] px-5 py-2.5 text-[12px] font-semibold text-white disabled:opacity-50"
                    onClick={() => void submit()}
                  >
                    {busy
                      ? ar
                        ? "جاري الإنشاء…"
                        : "Creating…"
                      : ar
                        ? "إنشاء قرار تغيير الراتب"
                        : "Create Change Salary decision"}
                  </button>
                </div>
              </div>
              <SalaryCard
                title={ar ? "بعد التغيير" : "After change"}
                currency={comp.currency}
                package={{
                  b: next.b,
                  h: next.h,
                  t: next.t,
                  o: next.o,
                  social: next.social,
                  total: next.total,
                  net: next.net,
                }}
                ar={ar}
                compare={{
                  b: current.basicSalary,
                  net: current.netSalary,
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function AllowanceRow({
  label,
  checked,
  onCheck,
  valueType,
  onType,
  value,
  onValue,
  currentLabel,
  ar,
}: {
  label: string;
  checked: boolean;
  onCheck: (v: boolean) => void;
  valueType: "FIXED" | "PERCENT";
  onType: (v: "FIXED" | "PERCENT") => void;
  value: string;
  onValue: (v: string) => void;
  currentLabel: string;
  ar: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-3 ${
        checked ? "border-[#1a73e8]/25 bg-[#f5f9ff]" : "border-[#071D27]/08"
      }`}
    >
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onCheck(e.target.checked)}
        />
        {label}
      </label>
      {checked ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select
            className={fieldClass}
            value={valueType}
            onChange={(e) => onType(e.target.value as "FIXED" | "PERCENT")}
          >
            <option value="FIXED">
              {ar ? "مبلغ ثابت" : "Fixed Amount"}
            </option>
            <option value="PERCENT">{ar ? "نسبة %" : "Percent %"}</option>
          </select>
          <div className="relative">
            <input
              className={fieldClass}
              value={value}
              onChange={(e) => onValue(e.target.value)}
              inputMode="decimal"
            />
            <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[11px] opacity-50">
              {valueType === "PERCENT" ? "%" : "SAR"}
            </span>
          </div>
        </div>
      ) : null}
      <p className="mt-1 text-[11px] opacity-50">{currentLabel}</p>
    </div>
  );
}

function SalaryCard({
  title,
  currency,
  package: pkg,
  ar,
  source,
  compare,
}: {
  title: string;
  currency: string;
  package: {
    b: number;
    h: number;
    t: number;
    o: number;
    social: number;
    total: number;
    net: number;
  };
  ar: boolean;
  source?: string;
  compare?: { b: number; net: number };
}) {
  return (
    <div className="hr-card space-y-3 bg-[#f3f4f6] p-4">
      <h3 className="text-[13px] font-semibold text-[#071D27]">{title}</h3>
      {source ? (
        <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
          {source === "employee"
            ? ar
              ? "من سجل الموظف"
              : "From employee record"
            : source === "history"
              ? ar
                ? "من سجل التعويضات"
                : "From compensation history"
              : ar
                ? "فارغ في النظام"
                : "Empty in system"}
        </p>
      ) : null}
      <Row
        label={ar ? "الأساسي" : "Basic Salary"}
        value={`${money(pkg.b)} ${currency}`}
        color="#1a73e8"
      />
      <Row
        label={ar ? "بدل السكن" : "Housing Allowance"}
        value={money(pkg.h)}
        color="#2e7d32"
      />
      <Row
        label={ar ? "بدل المواصلات" : "Transportation"}
        value={money(pkg.t)}
        color="#2e7d32"
      />
      {pkg.o > 0 ? (
        <Row
          label={ar ? "بدلات أخرى" : "Other allowances"}
          value={money(pkg.o)}
          color="#2e7d32"
        />
      ) : null}
      <Row
        label={ar ? "التأمينات" : "Social Insurance"}
        value={`−${money(pkg.social)}`}
        color="#c62828"
      />
      <div className="border-t border-[#071D27]/1 pt-2">
        <Row
          label={ar ? "إجمالي الراتب" : "Total Salary"}
          value={money(pkg.total)}
        />
        <Row
          label={ar ? "صافي الراتب" : "Net Salary"}
          value={money(pkg.net)}
          color="#1a73e8"
          bold
        />
      </div>
      {compare ? (
        <div className="border-t border-[#071D27]/1 pt-3 text-[12px] text-[#071D27]/6">
          <p>
            {ar ? "كان الأساسي" : "Was basic"}: {money(compare.b)}
          </p>
          <p>
            {ar ? "كان الصافي" : "Was net"}: {money(compare.net)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Row({
  label,
  value,
  color,
  bold,
}: {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[13px]">
      <span className="text-[var(--text-taupe)]">{label}</span>
      <span
        className={bold ? "font-bold" : "font-medium"}
        style={color ? { color } : undefined}
      >
        {value}
      </span>
    </div>
  );
}
