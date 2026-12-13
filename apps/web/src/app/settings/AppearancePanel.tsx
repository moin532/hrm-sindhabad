"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  applyTheme,
  isHexColor,
  luminance,
  normalizeTheme,
  themeToCssVars,
  type ThemeColorKey,
  type ThemeConfig,
} from "@/lib/theme";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useToastStore } from "@/stores/toast-store";

type ThemeResponse = { configured: boolean; theme: unknown };

const BASE_DEFAULTS = {
  primary: "#17232B",
  background: "#FAF9F6",
  success: "#707A45",
  warning: "#B8924A",
  danger: "#A45A4A",
};

type FieldDef = {
  key: ThemeColorKey;
  en: string;
  ar: string;
  hintEn: string;
  hintAr: string;
};

const ADVANCED_FIELDS: FieldDef[] = [
  { key: "primary", en: "Primary dark", ar: "اللون الأساسي الداكن", hintEn: "Sidebar, headings, hero panels, charts", hintAr: "الشريط الجانبي والعناوين واللوحات والمخططات" },
  { key: "background", en: "Page background", ar: "خلفية الصفحة", hintEn: "Main page canvas and soft tints", hintAr: "خلفية الصفحات والدرجات الفاتحة" },
  { key: "accentSoft", en: "Accent — light", ar: "اللون المميز — فاتح", hintEn: "Highlights, hover, secondary charts", hintAr: "التمييز والتمرير والمخططات الثانوية" },
  { key: "accentDeep", en: "Accent — deep", ar: "اللون المميز — داكن", hintEn: "Accent text, pressed states", hintAr: "نص التمييز وحالة الضغط" },
  { key: "accentMuted", en: "Accent — pale", ar: "اللون المميز — شاحب", hintEn: "Chip and badge backgrounds", hintAr: "خلفيات الشارات والوسوم" },
  { key: "success", en: "Success", ar: "النجاح", hintEn: "Present, approved, positive trends", hintAr: "الحضور والموافقة والاتجاهات الإيجابية" },
  { key: "warning", en: "Warning", ar: "تحذير", hintEn: "Late, pending, attention", hintAr: "التأخير والانتظار والتنبيه" },
  { key: "danger", en: "Danger", ar: "خطر", hintEn: "Absent, rejected, destructive", hintAr: "الغياب والرفض والحذف" },
];

