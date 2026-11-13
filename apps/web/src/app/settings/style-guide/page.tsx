"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { PageHero } from "@/components/ui/PageHero";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useLocaleStore } from "@/stores/locale-store";

const OLIVE = [
  { token: "--olive-50", hex: "#F4F5EC", role: "Faintest tint · large subtle backgrounds" },
  { token: "--olive-100", hex: "#EEF0E2", role: "Chip / badge backgrounds" },
  { token: "--olive-300", hex: "#B5BB8E", role: "Decorative lines · light chart series" },
  { token: "--olive-500", hex: "#707A45", role: "Core olive · icons · dots · progress fills" },
  { token: "--olive-700", hex: "#4F5730", role: "Text-safe · chip labels (AA on white / olive-100)" },
] as const;

const CHART_SERIES = [
  { label: "Forest / charcoal", color: "var(--chart-1)" },
  { label: "Olive", color: "var(--chart-2)" },
  { label: "Sand gold", color: "var(--chart-3)" },
  { label: "Antique gold", color: "var(--chart-4)" },
  { label: "Olive-300", color: "var(--chart-5)" },
] as const;

export default function StyleGuidePage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";

  return (
    <div className="space-y-[var(--stack-gap)] pb-10">
      <PageHero
        title={ar ? "دليل الأسلوب — الزيتوني" : "Style guide — Olive"}
        description={
          ar
            ? "لون داعم للنجاح والحضور والنمو فقط — ليس للعلامة أو الأزرار الأساسية."
            : "Supporting color for success, presence, and growth only — never brand or primary actions."
        }
      />

      <section className="hr-card p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--charcoal)]">
          {ar ? "مقياس الزيتوني" : "Olive scale"}
        </h2>
        <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
          {ar
            ? "بين الأخضر الغابي والذهب العتيق — أصفر-أخضر ترابي مكتوم."
            : "Sits between Forest and Antique Gold — muted yellow-green, never lime."}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {OLIVE.map((swatch) => (
            <div key={swatch.token} className="min-w-0">
              <div
                className="h-16 w-full rounded-[var(--radius-control)] border border-[var(--border-subtle)]"
                style={{ background: `var(${swatch.token})` }}
                title={swatch.hex}
              />
              <p className="mt-2 text-[11px] font-semibold tracking-[0.08em] text-[var(--charcoal)]">
                {swatch.token.replace("--", "")}
              </p>
              <p className="font-mono text-[10px] text-[var(--text-muted)]">{swatch.hex}</p>
              <p className="mt-1 text-[11px] leading-snug text-[var(--text-taupe)]">{swatch.role}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="hr-card p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--charcoal)]">
          {ar ? "رموز دلالية" : "Semantic tokens"}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "--color-success", bg: "var(--color-success)" },
            { name: "--color-success-bg", bg: "var(--color-success-bg)" },
            { name: "--color-success-text", bg: "var(--color-success-text)" },
            { name: "--color-positive", bg: "var(--color-positive)" },
          ].map((t) => (
            <div key={t.name} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-[var(--border-subtle)] p-3">
              <span
                className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-subtle)]"
                style={{ background: t.bg }}
              />
              <code className="text-[11px] text-[var(--charcoal)]">{t.name}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="hr-card p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--charcoal)]">
          {ar ? "شرائح الحالة" : "Status chips"}
        </h2>
        <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
          {ar
            ? "النجاح = خلفية olive-100 ونص olive-700 — دائماً مع أيقونة أو تسمية."
            : "Success = olive-100 bg + olive-700 text — always with an icon or clear label."}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="status-chip status-chip--success inline-flex items-center gap-1">
            <Check size={11} strokeWidth={2.4} aria-hidden className="text-[var(--olive-500)]" />
            Approved
          </span>
          <StatusBadge status="ACTIVE" />
          <StatusBadge status="PRESENT" />
          <StatusBadge status="YES" />
          <StatusBadge status="PENDING" />
          <StatusBadge status="ABSENT" />
          <StatusBadge status="OPEN" />
          <StatusBadge status="ARCHIVED" />
        </div>
      </section>

      <section className="hr-card p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--charcoal)]">
          {ar ? "مؤشر الاتجاه" : "Trend indicator"}
        </h2>
        <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
          {ar
            ? "رقم المؤشر يبقى بلون العلامة؛ الزيتوني للاتجاه الإيجابي فقط."
            : "KPI number stays brand charcoal; only the favorable trend uses olive."}
        </p>
        <div className="mt-5 flex flex-wrap items-end gap-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
              {ar ? "الحضور" : "Attendance"}
            </p>
            <p className="mt-1 text-[28px] font-semibold tabular-nums text-[var(--charcoal)]">94.2%</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--color-positive)]">
              <ArrowUpRight size={14} strokeWidth={2.2} className="text-[var(--olive-500)]" aria-hidden />
              +4 {ar ? "عن الشهر الماضي" : "vs last month"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
              {ar ? "دوران سلبي" : "Unfavorable"}
            </p>
            <p className="mt-1 text-[28px] font-semibold tabular-nums text-[var(--charcoal)]">2.1%</p>
            <p className="mt-1 text-[12px] font-medium text-[var(--semantic-danger-fg)]">
              +0.3 {ar ? "عن الشهر الماضي" : "vs last month"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
              {ar ? "محايد" : "Neutral"}
            </p>
            <p className="mt-1 text-[28px] font-semibold tabular-nums text-[var(--charcoal)]">128</p>
            <p className="mt-1 text-[12px] font-medium text-[var(--text-taupe)]">
              0 {ar ? "تغيير" : "change"}
            </p>
          </div>
        </div>
      </section>

      <section className="hr-card p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--charcoal)]">
          {ar ? "لوحة المخططات" : "Chart palette"}
        </h2>
        <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
          Forest/charcoal → Olive → Sand gold → Antique gold → olive-300
        </p>
        <div className="mt-5 flex h-36 items-end gap-2">
          {[72, 54, 88, 40, 63].map((h, i) => (
            <div key={CHART_SERIES[i].label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <div
                className="w-full max-w-[3.25rem] rounded-t-[0.55rem]"
                style={{ height: `${h}%`, background: CHART_SERIES[i].color }}
              />
              <span className="text-center text-[10px] leading-tight text-[var(--text-muted)]">
                {CHART_SERIES[i].label}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
              Present
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--sand-300)]">
              <div className="h-full w-[82%] rounded-full bg-[var(--chart-present)]" />
            </div>
          </div>
          <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
              Absent
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--sand-300)]">
              <div className="h-full w-[18%] rounded-full bg-[var(--chart-absent)]" />
            </div>
          </div>
          <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
              Leave
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--sand-300)]">
              <div className="h-full w-[28%] rounded-full bg-[var(--chart-leave)]" />
            </div>
          </div>
        </div>
      </section>

      <section className="hr-card p-5 sm:p-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--charcoal)]">
          {ar ? "تباين وإتاحة" : "Contrast & accessibility"}
        </h2>
        <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-[var(--text-taupe)]">
          <li>
            <strong className="text-[var(--charcoal)]">olive-700 on white</strong>
            {" — "}~7.4:1 (AA / AAA body)
          </li>
          <li>
            <strong className="text-[var(--charcoal)]">olive-700 on olive-100</strong>
            {" — "}~6.2:1 (AA body)
          </li>
          <li>
            <strong className="text-[var(--charcoal)]">olive-500</strong>
            {" — "}icons / fills / chart series; labels stay olive-700
          </li>
          <li>
            {ar
              ? "معنى الحالة دائماً عبر أيقونة أو نص — لا تعتمد على اللون وحده (عمى الألوان)."
              : "Meaning always via icon or label — never color alone (deuteranopia / protanopia)."}
          </li>
          <li>
            {ar
              ? "لا تستخدم الزيتوني للأزرار أو الشريط الجانبي أو الشعار أو النص الأساسي."
              : "Never use olive for buttons, sidebar, logo, or body/heading text."}
          </li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="rounded-[var(--radius-control)] bg-white px-3 py-2 text-[12px] font-medium text-[var(--olive-700)] ring-1 ring-[var(--border-subtle)]">
            olive-700 on white
          </div>
          <div className="rounded-[var(--radius-control)] bg-[var(--olive-100)] px-3 py-2 text-[12px] font-medium text-[var(--olive-700)]">
            olive-700 on olive-100
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--olive-100)] px-3 py-2 text-[12px] font-medium text-[var(--olive-700)]">
            <span className="h-2 w-2 rounded-full bg-[var(--olive-500)]" aria-hidden />
            Present today
          </div>
        </div>
      </section>
    </div>
  );
}
