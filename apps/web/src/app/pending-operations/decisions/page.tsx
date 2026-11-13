"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";

type Row = {
  id: string;
  status: string;
  entityType?: string;
  entityId?: string;
  createdAt: string;
  definition?: { nameEn?: string; nameAr?: string; name?: string } | null;
};

export default function PendingDecisionsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error, reload, accessToken, companyId } =
    useCompanyApi<Row[]>("/workflows/inbox");

  async function act(id: string, action: "APPROVE" | "REJECT") {
    if (!accessToken || !companyId) return;
    try {
      await apiPost(`/workflows/${id}/act`, accessToken, { action }, companyId);
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Action failed");
    }
  }

  function detailHref(r: Row) {
    if (r.entityType === "ServiceRequest" && r.entityId) {
      return `/services/requests/${r.entityId}`;
    }
    if (r.entityType === "LeaveRequest") return "/leave";
    return "/workflows";
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "القرارات المعلقة" : "Pending decisions"}
        description={
          ar
            ? "اعتماد أو رفض الطلبات بانتظار قرارك (إجازات وخدمات)."
            : "Approve or reject items waiting on your decision (leave and service requests)."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/workflows" className="dash-chip">
              {ar ? "مسارات الاعتماد" : "Workflows"}
            </Link>
            <Link href="/leave" className="dash-chip">
              {ar ? "إدارة الإجازات" : "Leave management"}
            </Link>
            <Link href="/pending-operations" className="dash-chip">
              {ar ? "العمليات المعلقة" : "Pending operations"}
            </Link>
          </div>
        }
      />
      {error ? <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا قرارات معلقة" : "No pending decisions"}
        columns={[
          {
            key: "t",
            header: ar ? "العنوان" : "Title",
            render: (r) =>
              (ar ? r.definition?.nameAr : r.definition?.nameEn) ??
              r.definition?.name ??
              r.entityType ??
              r.id,
          },
          {
            key: "type",
            header: ar ? "النوع" : "Type",
            render: (r) => r.entityType ?? "—",
          },
          {
            key: "st",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "d",
            header: ar ? "التاريخ" : "Date",
            render: (r) => r.createdAt.slice(0, 10),
          },
          {
            key: "act",
            header: ar ? "إجراء" : "Action",
            render: (r) => (
              <div className="flex flex-wrap gap-1.5">
                <Link href={detailHref(r)} className="dash-chip !px-2.5 !py-1 text-[11px]">
                  {ar ? "عرض" : "Open"}
                </Link>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={() => act(r.id, "APPROVE")}
                >
                  {ar ? "اعتماد" : "Approve"}
                </button>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={() => act(r.id, "REJECT")}
                >
                  {ar ? "رفض" : "Reject"}
                </button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
