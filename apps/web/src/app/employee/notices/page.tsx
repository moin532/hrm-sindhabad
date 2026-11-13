"use client";

import { useRouter } from "next/navigation";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { useCompanyApi } from "@/hooks/useCompanyApi";

type AppNotice = {
  id: string;
  title: string;
  body?: string | null;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
};

export default function EmployeeNoticesPage() {
  const router = useRouter();
  const { data: alerts, loading: alertsLoading } =
    useCompanyApi<AppNotice[]>("/notifications");

  return (
    <EmployeeServiceFrame
      titleEn="Notices & Warnings"
      titleAr="الإشعارات والإنذارات"
      descriptionEn="HR notices appear here and in Alerts. Formal warnings/cases are listed below."
      descriptionAr="تظهر إشعارات الموارد البشرية هنا وفي التنبيهات. الإنذارات الرسمية أدناه."
    >
      {({ data, loading, ar }) => {
        const cases = (data?.cases ?? []).filter((c) =>
          ["NOTICE", "WARNING"].some((t) => c.caseType.toUpperCase().includes(t)),
        );
        const requests = (data?.serviceRequests ?? []).filter(
          (r) =>
            r.serviceCode === "NOTICE_REQUEST" ||
            r.definition?.code === "NOTICE_REQUEST",
        );
        return (
          <div className="space-y-6">
            <EntityDataTable
              title={ar ? "إشعارات HR (تنبيهات)" : "HR notices (Alerts)"}
              loading={alertsLoading}
              rows={alerts ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا إشعارات" : "No notices"}
              columns={[
                { key: "t", header: ar ? "العنوان" : "Title", render: (r) => r.title },
                {
                  key: "b",
                  header: ar ? "النص" : "Body",
                  render: (r) => (r.body ? r.body.slice(0, 100) : "—"),
                },
                {
                  key: "d",
                  header: ar ? "التاريخ" : "When",
                  render: (r) => String(r.createdAt).slice(0, 16).replace("T", " "),
                },
              ]}
            />
            <EntityDataTable
              title={ar ? "طلبات الإشعار" : "Notice requests"}
              loading={loading}
              rows={requests}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا إشعارات" : "No notices"}
              onRowClick={(r) => router.push(`/self-service/requests/${r.id}`)}
              columns={[
                {
                  key: "n",
                  header: ar ? "الرقم" : "Number",
                  render: (r) => r.requestNumber,
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
            <EntityDataTable
              title={ar ? "سجلات الإشعارات" : "Notice records"}
              rows={cases}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا سجلات" : "No records"}
              columns={[
                {
                  key: "t",
                  header: ar ? "النوع" : "Type",
                  render: (r) => r.caseType,
                },
                {
                  key: "title",
                  header: ar ? "العنوان" : "Title",
                  render: (r) => r.title,
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </div>
        );
      }}
    </EmployeeServiceFrame>
  );
}
