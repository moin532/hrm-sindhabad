"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";

export default function EmployeeRequestsPage() {
  const router = useRouter();
  return (
    <EmployeeServiceFrame
      titleEn="My requests"
      titleAr="طلباتي"
      descriptionEn="Flight tickets, certificates, permissions, advances, and payments."
      descriptionAr="تذاكر السفر والشهادات والاستئذانات والسلف والمدفوعات."
      actions={
        <Link href="/self-service/requests/new" className="dash-chip">
          Create request
        </Link>
      }
    >
      {({ data, loading, ar }) => (
        <EntityDataTable
          loading={loading}
          rows={data?.serviceRequests ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا طلبات" : "No requests"}
          onRowClick={(r) => router.push(`/self-service/requests/${r.id}`)}
          columns={[
            { key: "n", header: ar ? "الرقم" : "Number", render: (r) => r.requestNumber },
            {
              key: "s",
              header: ar ? "الخدمة" : "Service",
              render: (r) =>
                (ar ? r.definition?.nameAr : r.definition?.nameEn) ||
                r.serviceCode ||
                "—",
            },
            { key: "st", header: ar ? "الحالة" : "Status", render: (r) => <StatusBadge status={r.status} /> },
            { key: "f", header: ar ? "التنفيذ" : "Fulfillment", render: (r) => r.fulfillmentStatus },
          ]}
        />
      )}
    </EmployeeServiceFrame>
  );
}
