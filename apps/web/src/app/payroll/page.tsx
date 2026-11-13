"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Coins,
  LayoutGrid,
  List,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import {
  fmtShortDate,
  money,
  monthTitle,
  periodCode,
  runTypeLabel,
  statusBadge,
  type PayrollRunListItem,
} from "./_lib/payroll-ui";

export default function PayrollsListPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const can = useAuthStore((s) => s.can);
  const canRun = can("payroll.run");
  const { data, loading, error } = useCompanyApi<PayrollRunListItem[]>(
    "/payroll/runs",
  );
  const [q, setQ] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");

  const rows = useMemo(() => {
    const list = data ?? [];
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((r) => {
      const title = monthTitle(r.period?.year, r.period?.month).toLowerCase();
      const hay = [
        title,
        r.status,
        r.runType,
        r.company?.nameEn,
        r.company?.code,
        r.period?.label,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [data, q]);

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "مسيرات الرواتب" : "Payrolls"}
        description={
          ar
            ? "قائمة ديناميكية — اضغط أي مسير لفتح التفاصيل."
            : "Dynamic list — click a payroll to open its details."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canRun ? (
              <Link
                href="/payroll/new"
                className="dash-primary-btn inline-flex h-10 items-center px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
              >
                {ar ? "+ إضافة" : "+ Add"}
              </Link>
            ) : null}
            <Link href="/payroll/admin" className="dash-chip">
              {ar ? "إدارة متقدمة" : "Admin tools"}
            </Link>
          </div>
        }
      />

      <div className="admin-toolbar sm:flex-row sm:items-center">
        <input
          className="ios-field h-11 min-w-[220px] flex-1"
          placeholder={ar ? "بحث…" : "Search payrolls…"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="flex items-center gap-1 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-mist)] p-1">
          <button
            type="button"
            className={`rounded-[10px] p-2 ${
              view === "grid"
                ? "bg-[#071D27] text-white"
                : "text-[var(--text-taupe)]"
            }`}
            onClick={() => setView("grid")}
            aria-label="Grid"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            className={`rounded-[10px] p-2 ${
              view === "list"
                ? "bg-[#071D27] text-white"
                : "text-[var(--text-taupe)]"
            }`}
            onClick={() => setView("list")}
            aria-label="List"
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {error ? (
        <div className="hr-card p-4 text-sm text-[#D21F1F]">{error}</div>
      ) : null}

      {loading ? (
        <div className="hr-card p-8 text-sm text-[var(--text-muted)]">
          {ar ? "جاري التحميل…" : "Loading payrolls…"}
        </div>
      ) : null}

      {!loading && rows.length === 0 ? (
        <div className="hr-card p-10 text-center text-sm text-[var(--text-muted)]">
          {ar ? "لا مسيرات بعد" : "No payrolls yet"}
          {canRun ? (
            <div className="mt-4">
              <Link href="/payroll/new" className="dash-chip">
                {ar ? "إنشاء مسير" : "Create payroll"}
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={
          view === "grid"
            ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            : "page-stack"
        }
      >
        {rows.map((r) => {
          const badge = statusBadge(r.status);
          const title = monthTitle(r.period?.year, r.period?.month, ar);
          const net = r.summary?.netPay ?? 0;
          const empCount = r.summary?.employeeCount ?? r._count?.items ?? 0;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => router.push(`/payroll/runs/${r.id}`)}
              className="hr-card w-full p-5 text-start transition hover:border-[#071D27]/18"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[#071D27]">
                      {title}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
                    {runTypeLabel(r.runType, ar)}
                    {r.company?.nameEn ? ` · ${r.company.nameEn}` : ""}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-[13px]">
                <Metric
                  icon={<Coins size={14} className="text-[var(--text-taupe)]" />}
                  label={ar ? "إجمالي الصافي" : "Total Pays"}
                  value={money(net)}
                />
                <Metric
                  icon={<Users size={14} className="text-[var(--text-taupe)]" />}
                  label={ar ? "الموظفون" : "Employees"}
                  value={String(empCount)}
                />
                <Metric
                  icon={<CalendarDays size={14} className="text-[var(--text-taupe)]" />}
                  label={ar ? "تاريخ الإصدار" : "Issue Date"}
                  value={fmtShortDate(r.issueDate ?? r.createdAt, ar)}
                />
                <Metric
                  icon={<CalendarDays size={14} className="text-[var(--text-taupe)]" />}
                  label={ar ? "الفترة" : "Date"}
                  value={periodCode(r.period?.year, r.period?.month)}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[12px] bg-[var(--surface-mist)] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-taupe)]">
        {icon}
        {label}
      </div>
      <p className="mt-1.5 font-semibold tabular-nums text-[#071D27]">{value}</p>
    </div>
  );
}
