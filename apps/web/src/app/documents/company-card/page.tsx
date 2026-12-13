"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Printer, Save, Upload, X } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiGet, apiPatch, apiUpload } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useToastStore } from "@/stores/toast-store";

type BrandAsset = { id?: string; kind: string; label?: string | null; fileUrl: string };

type CompanyDetail = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  tradeNameEn?: string | null;
  tradeNameAr?: string | null;
  crNumber?: string | null;
  taxNumber?: string | null;
  nationalAddress?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  brandAssets?: BrandAsset[];
};

type CardFields = {
  nameEn: string;
  nameAr: string;
  tradeNameEn: string;
  tradeNameAr: string;
  crNumber: string;
  taxNumber: string;
  nationalAddress: string;
  email: string;
  phone: string;
  website: string;
};

/** Image slots this page manages. Other brand assets are preserved untouched. */
const SLOTS = [
  { kind: "LETTERHEAD", purpose: "LETTERHEAD", en: "A4 letterhead", ar: "ورقة الرأس A4", hintEn: "Full-page PNG or WebP, A4 proportions. Used as the page background.", hintAr: "صورة كاملة بنسبة A4. تُستخدم خلفية للصفحة." },
  { kind: "STAMP", purpose: "STAMP", en: "Company stamp", ar: "ختم الشركة", hintEn: "Transparent PNG. Placed at the bottom of the letter.", hintAr: "PNG شفافة. تُوضع أسفل الخطاب." },
  { kind: "LOGO", purpose: "LOGO", en: "Logo", ar: "الشعار", hintEn: "Logo shown across the platform.", hintAr: "الشعار المعروض في المنصة." },
] as const;

const SYSTEM_KINDS = ["THEME_CONFIG", "FIELD_CUSTOMIZATION"];

const EMPTY: CardFields = {
  nameEn: "",
  nameAr: "",
  tradeNameEn: "",
  tradeNameAr: "",
  crNumber: "",
  taxNumber: "",
  nationalAddress: "",
  email: "",
  phone: "",
  website: "",
};

