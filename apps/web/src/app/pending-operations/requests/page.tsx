"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";

type Row = {
  id: string;
  requestNumber: string;
  status: string;
  definition: { nameEn: string; nameAr: string };
  employee: { firstNameEn: string; lastNameEn: string };
};

export default function PendingRequestsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const { data, loading, error, reload, accessToken, companyId } =
    useCompanyApi<Row[]>("/services/my-queue");

  async function decide(id: string, toStatus: "APPROVED" | "REJECTED") {
    if (!accessToken || !companyId) return;
    try {
      await apiPost(
        `/services/requests/${id}/transition`,
        accessToken,
        { toStatus, note: toStatus === "APPROVED" ? "Approved" : "Rejected" },
        companyId,
      );
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Action failed");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "الطلبات المعلقة" : "Pending requests"}
        description={
          ar
            ? "طلبات مسندة إليك — اعتمد/ارفض مباشرة، أو افتح التفاصيل لرفع مرفقات المراجعة."
            : "Assigned requests — approve/reject here, or open the detail page to attach review files."
        }
        actions={
          <Link href="/pending-operations" className="dash-chip">
            {ar ? "العمليات المعلقة" : "Pending operations"}
          </Link>
        }
      />
      {error ? <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا طلبات معلقة" : "No pending requests"}
        onRowClick={(r) => router.push(`/services/requests/${r.id}`)}
        columns={[
          {
            key: "n",
            header: ar ? "الرقم" : "Number",
            render: (r) => r.requestNumber,
          },
          {
            key: "e",
            header: ar ? "الموظف" : "Employee",
            render: (r) => `${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
          },
          {
            key: "s",
            header: ar ? "الخدمة" : "Service",
            render: (r) => (ar ? r.definition.nameAr : r.definition.nameEn),
          },
          {
            key: "st",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "act",
            header: ar ? "إجراء" : "Action",
            render: (r) => (
              <div className="flex flex-wrap gap-1.5" data-no-row-click>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/services/requests/${r.id}`);
                  }}
                >
                  {ar ? "مراجعة / مرفق" : "Review / attach"}
                </button>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={(e) => {
                    e.stopPropagation();
                    decide(r.id, "APPROVED");
                  }}
                >
                  {ar ? "اعتماد" : "Approve"}
                </button>
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={(e) => {
                    e.stopPropagation();
                    decide(r.id, "REJECTED");
                  }}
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
