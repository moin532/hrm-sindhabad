"use client";

import { Suspense, useMemo, useState } from "react";
import { CalendarClock, ClipboardList, LogIn } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useSyncedTab } from "@/hooks/useSyncedTab";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { formatExact, type SelfServicePayload } from "../_lib/types";

type Period = "day" | "month" | "year";
type Tab = "overview" | "punch" | "schedule";

function BarChart({
  items,
  ar,
}: {
  items: Array<{ label: string; value: number; color: string }>;
  ar: boolean;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="text-[var(--text-taupe)]">{item.label}</span>
            <span className="font-semibold text-[#071D27]">{item.value}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#071D27]/08">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.round((item.value / max) * 100)}%`,
                background: item.color,
              }}
            />
          </div>
        </div>
      ))}
      {!items.some((i) => i.value > 0) ? (
        <p className="text-[12px] text-[var(--text-muted)]">
          {ar ? "لا بيانات لهذه الفترة" : "No data for this period"}
        </p>
      ) : null}
    </div>
  );
}

function Donut({
  present,
  absent,
  leave,
  ar,
}: {
  present: number;
  absent: number;
  leave: number;
  ar: boolean;
}) {
  const total = Math.max(1, present + absent + leave);
  const p = (present / total) * 100;
  const a = (absent / total) * 100;
  const l = (leave / total) * 100;
  const gradient = `conic-gradient(#707A45 0 ${p}%, #A45A4A ${p}% ${p + a}%, var(--gold) ${p + a}% ${p + a + l}%, #F5F2EB ${p + a + l}% 100%)`;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div
        className="lux-donut-ring h-28 w-28 rounded-full"
        style={{ background: gradient }}
        aria-hidden
      />
      <ul className="space-y-1 text-[12px]">
        <li className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-present)]" />
          {ar ? "حاضر" : "Present"}: <strong className="text-[var(--charcoal)]">{present}</strong>
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-absent)]" />
          {ar ? "غائب" : "Absent"}: <strong className="text-[var(--charcoal)]">{absent}</strong>
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-leave)]" />
          {ar ? "إجازة" : "Leave"}: <strong className="text-[var(--charcoal)]">{leave}</strong>
        </li>
      </ul>
    </div>
  );
}

const EMP_ATT_TABS = ["overview", "punch", "schedule"] as const;

