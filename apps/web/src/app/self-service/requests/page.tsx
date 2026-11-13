"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type Row = {
  id: string;
  requestNumber: string;
  status: string;
  fulfillmentStatus: string;
  definition?: { nameEn?: string; nameAr?: string } | null;
  ServiceDefinition?: { nameEn?: string; nameAr?: string } | null;
  createdAt: string;
};

export default function MyServiceRequestsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const { data, loading, error } = useCompanyApi<Row[]>(
    "/services/requests?mine=1",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "طلباتي" : "My requests"}
        description={
          ar
            ? "تذاكر السفر والشهادات والاستئذانات والسلف والمدفوعات"
            : "Flights, certificates, permissions, advances, and payments"
        }
        actions={
          <Link href="/self-service/requests/new" className="dash-chip">
            {ar ? "إنشاء طلب" : "Create request"}
          </Link>
        }
      />
      {error && <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p>}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا توجد طلبات" : "No requests yet"}
        onRowClick={(r) => router.push(`/self-service/requests/${r.id}`)}
        columns={[
          {
            key: "n",
            header: ar ? "الرقم" : "Number",
            render: (r) => r.requestNumber,
          },
          {
            key: "s",
            header: ar ? "الخدمة" : "Service",
            render: (r) => {
              const d = r.definition ?? r.ServiceDefinition ?? {};
              return (ar ? d.nameAr : d.nameEn) || "—";
            },
          },
          {
            key: "st",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "f",
            header: ar ? "التنفيذ" : "Fulfillment",
            render: (r) => r.fulfillmentStatus,
          },
          {
            key: "d",
            header: ar ? "التاريخ" : "Created",
            render: (r) =>
              new Date(r.createdAt).toLocaleString(ar ? "ar-SA" : "en-SA"),
          },
        ]}
      />
    </div>
  );
}
