"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet, apiPost, apiUpload } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type SchemaField = {
  key: string;
  type: string;
  required?: boolean;
  options?: string[];
  optionsSource?: string;
};

type Def = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  formSchema?: { fields?: SchemaField[] };
  hrOnly?: boolean;
};

type EmployeeOpt = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

type AssetOpt = { id: string; assetTag: string; name: string; status: string };

type Category = {
  id: string;
  code?: string;
  nameEn: string;
  nameAr: string;
  definitions?: Def[];
  ServiceDefinition?: Def[];
};

function categoryDefinitions(c: Category): Def[] {
  return c.definitions ?? c.ServiceDefinition ?? [];
}

type LinkedPolicy = {
  id: string;
  title: string;
  folder: string;
  language?: string;
};

type Eligibility = {
  eligible: boolean;
  reasons: string[];
  linkedPolicies?: LinkedPolicy[];
  policyVersion?: { id: string; version: number; nameEn: string } | null;
};

const FIELD_LABELS: Record<string, { en: string; ar: string }> = {
  travelPurpose: { en: "Travel purpose", ar: "غرض السفر" },
  benefitCategory: { en: "Benefit category", ar: "فئة الاستحقاق" },
  originCity: { en: "Origin city", ar: "مدينة المغادرة" },
  destinationCity: { en: "Destination city", ar: "مدينة الوصول" },
  departureDate: { en: "Start / departure date", ar: "تاريخ البداية / المغادرة" },
  returnDate: { en: "End / return date", ar: "تاريخ النهاية / العودة" },
  tripType: { en: "Trip type", ar: "نوع الرحلة" },
  travelClass: { en: "Travel class", ar: "درجة السفر" },
  estimatedBudget: { en: "Estimated budget (SAR)", ar: "الميزانية التقديرية (ر.س)" },
  letterType: { en: "Letter type", ar: "نوع الخطاب" },
  language: { en: "Language", ar: "اللغة" },
  recipient: { en: "Recipient", ar: "الجهة المستلمة" },
  purpose: { en: "Purpose", ar: "الغرض" },
  salaryDisclosure: { en: "Salary disclosure", ar: "إفصاح الراتب" },
  permissionType: { en: "Permission type", ar: "نوع الاستئذان" },
  requestDate: { en: "Requested date", ar: "تاريخ الطلب" },
  startTime: { en: "Start time", ar: "وقت البداية" },
  endTime: { en: "End time", ar: "وقت النهاية" },
  reason: { en: "Reason", ar: "السبب" },
  amount: { en: "Amount", ar: "المبلغ" },
  currency: { en: "Currency", ar: "العملة" },
  installments: { en: "Installments", ar: "عدد الأقساط" },
  paymentCategory: { en: "Payment category", ar: "فئة الصرف" },
  expenseDate: { en: "Expense date", ar: "تاريخ المصروف" },
  description: { en: "Description", ar: "الوصف" },
  invoiceNumber: { en: "Invoice number", ar: "رقم الفاتورة" },
  leaveType: { en: "Leave type", ar: "نوع الإجازة" },
  assetId: { en: "Asset", ar: "الأصل / العهدة" },
  custodyAction: { en: "Custody action", ar: "إجراء العهدة" },
  visaType: { en: "Visa Type", ar: "نوع التأشيرة" },
  days: { en: "Days", ar: "عدد الأيام" },
  attachment: { en: "Attachment (Optional)", ar: "مرفق (اختياري)" },
  image: { en: "Image (Optional)", ar: "صورة (اختياري)" },
  destinationCountry: { en: "Destination country", ar: "بلد الوجهة" },
  travelDate: { en: "Travel date", ar: "تاريخ السفر" },
  subject: { en: "Subject", ar: "الموضوع" },
  noticeType: { en: "Notice / warning type", ar: "نوع الإشعار / الإنذار" },
  incidentDate: { en: "Incident / effective date", ar: "تاريخ الواقعة / السريان" },
  bankName: { en: "Bank name", ar: "اسم البنك" },
  iban: { en: "IBAN", ar: "الآيبان" },
  accountHolderName: { en: "Account holder name", ar: "اسم صاحب الحساب" },
};

