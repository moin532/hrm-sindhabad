"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Bell,
  Clock3,
  ArrowRight,
  Wallet,
} from "lucide-react";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { SelfServicePayload } from "@/app/employee/_lib/types";

type Props = {
  locale: "en" | "ar";
  displayName: string;
  companyName: string;
};

export function EmployeeHome({ locale, displayName, companyName }: Props) {
  const ar = locale === "ar";
  const router = useRouter();
  const { data, loading, error } = useCompanyApi<SelfServicePayload>("/self-service");

  const balances = data?.leaveBalances ?? [];
  const remaining = balances.reduce(
    (sum, b) => sum + (Number(b.entitled) - Number(b.used) - Number(b.pending)),
    0,
  );
  const pendingLeave = (data?.leaveRequests ?? []).filter((r) => r.status === "PENDING").length;
  const pendingRequests = (data?.serviceRequests ?? []).filter((r) =>
    ["SUBMITTED", "AWAITING_APPROVAL", "UNDER_VALIDATION", "PENDING"].includes(
      String(r.status).toUpperCase(),
    ),
  ).length;
  const openNotices = (data?.cases ?? []).filter((c) =>
    ["OPEN", "IN_PROGRESS", "PENDING"].includes(String(c.status).toUpperCase()),
  ).length;
  const today = data?.attendanceSummary?.today;
  const recentLeave = (data?.leaveRequests ?? []).slice(0, 4);
  const recentRequests = (data?.serviceRequests ?? []).slice(0, 4);
  const recentNotices = (data?.cases ?? []).slice(0, 4);

  return (
    <div className="relative z-0 page-stack-loose">
      {error ? (
        <div className="hr-card space-y-2 border border-amber-200 bg-amber-50/70 p-4 text-[13px] text-[#071D27]">
          <p className="font-semibold">
            {ar ? "لا يوجد ملف موظف مرتبط" : "No employee profile linked"}
          </p>
          <p className="text-[#071D27]/75">{error}</p>
          <Link href="/employee" className="dash-chip inline-flex">
            {ar ? "بوابة الموظف" : "Employee portal"}
          </Link>
        </div>
      ) : null}

      <div className="rounded-[15px] bg-white p-5 shadow-[0px_0px_10px_rgba(0,0,0,0.06)]">
        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
          {ar ? "مساحة الموظف" : "My workplace"}
        </p>
        <h2 className="mt-2 text-2xl font-semibold text-[#071D27]">
          {ar ? `مرحباً، ${displayName}` : `Welcome, ${displayName}`}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-taupe)]">
          {ar
            ? `${companyName} · طلبات الإجازة والخدمات والتنبيهات في مكان واحد.`
            : `${companyName} · Leave, requests, attendance, and notices in one place.`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="dash-primary-btn inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-white"
            onClick={() => router.push("/employee/leaves")}
          >
            {ar ? "طلب إجازة" : "Request leave"} <ArrowRight size={14} />
          </button>
          <button type="button" className="dash-chip" onClick={() => router.push("/employee/requests")}>
            {ar ? "طلب جديد" : "New request"}
          </button>
          <button type="button" className="dash-chip" onClick={() => router.push("/employee/attendance")}>
            {ar ? "حضوري" : "My attendance"}
          </button>
          <button type="button" className="dash-chip" onClick={() => router.push("/employee")}>
            {ar ? "بوابة الموظف" : "Employee portal"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: ar ? "رصيد الإجازة" : "Leave remaining",
            value: loading ? "…" : remaining,
            icon: CalendarDays,
            href: "/employee/leave-balances",
          },
          {
            label: ar ? "إجازات معلّقة" : "Pending leave",
            value: loading ? "…" : pendingLeave,
            icon: Clock3,
            href: "/employee/leaves",
          },
          {
            label: ar ? "طلبات معلّقة" : "Open requests",
            value: loading ? "…" : pendingRequests,
            icon: ClipboardList,
            href: "/employee/requests",
          },
          {
            label: ar ? "إشعارات مفتوحة" : "Open notices",
            value: loading ? "…" : openNotices,
            icon: Bell,
            href: "/employee/notices",
          },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => router.push(card.href)}
            className="rounded-[15px] bg-white p-5 text-start shadow-[0px_0px_10px_rgba(0,0,0,0.06)] transition hover:shadow-[0px_0px_14px_rgba(0,0,0,0.1)]"
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {card.label}
              </p>
              <card.icon size={16} className="text-[var(--text-muted)]" />
            </div>
            <p className="mt-3 text-2xl font-semibold text-[#071D27]">{card.value}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-[15px] bg-white p-5 shadow-[0px_0px_10px_rgba(0,0,0,0.06)]">
          <h3 className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {ar ? "حضور اليوم" : "Today's attendance"}
          </h3>
          <p className="mt-3 text-lg font-semibold text-[#071D27]">
            {today?.status ?? (loading ? "…" : "NO_RECORD")}
          </p>
          <p className="mt-1 text-xs text-[var(--text-taupe)]">
            {today?.date ?? "—"}
            {today?.checkInAt
              ? ` · In ${String(today.checkInAt).slice(11, 16)}`
              : ""}
            {today?.checkOutAt
              ? ` · Out ${String(today.checkOutAt).slice(11, 16)}`
              : ""}
          </p>
          <button
            type="button"
            className="dash-chip mt-4"
            onClick={() => router.push("/employee/attendance/check-in")}
          >
            {ar ? "تسجيل حضور" : "Check in"}
          </button>
        </div>

        <div className="rounded-[15px] bg-white p-5 shadow-[0px_0px_10px_rgba(0,0,0,0.06)] lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {ar ? "أرصدة الإجازة" : "Leave balances"}
            </h3>
            <Link href="/employee/leave-balances" className="text-[11px] font-semibold text-[var(--semantic-success)]">
              {ar ? "عرض الكل" : "View all"}
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {balances.slice(0, 4).map((b) => (
              <div key={b.id} className="rounded-xl bg-[#071D27]/04 px-3 py-2">
                <p className="text-[12px] font-medium text-[#071D27]">
                  {ar ? b.leaveType.nameAr ?? b.leaveType.nameEn : b.leaveType.nameEn}
                </p>
                <p className="text-[18px] font-semibold text-[#071D27]">
                  {Number(b.entitled) - Number(b.used) - Number(b.pending)}
                </p>
                <p className="text-[11px] text-[var(--text-taupe)]">
                  Used {b.used} · Pending {b.pending}
                </p>
              </div>
            ))}
            {!loading && balances.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">{ar ? "لا أرصدة" : "No balances yet"}</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          title={ar ? "إجازاتي الأخيرة" : "Recent leave"}
          href="/employee/leaves"
          ar={ar}
          empty={ar ? "لا طلبات" : "No leave requests"}
          loading={loading}
          rows={recentLeave.map((r) => ({
            id: r.id,
            primary: `${r.startDate.slice(0, 10)} → ${r.endDate.slice(0, 10)}`,
            secondary: `${r.leaveType.nameEn} · ${r.days}d`,
            status: r.status,
          }))}
        />
        <Panel
          title={ar ? "طلباتي الأخيرة" : "Recent requests"}
          href="/employee/requests"
          ar={ar}
          empty={ar ? "لا طلبات" : "No requests"}
          loading={loading}
          rows={recentRequests.map((r) => ({
            id: r.id,
            primary: r.definition?.nameEn ?? r.serviceCode,
            secondary: r.requestNumber,
            status: r.status,
          }))}
        />
        <Panel
          title={ar ? "إشعارات الموارد البشرية" : "HR notices"}
          href="/employee/notices"
          ar={ar}
          empty={ar ? "لا إشعارات" : "No notices"}
          loading={loading}
          rows={recentNotices.map((c) => ({
            id: c.id,
            primary: c.title,
            secondary: c.caseType,
            status: c.status,
          }))}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/employee/payslips" className="dash-chip inline-flex items-center gap-1.5">
          <Wallet size={14} /> {ar ? "كشوف الرواتب" : "Payslips"}
        </Link>
        <Link href="/employee/onboarding" className="dash-chip">
          {ar ? "التهيئة" : "Onboarding"}
        </Link>
        <Link href="/employee/memos" className="dash-chip">
          {ar ? "المذكرات" : "Memos"}
        </Link>
      </div>
    </div>
  );
}

function Panel({
  title,
  href,
  ar,
  empty,
  loading,
  rows,
}: {
  title: string;
  href: string;
  ar: boolean;
  empty: string;
  loading: boolean;
  rows: Array<{ id: string; primary: string; secondary: string; status: string }>;
}) {
  return (
    <div className="rounded-[15px] bg-white p-5 shadow-[0px_0px_10px_rgba(0,0,0,0.06)]">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
          {title}
        </h3>
        <Link href={href} className="text-[11px] font-semibold text-[var(--semantic-success)]">
          {ar ? "فتح" : "Open"}
        </Link>
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-2 border-b border-[#071D27]/06 pb-2 last:border-0">
            <div>
              <p className="text-[13px] font-medium text-[#071D27]">{r.primary}</p>
              <p className="text-[11px] text-[var(--text-taupe)]">{r.secondary}</p>
            </div>
            <StatusBadge status={r.status} />
          </div>
        ))}
        {loading ? <p className="text-sm text-[var(--text-muted)]">…</p> : null}
        {!loading && rows.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{empty}</p>
        ) : null}
      </div>
    </div>
  );
}
