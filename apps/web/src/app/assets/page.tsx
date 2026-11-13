"use client";

import { useEffect, useState } from "react";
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

type Asset = {
  id: string;
  assetTag: string;
  name: string;
  category: string;
  status: string;
  assignments: Array<{ employee: { firstNameEn: string; lastNameEn: string } }>;
};

const DEFAULT_ASSET_CATEGORIES = [
  "IT",
  "Furniture",
  "Vehicle",
  "Equipment",
  "Mobile",
  "Access Card",
  "Other",
];

const emptyForm = { assetTag: "", name: "", category: "IT", status: "AVAILABLE" };

export default function AssetsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data, loading, error, reload, companyId, accessToken } = useCompanyApi<Asset[]>("/assets");
  const [viewing, setViewing] = useState<Asset | null>(null);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<string[]>(DEFAULT_ASSET_CATEGORIES);

  useEffect(() => {
    if (!accessToken || !companyId) return;
    let cancelled = false;
    (async () => {
      try {
        const rows = await apiGet<
          Array<{ module: string; fieldKey: string; options: string[] }>
        >("/settings/field-customizations", accessToken, companyId);
        const hit = rows?.find((r) => r.module === "assets" && r.fieldKey === "category");
        if (!cancelled && hit?.options?.length) setCategories(hit.options);
      } catch {
        /* keep defaults when settings.read is unavailable */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken, companyId]);

  function assignee(r: Asset) {
    return r.assignments[0]
      ? `${r.assignments[0].employee.firstNameEn} ${r.assignments[0].employee.lastNameEn}`
      : "—";
  }

  function openCreate() {
    setForm(emptyForm);
    setEditing(null);
    setCreating(true);
  }

  function openEdit(row: Asset) {
    setViewing(null);
    setForm({
      assetTag: row.assetTag,
      name: row.name,
      category: row.category,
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
        await apiPatch(`/assets/${editing.id}`, accessToken, form, companyId);
      } else {
        await apiPost("/assets", accessToken, form, companyId);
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
      await apiDelete(`/assets/${editing.id}`, accessToken, companyId);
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
    <div className="page-stack">
      <PageHeader
        title={locale === "ar" ? "الأصول" : "Assets"}
        description={
          locale === "ar"
            ? "سجل الأصول والتعيينات الحالية."
            : "Asset register and current assignments."
        }
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="dash-primary-btn h-10 px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            Add asset
          </button>
        }
      />
      {error ? <div className="hr-card p-4 text-[13px] text-[#D21F1F]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No assets"
        onRowClick={(r) => setViewing(r)}
        columns={[
          { key: "tag", header: "Tag", render: (r) => r.assetTag },
          { key: "name", header: "Name", render: (r) => r.name },
          { key: "cat", header: "Category", render: (r) => r.category },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          { key: "assignee", header: "Assigned to", render: assignee },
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
        title={viewing?.name ?? ""}
        subtitle={viewing?.assetTag}
        fields={[
          { label: "Tag", value: viewing?.assetTag },
          { label: "Category", value: viewing?.category },
          { label: "Status", value: viewing ? <StatusBadge status={viewing.status} /> : "—" },
          { label: "Assigned to", value: viewing ? assignee(viewing) : "—" },
        ]}
        onClose={() => setViewing(null)}
        onEdit={() => viewing && openEdit(viewing)}
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={editing ? editing.name : "New asset"}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={save}
        onDelete={editing ? () => setConfirmDelete(true) : undefined}
        busy={busy}
      >
        <input
          className={fieldClass}
          placeholder="Asset tag"
          value={form.assetTag}
          onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
        />
        <input
          className={fieldClass}
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <select
          className={fieldClass}
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          {form.category && !categories.includes(form.category) ? (
            <option value={form.category}>{form.category}</option>
          ) : null}
        </select>
        {editing ? (
          <select
            className={fieldClass}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="AVAILABLE">Available</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="RETIRED">Retired</option>
          </select>
        ) : null}
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete asset?"
        message="This asset and its assignment history links will be removed."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
