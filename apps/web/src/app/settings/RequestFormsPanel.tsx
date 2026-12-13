"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, EyeOff, Plus, RotateCcw, Trash2 } from "lucide-react";
import { EntityModal } from "@/components/ui/EntityModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { fieldClass, selectClass } from "@/components/ui/AdvancedFilterPanel";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { FIELD_LABELS } from "@/lib/service-field-labels";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useToastStore } from "@/stores/toast-store";
import { tr } from "@/i18n/tr";

type ApiField = {
  key: string;
  type: string;
  required?: boolean;
  options?: string[];
  optionsSource?: string;
  labelEn?: string;
  labelAr?: string;
  hidden?: boolean;
  custom?: boolean;
};

type Definition = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  defaultSlaHours: number;
  isActive: boolean;
  customized: boolean;
  fields: ApiField[];
};

type Category = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  definitions: Definition[];
};

type DraftField = {
  key: string;
  type: string;
  custom: boolean;
  required: boolean;
  hidden: boolean;
  labelEn: string;
  labelAr: string;
  optionsText: string;
  optionsEditable: boolean;
  optionsSource?: string;
};

type Draft = {
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  defaultSlaHours: string;
  isActive: boolean;
  fields: DraftField[];
};

const NEW_FIELD_TYPES: Array<{ value: string; en: string; ar: string }> = [
  { value: "text", en: "Short text", ar: "نص قصير" },
  { value: "textarea", en: "Long text", ar: "نص طويل" },
  { value: "number", en: "Number", ar: "رقم" },
  { value: "date", en: "Date", ar: "تاريخ" },
  { value: "select", en: "Dropdown list", ar: "قائمة منسدلة" },
];

function typeLabel(type: string, ar: boolean) {
  const hit = NEW_FIELD_TYPES.find((t) => t.value === type);
  if (hit) return ar ? hit.ar : hit.en;
  const extra: Record<string, { en: string; ar: string }> = {
    radio: { en: "Choice", ar: "اختيار" },
    file: { en: "File", ar: "ملف" },
    image: { en: "Image", ar: "صورة" },
    boolean: { en: "Yes / No", ar: "نعم / لا" },
    time: { en: "Time", ar: "وقت" },
  };
  const e = extra[type];
  return e ? (ar ? e.ar : e.en) : type;
}

function toDraft(def: Definition): Draft {
  return {
    nameEn: def.nameEn,
    nameAr: def.nameAr,
    descriptionEn: def.descriptionEn ?? "",
    descriptionAr: def.descriptionAr ?? "",
    defaultSlaHours: String(def.defaultSlaHours),
    isActive: def.isActive,
    fields: def.fields.map((f) => ({
      key: f.key,
      type: f.type,
      custom: Boolean(f.custom),
      required: Boolean(f.required),
      hidden: Boolean(f.hidden),
      labelEn: f.labelEn ?? "",
      labelAr: f.labelAr ?? "",
      optionsText: (f.options ?? []).join("\n"),
      optionsEditable:
        ["select", "radio"].includes(f.type) && !f.optionsSource,
      optionsSource: f.optionsSource,
    })),
  };
}

function slugKey(label: string) {
  const words = label
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return `custom_${Math.random().toString(36).slice(2, 6)}`;
  const camel = words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
  return /^[a-z]/.test(camel) ? camel.slice(0, 40) : `f${camel}`.slice(0, 40);
}