const OPTION_LABELS: Record<string, { en: string; ar: string }> = {
  ANNUAL: { en: "Annual Leave", ar: "إجازة سنوية" },
  SICK: { en: "Sick Leave", ar: "إجازة مرضية" },
  ADMINISTRATIVE: { en: "Administrative Leave", ar: "إجازة إدارية" },
  UNPAID: { en: "Unpaid Leave", ar: "إجازة بدون راتب" },
  EID_FITR: { en: "Eid Al-Fitr", ar: "عيد الفطر" },
  EID_ADHA: { en: "Eid Al-Adha", ar: "عيد الأضحى" },
  ASSIGN: { en: "Assign", ar: "تسليم" },
  RETURN: { en: "Return", ar: "إرجاع" },
  TRANSFER: { en: "Transfer", ar: "نقل" },
  SINGLE: { en: "Single", ar: "مفردة" },
  MULTIPLE: { en: "Multiple", ar: "متعددة" },
  EXIT_REENTRY: { en: "Exit / Re-entry", ar: "خروج وعودة" },
  VISIT: { en: "Visit", ar: "زيارة" },
  WORK: { en: "Work", ar: "عمل" },
  FAMILY: { en: "Family", ar: "عائلية" },
  OTHER: { en: "Other", ar: "أخرى" },
  NOTICE: { en: "Notice", ar: "إشعار" },
  WARNING: { en: "Warning", ar: "إنذار" },
  LATE_ARRIVAL: { en: "Late arrival", ar: "تأخر صباحي" },
  EARLY_DEPARTURE: { en: "Early departure", ar: "انصراف مبكر" },
  SHORT_ABSENCE: { en: "Short absence", ar: "غياب قصير" },
  SAR: { en: "SAR", ar: "ر.س" },
  USD: { en: "USD", ar: "دولار" },
  EUR: { en: "EUR", ar: "يورو" },
};

const VISA_MAX_BYTES = 4000 * 1024;

function optionLabel(value: string, ar: boolean) {
  const hit = OPTION_LABELS[value];
  if (!hit) return value;
  return ar ? hit.ar : hit.en;
}

function fieldLabel(key: string, ar: boolean) {
  const hit = FIELD_LABELS[key];
  if (!hit) return key;
  return ar ? hit.ar : hit.en;
}