function ColorField({
  label,
  hint,
  value,
  auto,
  onChange,
  onClear,
  autoLabel,
}: {
  label: string;
  hint?: string;
  value: string;
  auto?: boolean;
  onChange: (hex: string) => void;
  onClear?: () => void;
  autoLabel: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[0.9rem] border border-[var(--border-subtle)] bg-white p-3">
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold text-[var(--text-primary)]">{label}</span>
          {auto ? (
            <span className="rounded-full bg-[var(--surface-mist)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-taupe)]">
              {autoLabel}
            </span>
          ) : null}
        </div>
        {hint ? <p className="truncate text-[11px] text-[var(--text-taupe)]">{hint}</p> : null}
      </div>
      <input
        value={text}
        maxLength={7}
        spellCheck={false}
        dir="ltr"
        onChange={(e) => {
          const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
          setText(v);
          if (isHexColor(v)) onChange(v.toUpperCase());
        }}
        style={{ width: "6rem", flex: "0 0 6rem", height: "2.25rem", minHeight: "2.25rem" }}
        className="ios-field text-center font-mono text-[12px] uppercase"
      />
      {onClear && !auto ? (
        <button
          type="button"
          title={autoLabel}
          onClick={onClear}
          className="rounded-lg p-2 text-[var(--text-taupe)] hover:bg-[var(--surface-mist)]"
        >
          <RotateCcw size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function AppearancePanel() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeCompany = useAuthStore((s) => s.activeCompany);
  const canWrite = useAuthStore((s) => s.can("settings.write"));
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);

  const [saved, setSaved] = useState<ThemeConfig>(DEFAULT_THEME);
  const [draft, setDraft] = useState<ThemeConfig>(DEFAULT_THEME);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const savedRef = useRef<ThemeConfig>(DEFAULT_THEME);

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    let cancelled = false;
    apiGet<ThemeResponse>("/settings/theme", accessToken, activeCompany.id)
      .then((res) => {
        if (cancelled) return;
        const t = (res.configured ? normalizeTheme(res.theme) : null) ?? DEFAULT_THEME;
        setSaved(t);
        savedRef.current = t;
        setDraft(t);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [accessToken, activeCompany]);

  // Live preview: the whole app re-colors while the admin edits
  useEffect(() => {
    if (loading) return;
    applyTheme(draft, { cache: false });
  }, [draft, loading]);

  // Leaving the tab without saving restores the saved theme
  useEffect(() => {
    return () => applyTheme(savedRef.current, { cache: false });
  }, []);

  const derived = useMemo(() => themeToCssVars(draft), [draft]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const autoValue = (key: ThemeColorKey): string => {
    switch (key) {
      case "accentSoft":
        return derived["--gold-300"];
      case "accentDeep":
        return derived["--gold-600"];
      case "accentMuted":
        return derived["--gold-200"];
      default:
        return BASE_DEFAULTS[key as keyof typeof BASE_DEFAULTS];
    }
  };

  const setColor = (key: ThemeColorKey, hex: string) =>
    setDraft((d) => ({ ...d, preset: "custom", [key]: hex.toUpperCase() }));

  const clearColor = (key: ThemeColorKey) =>
    setDraft((d) => {
      const next = { ...d, preset: "custom" } as ThemeConfig;
      delete next[key];
      return next;
    });

  const lum = luminance(draft.accent);
  const contrastWarning = lum < 0.04 || lum > 0.7;

  async function save() {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost("/settings/theme", accessToken, draft, activeCompany.id);
      setSaved(draft);
      savedRef.current = draft;
      applyTheme(draft); // refresh cache
      toastSuccess(
        ar ? "تم حفظ المظهر" : "Theme saved",
        ar ? "سيظهر المظهر الجديد لجميع المستخدمين." : "The new look now applies for every user of this company.",
      );
    } catch (e) {
      toastError(ar ? "تعذّر حفظ المظهر" : "Could not save theme", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiDelete("/settings/theme", accessToken, activeCompany.id);
      setSaved(DEFAULT_THEME);
      savedRef.current = DEFAULT_THEME;
      setDraft(DEFAULT_THEME);
      applyTheme(DEFAULT_THEME);
      toastSuccess(ar ? "تمت استعادة المظهر الافتراضي" : "Default theme restored");
    } catch (e) {
      toastError(ar ? "تعذّر إعادة الضبط" : "Could not reset theme", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">Loading…</div>;
  }

  return (
    <div className="page-stack">
      <div className="hr-card space-y-4 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            {ar ? "مظهر النظام" : "System theme"}
          </h3>
          <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
            {ar
              ? "اختر اللون المميز للشركة (بدلاً من الذهبي). يتغير فوراً في كل الصفحات والمخططات والإشعارات لجميع المستخدمين بعد الحفظ."
              : "Choose the company accent color (instead of gold). After saving it updates every page, chart and highlight for all users."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {THEME_PRESETS.map((p) => {
            const active = draft.preset === p.id;
            const vars = themeToCssVars(p.theme);
            return (
              <button
                key={p.id}
                type="button"
                disabled={!canWrite}
                onClick={() => setDraft({ ...p.theme })}
                className={`group relative rounded-[1rem] border p-3 text-start transition ${
                  active
                    ? "border-[var(--gold)] shadow-[0_0_0_3px_rgb(var(--gold-rgb)/0.2)]"
                    : "border-[var(--border-subtle)] hover:border-[var(--gold-300)]"
                } bg-white disabled:opacity-60`}
              >
                <div className="flex h-9 overflow-hidden rounded-lg">
                  <span className="flex-1" style={{ background: p.theme.primary ?? BASE_DEFAULTS.primary }} />
                  <span className="flex-[2]" style={{ background: p.theme.accent }} />
                  <span className="flex-1" style={{ background: vars["--gold-200"] ?? "#E8DCC2" }} />
                </div>
                <div className="mt-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {ar ? p.nameAr : p.nameEn}
                </div>
                {active ? (
                  <span className="absolute end-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--gold)] text-white">
                    <Check size={12} strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <ColorField
          label={ar ? "اللون المميز المخصص" : "Custom accent color"}
          hint={ar ? "اختر أي لون — تُشتق بقية الدرجات تلقائياً" : "Pick any color — the full shade ladder is derived automatically"}
          value={draft.accent}
          onChange={(hex) => setDraft((d) => ({ ...d, preset: "custom", accent: hex }))}
          autoLabel={ar ? "تلقائي" : "Auto"}
        />
        {contrastWarning ? (
          <p className="text-[12px] text-[var(--semantic-warning-fg)]">
            {ar
              ? "تنبيه: اللون شديد الغمق أو الفتح وقد يقلل وضوح النصوص. يُفضّل لون متوسط السطوع."
              : "Heads up: this accent is very dark or very light and may reduce text readability. A mid-tone color works best."}
          </p>
        ) : null}
      </div>

      <div className="hr-card space-y-4 p-5">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between text-start"
        >
          <span>
            <span className="block text-[15px] font-semibold text-[var(--text-primary)]">
              {ar ? "تخصيص متقدم للألوان" : "Advanced color control"}
            </span>
            <span className="block text-[12px] text-[var(--text-taupe)]">
              {ar
                ? "تحكم بالألوان الأساسية والخلفية والحالات واحداً واحداً."
                : "Fine-tune primary, background, accent shades and status colors one by one."}
            </span>
          </span>
          <span className="text-[12px] font-semibold text-[var(--gold-600)]">
            {showAdvanced ? (ar ? "إخفاء" : "Hide") : ar ? "عرض" : "Show"}
          </span>
        </button>

        {showAdvanced ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {ADVANCED_FIELDS.map((f) => {
              const explicit = draft[f.key];
              return (
                <ColorField
                  key={f.key}
                  label={ar ? f.ar : f.en}
                  hint={ar ? f.hintAr : f.hintEn}
                  value={explicit ?? autoValue(f.key)}
                  auto={!explicit}
                  onChange={(hex) => setColor(f.key, hex)}
                  onClear={() => clearColor(f.key)}
                  autoLabel={ar ? "تلقائي" : "Auto"}
                />
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="hr-card space-y-3 p-5">
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
          {ar ? "معاينة مباشرة" : "Live preview"}
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            {ar ? "زر رئيسي" : "Primary action"}
          </button>
          <span className="rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: "var(--gold-100)", color: "var(--gold-700)" }}>
            {ar ? "شارة" : "Accent badge"}
          </span>
          <span className="rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: "var(--semantic-success-bg)", color: "var(--semantic-success-fg)" }}>
            {ar ? "ناجح" : "Success"}
          </span>
          <span className="rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: "var(--semantic-warning-bg)", color: "var(--semantic-warning-fg)" }}>
            {ar ? "تحذير" : "Warning"}
          </span>
          <span className="rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: "var(--semantic-danger-bg)", color: "var(--semantic-danger-fg)" }}>
            {ar ? "خطر" : "Danger"}
          </span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full">
          {["--gold-100", "--gold-200", "--gold-300", "--gold-400", "--gold-500", "--gold-600", "--gold-700", "--gold-800", "--gold-900"].map((v) => (
            <span key={v} className="flex-1" style={{ background: `var(${v})` }} />
          ))}
        </div>
        <p className="text-[12px] text-[var(--text-taupe)]">
          {ar
            ? "المعاينة مطبّقة الآن على الصفحة بأكملها. اضغط «حفظ» لتثبيتها لجميع المستخدمين."
            : "The preview is applied to this whole page right now. Press Save to roll it out to all users."}
        </p>
      </div>

      {canWrite ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => void save()}
            className="dash-primary-btn h-11 rounded-[0.9rem] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
          >
            {ar ? "حفظ المظهر" : "Save theme"}
          </button>
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => setDraft(saved)}
            className="h-11 rounded-[0.9rem] border border-[var(--border-subtle)] bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-primary)] disabled:opacity-50"
          >
            {ar ? "تراجع" : "Discard changes"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void reset()}
            className="h-11 rounded-[0.9rem] border border-[var(--border-subtle)] bg-white px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--semantic-danger-fg)] disabled:opacity-50"
          >
            {ar ? "استعادة الذهبي الافتراضي" : "Restore default gold"}
          </button>
        </div>
      ) : (
        <p className="text-[12px] text-[var(--text-taupe)]">
          {ar ? "لا تملك صلاحية تعديل المظهر." : "You don't have permission to change the theme."}
        </p>
      )}
    </div>
  );
}
