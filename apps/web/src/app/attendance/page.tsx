"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CalendarRange } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WorkforceBadge } from "@/components/ui/WorkforceBadge";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { PaginationBar, paginateSlice } from "@/components/ui/PaginationBar";
import { apiGet, apiPost } from "@/lib/api";
import { useSyncedTab } from "@/hooks/useSyncedTab";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";

type DailyRow = {
  employeeId: string;
  status: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  lateMinutes?: number;
  notes?: string | null;
  employee: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
    firstNameAr?: string | null;
    lastNameAr?: string | null;
    status: string;
    workforceType?: string | null;
    photoUrl?: string | null;
    jobTitleEn?: string | null;
    department?: { nameEn: string; nameAr: string } | null;
  };
};

type DailyResponse = {
  workDate: string;
  summary: {
    total: number;
    present: number;
    absent: number;
    leave: number;
    remote: number;
    late: number;
    notMarked: number;
  };
  rows: DailyRow[];
};

type MonthDayCell = {
  status: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  lateMinutes?: number;
};

type MonthlyRow = {
  employeeId: string;
  employee: DailyRow["employee"];
  days: Record<string, MonthDayCell>;
  totals: {
    present: number;
    absent: number;
    leave: number;
    remote: number;
    late: number;
    notMarked: number;
  };
};

type MonthlyResponse = {
  year: number;
  month: number;
  days: string[];
  summary: MonthlyRow["totals"];
  rows: MonthlyRow[];
};

const STATUSES = [
  { code: "PRESENT", label: "Present", short: "P" },
  { code: "ABSENT", label: "Absent", short: "A" },
  { code: "LEAVE", label: "Leave", short: "L" },
  { code: "REMOTE", label: "Remote", short: "R" },
  { code: "LATE", label: "Late", short: "T" },
] as const;

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function defaultCheckInFor(date: string) {
  return `${date}T09:00:00`;
}

function fmtTime(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return "—";
  }
}

function statusLetter(status: string) {
  const s = String(status).toUpperCase();
  if (s === "PRESENT" || s === "HALF_DAY") return "P";
  if (s === "ABSENT") return "A";
  if (s === "LEAVE" || s.includes("LEAVE")) return "L";
  if (s === "REMOTE") return "R";
  if (s === "LATE") return "T";
  return "·";
}

function statusCellClass(status: string) {
  const s = String(status).toUpperCase();
  if (s === "PRESENT" || s === "HALF_DAY") return "att-present";
  if (s === "ABSENT") return "att-absent";
  if (s === "LEAVE" || s.includes("LEAVE")) return "att-leave";
  if (s === "REMOTE") return "att-remote";
  if (s === "LATE") return "att-late";
  return "att-empty";
}

const ATT_MODES = ["daily", "monthly"] as const;