export function RequestFormsPanel() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany } = useAuthStore();
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);
  const { data, loading, error, reload } = useCompanyApi<Category[]>("/services/admin/definitions");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Definition | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newField, setNewField] = useState({
    labelEn: "",
    labelAr: "",
    key: "",
    type: "text",
    required: false,
    optionsText: "",
  });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? [])
      .map((c) => ({
        ...c,
        definitions: c.definitions.filter(
          (d) =>
            !needle ||
            d.code.toLowerCase().includes(needle) ||
            d.nameEn.toLowerCase().includes(needle) ||
            d.nameAr.includes(q.trim()),
        ),
      }))
      .filter((c) => c.definitions.length > 0);
  }, [data, q]);

  function open(def: Definition) {
    setEditing(def);
    setDraft(toDraft(def));
    setNewField({ labelEn: "", labelAr: "", key: "", type: "text", required: false, optionsText: "" });
  }

  function close() {
    setEditing(null);
    setDraft(null);
  }

  function patchField(index: number, patch: Partial<DraftField>) {
    setDraft((d) =>
      d
        ? { ...d, fields: d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)) }
        : d,
    );
  }

  function moveField(index: number, delta: -1 | 1) {
    setDraft((d) => {
      if (!d) return d;
      const next = [...d.fields];
      const j = index + delta;
      if (j < 0 || j >= next.length) return d;
      [next[index], next[j]] = [next[j], next[index]];
      return { ...d, fields: next };
    });
  }

  function addCustomField() {
    if (!draft) return;
    const labelEn = newField.labelEn.trim();
    if (!labelEn) {
      toastError(tr("Label (EN) is required", "التسمية بالإنجليزية مطلوبة"));
      return;
    }
    const key = (newField.key.trim() || slugKey(labelEn)).slice(0, 40);
    if (!/^[a-z][a-zA-Z0-9_]{1,40}$/.test(key)) {
      toastError(
        tr("Invalid field key", "مفتاح الحقل غير صالح"),
        tr(
          "Use letters and digits, starting with a lowercase letter",
          "استخدم حروفاً وأرقاماً وابدأ بحرف إنجليزي صغير",
        ),
      );
      return;
    }
    if (draft.fields.some((f) => f.key === key)) {
      toastError(tr("A field with this key already exists", "يوجد حقل بنفس المفتاح"));
      return;
    }
    if (newField.type === "select" && !newField.optionsText.trim()) {
      toastError(tr("Add at least one option", "أضف خياراً واحداً على الأقل"));
      return;
    }
    setDraft({
      ...draft,
      fields: [
        ...draft.fields,
        {
          key,
          type: newField.type,
          custom: true,
          required: newField.required,
          hidden: false,
          labelEn,
          labelAr: newField.labelAr.trim(),
          optionsText: newField.optionsText,
          optionsEditable: newField.type === "select",
        },
      ],
    });
    setNewField({ labelEn: "", labelAr: "", key: "", type: "text", required: false, optionsText: "" });
  }

  async function save() {
    if (!accessToken || !activeCompany || !editing || !draft) return;
    if (!draft.nameEn.trim() || !draft.nameAr.trim()) {
      toastError(tr("Both names are required", "الاسمان بالعربية والإنجليزية مطلوبان"));
      return;
    }
    setBusy(true);
    try {
      await apiPatch(
        `/services/admin/definitions/${editing.id}`,
        accessToken,
        {
          nameEn: draft.nameEn,
          nameAr: draft.nameAr,
          descriptionEn: draft.descriptionEn,
          descriptionAr: draft.descriptionAr,
          defaultSlaHours: Number(draft.defaultSlaHours) || editing.defaultSlaHours,
          isActive: draft.isActive,
          fields: draft.fields.map((f) => ({
            key: f.key,
            type: f.type,
            custom: f.custom,
            required: f.required,
            hidden: f.hidden,
            labelEn: f.labelEn,
            labelAr: f.labelAr,
            ...(f.optionsEditable
              ? {
                  options: f.optionsText
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                }
              : {}),
          })),
        },
        activeCompany.id,
      );
      toastSuccess(tr("Request type updated", "تم تحديث نوع الطلب"), draft.nameEn);
      close();
      reload();
    } catch (err) {
      toastError(
        tr("Save failed", "فشل الحفظ"),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!accessToken || !activeCompany || !editing) return;
    setBusy(true);
    try {
      await apiPost(`/services/admin/definitions/${editing.id}/reset`, accessToken, {}, activeCompany.id);
      toastSuccess(tr("Defaults restored", "تمت استعادة الإعدادات الافتراضية"), editing.nameEn);
      setConfirmReset(false);
      // Reload the fresh definition into the editor
      const fresh = await apiGet<Category[]>("/services/admin/definitions", accessToken, activeCompany.id);
      const def = fresh.flatMap((c) => c.definitions).find((d) => d.id === editing.id);
      if (def) {
        setEditing(def);
        setDraft(toDraft(def));
      } else {
        close();
      }
      reload();
    } catch (err) {
      toastError(
        tr("Restore failed", "فشلت الاستعادة"),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="hr-card space-y-1 p-5">
        <h3 className="text-[15px] font-semibold text-[#071D27]">
          {tr("Request types & form fields", "أنواع الطلبات وحقول النماذج")}
        </h3>
        <p className="text-[12px] text-[#071D27]/60">
          {tr(
            "Edit any existing request type: rename it, change its description and SLA, rename fields (English/Arabic), make fields required or optional, hide fields, edit dropdown options, and add your own fields. Changes apply immediately to the “New request” form.",
            "عدّل أي نوع طلب موجود: غيّر اسمه ووصفه ومدة الاستجابة (SLA)، وأعد تسمية الحقول (بالعربية والإنجليزية)، واجعلها إلزامية أو اختيارية، وأخفِ الحقول، وعدّل خيارات القوائم، وأضف حقولك الخاصة. تظهر التغييرات فوراً في نموذج «طلب جديد».",
          )}
        </p>
        <input
          className={`${fieldClass} mt-3 max-w-sm`}
          placeholder={tr("Search request types…", "ابحث في أنواع الطلبات…")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {error ? (
        <div className="hr-card p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div>
      ) : null}
      {loading ? (
        <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">{tr("Loading…", "جارٍ التحميل…")}</div>
      ) : null}

      {filtered.map((cat) => (
        <section key={cat.id} className="hr-card p-5">
          <h4 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            {ar ? cat.nameAr : cat.nameEn}
          </h4>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cat.definitions.map((d) => (
              <article
                key={d.id}
                className={`flex flex-col justify-between rounded-xl border border-[#071D27]/08 bg-white p-4 ${
                  d.isActive ? "" : "opacity-60"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="text-[14px] font-semibold text-[#071D27]">{ar ? d.nameAr : d.nameEn}</h5>
                    <span className="shrink-0 text-[10px] text-[var(--text-muted)]">{d.code}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px] text-[var(--text-taupe)]">
                    {(ar ? d.descriptionAr : d.descriptionEn) || "—"}
                  </p>
                  <p className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="status-chip status-chip--neutral">
                      {d.fields.length} {tr("fields", "حقول")}
                    </span>
                    <span className="status-chip status-chip--neutral">SLA {d.defaultSlaHours}h</span>
                    {d.customized ? (
                      <span className="status-chip status-chip--info">{tr("Customized", "مخصّص")}</span>
                    ) : null}
                    {!d.isActive ? (
                      <span className="status-chip status-chip--warning">{tr("Disabled", "معطّل")}</span>
                    ) : null}
                  </p>
                </div>
                <button type="button" className="dash-chip mt-3 self-start" onClick={() => open(d)}>
                  {tr("Edit fields", "تعديل الحقول")}
                </button>
              </article>
            ))}
          </div>
        </section>
      ))}
      {!loading && !filtered.length ? (
        <div className="hr-card p-6 text-[13px] text-[var(--text-muted)]">
          {tr("No request types found.", "لا توجد أنواع طلبات.")}
        </div>
      ) : null}

      <EntityModal
        open={Boolean(editing && draft)}
        mode="edit"
        title={editing ? (ar ? editing.nameAr : editing.nameEn) : ""}
        onClose={close}
        onSave={save}
        busy={busy}
        maxWidthClass="max-w-3xl"
      >
        {draft && editing ? (
          <div className="max-h-[68vh] space-y-4 overflow-y-auto pe-1">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block">
                <span className="form-label">{tr("Name (EN)", "الاسم (EN)")}</span>
                <input
                  className={fieldClass}
                  value={draft.nameEn}
                  onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="form-label">{tr("Name (AR)", "الاسم (AR)")}</span>
                <input
                  className={fieldClass}
                  dir="rtl"
                  value={draft.nameAr}
                  onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="form-label">{tr("Description (EN)", "الوصف (EN)")}</span>
                <textarea
                  className={`${fieldClass} h-20 py-2`}
                  value={draft.descriptionEn}
                  onChange={(e) => setDraft({ ...draft, descriptionEn: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="form-label">{tr("Description (AR)", "الوصف (AR)")}</span>
                <textarea
                  className={`${fieldClass} h-20 py-2`}
                  dir="rtl"
                  value={draft.descriptionAr}
                  onChange={(e) => setDraft({ ...draft, descriptionAr: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="form-label">{tr("Response time (SLA, hours)", "مدة الاستجابة (SLA بالساعات)")}</span>
                <input
                  type="number"
                  min={1}
                  className={fieldClass}
                  value={draft.defaultSlaHours}
                  onChange={(e) => setDraft({ ...draft, defaultSlaHours: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 self-end pb-3 text-[13px]">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                />
                {tr("Available to employees", "متاح للموظفين")}
              </label>
            </div>

            <div className="space-y-2">
              <h4 className="text-[13px] font-semibold text-[#071D27]">
                {tr("Form fields", "حقول النموذج")} ({draft.fields.length})
              </h4>
              {draft.fields.map((f, i) => {
                const builtIn = FIELD_LABELS[f.key];
                return (
                  <div
                    key={f.key}
                    className={`space-y-2 rounded-xl border border-[#071D27]/10 bg-[#faf9f6] p-3 ${
                      f.hidden ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <code className="rounded bg-white px-1.5 py-0.5">{f.key}</code>
                        <span>{typeLabel(f.type, ar)}</span>
                        {f.custom ? (
                          <span className="status-chip status-chip--info">{tr("Custom", "مخصّص")}</span>
                        ) : null}
                        {f.hidden ? (
                          <span className="inline-flex items-center gap-1">
                            <EyeOff size={11} />
                            {tr("Hidden", "مخفي")}
                          </span>
                        ) : null}
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className="dash-chip !px-2 !py-1"
                          disabled={i === 0}
                          onClick={() => moveField(i, -1)}
                          aria-label={tr("Move up", "نقل لأعلى")}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          className="dash-chip !px-2 !py-1"
                          disabled={i === draft.fields.length - 1}
                          onClick={() => moveField(i, 1)}
                          aria-label={tr("Move down", "نقل لأسفل")}
                        >
                          <ArrowDown size={12} />
                        </button>
                        {f.custom ? (
                          <button
                            type="button"
                            className="dash-chip !px-2 !py-1 text-[var(--semantic-danger-fg)]"
                            onClick={() =>
                              setDraft({ ...draft, fields: draft.fields.filter((_, idx) => idx !== i) })
                            }
                            aria-label={tr("Remove field", "حذف الحقل")}
                          >
                            <Trash2 size={12} />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      <input
                        className={fieldClass}
                        placeholder={builtIn?.en ?? tr("Label (EN)", "التسمية (EN)")}
                        value={f.labelEn}
                        onChange={(e) => patchField(i, { labelEn: e.target.value })}
                      />
                      <input
                        className={fieldClass}
                        dir="rtl"
                        placeholder={builtIn?.ar ?? tr("Label (AR)", "التسمية (AR)")}
                        value={f.labelAr}
                        onChange={(e) => patchField(i, { labelAr: e.target.value })}
                      />
                    </div>
                    {f.optionsEditable ? (
                      <label className="block">
                        <span className="form-label">{tr("Options (one per line)", "الخيارات (سطر لكل خيار)")}</span>
                        <textarea
                          className={`${fieldClass} h-24 py-2`}
                          value={f.optionsText}
                          onChange={(e) => patchField(i, { optionsText: e.target.value })}
                        />
                      </label>
                    ) : f.optionsSource ? (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {tr(
                          "Options for this field come from company data (leave types / assets) — manage them in their own screens.",
                          "خيارات هذا الحقل تأتي من بيانات الشركة (أنواع الإجازات / الأصول) — أدرها من شاشاتها الخاصة.",
                        )}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-4 text-[12.5px]">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={f.required && !f.hidden}
                          disabled={f.hidden}
                          onChange={(e) => patchField(i, { required: e.target.checked })}
                        />
                        {tr("Required", "إلزامي")}
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={!f.hidden}
                          onChange={(e) =>
                            patchField(i, { hidden: !e.target.checked, ...(e.target.checked ? {} : { required: false }) })
                          }
                        />
                        {tr("Visible on the form", "ظاهر في النموذج")}
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 rounded-xl border border-dashed border-[#071D27]/20 p-3">
              <h4 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#071D27]">
                <Plus size={14} />
                {tr("Add a custom field", "إضافة حقل مخصّص")}
              </h4>
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  className={fieldClass}
                  placeholder={tr("Label (EN)", "التسمية (EN)")}
                  value={newField.labelEn}
                  onChange={(e) => setNewField({ ...newField, labelEn: e.target.value })}
                />
                <input
                  className={fieldClass}
                  dir="rtl"
                  placeholder={tr("Label (AR)", "التسمية (AR)")}
                  value={newField.labelAr}
                  onChange={(e) => setNewField({ ...newField, labelAr: e.target.value })}
                />
                <select
                  className={selectClass}
                  value={newField.type}
                  onChange={(e) => setNewField({ ...newField, type: e.target.value })}
                >
                  {NEW_FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {ar ? t.ar : t.en}
                    </option>
                  ))}
                </select>
                <input
                  className={fieldClass}
                  placeholder={tr("Field key (optional, e.g. projectName)", "مفتاح الحقل (اختياري، مثل projectName)")}
                  value={newField.key}
                  onChange={(e) => setNewField({ ...newField, key: e.target.value })}
                />
              </div>
              {newField.type === "select" ? (
                <textarea
                  className={`${fieldClass} h-20 py-2`}
                  placeholder={tr("Options (one per line)", "الخيارات (سطر لكل خيار)")}
                  value={newField.optionsText}
                  onChange={(e) => setNewField({ ...newField, optionsText: e.target.value })}
                />
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-[12.5px]">
                  <input
                    type="checkbox"
                    checked={newField.required}
                    onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                  />
                  {tr("Required", "إلزامي")}
                </label>
                <button type="button" className="dash-chip" onClick={addCustomField}>
                  {tr("Add field", "إضافة الحقل")}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#071D27]/8 pt-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                {tr(
                  "Built-in fields can be renamed, hidden or made optional but not deleted.",
                  "يمكن إعادة تسمية الحقول الأساسية أو إخفاؤها أو جعلها اختيارية لكن لا يمكن حذفها.",
                )}
              </p>
              {editing.customized ? (
                <button
                  type="button"
                  className="dash-chip inline-flex items-center gap-1.5"
                  disabled={busy}
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={12} />
                  {tr("Restore defaults", "استعادة الافتراضي")}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </EntityModal>

      <ConfirmDialog
        open={confirmReset}
        danger
        title={tr("Restore defaults?", "استعادة الإعدادات الافتراضية؟")}
        message={tr(
          "All your changes to this request type (names, fields, custom fields, SLA) will be replaced by the built-in defaults.",
          "سيتم استبدال جميع تعديلاتك على نوع الطلب هذا (الأسماء والحقول والحقول المخصصة وSLA) بالإعدادات الافتراضية.",
        )}
        confirmLabel={tr("Restore", "استعادة")}
        onCancel={() => setConfirmReset(false)}
        onConfirm={reset}
      />
    </div>
  );
}
