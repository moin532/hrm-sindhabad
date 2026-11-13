"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";

export default function EmployeeLettersPage() {
  const router = useRouter();
  return (
    <EmployeeServiceFrame
      titleEn="Letters"
      titleAr="الخطابات"
      descriptionEn="Salary certificates and HR letter requests."
      descriptionAr="شهادات الراتب وطلبات خطابات الموارد البشرية."
      actions={
        <Link href="/self-service/requests/new?service=SALARY_CERTIFICATE" className="dash-chip">
          Request certificate
        </Link>
      }
    >
      {({ data, loading, ar }) => {
        const rows = (data?.serviceRequests ?? []).filter(
          (r) => r.serviceCode === "SALARY_CERTIFICATE" || r.definition.code === "SALARY_CERTIFICATE",
        );
        return (
          <EntityDataTable
            loading={loading}
            rows={rows}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا خطابات" : "No letter requests"}
            onRowClick={(r) => router.push(`/self-service/requests/${r.id}`)}
            columns={[
              { key: "n", header: ar ? "الرقم" : "Number", render: (r) => r.requestNumber },
              { key: "st", header: ar ? "الحالة" : "Status", render: (r) => <StatusBadge status={r.status} /> },
              { key: "f", header: ar ? "التنفيذ" : "Fulfillment", render: (r) => r.fulfillmentStatus },
            ]}
          />
        );
      }}
    </EmployeeServiceFrame>
  );
}