function NewServiceRequestForm() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const search = useSearchParams();
  const preset = search.get("service") ?? "";
  const can = useAuthStore((s) => s.can);
  const canAssign = can([
    "services.request.read_all",
    "services.request.approve",
    "services.request.assign",
    "services.catalog.write",
    "employees.update",
    "employees.create",
    "employee_relations.write",
  ]);
  const { data: catalog, loading, error, accessToken, companyId, reload } =
    useCompanyApi<Category[]>("/services/catalog");

  const categories = useMemo(
    () =>
      (catalog ?? [])
        .map((c) => ({ ...c, definitions: categoryDefinitions(c) }))
        .filter((c) => c.definitions.length > 0),
    [catalog],
  );
  const definitions = useMemo(
    () => categories.flatMap((c) => c.definitions),
    [categories],
  );

  const forEmployeePreset = search.get("forEmployee") ?? "";
  const [step, setStep] = useState(0);
  const [categoryCode, setCategoryCode] = useState("");
  const [code, setCode] = useState(preset);
  const [onBehalfEmployeeId, setOnBehalfEmployeeId] = useState(forEmployeePreset);
  const [employees, setEmployees] = useState<EmployeeOpt[]>([]);
  const [description, setDescription] = useState("");
  const [payload, setPayload] = useState<Record<string, string>>({});
  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [busy, setBusy] = useState(false);
  const [assets, setAssets] = useState<AssetOpt[]>([]);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [policyAck, setPolicyAck] = useState(false);

  const selectedCategory =
    categories.find((c) => c.code === categoryCode) ??
    categories.find((c) => c.definitions.some((d) => d.code === code));
  const typeOptions = selectedCategory?.definitions ?? [];
  const selected = definitions.find((d) => d.code === code);
  const schemaFields = selected?.formSchema?.fields ?? [];
  const needsAssets = schemaFields.some((f) => f.optionsSource === "assets");
  const isVisa = selected?.code === "VISA_REQUEST";

  useEffect(() => {
    if (!preset || !definitions.length) return;
    const hit = definitions.find((d) => d.code === preset);
    if (!hit) return;
    const cat = categories.find((c) => c.definitions.some((d) => d.id === hit.id));
    if (cat?.code) setCategoryCode(cat.code);
    setCode(preset);
    setStep(1);
  }, [preset, definitions, categories]);

  useEffect(() => {
    if (forEmployeePreset) setOnBehalfEmployeeId(forEmployeePreset);
  }, [forEmployeePreset]);

  useEffect(() => {
    if (!canAssign || !accessToken || !companyId) return;
    let cancelled = false;
    apiGet<EmployeeOpt[]>("/employees?status=ACTIVE", accessToken, companyId)
      .then((rows) => {
        if (!cancelled) {
          setEmployees(rows ?? []);
          if (forEmployeePreset && !(rows ?? []).some((e) => e.id === forEmployeePreset)) {
            // keep preset id even if list failed partially
            setOnBehalfEmployeeId(forEmployeePreset);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setEmployees([]);
      });
    return () => {
      cancelled = true;
    };
  }, [canAssign, accessToken, companyId, forEmployeePreset]);

  useEffect(() => {
    if (!needsAssets || !accessToken || !companyId) return;
    let cancelled = false;
    (async () => {
      try {
        const rows = await apiGet<AssetOpt[]>("/assets", accessToken, companyId);
        if (!cancelled) setAssets(rows ?? []);
      } catch {
        if (!cancelled) setAssets([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [needsAssets, accessToken, companyId]);

  useEffect(() => {
    setPolicyAck(false);
    setEligibility(null);
  }, [code]);

  useEffect(() => {
    if (step !== 1 || !code || !accessToken || !companyId) return;
    let cancelled = false;
    apiGet<Eligibility>(
      `/services/eligibility/${encodeURIComponent(code)}`,
      accessToken,
      companyId,
    )
      .then((res) => {
        if (!cancelled) setEligibility(res);
      })
      .catch(() => {
        if (!cancelled) setEligibility(null);
      });
    return () => {
      cancelled = true;
    };
  }, [step, code, accessToken, companyId]);

  async function checkEligibility() {
    if (!accessToken || !companyId || !code) return;
    setBusy(true);
    try {
      const res = await apiGet<Eligibility>(
        `/services/eligibility/${encodeURIComponent(code)}`,
        accessToken,
        companyId,
      );
      setEligibility(res);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Eligibility check failed");
    } finally {
      setBusy(false);
    }
  }

  function onPickFile(fieldKey: string, file: File | null, asImage: boolean) {
    if (!file) {
      setFiles((f) => ({ ...f, [fieldKey]: null }));
      if (asImage) setImagePreview(null);
      return;
    }
    if (file.size > VISA_MAX_BYTES) {
      alert(ar ? "الحد الأقصى للملف 4,000 كيلوبايت" : "Max file size is 4,000 KB");
      return;
    }
    setFiles((f) => ({ ...f, [fieldKey]: file }));
    setPayload((p) => ({ ...p, [fieldKey]: file.name }));
    if (asImage) {
      const url = URL.createObjectURL(file);
      setImagePreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    }
  }

  async function save(submit: boolean) {
    if (!accessToken || !companyId || !selected) return;
    if (isVisa && !payload.visaType) {
      alert(ar ? "اختر نوع التأشيرة" : "Please select visa type");
      return;
    }
    if (isVisa && (!payload.days || !payload.purpose)) {
      alert(ar ? "الأيام والغرض مطلوبان" : "Days and purpose are required");
      return;
    }
    if (selected.hrOnly && !onBehalfEmployeeId) {
      alert(ar ? "اختر الموظف المعني" : "Select the employee this request is for");
      return;
    }
    if (canAssign && !onBehalfEmployeeId) {
      const ok = confirm(
        ar
          ? "لم يتم اختيار موظف. سيتم إنشاء الطلب لحسابك أنت. هل تريد المتابعة؟"
          : "No employee selected. The request will be created for your own account. Continue?",
      );
      if (!ok) return;
    }
    if (submit && (eligibility?.linkedPolicies?.length ?? 0) > 0 && !policyAck) {
      alert(
        ar
          ? "يرجى تأكيد الاطلاع على السياسات المرتبطة قبل الإرسال."
          : "Please acknowledge the linked HR policies before submitting.",
      );
      return;
    }
    setBusy(true);
    try {
      const created = await apiPost<{ id: string }>(
        "/services/requests",
        accessToken,
        {
          definitionId: selected.id,
          description:
            description ||
            (isVisa
              ? `Exit Entry Visa · ${payload.visaType ?? ""} · ${payload.days ?? ""} days`
              : undefined),
          payload: {
            ...payload,
            ...(canAssign && onBehalfEmployeeId
              ? { assignedOnBehalf: true }
              : {}),
          },
          submit,
          ...(canAssign && onBehalfEmployeeId
            ? { employeeId: onBehalfEmployeeId }
            : {}),
        },
        companyId,
      );

      for (const [key, file] of Object.entries(files)) {
        if (!file) continue;
        const fd = new FormData();
        const prefixed = new File([file], `[${key}]_${file.name}`, {
          type: file.type,
        });
        fd.append("file", prefixed);
        await apiUpload(
          `/services/requests/${created.id}/attachments`,
          accessToken,
          fd,
          companyId,
        );
      }

      router.push(`/self-service/requests/${created.id}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "طلب جديد" : "New request"}
        description={
          ar
            ? "اختر الفئة ثم نوع الطلب من القائمة المنسدلة، ثم أكمل النموذج وأرسله لمسار الاعتماد."
            : "Pick a category, then the request type from the dropdown, complete the form, and submit into approval."
        }
        actions={
          <button type="button" className="dash-chip" onClick={reload} disabled={busy || loading}>
            {ar ? "تحديث الأنواع" : "Refresh types"}
          </button>
        }
      />

      {error ? (
        <div className="hr-card space-y-2 p-5 text-sm text-[var(--semantic-danger-fg)]">
          <p>{error}</p>
          <p className="text-[12px] text-[var(--text-taupe)]">
            {ar
              ? "إذا استمر الفراغ، تأكد من اختيار الشركة الصحيحة وصلاحية الخدمة الذاتية/الطلبات."
              : "If the list stays empty, confirm the active company and that self-service / request permissions are granted."}
          </p>
          <button type="button" className="dash-chip" onClick={reload}>
            {ar ? "إعادة المحاولة" : "Retry"}
          </button>
        </div>
      ) : null}

      {canAssign ? (
        <section className="hr-card space-y-3 border border-[var(--semantic-success)] bg-[var(--semantic-success-bg)]/60 p-5">
          <div>
            <p className="text-[13px] font-semibold text-[var(--semantic-success-fg)]">
              {ar ? "تعيين الطلب لموظف (HR / الإدارة)" : "Assign request to an employee (HR / Management)"}
            </p>
            <p className="mt-1 text-[12px] text-[var(--semantic-success-fg)]/80">
              {ar
                ? "اختر الموظف أولاً. بعد الإرسال سيظهر الطلب مباشرة في «طلباتي» داخل حساب ذلك الموظف."
                : "Select the employee first. After submit, the request appears under My Requests in that employee’s account."}
            </p>
          </div>
          <label className="block">
            <span className="form-label">
              {ar ? "الموظف المعني *" : "Employee *"}
            </span>
            <select
              className="ios-field"
              value={onBehalfEmployeeId}
              onChange={(e) => setOnBehalfEmployeeId(e.target.value)}
            >
              <option value="">
                {ar ? "اختر موظفاً…" : "Select employee…"}
              </option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeNumber} — {e.firstNameEn} {e.lastNameEn}
                </option>
              ))}
            </select>
          </label>
          {onBehalfEmployeeId ? (
            <p className="text-[12px] font-medium text-[var(--semantic-success-fg)]">
              {ar ? "سيتم إنشاء الطلب لحساب: " : "Request will be created for: "}
              {employees.find((e) => e.id === onBehalfEmployeeId)
                ? `${employees.find((e) => e.id === onBehalfEmployeeId)!.employeeNumber} · ${employees.find((e) => e.id === onBehalfEmployeeId)!.firstNameEn} ${employees.find((e) => e.id === onBehalfEmployeeId)!.lastNameEn}`
                : onBehalfEmployeeId}
            </p>
          ) : (
            <p className="text-[12px] text-amber-800">
              {ar
                ? "لم يُحدَّد موظف بعد — حدّد الموظف قبل إرسال الطلب."
                : "No employee selected yet — pick one before submitting."}
            </p>
          )}
        </section>
      ) : null}

      {step === 0 && (
        <section className="hr-card space-y-5 p-6">
          <p className="label-caps">{ar ? "اختيار الطلب" : "Select request"}</p>
          {loading ? (
            <p className="text-sm text-[#071D27]/60">
              {ar ? "جاري التحميل…" : "Loading…"}
            </p>
          ) : null}
          {!loading && definitions.length === 0 ? (
            <div className="space-y-2 text-sm text-[var(--text-taupe)]">
              <p>
                {ar
                  ? "لا توجد أنواع طلبات مفعّلة لهذه الشركة."
                  : "No request types are active for this company."}
              </p>
              <button type="button" className="dash-chip" onClick={reload}>
                {ar ? "تحديث" : "Refresh"}
              </button>
            </div>
          ) : null}

          <div className="form-grid">
            <label className="block">
              <span className="form-label">
                {ar ? "الفئة الرئيسية" : "Main category"}
              </span>
              <select
                className="ios-field"
                value={categoryCode}
                onChange={(e) => {
                  setCategoryCode(e.target.value);
                  setCode("");
                }}
              >
                <option value="">{ar ? "اختر الفئة…" : "Select category…"}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.code ?? cat.id}>
                    {ar ? cat.nameAr : cat.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="form-label">
                {ar ? "نوع الطلب" : "Request type"}
              </span>
              <select
                className="ios-field"
                value={code}
                disabled={!categoryCode}
                onChange={(e) => setCode(e.target.value)}
              >
                <option value="">
                  {ar ? "اختر النوع…" : "Select type…"}
                </option>
                {typeOptions.map((d) => (
                  <option key={d.id} value={d.code}>
                    {ar ? d.nameAr : d.nameEn}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selected ? (
            <p className="text-[13px] text-[#071D27]/60">
              {ar ? selected.descriptionAr : selected.descriptionEn}
            </p>
          ) : null}

          <button
            type="button"
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
            disabled={!selected}
            onClick={() => {
              if (!selected) return;
              setStep(1);
              setEligibility(null);
              setPayload({});
              setDescription("");
              setFiles({});
              setImagePreview(null);
            }}
          >
            {ar ? "متابعة" : "Continue"}
          </button>
        </section>
      )}

      {step >= 1 && selected && (
        <section className="hr-card space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-semibold text-[#071D27]">
                {ar ? selected.nameAr : selected.nameEn}
              </h2>
              <p className="mt-1 text-[13px] text-[#071D27]/60">
                {ar ? selected.descriptionAr : selected.descriptionEn}
              </p>
            </div>
            <button type="button" className="dash-chip" onClick={() => setStep(0)}>
              {ar ? "تغيير النوع" : "Change type"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={checkEligibility}
            >
              {ar ? "التحقق من الأهلية" : "Check eligibility"}
            </button>
            {eligibility ? (
              <span
                className={`rounded-[0.75rem] px-3 py-2 text-[12px] font-medium ${
                  eligibility.eligible
                    ? "bg-[var(--semantic-success-bg)] text-[var(--semantic-success-fg)]"
                    : "bg-amber-50 text-amber-900"
                }`}
              >
                {eligibility.eligible
                  ? ar
                    ? "مؤهل حسب السياسة الحالية"
                    : "Eligible under current policy"
                  : ar
                    ? "غير مؤهل / يحتاج مراجعة"
                    : "Not eligible / needs review"}
              </span>
            ) : null}
          </div>
          {eligibility && eligibility.reasons.length > 0 ? (
            <ul className="list-disc ps-5 text-[12px] text-[var(--text-taupe)]">
              {eligibility.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : null}

          {isVisa ? (
            <div className="rounded-[0.9rem] border border-[#071D27]/08 bg-[#F4F7F9] px-4 py-3 text-[13px] text-[#071D27]/80">
              {ar ? "تأشيرة خروج وعودة" : "Exit Entry Visa"}
            </div>
          ) : null}

          {(eligibility?.linkedPolicies?.length ?? 0) > 0 ? (
            <div className="rounded-xl border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-4 py-3 space-y-2">
              <p className="text-[13px] font-semibold text-[var(--semantic-info-fg)]">
                {ar ? "السياسات المرتبطة بهذا الطلب" : "HR policies linked to this request"}
              </p>
              <p className="text-[12px] text-[var(--semantic-info-fg)]/80">
                {ar
                  ? "تُطبَّق هذه السياسات تلقائياً عند الإرسال والمعالجة."
                  : "These policies are applied automatically when the request is submitted and processed."}
              </p>
              <ul className="space-y-1 text-[12px]">
                {eligibility!.linkedPolicies!.map((p) => (
                  <li key={p.id}>
                    <a
                      href={`/knowledge`}
                      className="font-medium text-[var(--semantic-info-fg)] underline underline-offset-2"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {p.folder} · {p.title}
                    </a>
                  </li>
                ))}
              </ul>
              <label className="flex items-start gap-2 text-[12px] text-[var(--semantic-info-fg)]">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={policyAck}
                  onChange={(e) => setPolicyAck(e.target.checked)}
                />
                <span>
                  {ar
                    ? "أؤكد الاطلاع على السياسات المرتبطة وتطبيقها على هذا الطلب."
                    : "I acknowledge the linked policies and that they apply to this request."}
                </span>
              </label>
            </div>
          ) : null}

          <div className="form-grid">
            {!isVisa ? (
              <label className="form-span-2 block">
                <span className="form-label">{ar ? "الوصف" : "Description"}</span>
                <textarea
                  className="ios-field"
                  placeholder={
                    ar
                      ? "اكتب تفاصيل الطلب التي يحتاجها المُعتمد (السبب، التواريخ، الملاحظات)…"
                      : "Add details the approver needs (reason, dates, notes)…"
                  }
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <span className="mt-1 block text-[11px] text-[var(--text-taupe)]">
                  {ar
                    ? "«طلباتي» تعرض قائمة الطلبات. حقل الوصف جزء من محتوى الطلب نفسه — يقرأه المُعتمدون عند المراجعة، وليس تكراراً للقائمة."
                    : "“My Requests” is the list of your submissions. Description is the body of this request — what approvers read during review — not a duplicate of the list."}
                </span>
              </label>
            ) : null}

            {schemaFields.map((field) => {
              const label = fieldLabel(field.key, ar);
              const isWide =
                field.type === "textarea" ||
                field.type === "file" ||
                field.type === "image" ||
                field.type === "radio" ||
                field.key === "reason" ||
                field.key === "purpose" ||
                field.key === "travelPurpose" ||
                field.key === "description";
              const common = {
                className: "ios-field",
                value: payload[field.key] ?? "",
                onChange: (
                  e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
                ) => setPayload((p) => ({ ...p, [field.key]: e.target.value })),
                required: Boolean(field.required),
              };

              if (field.type === "radio") {
                return (
                  <div key={field.key} className={`block ${isWide ? "form-span-2" : ""}`}>
                    <span className="form-label">
                      {label}
                      {field.required ? " *" : ""}
                    </span>
                    <div className="mt-2 flex flex-wrap gap-4">
                      {(field.options ?? []).map((opt) => (
                        <label key={opt} className="inline-flex items-center gap-2 text-[13px]">
                          <input
                            type="radio"
                            name={field.key}
                            value={opt}
                            checked={(payload[field.key] ?? "") === opt}
                            onChange={() =>
                              setPayload((p) => ({ ...p, [field.key]: opt }))
                            }
                          />
                          {optionLabel(opt, ar)}
                        </label>
                      ))}
                    </div>
                  </div>
                );
              }

              if (field.type === "file" || field.type === "image") {
                const picked = files[field.key];
                return (
                  <div key={field.key} className="form-span-2 block space-y-2">
                    <span className="form-label">
                      {label}
                      {field.required ? " *" : ""}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className="ios-field flex-1"
                        readOnly
                        value={picked?.name ?? ""}
                        placeholder={ar ? "اختر ملفاً…" : "Select File..."}
                      />
                      <label className="dash-chip cursor-pointer">
                        {ar ? "استعراض…" : "Browse..."}
                        <input
                          type="file"
                          className="hidden"
                          accept={field.type === "image" ? "image/*" : undefined}
                          onChange={(e) => {
                            onPickFile(
                              field.key,
                              e.target.files?.[0] ?? null,
                              field.type === "image",
                            );
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {ar ? "الحد الأقصى لحجم الملف (4,000 كيلوبايت)" : "Max File Size (4,000 KB)"}
                    </p>
                    {field.type === "image" ? (
                      <div className="flex min-h-[140px] items-center justify-center overflow-hidden rounded-[0.9rem] bg-[#C9CED3]">
                        {imagePreview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imagePreview}
                            alt=""
                            className="max-h-56 w-full object-contain"
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              }

              return (
                <label
                  key={field.key}
                  className={`block ${isWide ? "form-span-2" : ""}`}
                >
                  <span className="form-label">
                    {label}
                    {field.required ? " *" : ""}
                  </span>
                  {field.type === "textarea" ? (
                    <textarea {...common} rows={4} />
                  ) : field.type === "select" ? (
                    <select {...common}>
                      <option value="">{ar ? "اختر…" : "Select…"}</option>
                      {field.optionsSource === "assets"
                        ? assets.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.assetTag} — {a.name} ({a.status})
                            </option>
                          ))
                        : null}
                      {field.options?.length
                        ? field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {optionLabel(opt, ar)}
                            </option>
                          ))
                        : null}
                      {!field.options?.length &&
                      field.optionsSource !== "assets" &&
                      field.key === "currency" ? (
                        <>
                          <option value="SAR">SAR</option>
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                        </>
                      ) : null}
                      {!field.options?.length && field.key === "language" ? (
                        <>
                          <option value="AR">{ar ? "العربية" : "Arabic"}</option>
                          <option value="EN">{ar ? "الإنجليزية" : "English"}</option>
                          <option value="BOTH">{ar ? "ثنائي اللغة" : "Bilingual"}</option>
                        </>
                      ) : null}
                      {!field.options?.length && field.key === "tripType" ? (
                        <>
                          <option value="ONE_WAY">{ar ? "ذهاب فقط" : "One way"}</option>
                          <option value="ROUND">{ar ? "ذهاب وعودة" : "Round trip"}</option>
                        </>
                      ) : null}
                      {!field.options?.length && field.key === "travelClass" ? (
                        <>
                          <option value="ECONOMY">{ar ? "اقتصادية" : "Economy"}</option>
                          <option value="BUSINESS">{ar ? "رجال أعمال" : "Business"}</option>
                        </>
                      ) : null}
                      {!field.options?.length && field.key === "salaryDisclosure" ? (
                        <>
                          <option value="HIDE">{ar ? "بدون راتب" : "Hide salary"}</option>
                          <option value="SHOW">{ar ? "إظهار الراتب" : "Show salary"}</option>
                        </>
                      ) : null}
                    </select>
                  ) : (
                    <input
                      {...common}
                      type={
                        field.type === "number"
                          ? "number"
                          : field.type === "date"
                            ? "date"
                            : field.type === "time"
                              ? "time"
                              : "text"
                      }
                      placeholder={
                        field.type === "date"
                          ? "dd-mm-yyyy"
                          : field.type === "number"
                            ? "0"
                            : undefined
                      }
                    />
                  )}
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[#071D27]/06 pt-4">
            <button
              type="button"
              className="dash-chip h-11"
              disabled={busy}
              onClick={() => save(false)}
            >
              {ar ? "حفظ مسودة" : "Save draft"}
            </button>
            <button
              type="button"
              className="dash-primary-btn h-11 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em]"
              disabled={busy}
              onClick={() => save(true)}
            >
              {ar ? "إرسال الطلب" : "Submit request"}
            </button>
            <button
              type="button"
              className="dash-chip h-11"
              onClick={() => router.push("/requests")}
            >
              {ar ? "إلغاء" : "Cancel"}
            </button>
          </div>
        </section>
      )}

      {step >= 1 && !selected && !loading ? (
        <p className="text-sm text-[#071D27]/60">
          {ar
            ? "نوع الطلب غير متاح. اختر نوعاً آخر."
            : "Selected request type is unavailable. Choose another."}
        </p>
      ) : null}
    </div>
  );
}

export default function NewServiceRequestPage() {
  return (
    <Suspense fallback={<p className="p-4 text-sm opacity-70">Loading…</p>}>
      <NewServiceRequestForm />
    </Suspense>
  );
}
