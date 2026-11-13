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
  definition?: { nameEn?: string; nameAr?: string } | null;
  employee?: { firstNameEn?: string; lastNameEn?: string } | null;
  ServiceDefinition?: { nameEn?: string; nameAr?: string } | null;
  Employee?: { firstNameEn?: string; lastNameEn?: string } | null;
};

export default function MyQueuePage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const { data, loading, error } = useCompanyApi<Row[]>("/services/my-queue");

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "قائمة العمل الخاصة بي" : "My service queue"}
        description={
          ar ? "الطلبات المسندة إليك" : "Requests assigned to you"
        }
      />
      {error && <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p>}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا توجد مهام مسندة" : "No assigned requests"}
        onRowClick={(r) => router.push(`/services/requests/${r.id}`)}
        columns={[
          {
            key: "num",
            header: ar ? "الرقم" : "Number",
            render: (r) => r.requestNumber,
          },
          {
            key: "emp",
            header: ar ? "الموظف" : "Employee",
            render: (r) => {
              const e = r.employee ?? r.Employee ?? {};
              return `${e.firstNameEn ?? "—"} ${e.lastNameEn ?? ""}`.trim();
            },
          },
          {
            key: "svc",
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
            key: "a",
            header: "",
            render: (r) => (
              <Link href={`/services/requests/${r.id}`} className="dash-chip">
                {ar ? "فتح" : "Open"}
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
