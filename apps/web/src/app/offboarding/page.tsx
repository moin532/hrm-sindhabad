"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { EntityModal } from "@/components/ui/EntityModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";

type Case = {
  id: string;
  reason?: string | null;
  lastWorkingDay?: string | null;
  status: string;
  employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
};

export default function OffboardingPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data, loading, error, reload, companyId, accessToken } = useCompanyApi<Case[]>(
    "/offboarding",
  );
  const [employees, setEmployees] = useState<
    Array<{ id: string; employeeNumber: string; firstNameEn: string; lastNameEn: string }>
  >([]);
  const [viewing, setViewing] = useState<Case | null>(null);
  const [editing, setEditing] = useState<Case | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    lastWorkingDay: "",
    reason: "",
    status: "IN_PROGRESS",
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function openCreate() {
    if (!accessToken || !companyId) return;
    const rows = await apiGet<typeof employees>("/employees?status=ACTIVE", accessToken, companyId);
    setEmployees(rows);
    setForm({
      employeeId: rows[0]?.id ?? "",
      lastWorkingDay: new Date().toISOString().slice(0, 10),
      reason: "",
      status: "IN_PROGRESS",
    });
    setEditing(null);
    setCreating(true);
  }

  function openEdit(row: Case) {
    setViewing(null);
    setForm({
      employeeId: "",
      lastWorkingDay: row.lastWorkingDay?.slice(0, 10) ?? "",
      reason: row.reason ?? "",
      status: row.status,
    });
    setEditing(row);
    setCreating(false);
  }

  async function save() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      if (editing) {
        await apiPatch(
          `/offboarding/${editing.id}`,
          accessToken,
          {
            lastWorkingDay: form.lastWorkingDay,
            reason: form.reason,
            status: form.status,
          },
          companyId,
        );
      } else {
        await apiPost("/offboarding", accessToken, form, companyId);
      }
      setCreating(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!accessToken || !companyId || !editing) return;
    setBusy(true);
    try {
      await apiDelete(`/offboarding/${editing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "إنهاء الخدمة" : "End of Service / Offboarding"}
        description={
          locale === "ar"
            ? "إدارة حالات إنهاء الخدمة وقوائم التحقق (استرداد العهد، إغلاق الصلاحيات، التسوية). يجب الالتزام بسياسات الشركة ونظام العمل عند الحسابات والإجراءات."
            : "Manage end-of-service cases and exit checklists (asset return, access revocation, settlement). Procedures and calculations must follow company HR policies and applicable labour law."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/knowledge" className="dash-chip">
              {locale === "ar" ? "السياسات واللوائح" : "HR policies & regulations"}
            </Link>
            <button
              type="button"
              onClick={openCreate}
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              Start case
            </button>
          </div>
        }
      />
      <div className="hr-card mb-4 space-y-2 border border-amber-200 bg-amber-50 p-4 text-[12px] text-amber-950">
        <p className="font-semibold">
          {locale === "ar" ? "الارتباط بالسياسات" : "Linked to HR policies"}
        </p>
        <p>
          {locale === "ar"
            ? "قبل إغلاق حالة إنهاء الخدمة: راجع سياسة إنهاء الخدمة / مكافأة نهاية الخدمة في المعرفة والسياسات، وأكمل تسوية الراتب والعهد وفق اللوائح المعمول بها."
            : "Before closing an EOS case: review End-of-Service / EOS benefit policy in Knowledge & Policies, and complete salary/asset settlement per applicable regulations."}
        </p>
        <Link href="/knowledge" className="inline-flex text-[12px] font-semibold underline">
          {locale === "ar" ? "فتح المعرفة والسياسات" : "Open Knowledge & Policies"}
        </Link>
      </div>
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No offboarding cases"
        onRowClick={(r) => setViewing(r)}
        columns={[
          {
            key: "emp",
            header: "Employee",
            render: (r) =>
              `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
          },
          { key: "reason", header: "Reason", render: (r) => r.reason ?? "—" },
          {
            key: "last",
            header: "Last day",
            render: (r) => r.lastWorkingDay?.slice(0, 10) ?? "—",
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <RowActions onView={() => setViewing(r)} onEdit={() => openEdit(r)} />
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
          { label: "Reason", value: viewing?.reason || "—" },
          { label: "Last day", value: viewing?.lastWorkingDay?.slice(0, 10) || "—" },
          { label: "Status", value: viewing ? <StatusBadge status={viewing.status} /> : "—" },
        ]}
        onClose={() => setViewing(null)}
        onEdit={() => viewing && openEdit(viewing)}
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={editing ? "Edit offboarding case" : "New offboarding case"}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={save}
        onDelete={editing ? () => setConfirmDelete(true) : undefined}
        busy={busy}
      >
        {creating ? (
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
        ) : null}
        <input
          type="date"
          className={fieldClass}
          value={form.lastWorkingDay}
          onChange={(e) => setForm({ ...form, lastWorkingDay: e.target.value })}
        />
        <input
          className={fieldClass}
          placeholder="Reason"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
        />
        {editing ? (
          <select
            className={fieldClass}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        ) : null}
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete case?"
        message="This offboarding case will be permanently removed."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
