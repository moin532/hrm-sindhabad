"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AdvancedFilterPanel, FilterField, fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { PaginationBar, paginateSlice } from "@/components/ui/PaginationBar";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost, apiGet } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type LeaveRequest = {
  id: string;
  days: number;
  status: string;
  startDate: string;
  endDate: string;
  reason?: string | null;
  employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
  leaveType: { nameEn: string; nameAr?: string | null };
};

type LeaveType = { id: string; nameEn: string; code: string };
type Employee = { id: string; employeeNumber: string; firstNameEn: string; lastNameEn: string };

export default function LeavePage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken } = useAuthStore();
  const [status, setStatus] = useState("");
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<LeaveRequest | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("status");
    if (fromUrl) setStatus(fromUrl);
    const requestId = params.get("request");
    if (requestId) setFocusRequestId(requestId);
  }, []);
  const path = useMemo(
    () => `/leave/requests${status ? `?status=${status}` : ""}`,
    [status],
  );
  const { data, loading, error, reload, companyId } = useCompanyApi<LeaveRequest[]>(path, [status]);
  useEffect(() => {
    if (!focusRequestId || !data?.length) return;
    const row = data.find((r) => r.id === focusRequestId);
    if (row) {
      setViewing(row);
      setFocusRequestId(null);
    }
  }, [data, focusRequestId]);
  const { data: types } = useCompanyApi<LeaveType[]>("/leave/types");
  const { data: balances } = useCompanyApi("/leave/balances");
  const [calendarScope, setCalendarScope] = useState<"company" | "team">("company");
  const calendarPath = useMemo(() => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const to = new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString().slice(0, 10);
    return `/leave/calendar?from=${from}&to=${to}&scope=${calendarScope}`;
  }, [calendarScope]);
  const { data: calendar } = useCompanyApi<{
    items: Array<{
      id: string;
      startDate: string;
      endDate: string;
      days: number;
      employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
      leaveType: { nameEn: string };
    }>;
  }>(calendarPath, [calendarScope]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    leaveTypeId: "",
    startDate: "",
    endDate: "",
    days: 1,
    reason: "",
  });
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [calPage, setCalPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [status]);

  const pagedRequests = useMemo(
    () => paginateSlice(data ?? [], page, pageSize),
    [data, page, pageSize],
  );
  const pagedCalendar = useMemo(
    () => paginateSlice(calendar?.items ?? [], calPage, pageSize),
    [calendar?.items, calPage, pageSize],
  );

  async function openForm() {
    if (!accessToken || !companyId) return;
    const rows = await apiGet<Employee[]>("/employees?status=ACTIVE", accessToken, companyId);
    setEmployees(rows);
    setForm((f) => ({
      ...f,
      employeeId: rows[0]?.id ?? "",
      leaveTypeId: types?.[0]?.id ?? "",
    }));
    setFormOpen(true);
  }

  async function submit() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      await apiPost("/leave/requests", accessToken, form, companyId);
      setFormOpen(false);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, approve: boolean) {
    if (!accessToken || !companyId) return;
    await apiPost(`/leave/requests/${id}/decide`, accessToken, { approve }, companyId);
    reload();
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={locale === "ar" ? "الإجازات" : "Leave"}
        description={
          locale === "ar"
            ? "أنواع الإجازات السعودية والأرصدة والموافقات."
            : "Saudi leave types, balances, and approvals."
        }
        actions={
          <button
            type="button"
            onClick={openForm}
            className="dash-primary-btn h-10 px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            {locale === "ar" ? "طلب إجازة" : "Request leave"}
          </button>
        }
      />

      {error ? <div className="hr-card p-4 text-[13px] text-[#D21F1F]">{error}</div> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {(Array.isArray(balances) ? balances.slice(0, 3) : []).map((b: {
          id: string;
          entitled: number;
          used: number;
          pending: number;
          leaveType?: { nameEn?: string };
        }) => (
          <div key={b.id} className="hr-card p-4">
            <p className="label-caps">{b.leaveType?.nameEn ?? "Balance"}</p>
            <p className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#071D27]">
              {Number(b.entitled) - Number(b.used) - Number(b.pending)}
            </p>
            <p className="text-[12px] text-[var(--text-taupe)]">
              Used {b.used} · Pending {b.pending}
            </p>
          </div>
        ))}
      </div>

      <AdvancedFilterPanel>
        <FilterField label={locale === "ar" ? "الحالة" : "Status"}>
          <select className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </FilterField>
      </AdvancedFilterPanel>

      <div className="hr-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-[#071D27]">
            {locale === "ar" ? "تقويم الإجازات المعتمدة" : "Approved leave calendar"}
          </p>
          <select
            className={fieldClass}
            value={calendarScope}
            onChange={(e) => setCalendarScope(e.target.value as "company" | "team")}
          >
            <option value="company">{locale === "ar" ? "الشركة" : "Company"}</option>
            <option value="team">{locale === "ar" ? "الفريق" : "Team"}</option>
          </select>
        </div>
        <EntityDataTable
          rows={pagedCalendar.items}
          rowKey={(r) => r.id}
          emptyTitle="No approved leave in range"
          footer={
            <PaginationBar
              page={pagedCalendar.page}
              pageSize={pageSize}
              total={calendar?.items?.length ?? 0}
              locale={locale}
              onPageChange={setCalPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setCalPage(1);
                setPage(1);
              }}
            />
          }
          columns={[
            {
              key: "employee",
              header: locale === "ar" ? "الموظف" : "Employee",
              render: (r) =>
                `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
            },
            {
              key: "type",
              header: locale === "ar" ? "النوع" : "Type",
              render: (r) => r.leaveType.nameEn,
            },
            {
              key: "dates",
              header: locale === "ar" ? "الفترة" : "Dates",
              render: (r) =>
                `${r.startDate.slice(0, 10)} → ${r.endDate.slice(0, 10)} (${r.days}d)`,
            },
          ]}
        />
      </div>

      <EntityDataTable
        loading={loading}
        rows={pagedRequests.items}
        rowKey={(r) => r.id}
        emptyTitle="No leave requests"
        onRowClick={(r) => setViewing(r)}
        footer={
          <PaginationBar
            page={pagedRequests.page}
            pageSize={pageSize}
            total={data?.length ?? 0}
            locale={locale}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
              setCalPage(1);
            }}
          />
        }
        columns={[
          {
            key: "employee",
            header: locale === "ar" ? "الموظف" : "Employee",
            render: (r) =>
              `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
          },
          {
            key: "type",
            header: locale === "ar" ? "النوع" : "Type",
            render: (r) => (locale === "ar" ? r.leaveType.nameAr ?? r.leaveType.nameEn : r.leaveType.nameEn),
          },
          {
            key: "dates",
            header: locale === "ar" ? "الفترة" : "Dates",
            render: (r) =>
              `${r.startDate.slice(0, 10)} → ${r.endDate.slice(0, 10)} (${r.days}d)`,
          },
          {
            key: "status",
            header: locale === "ar" ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <RowActions onView={() => setViewing(r)} />
                {r.status === "PENDING" ? (
                  <>
                    <button
                      type="button"
                      className="dash-chip !px-2.5 !py-1 text-[11px]"
                      onClick={() => decide(r.id, true)}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="dash-chip !px-2.5 !py-1 text-[11px]"
                      onClick={() => decide(r.id, false)}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
              </div>
            ),
          },
        ]}
      />

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={
          viewing
            ? `${viewing.employee.firstNameEn} ${viewing.employee.lastNameEn}`
            : ""
        }
        subtitle={viewing?.employee.employeeNumber}
        fields={[
          {
            label: "Type",
            value: viewing
              ? locale === "ar"
                ? viewing.leaveType.nameAr ?? viewing.leaveType.nameEn
                : viewing.leaveType.nameEn
              : "—",
          },
          {
            label: "Dates",
            value: viewing
              ? `${viewing.startDate.slice(0, 10)} → ${viewing.endDate.slice(0, 10)} (${viewing.days}d)`
              : "—",
          },
          { label: "Reason", value: viewing?.reason ?? "—" },
          {
            label: "Status",
            value: viewing ? <StatusBadge status={viewing.status} /> : "—",
          },
        ]}
        onClose={() => setViewing(null)}
      />

      {formOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#071D27]/35 p-4">
          <div className="hr-card w-full max-w-lg space-y-3 p-5">
            <h3 className="text-[15px] font-semibold">
              {locale === "ar" ? "طلب إجازة جديد" : "New leave request"}
            </h3>
            <label className="block text-sm">
              <span className="mb-1 block opacity-70">
                {locale === "ar" ? "الموظف" : "Employee"}
              </span>
              <select
                className={fieldClass}
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block opacity-70">
                {locale === "ar" ? "نوع الإجازة" : "Leave type"}
              </span>
              <select
                className={fieldClass}
                value={form.leaveTypeId}
                onChange={(e) => setForm({ ...form, leaveTypeId: e.target.value })}
              >
                {(types ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                className={fieldClass}
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
              <input
                type="date"
                className={fieldClass}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
            <input
              type="number"
              className={fieldClass}
              value={form.days}
              onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}
            />
            <textarea
              className={`${fieldClass} h-20 py-2`}
              placeholder="Reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="dash-chip" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                className="dash-primary-btn h-9 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
                onClick={submit}
              >
                Submit
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
