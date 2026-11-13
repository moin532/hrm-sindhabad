"use client";

import { useState } from "react";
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

type Claim = {
  id: string;
  title: string;
  amount: string | number;
  currency: string;
  status: string;
  employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
};

export default function FinancePage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data, loading, error, reload, companyId, accessToken } = useCompanyApi<Claim[]>(
    "/finance/expenses",
  );
  const [employees, setEmployees] = useState<
    Array<{ id: string; employeeNumber: string; firstNameEn: string; lastNameEn: string }>
  >([]);
  const [viewing, setViewing] = useState<Claim | null>(null);
  const [editing, setEditing] = useState<Claim | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ employeeId: "", title: "", amount: 100 });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function openCreate() {
    if (!accessToken || !companyId) return;
    const rows = await apiGet<typeof employees>("/employees?status=ACTIVE", accessToken, companyId);
    setEmployees(rows);
    setForm({ employeeId: rows[0]?.id ?? "", title: "", amount: 100 });
    setEditing(null);
    setCreating(true);
  }

  function openEdit(row: Claim) {
    setViewing(null);
    setForm({
      employeeId: "",
      title: row.title,
      amount: Number(row.amount),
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
          `/finance/expenses/${editing.id}`,
          accessToken,
          { title: form.title, amount: form.amount },
          companyId,
        );
      } else {
        await apiPost("/finance/expenses", accessToken, form, companyId);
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
      await apiDelete(`/finance/expenses/${editing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, approve: boolean) {
    if (!accessToken || !companyId) return;
    await apiPost(`/finance/expenses/${id}/decide`, accessToken, { approve }, companyId);
    reload();
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "المالية" : "Finance"}
        description={
          locale === "ar"
            ? "مطالبات المصروفات والموافقات."
            : "Expense claims and approvals."
        }
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            New claim
          </button>
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No expense claims"
        onRowClick={(r) => setViewing(r)}
        columns={[
          {
            key: "emp",
            header: "Employee",
            render: (r) => `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`,
          },
          { key: "title", header: "Title", render: (r) => r.title },
          {
            key: "amount",
            header: "Amount",
            render: (r) => `${r.amount} ${r.currency}`,
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "act",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <RowActions
                  onView={() => setViewing(r)}
                  onEdit={r.status === "PENDING" ? () => openEdit(r) : undefined}
                />
                {r.status === "PENDING" ? (
                  <>
                    <button type="button" className="dash-chip !px-2.5 !py-1 text-[11px]" onClick={() => decide(r.id, true)}>
                      Approve
                    </button>
                    <button type="button" className="dash-chip !px-2.5 !py-1 text-[11px]" onClick={() => decide(r.id, false)}>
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
        title={viewing?.title ?? ""}
        subtitle={
          viewing
            ? `${viewing.employee.employeeNumber} · ${viewing.employee.firstNameEn} ${viewing.employee.lastNameEn}`
            : undefined
        }
        fields={[
          { label: "Amount", value: viewing ? `${viewing.amount} ${viewing.currency}` : "—" },
          { label: "Status", value: viewing ? <StatusBadge status={viewing.status} /> : "—" },
        ]}
        onClose={() => setViewing(null)}
        onEdit={
          viewing?.status === "PENDING" ? () => viewing && openEdit(viewing) : undefined
        }
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={editing ? editing.title : "New expense claim"}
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
                {e.employeeNumber} · {e.firstNameEn}
              </option>
            ))}
          </select>
        ) : null}
        <input
          className={fieldClass}
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <input
          type="number"
          className={fieldClass}
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
        />
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete claim?"
        message="This expense claim will be permanently removed."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