function AttendancePageInner() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite = can("attendance.write");
  const companyId = activeCompany?.id;

  const [mode, setMode] = useSyncedTab<"daily" | "monthly">(
    "mode",
    "daily",
    ATT_MODES,
  );
  const [date, setDate] = useState(todayIso);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [data, setData] = useState<DailyResponse | null>(null);
  const [monthly, setMonthly] = useState<MonthlyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "ALL" | "NOT_MARKED" | "PRESENT" | "ABSENT" | "LEAVE" | "REMOTE" | "LATE"
  >("ALL");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const openEmployee = (id: string, monthKey?: string) => {
    const qs = new URLSearchParams({ tab: "attendance" });
    if (monthKey) qs.set("month", monthKey);
    router.push(`/employees/${id}?${qs.toString()}`);
  };

  const loadDaily = useCallback(async () => {
    if (!accessToken || !companyId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<DailyResponse>(
        `/attendance/daily?date=${date}`,
        accessToken,
        companyId,
      );
      setData(res);
      setSelected(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attendance");
    } finally {
      setLoading(false);
    }
  }, [accessToken, companyId, date]);

  const loadMonthly = useCallback(async () => {
    if (!accessToken || !companyId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<MonthlyResponse>(
        `/attendance/monthly?year=${year}&month=${month}`,
        accessToken,
        companyId,
      );
      setMonthly(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load monthly");
    } finally {
      setLoading(false);
    }
  }, [accessToken, companyId, year, month]);

  useEffect(() => {
    if (mode === "daily") void loadDaily();
    else void loadMonthly();
  }, [mode, loadDaily, loadMonthly]);

  const filteredRows = useMemo(() => {
    const list = data?.rows ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((row) => {
      const status = String(row.status).toUpperCase();
      if (filter === "NOT_MARKED" && status !== "NOT_MARKED") return false;
      if (filter !== "ALL" && filter !== "NOT_MARKED" && status !== filter)
        return false;
      if (!q) return true;
      const name = `${row.employee.firstNameEn} ${row.employee.lastNameEn} ${row.employee.firstNameAr ?? ""} ${row.employee.lastNameAr ?? ""} ${row.employee.employeeNumber} ${row.employee.jobTitleEn ?? ""} ${row.employee.department?.nameEn ?? ""}`.toLowerCase();
      return name.includes(q);
    });
  }, [data?.rows, filter, search]);

  const monthlyFiltered = useMemo(() => {
    const list = monthly?.rows ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) => {
      const name = `${row.employee.firstNameEn} ${row.employee.lastNameEn} ${row.employee.firstNameAr ?? ""} ${row.employee.lastNameAr ?? ""} ${row.employee.employeeNumber}`.toLowerCase();
      return name.includes(q);
    });
  }, [monthly?.rows, search]);

  useEffect(() => {
    setPage(1);
  }, [mode, date, year, month, filter, search]);

  const dailyPage = useMemo(
    () => paginateSlice(filteredRows, page, pageSize),
    [filteredRows, page, pageSize],
  );
  const monthlyPage = useMemo(
    () => paginateSlice(monthlyFiltered, page, pageSize),
    [monthlyFiltered, page, pageSize],
  );
  const rows = dailyPage.items;
  const monthlyRows = monthlyPage.items;

  const displayName = (emp: DailyRow["employee"]) =>
    ar
      ? `${emp.firstNameAr ?? emp.firstNameEn} ${emp.lastNameAr ?? emp.lastNameEn}`
      : `${emp.firstNameEn} ${emp.lastNameEn}`;

  async function saveItems(
    items: Array<{ employeeId: string; status: string }>,
  ) {
    if (!accessToken || !companyId || !items.length) return;
    setBusy(true);
    try {
      await apiPost(
        "/attendance/daily/bulk",
        accessToken,
        {
          workDate: date,
          defaultCheckIn: defaultCheckInFor(date),
          items,
        },
        companyId,
      );
      await loadDaily();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
      setSavingId(null);
    }
  }

  async function markOne(employeeId: string, status: string) {
    if (!canWrite) return;
    setSavingId(employeeId);
    await saveItems([{ employeeId, status }]);
  }

  async function markSelected(status: string) {
    if (!canWrite || selected.size === 0) return;
    await saveItems(
      [...selected].map((employeeId) => ({ employeeId, status })),
    );
  }

  async function markAllPresent() {
    if (!canWrite || !data?.rows.length) return;
    if (
      !confirm(
        ar
          ? `تعيين الكل حاضر ليوم ${date}؟`
          : `Mark ALL ${data.rows.length} employees PRESENT for ${date}?`,
      )
    ) {
      return;
    }
    await saveItems(
      data.rows.map((r) => ({ employeeId: r.employeeId, status: "PRESENT" })),
    );
  }

  async function markUnmarkedAbsent() {
    if (!canWrite || !data?.rows.length) return;
    const unmarked = data.rows.filter(
      (r) => String(r.status).toUpperCase() === "NOT_MARKED",
    );
    if (!unmarked.length) {
      alert(ar ? "لا يوجد غير مسجل" : "No unmarked employees");
      return;
    }
    if (
      !confirm(
        ar
          ? `تعيين ${unmarked.length} غير مسجل كغائب؟`
          : `Mark ${unmarked.length} unmarked employees as ABSENT?`,
      )
    ) {
      return;
    }
    await saveItems(
      unmarked.map((r) => ({ employeeId: r.employeeId, status: "ABSENT" })),
    );
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelected((prev) => {
      const ids = rows.map((r) => r.employeeId);
      const allOn = ids.length > 0 && ids.every((id) => prev.has(id));
      if (allOn) return new Set();
      return new Set(ids);
    });
  }

  function shiftMonth(delta: number) {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth() + 1);
  }

  const summary = data?.summary;
  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleString(
    ar ? "ar-SA" : "en-SA",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "إدارة الحضور" : "Attendance management"}
        description={
          ar
            ? "حضور يومي لكل الموظفين، وتقرير شهري حاضر/غائب حسب التاريخ."
            : "Daily mark sheet for everyone, plus monthly Present/Absent by date."
        }
        links={[
          {
            label: ar ? "حضوري" : "My Attendance",
            href: "/employee/attendance",
          },
        ]}
        primaryAction={
          mode === "daily" && canWrite
            ? {
                label: ar ? "الكل حاضر" : "Mark All Present",
                onClick: markAllPresent,
                disabled: busy || loading,
              }
            : undefined
        }
        actions={
          mode === "daily" && canWrite ? (
            <button
              type="button"
              disabled={busy || loading}
              onClick={markUnmarkedAbsent}
              className="page-hero__link-pill disabled:opacity-50"
            >
              {ar ? "غير المسجل → غائب" : "Unmarked → Absent"}
            </button>
          ) : null
        }
      />

      <FolderTabs
        layoutGroup="attendance-admin"
        value={mode}
        onChange={(id) => setMode(id as "daily" | "monthly")}
        tabs={[
          {
            id: "daily",
            label: ar ? "اليومي" : "Daily",
            icon: <CalendarDays size={15} strokeWidth={1.7} />,
          },
          {
            id: "monthly",
            label: ar ? "الشهري" : "Monthly",
            icon: <CalendarRange size={15} strokeWidth={1.7} />,
          },
        ]}
      >
      <div className="admin-toolbar lg:flex-row">
        {mode === "daily" ? (
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {ar ? "اليوم" : "Date"}
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${fieldClass} w-auto min-w-[11rem]`}
              />
            </label>
            <button
              type="button"
              className="dash-chip h-11"
              onClick={() => setDate(todayIso())}
            >
              {ar ? "اليوم" : "Today"}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" className="dash-chip h-11" onClick={() => shiftMonth(-1)}>
              ←
            </button>
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {ar ? "الشهر" : "Month"}
              </p>
              <p className="text-[15px] font-semibold text-[#071D27]">{monthLabel}</p>
            </div>
            <button type="button" className="dash-chip h-11" onClick={() => shiftMonth(1)}>
              →
            </button>
            <select
              className={`${fieldClass} w-auto`}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(Date.UTC(2020, m - 1, 1)).toLocaleString(
                    ar ? "ar-SA" : "en",
                    { month: "short", timeZone: "UTC" },
                  )}
                </option>
              ))}
            </select>
            <select
              className={`${fieldClass} w-auto`}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {Array.from({ length: 6 }, (_, i) => now.getFullYear() - 3 + i).map(
                (y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ),
              )}
            </select>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? "بحث عن موظف..." : "Search employee…"}
            className={`${fieldClass} w-full lg:w-72`}
          />
          <button
            type="button"
            className="dash-chip h-11"
            disabled={loading || busy}
            onClick={() =>
              mode === "daily" ? void loadDaily() : void loadMonthly()
            }
          >
            {loading ? (ar ? "..." : "Loading…") : ar ? "تحديث" : "Refresh"}
          </button>
        </div>
      </div>

      {mode === "daily" && summary ? (
        <div className="admin-stat-grid">
          {(
            [
              ["ALL", ar ? "الكل" : "Total", summary.total],
              ["PRESENT", ar ? "حاضر" : "Present", summary.present + summary.late],
              ["ABSENT", ar ? "غائب" : "Absent", summary.absent],
              ["LEAVE", ar ? "إجازة" : "Leave", summary.leave],
              ["REMOTE", ar ? "عن بُعد" : "Remote", summary.remote],
              ["NOT_MARKED", ar ? "غير مسجل" : "Not marked", summary.notMarked],
            ] as const
          ).map(([key, label, value]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`admin-stat text-start transition ${
                filter === key
                  ? "border-[#071D27] bg-[#071D27] text-white"
                  : "hover:border-[#071D27]/25"
              }`}
            >
              <p
                className={`admin-stat__label ${
                  filter === key ? "text-white/70" : ""
                }`}
              >
                {label}
              </p>
              <p
                className={`admin-stat__value ${
                  filter === key ? "text-white" : ""
                }`}
              >
                {value}
              </p>
            </button>
          ))}
        </div>
      ) : null}

      {mode === "monthly" && monthly ? (
        <div className="admin-stat-grid">
          {(
            [
              [ar ? "حاضر" : "Present", monthly.summary.present + monthly.summary.late],
              [ar ? "غائب" : "Absent", monthly.summary.absent],
              [ar ? "إجازة" : "Leave", monthly.summary.leave],
              [ar ? "عن بُعد" : "Remote", monthly.summary.remote],
              [ar ? "متأخر" : "Late", monthly.summary.late],
              [ar ? "غير مسجل" : "Not marked", monthly.summary.notMarked],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="admin-stat">
              <p className="admin-stat__label">{label}</p>
              <p className="admin-stat__value">{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {mode === "daily" && canWrite && selected.size > 0 ? (
        <div className="hr-card flex flex-wrap items-center gap-2 p-3">
          <span className="text-[12px] font-medium text-[#071D27]">
            {selected.size} {ar ? "محدد" : "selected"}
          </span>
          {STATUSES.map((s) => (
            <button
              key={s.code}
              type="button"
              disabled={busy}
              onClick={() => void markSelected(s.code)}
              className="rounded-lg border border-[#071D27]/12 bg-[var(--surface-mist)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#071D27] hover:bg-white disabled:opacity-50"
            >
              → {s.label}
            </button>
          ))}
          <button
            type="button"
            className="ms-auto text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-taupe)]"
            onClick={() => setSelected(new Set())}
          >
            {ar ? "إلغاء التحديد" : "Clear"}
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="hr-card p-4 text-[13px] text-[#D21F1F]">{error}</div>
      ) : null}

      {mode === "daily" ? (
        <div className="hr-card overflow-x-auto">
          <table className="w-full min-w-[880px] text-start text-[13px]">
            <thead className="border-b border-[#071D27]/8 bg-[var(--surface-mist)]">
              <tr>
                <th className="px-3 py-3 text-start">
                  <input
                    type="checkbox"
                    checked={
                      rows.length > 0 &&
                      rows.every((r) => selected.has(r.employeeId))
                    }
                    onChange={toggleSelectAllVisible}
                    aria-label="Select all"
                  />
                </th>
                <th className="px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  {ar ? "الموظف" : "Employee"}
                </th>
                <th className="px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  {ar ? "القسم" : "Department"}
                </th>
                <th className="px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  {ar ? "الحالة" : "Status"}
                </th>
                <th className="px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  {ar ? "تسجيل سريع" : "Quick mark"}
                </th>
                <th className="px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  {ar ? "دخول / خروج" : "In / Out"}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const status = String(row.status).toUpperCase();
                const saving = savingId === row.employeeId;
                return (
                  <tr
                    key={row.employeeId}
                    className="border-b border-[#071D27]/6 hover:bg-[#071D27]/[0.015]"
                  >
                    <td className="px-3 py-3 align-middle">
                      <input
                        type="checkbox"
                        checked={selected.has(row.employeeId)}
                        onChange={() => toggleSelect(row.employeeId)}
                      />
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <button
                        type="button"
                        className="flex items-center gap-3 text-start hover:opacity-80"
                        onClick={() => openEmployee(row.employeeId)}
                      >
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#071D27]/8">
                          {row.employee.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.employee.photoUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-[#071D27] underline-offset-2 hover:underline">
                            {displayName(row.employee)}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {row.employee.employeeNumber}
                            {row.employee.jobTitleEn
                              ? ` · ${row.employee.jobTitleEn}`
                              : ""}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="px-3 py-3 align-middle text-[#071D27]/7">
                      <div className="flex flex-col gap-1">
                        <span>
                          {ar
                            ? row.employee.department?.nameAr ?? "—"
                            : row.employee.department?.nameEn ?? "—"}
                        </span>
                        <WorkforceBadge type={row.employee.workforceType} />
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      {status === "NOT_MARKED" ? (
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                          Not marked
                        </span>
                      ) : (
                        <StatusBadge status={status} />
                      )}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="flex flex-wrap gap-1">
                        {STATUSES.map((s) => {
                          const active = status === s.code;
                          return (
                            <button
                              key={s.code}
                              type="button"
                              title={s.label}
                              disabled={!canWrite || busy || saving}
                              onClick={() => void markOne(row.employeeId, s.code)}
                              className={`h-8 min-w-8 rounded-md px-2 text-[11px] font-bold transition disabled:opacity-40 ${
                                active
                                  ? s.code === "PRESENT"
                                    ? "bg-[var(--semantic-success)] text-white"
                                    : s.code === "ABSENT"
                                      ? "bg-[var(--semantic-danger)] text-white"
                                      : s.code === "LEAVE"
                                        ? "bg-[var(--gold)] text-white"
                                        : s.code === "REMOTE"
                                          ? "bg-[var(--semantic-info)] text-white"
                                          : "bg-[var(--semantic-warning)] text-white"
                                  : "bg-[var(--surface-mist)] text-[var(--charcoal)] hover:bg-[var(--sand-300)]"
                              }`}
                            >
                              {s.short}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle text-[12px] text-[#071D27]/7">
                      {fmtTime(row.checkInAt)} / {fmtTime(row.checkOutAt)}
                    </td>
                  </tr>
                );
              })}
              {!loading && filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-[var(--text-muted)]"
                  >
                    {ar ? "لا يوجد موظفون لهذا الفلتر" : "No employees for this filter"}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <PaginationBar
            page={dailyPage.page}
            pageSize={pageSize}
            total={filteredRows.length}
            locale={locale}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        </div>
      ) : (
        <div className="hr-card overflow-x-auto">
          <table className="w-full min-w-[1100px] border-collapse text-start text-[12px]">
            <thead className="sticky top-0 border-b border-[#071D27]/8 bg-[var(--surface-mist)]">
              <tr>
                <th className="sticky start-0 z-10 bg-[var(--surface-mist)] px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  {ar ? "الموظف" : "Employee"}
                </th>
                <th className="px-2 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  P
                </th>
                <th className="px-2 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                  A
                </th>
                {(monthly?.days ?? []).map((d) => (
                  <th
                    key={d}
                    className="px-1 py-3 text-center text-[10px] font-semibold text-[var(--text-taupe)]"
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthlyRows.map((row) => (
                <tr
                  key={row.employeeId}
                  className="border-b border-[#071D27]/6 hover:bg-[#071D27]/[0.015]"
                >
                  <td className="sticky start-0 z-[1] bg-white px-3 py-2 align-middle">
                    <button
                      type="button"
                      className="text-start"
                      onClick={() =>
                        openEmployee(
                          row.employeeId,
                          `${year}-${String(month).padStart(2, "0")}`,
                        )
                      }
                    >
                      <p className="font-medium text-[#071D27] underline-offset-2 hover:underline">
                        {displayName(row.employee)}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {row.employee.employeeNumber}
                      </p>
                    </button>
                  </td>
                  <td className="px-2 py-2 text-center font-semibold text-[var(--charcoal)]">
                    {row.totals.present + row.totals.late}
                  </td>
                  <td className="px-2 py-2 text-center font-semibold text-[var(--semantic-danger-fg)]">
                    {row.totals.absent}
                  </td>
                  {(monthly?.days ?? []).map((d) => {
                    const cell = row.days[d];
                    const status = cell?.status ?? "NOT_MARKED";
                    return (
                      <td key={d} className="px-0.5 py-1 text-center align-middle">
                        <span
                          title={`${year}-${String(month).padStart(2, "0")}-${d}: ${status}`}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold ${statusCellClass(status)}`}
                        >
                          {statusLetter(status)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!loading && monthlyFiltered.length === 0 ? (
                <tr>
                  <td
                    colSpan={(monthly?.days.length ?? 0) + 3}
                    className="px-4 py-12 text-center text-[var(--text-muted)]"
                  >
                    {ar ? "لا توجد بيانات" : "No monthly data"}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <PaginationBar
            page={monthlyPage.page}
            pageSize={pageSize}
            total={monthlyFiltered.length}
            locale={locale}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
          <p className="border-t border-[#071D27]/8 px-4 py-3 text-[11px] text-[var(--text-muted)]">
            P Present · A Absent · L Leave · R Remote · T Late · · Not marked —{" "}
            {ar
              ? "اضغط اسم الموظف لفتح ملفه وسجل حضوره الشهري."
              : "Click an employee name to open their profile and monthly attendance."}
          </p>
        </div>
      )}

      {mode === "daily" ? (
        <p className="mt-3 text-[12px] text-[var(--text-muted)]">
          {ar
            ? "اضغط اسم الموظف لفتح التفاصيل. P حاضر · A غائب · L إجازة · R عن بُعد · T متأخر."
            : "Click employee name to open details. P Present · A Absent · L Leave · R Remote · T Late."}
        </p>
      ) : null}
      </FolderTabs>
    </div>
  );
}

export default function AttendancePage() {
  return (
    <Suspense fallback={<div className="hr-card p-4 text-sm opacity-70">Loading…</div>}>
      <AttendancePageInner />
    </Suspense>
  );
}
