"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";

type InboxItem = {
  id: string;
  entityType: string;
  entityId: string;
  status: string;
  currentStep?: number;
  assigneeRole?: string | null;
  createdAt: string;
  definition: { nameEn: string; nameAr?: string | null };
  actions?: Array<{ stepIndex: number; action: string; comment?: string | null; createdAt: string }>;
};

export default function WorkflowsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data: defs } = useCompanyApi<Array<{ id: string; code: string; nameEn: string }>>(
    "/workflows",
  );
  const { data, loading, error, reload, companyId, accessToken } = useCompanyApi<InboxItem[]>(
    "/workflows/inbox",
  );
  const [viewing, setViewing] = useState<InboxItem | null>(null);

  async function act(id: string, action: "APPROVE" | "REJECT" | "RETURN") {
    if (!accessToken || !companyId) return;
    const comment =
      action === "RETURN" || action === "REJECT"
        ? window.prompt(action === "RETURN" ? "Return reason" : "Rejection reason") ?? undefined
        : undefined;
    await apiPost(`/workflows/${id}/act`, accessToken, { action, comment }, companyId);
    reload();
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "سير العمل" : "Workflows"}
        description={
          locale === "ar"
            ? "صندوق الوارد للموافقات والتعريفات النشطة."
            : "Approval inbox and active workflow definitions."
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <div className="mb-4 mt-4 flex flex-wrap gap-2">
        {(defs ?? []).map((d) => (
          <span key={d.id} className="rounded-md border border-[#071D27]/10 px-3 py-1 text-[12px]">
            {d.code} · {d.nameEn}
          </span>
        ))}
      </div>
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="Inbox is empty"
        onRowClick={(r) => setViewing(r)}
        columns={[
          {
            key: "def",
            header: "Workflow",
            render: (r) =>
              locale === "ar" ? r.definition.nameAr ?? r.definition.nameEn : r.definition.nameEn,
          },
          { key: "entity", header: "Entity", render: (r) => `${r.entityType}` },
          {
            key: "step",
            header: "Step",
            render: (r) =>
              `${r.assigneeRole ?? "—"} (#${(r.currentStep ?? 0) + 1})`,
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "created",
            header: "Created",
            render: (r) => new Date(r.createdAt).toLocaleString(),
          },
          {
            key: "act",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <RowActions onView={() => setViewing(r)} />
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={() => act(r.id, "APPROVE")}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={() => act(r.id, "REJECT")}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={() => act(r.id, "RETURN")}
                >
                  Return
                </button>
              </div>
            ),
          },
        ]}
      />

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={
          viewing
            ? locale === "ar"
              ? viewing.definition.nameAr ?? viewing.definition.nameEn
              : viewing.definition.nameEn
            : ""
        }
        fields={[
          { label: "Entity", value: viewing?.entityType ?? "—" },
          { label: "Entity ID", value: viewing?.entityId ?? "—" },
          {
            label: "Status",
            value: viewing ? <StatusBadge status={viewing.status} /> : "—",
          },
          {
            label: "Created",
            value: viewing ? new Date(viewing.createdAt).toLocaleString() : "—",
          },
        ]}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
