"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EntityModal } from "@/components/ui/EntityModal";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";

type LeaveType = { id: string; nameEn: string; code: string };

type SelfService = {
  employee: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
    jobTitleEn?: string | null;
  } | null;
  leaveBalances: Array<{
    id: string;
    entitled: number;
    used: number;
    pending: number;
    leaveType: { nameEn: string };
  }>;
  leaveRequests: Array<{
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    leaveType: { nameEn: string };
  }>;
  payslips: Array<{
    id: string;
    issuedAt: string;
    payload?: {
      net?: string | number;
      basic?: string | number;
      housing?: string | number;
      transport?: string | number;
      deductions?: string | number;
      gosiEmployee?: string | number;
      [key: string]: unknown;
    } | null;
  }>;
  attendance: Array<{ id: string; workDate: string; status: string }>;
};

function payslipNet(payload: SelfService["payslips"][number]["payload"]) {
  if (!payload || payload.net == null || payload.net === "") return null;
  const n = Number(payload.net);
  return Number.isFinite(n) ? n : null;
}

export default function SelfServicePage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data, loading, error, reload, companyId, accessToken } =
    useCompanyApi<SelfService>("/self-service");
  const { data: types } = useCompanyApi<LeaveType[]>("/leave/types");
  const emp = data?.employee;

  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    leaveTypeId: "",
    startDate: "",
    endDate: "",
    days: 1,
    reason: "",
  });

  function openLeaveForm() {
    setForm({
      leaveTypeId: types?.[0]?.id ?? "",
      startDate: "",
      endDate: "",
      days: 1,
      reason: "",
    });
    setFormOpen(true);
  }

  async function submitLeave() {
    if (!accessToken || !companyId || !emp?.id) return;
    if (!form.leaveTypeId || !form.startDate || !form.endDate) {
      alert("Leave type and dates are required");
      return;
    }
    setBusy(true);
    try {
      await apiPost(
        "/leave/requests",
        accessToken,
        {
          employeeId: emp.id,
          leaveTypeId: form.leaveTypeId,
          startDate: form.startDate,
          endDate: form.endDate,
          days: form.days,
          reason: form.reason || undefined,
        },
        companyId,
      );
      setFormOpen(false);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "الخدمة الذاتية" : "Self-service"}
        description={
          locale === "ar"
            ? "أرصدة الإجازة والحضور وكشوف الرواتب للموظف المرتبط."
            : "Leave balances, attendance, and payslips for the linked employee profile."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/self-service/requests" className="dash-chip">
              {locale === "ar" ? "طلباتي" : "My requests"}
            </Link>
            <Link href="/self-service/requests/new" className="dash-chip">
              {locale === "ar" ? "طلب خدمة" : "Create request"}
            </Link>
            {emp ? (
              <button
                type="button"
                onClick={openLeaveForm}
                className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              >
                {locale === "ar" ? "طلب إجازة" : "Request leave"}
              </button>
            ) : null}
          </div>
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      {loading ? <div className="hr-card p-6 text-[13px]">Loading…</div> : null}
      {emp ? (
        <div className="hr-card mb-4 p-4">
          <p className="label-caps">Profile</p>
          <p className="mt-1 text-[16px] font-semibold text-[#071D27]">
            {emp.firstNameEn} {emp.lastNameEn}
          </p>
          <p className="text-[13px] text-[var(--text-taupe)]">
            {emp.employeeNumber} · {emp.jobTitleEn ?? "—"}
          </p>
        </div>
      ) : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            code: "FLIGHT_TICKET",
            en: "Flight ticket",
            ar: "تذكرة سفر",
          },
          {
            code: "SALARY_CERTIFICATE",
            en: "Salary certificate",
            ar: "شهادة تعريف بالراتب",
          },
          {
            code: "PERMISSION_SHORT_ABSENCE",
            en: "Permission request",
            ar: "طلب استئذان",
          },
          {
            code: "SALARY_ADVANCE",
            en: "Advance Request",
            ar: "طلب سلفة",
          },
          {
            code: "PAYMENT_REIMBURSEMENT",
            en: "Payment request",
            ar: "طلب صرف",
          },
        ].map((s) => (
          <Link
            key={s.code}
            href={`/self-service/requests/new?service=${s.code}`}
            className="hr-card block p-4 transition hover:shadow-[0px_8px_24px_rgba(7,29,39,0.06)]"
          >
            <p className="text-[14px] font-semibold text-[#071D27]">
              {locale === "ar" ? s.ar : s.en}
            </p>
            <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
              {locale === "ar" ? "إنشاء طلب" : "Create request"} →
            </p>
          </Link>
        ))}
        <Link
          href="/self-service/requests"
          className="hr-card block p-4 transition hover:shadow-[0px_8px_24px_rgba(7,29,39,0.06)]"
        >
          <p className="text-[14px] font-semibold text-[#071D27]">
            {locale === "ar" ? "طلباتي" : "My open requests"}
          </p>
          <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
            {locale === "ar" ? "عرض الحالة" : "Track status"} →
          </p>
        </Link>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {(data?.leaveBalances ?? []).map((b) => (
          <div key={b.id} className="hr-card p-4">
            <p className="label-caps">{b.leaveType.nameEn}</p>
            <p className="mt-2 text-[22px] font-semibold">
              {Number(b.entitled) - Number(b.used) - Number(b.pending)}
            </p>
          </div>
        ))}
      </div>

      <EntityDataTable
        title="My leave requests"
        rows={data?.leaveRequests ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No leave requests"
        columns={[
          { key: "type", header: "Type", render: (r) => r.leaveType.nameEn },
          {
            key: "dates",
            header: "Dates",
            render: (r) => `${r.startDate.slice(0, 10)} → ${r.endDate.slice(0, 10)}`,
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />

      <div className="mt-6">
        <EntityDataTable
          title="Recent attendance"
          rows={data?.attendance ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No attendance"
          columns={[
            { key: "date", header: "Date", render: (r) => r.workDate.slice(0, 10) },
            { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      </div>

      <div className="mt-6">
        <EntityDataTable
          title="Payslips"
          rows={data?.payslips ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No payslips yet"
          columns={[
            {
              key: "issued",
              header: "Issued",
              render: (r) => new Date(r.issuedAt).toLocaleDateString(),
            },
            {
              key: "net",
              header: "Net",
              render: (r) => {
                const net = payslipNet(r.payload);
                return net != null
                  ? `${net.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SAR`
                  : "—";
              },
            },
            {
              key: "summary",
              header: "Summary",
              render: (r) => {
                const p = r.payload;
                if (!p) return "—";
                const parts = [
                  p.basic != null ? `Basic ${Number(p.basic).toLocaleString()}` : null,
                  p.housing != null ? `Housing ${Number(p.housing).toLocaleString()}` : null,
                  p.transport != null ? `Transport ${Number(p.transport).toLocaleString()}` : null,
                  p.deductions != null ? `Ded. ${Number(p.deductions).toLocaleString()}` : null,
                  p.gosiEmployee != null ? `GOSI ${Number(p.gosiEmployee).toLocaleString()}` : null,
                ].filter(Boolean);
                return parts.length ? (
                  <span className="text-[11px] text-[var(--text-taupe)]" title={parts.join(" · ")}>
                    {parts.join(" · ")}
                  </span>
                ) : (
                  "—"
                );
              },
            },
          ]}
        />
      </div>

      <EntityModal
        open={formOpen}
        title="Request leave"
        saveLabel="Submit request"
        busy={busy}
        onClose={() => setFormOpen(false)}
        onSave={submitLeave}
      >
        <select
          className={fieldClass}
          value={form.leaveTypeId}
          onChange={(e) => setForm({ ...form, leaveTypeId: e.target.value })}
        >
          <option value="">Leave type</option>
          {(types ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.nameEn}
            </option>
          ))}
        </select>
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
        <input
          type="number"
          min={0.5}
          step={0.5}
          className={fieldClass}
          value={form.days}
          onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}
          placeholder="Days"
        />
        <textarea
          className={`${fieldClass} h-20 py-2`}
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
          placeholder="Reason (optional)"
        />
      </EntityModal>
    </div>
  );
}
