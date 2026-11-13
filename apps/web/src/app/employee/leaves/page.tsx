"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EntityModal } from "@/components/ui/EntityModal";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import type { SelfServicePayload } from "../_lib/types";

type LeaveType = { id: string; nameEn: string; nameAr?: string | null; code: string };
type EmployeeOption = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};
type LeaveRequestRow = {
  id: string;
  days: number;
  status: string;
  startDate: string;
  endDate: string;
  reason?: string | null;
  leaveType: { nameEn: string; nameAr?: string | null };
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  };
};

function calcDays(startDate: string, endDate: string) {
  if (!startDate || !endDate) return 1;
  const a = new Date(`${startDate}T00:00:00`);
  const b = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) return 1;
  return Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
}

export default function EmployeeLeavesPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const companyId = activeCompany?.id ?? null;

  const canOnBehalf = can([
    "leave.approve",
    "employees.write",
    "employees.update",
    "employees.create",
  ]);

  const {
    data: self,
    loading: selfLoading,
    error: selfError,
    reload: reloadSelf,
  } = useCompanyApi<SelfServicePayload>("/self-service");
  const { data: types } = useCompanyApi<LeaveType[]>("/leave/types");
  const {
    data: hrRequests,
    loading: hrLoading,
    reload: reloadHr,
  } = useCompanyApi<LeaveRequestRow[]>(
    canOnBehalf ? "/leave/requests" : null,
  );

  const linkedEmployee = self?.employee ?? null;
  const showEmployeePicker = canOnBehalf || !linkedEmployee;

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [form, setForm] = useState({
    employeeId: "",
    leaveTypeId: "",
    startDate: "",
    endDate: "",
    days: 1,
    reason: "",
  });

  const rows: LeaveRequestRow[] = useMemo(() => {
    if (canOnBehalf && hrRequests) return hrRequests;
    return (self?.leaveRequests as LeaveRequestRow[] | undefined) ?? [];
  }, [canOnBehalf, hrRequests, self?.leaveRequests]);

  const loading = canOnBehalf ? hrLoading : selfLoading;

  async function openForm() {
    if (!accessToken || !companyId) return;
    let list: EmployeeOption[] = [];
    if (showEmployeePicker) {
      list = await apiGet<EmployeeOption[]>(
        "/employees?status=ACTIVE",
        accessToken,
        companyId,
      );
      setEmployees(list);
    }
    const defaultEmployeeId =
      linkedEmployee?.id ?? list[0]?.id ?? "";
    const start = new Date().toISOString().slice(0, 10);
    setForm({
      employeeId: defaultEmployeeId,
      leaveTypeId: types?.[0]?.id ?? "",
      startDate: start,
      endDate: start,
      days: 1,
      reason: "",
    });
    setOpen(true);
  }

  useEffect(() => {
    if (!form.startDate || !form.endDate) return;
    const days = calcDays(form.startDate, form.endDate);
    setForm((f) => (f.days === days ? f : { ...f, days }));
  }, [form.startDate, form.endDate]);

  async function submit() {
    if (!accessToken || !companyId) return;
    const employeeId = showEmployeePicker
      ? form.employeeId
      : linkedEmployee?.id ?? "";
    if (!employeeId) {
      alert(
        ar
          ? "اختر موظفاً أولاً"
          : "Select an employee first",
      );
      return;
    }
    if (!form.leaveTypeId || !form.startDate || !form.endDate) {
      alert(ar ? "النوع والتواريخ مطلوبة" : "Type and dates are required");
      return;
    }
    setBusy(true);
    try {
      await apiPost(
        "/leave/requests",
        accessToken,
        {
          employeeId,
          leaveTypeId: form.leaveTypeId,
          startDate: form.startDate,
          endDate: form.endDate,
          days: form.days,
          reason: form.reason || undefined,
        },
        companyId,
      );
      setOpen(false);
      reloadSelf();
      reloadHr();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "الإجازات" : "Leaves"}
        description={
          ar
            ? canOnBehalf
              ? "كحساب إداري/موارد بشرية يمكنك طلب إجازة لأي موظف من القائمة."
              : "قدّم طلب إجازة لاعتماد المدير/الموارد البشرية."
            : canOnBehalf
              ? "As Admin/HR you can request leave for any employee from the dropdown."
              : "Submit a leave request for manager/HR approval."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="dash-chip" onClick={() => void openForm()}>
              {ar ? "طلب إجازة" : "Request leave"}
            </button>
            {canOnBehalf ? (
              <Link href="/leave" className="dash-chip">
                {ar ? "إدارة الإجازات" : "Leave management"}
              </Link>
            ) : null}
            <Link href="/employee" className="dash-chip">
              {ar ? "بوابة الموظف" : "Employee hub"}
            </Link>
          </div>
        }
      />

      {!linkedEmployee && canOnBehalf ? (
        <div className="hr-card border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] p-4 text-[13px] text-[var(--semantic-info-fg)]">
          {ar
            ? "حسابك الإداري غير مرتبط بملف موظف — عند طلب الإجازة اختر الموظف من القائمة المنسدلة."
            : "Your admin account is not linked to an employee profile — pick the employee from the dropdown when requesting leave."}
        </div>
      ) : null}

      {!linkedEmployee && !canOnBehalf ? (
        <div className="hr-card border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
          {ar
            ? "لا يوجد ملف موظف مرتبط بهذا المستخدم. اطلب من الموارد البشرية ربط حسابك بموظف."
            : "No employee profile linked to this user. Ask HR to link your login to an employee record."}
        </div>
      ) : null}

      {linkedEmployee && !canOnBehalf ? (
        <div className="hr-card p-4 text-[13px] text-[#071D27]/7">
          {ar ? "الموظف" : "Employee"}:{" "}
          <strong>
            {linkedEmployee.employeeNumber} · {linkedEmployee.firstNameEn}{" "}
            {linkedEmployee.lastNameEn}
          </strong>
        </div>
      ) : null}

      {selfError && !canOnBehalf ? (
        <div className="hr-card p-4 text-sm text-[var(--semantic-danger-fg)]">{selfError}</div>
      ) : null}

      <EntityDataTable
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا طلبات إجازة" : "No leave requests"}
        columns={[
          ...(canOnBehalf
            ? [
                {
                  key: "emp",
                  header: ar ? "الموظف" : "Employee",
                  render: (r: LeaveRequestRow) =>
                    r.employee
                      ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
              ]
            : []),
          {
            key: "t",
            header: ar ? "النوع" : "Type",
            render: (r) =>
              ar ? r.leaveType.nameAr ?? r.leaveType.nameEn : r.leaveType.nameEn,
          },
          {
            key: "d",
            header: ar ? "الفترة" : "Dates",
            render: (r) =>
              `${r.startDate.slice(0, 10)} → ${r.endDate.slice(0, 10)}`,
          },
          {
            key: "days",
            header: ar ? "الأيام" : "Days",
            render: (r) => r.days,
          },
          {
            key: "st",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "act",
            header: ar ? "إجراء" : "Action",
            render: (r) =>
              r.status === "PENDING" ? (
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  disabled={busy}
                  onClick={async () => {
                    if (!accessToken || !companyId) return;
                    setBusy(true);
                    try {
                      await apiPost(
                        `/leave/requests/${r.id}/cancel`,
                        accessToken,
                        {},
                        companyId,
                      );
                      reloadSelf();
                      reloadHr();
                    } catch (e) {
                      alert(e instanceof Error ? e.message : "Cancel failed");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {ar ? "إلغاء" : "Cancel"}
                </button>
              ) : (
                "—"
              ),
          },
        ]}
      />

      <EntityModal
        open={open}
        title={ar ? "طلب إجازة" : "Request leave"}
        onClose={() => setOpen(false)}
        busy={busy}
        saveLabel={
          busy
            ? ar
              ? "جاري الإرسال…"
              : "Submitting…"
            : ar
              ? "إرسال للاعتماد"
              : "Submit for approval"
        }
        onSave={submit}
      >
        {showEmployeePicker ? (
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "الموظف" : "Employee"}
            </span>
            <select
              className={fieldClass}
              value={form.employeeId}
              onChange={(e) =>
                setForm((f) => ({ ...f, employeeId: e.target.value }))
              }
            >
              {employees.length === 0 ? (
                <option value="">{ar ? "لا موظفون" : "No employees"}</option>
              ) : null}
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="rounded-[0.9rem] border border-[#071D27]/8 bg-[#f7f6f4] px-3 py-2 text-[13px]">
            <span className="opacity-60">{ar ? "الموظف" : "Employee"}: </span>
            <strong>
              {linkedEmployee?.employeeNumber} · {linkedEmployee?.firstNameEn}{" "}
              {linkedEmployee?.lastNameEn}
            </strong>
          </div>
        )}

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "نوع الإجازة" : "Leave type"}
          </span>
          <select
            className={fieldClass}
            value={form.leaveTypeId}
            onChange={(e) =>
              setForm((f) => ({ ...f, leaveTypeId: e.target.value }))
            }
          >
            {(types ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {ar ? t.nameAr ?? t.nameEn : t.nameEn}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">{ar ? "من" : "From"}</span>
            <input
              type="date"
              className={fieldClass}
              value={form.startDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, startDate: e.target.value }))
              }
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">{ar ? "إلى" : "To"}</span>
            <input
              type="date"
              className={fieldClass}
              value={form.endDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, endDate: e.target.value }))
              }
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">{ar ? "عدد الأيام" : "Days"}</span>
          <input
            type="number"
            min={1}
            className={fieldClass}
            value={form.days}
            onChange={(e) =>
              setForm((f) => ({ ...f, days: Number(e.target.value) || 1 }))
            }
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">{ar ? "السبب" : "Reason"}</span>
          <textarea
            className={`${fieldClass} min-h-[80px]`}
            value={form.reason}
            onChange={(e) =>
              setForm((f) => ({ ...f, reason: e.target.value }))
            }
          />
        </label>
      </EntityModal>
    </div>
  );
}