function EmployeeAttendanceInner() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const [tab, setTab] = useSyncedTab<Tab>("tab", "overview", EMP_ATT_TABS);
  const { data, loading, error, reload, accessToken, companyId } =
    useCompanyApi<SelfServicePayload>("/self-service");
  const [period, setPeriod] = useState<Period>("month");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const summary = data?.attendanceSummary;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const todayRecord = (data?.attendance ?? []).find((a) => a.workDate.slice(0, 10) === today);
  const lastPunch = data?.punches?.[0];

  const rows = useMemo(() => {
    const all = data?.attendance ?? [];
    if (period === "day") {
      return all.filter((r) => r.workDate.slice(0, 10) === today);
    }
    if (period === "month") {
      const prefix = now.toISOString().slice(0, 7);
      return all.filter((r) => r.workDate.slice(0, 7) === prefix);
    }
    const year = String(now.getUTCFullYear());
    return all.filter((r) => r.workDate.slice(0, 4) === year);
  }, [data?.attendance, period]);

  const leaveRows = useMemo(() => {
    const all = data?.leaveRequests ?? [];
    if (period === "day") {
      return all.filter(
        (r) => r.startDate.slice(0, 10) <= today && r.endDate.slice(0, 10) >= today,
      );
    }
    if (period === "month") {
      const prefix = now.toISOString().slice(0, 7);
      return all.filter(
        (r) =>
          r.startDate.slice(0, 7) === prefix ||
          r.endDate.slice(0, 7) === prefix,
      );
    }
    const year = String(now.getUTCFullYear());
    return all.filter(
      (r) => r.startDate.slice(0, 4) === year || r.endDate.slice(0, 4) === year,
    );
  }, [data?.leaveRequests, period]);

  const leaveDays = leaveRows.reduce((sum, r) => sum + (Number(r.days) || 0), 0);

  const leaveReasons = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of leaveRows) {
      const key =
        (ar ? r.leaveType?.nameAr : r.leaveType?.nameEn) ||
        r.reason ||
        (ar ? "غير محدد" : "Unspecified");
      map.set(key, (map.get(key) ?? 0) + (Number(r.days) || 1));
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [leaveRows, ar]);

  const totals =
    period === "day"
      ? {
          present: summary?.today.present ?? 0,
          absent: summary?.today.absent ?? 0,
          leave: leaveDays,
          label: summary?.today.date ?? "—",
        }
      : period === "month"
        ? {
            present: summary?.month.present ?? 0,
            absent: summary?.month.absent ?? 0,
            leave: summary?.month.leave ?? leaveDays,
            label: summary?.month.label ?? "—",
          }
        : {
            present: summary?.year.present ?? 0,
            absent: summary?.year.absent ?? 0,
            leave: summary?.year.leave ?? leaveDays,
            label: summary?.year.label ?? "—",
          };

  const trend = useMemo(() => {
    const source = [...(data?.attendance ?? [])]
      .slice()
      .reverse()
      .slice(-14);
    return source.map((r) => ({
      date: r.workDate.slice(5, 10),
      present: /PRESENT|LATE|HALF/i.test(r.status) ? 1 : 0,
      absent: /ABSENT/i.test(r.status) ? 1 : 0,
      leave: /LEAVE/i.test(r.status) ? 1 : 0,
    }));
  }, [data?.attendance]);

  async function punch(eventType: "CLOCK_IN" | "CLOCK_OUT") {
    if (!accessToken || !companyId) return;
    setBusy(true);
    setMessage(null);
    try {
      // Wave 9: policy-aware clock writes punch + session + late/early
      const res = await apiPost<{
        checkInAt?: string | null;
        checkOutAt?: string | null;
        lateMinutes?: number;
      }>(
        "/workforce/clock",
        accessToken,
        {
          eventType: eventType === "CLOCK_IN" ? "IN" : "OUT",
          source: "MOBILE_WEB",
        },
        companyId,
      );
      const when =
        eventType === "CLOCK_IN" ? res.checkInAt : res.checkOutAt;
      setMessage(
        ar
          ? `تم ${eventType === "CLOCK_IN" ? "تسجيل الحضور" : "تسجيل الانصراف"}${when ? `: ${formatExact(when, locale)}` : ""}`
          : `${eventType === "CLOCK_IN" ? "Clock-in" : "Clock-out"} recorded${when ? `: ${formatExact(when, locale)}` : ""}`,
      );
      reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Punch failed");
    } finally {
      setBusy(false);
    }
  }

  const folderTabs = [
    {
      id: "overview" as const,
      label: ar ? "سجلي" : "My Records",
      icon: <ClipboardList size={15} strokeWidth={1.7} />,
    },
    {
      id: "punch" as const,
      label: ar ? "تسجيل الحضور والانصراف" : "Check-In / Out",
      icon: <LogIn size={15} strokeWidth={1.7} />,
    },
    {
      id: "schedule" as const,
      label: ar ? "جدولي اليومي" : "Daily Schedule",
      icon: <CalendarClock size={15} strokeWidth={1.7} />,
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "حضوري" : "My Attendance"}
        description={
          ar
            ? "قسم واحد لتسجيل الحضور والانصراف، وعرض الجدول اليومي، ومراجعة سجلك الشخصي."
            : "One place to punch in/out, view your daily schedule, and review your personal attendance history."
        }
        links={[
          {
            label: ar ? "إدارة الحضور (HR)" : "HR Attendance",
            href: "/attendance",
          },
        ]}
      />
      {error ? <div className="hr-card p-4 text-sm text-[var(--semantic-danger-fg)]">{error}</div> : null}

      <FolderTabs
        layoutGroup="employee-attendance"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={folderTabs}
        toolbar={
          tab === "overview" ? (
            <SegmentedControl
              ariaLabel={ar ? "الفترة" : "Period"}
              value={period}
              onChange={(id) => setPeriod(id as Period)}
              items={[
                { id: "day", label: ar ? "يومي" : "Daily" },
                { id: "month", label: ar ? "شهري" : "Monthly" },
                { id: "year", label: ar ? "سنوي" : "Yearly" },
              ]}
            />
          ) : null
        }
      >
      {tab === "punch" ? (
        <div className="hr-card space-y-4 p-5">
          <p className="text-sm text-[var(--text-taupe)]">
            {ar ? "اليوم" : "Today"}: <strong>{today}</strong>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-black/5 p-4">
              <p className="label-caps">{ar ? "حضور اليوم" : "Today clock-in"}</p>
              <p className="mt-2 text-[16px] font-semibold">
                {formatExact(todayRecord?.checkInAt, locale)}
              </p>
            </div>
            <div className="rounded-xl border border-black/5 p-4">
              <p className="label-caps">{ar ? "انصراف اليوم" : "Today clock-out"}</p>
              <p className="mt-2 text-[16px] font-semibold">
                {formatExact(todayRecord?.checkOutAt, locale)}
              </p>
            </div>
          </div>
          {lastPunch ? (
            <p className="text-xs opacity-60">
              {ar ? "آخر بصمة" : "Last punch"}: {lastPunch.eventType} ·{" "}
              {formatExact(lastPunch.originalPunchedAt, locale)}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              onClick={() => punch("CLOCK_IN")}
            >
              {ar ? "تسجيل الحضور" : "Clock in"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="dash-chip"
              onClick={() => punch("CLOCK_OUT")}
            >
              {ar ? "تسجيل الانصراف" : "Clock out"}
            </button>
          </div>
          {message ? <p className="text-sm text-[#071D27]">{message}</p> : null}
        </div>
      ) : null}

      {tab === "schedule" ? (
        <EntityDataTable
          title={ar ? "الورديات المعتمدة" : "Assigned shifts"}
          loading={loading}
          rows={data?.shiftAssignments ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا وردية معيّنة" : "No shift assigned"}
          columns={[
            {
              key: "shift",
              header: ar ? "الوردية" : "Shift",
              render: (r) => r.shift.name,
            },
            {
              key: "hours",
              header: ar ? "الساعات" : "Hours",
              render: (r) => `${r.shift.startTime} – ${r.shift.endTime}`,
            },
            {
              key: "break",
              header: ar ? "استراحة" : "Break",
              render: (r) => `${r.shift.breakMinutes} min`,
            },
            {
              key: "from",
              header: ar ? "من" : "From",
              render: (r) => r.effectiveFrom.slice(0, 10),
            },
            {
              key: "to",
              header: ar ? "إلى" : "To",
              render: (r) => (r.effectiveTo ? r.effectiveTo.slice(0, 10) : "—"),
            },
          ]}
        />
      ) : null}

      {tab === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="hr-card p-4">
              <p className="label-caps">{ar ? "الفترة" : "Period"}</p>
              <p className="mt-2 text-[18px] font-semibold text-[#071D27]">{totals.label}</p>
            </div>
            <div className="hr-card p-4">
              <p className="label-caps">{ar ? "أيام الحضور" : "Present days"}</p>
              <p className="mt-2 text-[22px] font-semibold text-[var(--charcoal)]">{totals.present}</p>
            </div>
            <div className="hr-card p-4">
              <p className="label-caps">{ar ? "أيام الغياب" : "Absent days"}</p>
              <p className="mt-2 text-[22px] font-semibold text-[var(--charcoal)]">{totals.absent}</p>
            </div>
            <div className="hr-card p-4">
              <p className="label-caps">{ar ? "أيام الإجازة" : "Leave days"}</p>
              <p className="mt-2 text-[22px] font-semibold text-[var(--charcoal)]">{totals.leave}</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="hr-card space-y-4 p-5">
              <h2 className="text-[14px] font-semibold text-[#071D27]">
                {ar ? "توزيع الحضور" : "Attendance mix"}
              </h2>
              <Donut
                present={totals.present}
                absent={totals.absent}
                leave={totals.leave}
                ar={ar}
              />
            </section>
            <section className="hr-card space-y-4 p-5">
              <h2 className="text-[14px] font-semibold text-[#071D27]">
                {ar ? "أسباب / أنواع الإجازة" : "Leave reasons / types"}
              </h2>
              <BarChart
                ar={ar}
                items={leaveReasons.map((r, idx) => ({
                  label: r.label,
                  value: r.value,
                  color: ["var(--semantic-success)", "var(--semantic-warning)", "var(--charcoal)", "var(--gold-bronze)", "var(--semantic-danger)"][idx % 5],
                }))}
              />
            </section>
          </div>

          <section className="hr-card space-y-4 p-5">
            <h2 className="text-[14px] font-semibold text-[#071D27]">
              {ar ? "اتجاه آخر 14 يوماً" : "Last 14 days trend"}
            </h2>
            <div className="flex h-36 items-end gap-1.5">
              {trend.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">
                  {ar ? "لا بيانات بعد" : "No trend data yet"}
                </p>
              ) : (
                trend.map((d) => {
                  const h = d.present ? 86 : d.leave ? 58 : d.absent ? 34 : 10;
                  const color = d.present
                    ? "var(--semantic-success)"
                    : d.leave
                      ? "var(--semantic-warning)"
                      : d.absent
                        ? "var(--semantic-danger)"
                        : "var(--sand-400)";
                  return (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="w-full max-w-[18px] rounded-t-md"
                        style={{ height: `${h}%`, background: color }}
                        title={`${d.date}`}
                      />
                      <span className="text-[9px] text-[var(--text-muted)]">{d.date}</span>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <EntityDataTable
            title={ar ? "السجلات اليومية" : "Daily records"}
            loading={loading}
            rows={rows}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا سجلات" : "No attendance records"}
            columns={[
              {
                key: "date",
                header: ar ? "التاريخ" : "Date",
                render: (r) => r.workDate.slice(0, 10),
              },
              {
                key: "in",
                header: ar ? "تسجيل الحضور" : "Clock in",
                render: (r) => formatExact(r.checkInAt, locale),
              },
              {
                key: "out",
                header: ar ? "تسجيل الانصراف" : "Clock out",
                render: (r) => formatExact(r.checkOutAt, locale),
              },
              {
                key: "st",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
            ]}
          />

          <EntityDataTable
            title={ar ? "طلبات الإجازة في الفترة" : "Leave requests in period"}
            rows={leaveRows}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا إجازات" : "No leave in this period"}
            columns={[
              {
                key: "type",
                header: ar ? "النوع" : "Type",
                render: (r) =>
                  (ar ? r.leaveType?.nameAr : r.leaveType?.nameEn) || "—",
              },
              {
                key: "from",
                header: ar ? "من" : "From",
                render: (r) => r.startDate.slice(0, 10),
              },
              {
                key: "to",
                header: ar ? "إلى" : "To",
                render: (r) => r.endDate.slice(0, 10),
              },
              {
                key: "days",
                header: ar ? "الأيام" : "Days",
                render: (r) => r.days,
              },
              {
                key: "reason",
                header: ar ? "السبب" : "Reason",
                render: (r) => r.reason || "—",
              },
              {
                key: "st",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
            ]}
          />

          <EntityDataTable
            title={ar ? "سجل البصمات" : "Punch ledger"}
            rows={data?.punches ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا بصمات" : "No punches"}
            columns={[
              {
                key: "type",
                header: ar ? "النوع" : "Event",
                render: (r) => <StatusBadge status={r.eventType} />,
              },
              {
                key: "time",
                header: ar ? "الوقت" : "Exact time",
                render: (r) => formatExact(r.originalPunchedAt, locale),
              },
              {
                key: "src",
                header: ar ? "المصدر" : "Source",
                render: (r) => r.sourceSystem,
              },
            ]}
          />
        </>
      ) : null}
      </FolderTabs>
    </div>
  );
}

export default function EmployeeAttendancePage() {
  return (
    <Suspense fallback={<div className="hr-card p-4 text-sm opacity-70">Loading…</div>}>
      <EmployeeAttendanceInner />
    </Suspense>
  );
}