export default function CompanyCardPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeCompany = useAuthStore((s) => s.activeCompany);
  const canEdit = useAuthStore((s) => s.can("companies.update"));
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);

  const [fields, setFields] = useState<CardFields>(EMPTY);
  const [saved, setSaved] = useState<CardFields>(EMPTY);
  const [assets, setAssets] = useState<BrandAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    let cancelled = false;
    apiGet<CompanyDetail>(`/companies/${activeCompany.id}`, accessToken, activeCompany.id)
      .then((c) => {
        if (cancelled) return;
        const f: CardFields = {
          nameEn: c.nameEn ?? "",
          nameAr: c.nameAr ?? "",
          tradeNameEn: c.tradeNameEn ?? "",
          tradeNameAr: c.tradeNameAr ?? "",
          crNumber: c.crNumber ?? "",
          taxNumber: c.taxNumber ?? "",
          nationalAddress: c.nationalAddress ?? "",
          email: c.email ?? "",
          phone: c.phone ?? "",
          website: c.website ?? "",
        };
        setFields(f);
        setSaved(f);
        setAssets(c.brandAssets ?? []);
      })
      .catch((err) => toastError(ar ? "تعذر تحميل البطاقة" : "Could not load the card", err instanceof Error ? err.message : undefined))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, activeCompany?.id]);

  const dirty = JSON.stringify(fields) !== JSON.stringify(saved);
  const slotUrl = (kind: string) => assets.find((a) => a.kind === kind)?.fileUrl ?? null;
  const letterhead = slotUrl("LETTERHEAD");
  const stamp = slotUrl("STAMP");
  const logo = slotUrl("LOGO");

  const setField = (k: keyof CardFields, v: string) => setFields((f) => ({ ...f, [k]: v }));

  async function uploadSlot(kind: string, purpose: string, file: File) {
    if (!accessToken || !activeCompany) return;
    if (!file.type.startsWith("image/")) {
      toastError(ar ? "اختر صورة فقط" : "Choose an image file");
      return;
    }
    setBusy(kind);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiUpload<{ url: string }>(
        `/media/upload?purpose=${purpose}`,
        accessToken,
        fd,
        activeCompany.id,
      );
      setAssets((list) => {
        const existing = list.find((a) => a.kind === kind);
        if (existing) return list.map((a) => (a.kind === kind ? { ...a, fileUrl: res.url } : a));
        return [...list, { kind, fileUrl: res.url }];
      });
      toastSuccess(ar ? "تم رفع الصورة" : "Image uploaded", ar ? "اضغط حفظ لتثبيت التغيير." : "Press Save to keep the change.");
    } catch (err) {
      toastError(ar ? "تعذر رفع الصورة" : "Upload failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  function removeSlot(kind: string) {
    setAssets((list) => list.filter((a) => a.kind !== kind));
  }

  async function save() {
    if (!accessToken || !activeCompany) return;
    if (!fields.nameEn.trim() || !fields.nameAr.trim()) {
      toastError(ar ? "الاسم بالعربي والإنجليزي مطلوب" : "English and Arabic names are required");
      return;
    }
    setBusy("save");
    try {
      // Send every non-system asset (including ones this page does not edit) so none are removed.
      const brandAssets = assets
        .filter((a) => a.kind && a.fileUrl && !SYSTEM_KINDS.includes(a.kind))
        .map((a) => ({ id: a.id, kind: a.kind, label: a.label || undefined, fileUrl: a.fileUrl }));
      const updated = await apiPatch<CompanyDetail>(
        `/companies/${activeCompany.id}`,
        accessToken,
        { ...fields, brandAssets },
        activeCompany.id,
      );
      const next: CardFields = {
        nameEn: updated.nameEn ?? "",
        nameAr: updated.nameAr ?? "",
        tradeNameEn: updated.tradeNameEn ?? "",
        tradeNameAr: updated.tradeNameAr ?? "",
        crNumber: updated.crNumber ?? "",
        taxNumber: updated.taxNumber ?? "",
        nationalAddress: updated.nationalAddress ?? "",
        email: updated.email ?? "",
        phone: updated.phone ?? "",
        website: updated.website ?? "",
      };
      setFields(next);
      setSaved(next);
      setAssets(updated.brandAssets ?? []);
      toastSuccess(ar ? "تم حفظ بطاقة الشركة" : "Company card saved");
    } catch (err) {
      toastError(ar ? "تعذر الحفظ" : "Could not save", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  const inputClass = "ios-field";
  const fieldRows: Array<{ k: keyof CardFields; en: string; ar: string; dir?: "ltr" | "rtl"; required?: boolean }> = useMemo(
    () => [
      { k: "nameEn", en: "Company name (English)", ar: "اسم الشركة (إنجليزي)", dir: "ltr", required: true },
      { k: "nameAr", en: "Company name (Arabic)", ar: "اسم الشركة (عربي)", dir: "rtl", required: true },
      { k: "tradeNameEn", en: "Trade name (English)", ar: "الاسم التجاري (إنجليزي)", dir: "ltr" },
      { k: "tradeNameAr", en: "Trade name (Arabic)", ar: "الاسم التجاري (عربي)", dir: "rtl" },
      { k: "crNumber", en: "Commercial registration no.", ar: "رقم السجل التجاري", dir: "ltr" },
      { k: "taxNumber", en: "Tax number", ar: "الرقم الضريبي", dir: "ltr" },
      { k: "nationalAddress", en: "National address", ar: "العنوان الوطني", dir: "ltr" },
      { k: "phone", en: "Phone", ar: "الهاتف", dir: "ltr" },
      { k: "email", en: "Email", ar: "البريد الإلكتروني", dir: "ltr" },
      { k: "website", en: "Website", ar: "الموقع", dir: "ltr" },
    ],
    [],
  );

  if (loading) {
    return <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">Loading…</div>;
  }

  return (
    <div className="page-stack">
      <style>{`
        @media print {
          @page { size: A4; margin: 0; }
          body * { visibility: hidden !important; }
          #company-card-sheet, #company-card-sheet * { visibility: visible !important; }
          #company-card-sheet { position: fixed !important; inset: 0 !important; width: 210mm !important; height: 297mm !important; box-shadow: none !important; border-radius: 0 !important; }
        }
      `}</style>

      <PageHeader
        title={ar ? "بطاقة الشركة" : "Company card"}
        description={
          ar
            ? "بيانات الشركة وورقة الرأس والختم التي تظهر في الخطابات الرسمية. راجع المعاينة ثم احفظ، ويمكنك الطباعة أو الحفظ كـ PDF."
            : "Company details, letterhead and stamp used on official letters. Review the preview, then save. You can print or save it as PDF."
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="hr-card space-y-4 p-5">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              {ar ? "بيانات الشركة" : "Company details"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {fieldRows.map((r) => (
                <label key={r.k} className="block space-y-1.5">
                  <span className="text-[12px] font-semibold text-[var(--text-taupe)]">
                    {ar ? r.ar : r.en}
                    {r.required ? " *" : ""}
                  </span>
                  <input
                    className={inputClass}
                    dir={r.dir}
                    value={fields[r.k]}
                    disabled={!canEdit}
                    onChange={(e) => setField(r.k, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="hr-card space-y-4 p-5">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              {ar ? "الصور" : "Images"}
            </h3>
            {SLOTS.map((slot) => {
              const url = slotUrl(slot.kind);
              return (
                <div key={slot.kind} className="flex items-center gap-4 rounded-[0.9rem] border border-[var(--border-subtle)] bg-white p-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--surface-mist)]">
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt="" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-[var(--text-taupe)]">{ar ? "لا توجد" : "None"}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">{ar ? slot.ar : slot.en}</div>
                    <p className="text-[11px] text-[var(--text-taupe)]">{ar ? slot.hintAr : slot.hintEn}</p>
                  </div>
                  {canEdit ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <input
                        ref={(el) => {
                          fileRefs.current[slot.kind] = el;
                        }}
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void uploadSlot(slot.kind, slot.purpose, file);
                        }}
                      />
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => fileRefs.current[slot.kind]?.click()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-[12px] font-semibold text-[var(--text-primary)] disabled:opacity-50"
                      >
                        <Upload size={13} />
                        {busy === slot.kind ? (ar ? "جاري الرفع…" : "Uploading…") : url ? (ar ? "استبدال" : "Replace") : ar ? "رفع" : "Upload"}
                      </button>
                      {url ? (
                        <button
                          type="button"
                          title={ar ? "إزالة" : "Remove"}
                          disabled={busy !== null}
                          onClick={() => removeSlot(slot.kind)}
                          className="rounded-lg p-2 text-[var(--text-taupe)] hover:bg-[var(--surface-mist)]"
                        >
                          <X size={14} />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {canEdit ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void save()}
                className="dash-primary-btn inline-flex h-11 items-center gap-2 rounded-[0.9rem] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
              >
                <Save size={14} />
                {busy === "save" ? (ar ? "جاري الحفظ…" : "Saving…") : ar ? "حفظ" : "Save"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-11 items-center gap-2 rounded-[0.9rem] border border-[var(--border-subtle)] bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-primary)]"
              >
                <Printer size={14} />
                {ar ? "طباعة / حفظ PDF" : "Print / Save PDF"}
              </button>
              {dirty ? (
                <span className="text-[12px] text-[var(--semantic-warning-fg)]">
                  {ar ? "توجد تغييرات غير محفوظة" : "You have unsaved changes"}
                </span>
              ) : null}
            </div>
          ) : (
            <p className="text-[12px] text-[var(--text-taupe)]">
              {ar ? "لا تملك صلاحية تعديل بطاقة الشركة." : "You don't have permission to edit the company card."}
            </p>
          )}
        </div>

        <div className="space-y-3 xl:sticky xl:top-24 xl:self-start">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            {ar ? "معاينة الورقة (A4)" : "Sheet preview (A4)"}
          </h3>
          <CardSheet fields={fields} letterhead={letterhead} stamp={stamp} logo={logo} ar={ar} />
        </div>
      </div>
    </div>
  );
}

function CardSheet({
  fields,
  letterhead,
  stamp,
  logo,
  ar,
}: {
  fields: CardFields;
  letterhead: string | null;
  stamp: string | null;
  logo: string | null;
  ar: boolean;
}) {
  const nameEn = fields.tradeNameEn || fields.nameEn;
  const nameAr = fields.tradeNameAr || fields.nameAr;
  const details = [
    fields.crNumber && `${ar ? "السجل التجاري" : "CR"}: ${fields.crNumber}`,
    fields.taxNumber && `${ar ? "الرقم الضريبي" : "VAT"}: ${fields.taxNumber}`,
    fields.nationalAddress && `${ar ? "العنوان" : "Address"}: ${fields.nationalAddress}`,
    fields.phone && `${ar ? "الهاتف" : "Tel"}: ${fields.phone}`,
    fields.email && `${ar ? "البريد" : "Email"}: ${fields.email}`,
    fields.website && `${ar ? "الموقع" : "Web"}: ${fields.website}`,
  ].filter(Boolean) as string[];

  return (
    <div
      id="company-card-sheet"
      className="relative mx-auto w-full max-w-[520px] overflow-hidden rounded-[0.6rem] bg-white shadow-[var(--shadow-elevated)]"
      style={{ aspectRatio: "210 / 297" }}
    >
      {letterhead ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={letterhead} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-x-0 top-0 h-[16%] bg-[var(--charcoal)]" />
      )}

      <div className="absolute inset-x-[9%] top-[8%] flex items-start justify-between gap-4" style={{ color: letterhead ? "var(--charcoal)" : "#fff" }}>
        <div className="min-w-0 text-start" dir="ltr">
          <div className="text-[15px] font-semibold leading-tight">{nameEn || "Company name"}</div>
        </div>
        <div className="min-w-0 text-end" dir="rtl">
          <div className="text-[15px] font-semibold leading-tight">{nameAr || "اسم الشركة"}</div>
        </div>
      </div>

      {!letterhead && logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="absolute start-[9%] top-[3%] h-[6%] object-contain" />
      ) : null}

      <div className="absolute inset-x-[9%] top-[30%] space-y-3 text-[11px] leading-relaxed text-[var(--charcoal)]/70">
        <div className="h-2 w-3/5 rounded bg-[var(--surface-mist)]" />
        <div className="h-2 w-full rounded bg-[var(--surface-mist)]" />
        <div className="h-2 w-11/12 rounded bg-[var(--surface-mist)]" />
        <div className="h-2 w-4/5 rounded bg-[var(--surface-mist)]" />
      </div>

      {stamp ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stamp} alt="" className="absolute bottom-[14%] end-[9%] w-[26%] object-contain" />
      ) : null}

      <div className="absolute inset-x-[9%] bottom-[5%] border-t border-[var(--border-subtle)] pt-2 text-center text-[9.5px] text-[var(--charcoal)]/70">
        {details.length ? details.join("  ·  ") : ar ? "أضف بيانات الشركة لتظهر هنا" : "Add company details to show them here"}
      </div>
    </div>
  );
}
