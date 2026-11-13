"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type Row = {
  id: string;
  decisionType: string;
  titleEn: string;
  status: string;
  reason?: string | null;
  updatedAt: string;
};

export default function EmployeeDecisionsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error } = useCompanyApi<Row[]>("/decisions/me");

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? "القرارات الإدارية" : "Administrative Decisions"}
        description={
          ar
            ? "القرارات الرسمية التي تخص سجلك الوظيفي."
            : "Official decisions that affect your employment record."
        }
      />
      {error ? <div className="text-sm text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا قرارات" : "No decisions"}
        columns={[
          {
            key: "t",
            header: ar ? "النوع" : "Type",
            render: (r) => r.decisionType.replaceAll("_", " "),
          },
          { key: "title", header: ar ? "العنوان" : "Title", render: (r) => r.titleEn },
          {
            key: "s",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "u",
            header: ar ? "التاريخ" : "Updated",
            render: (r) => String(r.updatedAt).slice(0, 10),
          },
          {
            key: "a",
            header: "",
            render: (r) => (
              <Link href={`/decisions/${r.id}`} className="dash-chip">
                View
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
