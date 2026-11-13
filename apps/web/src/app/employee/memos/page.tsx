"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";

export default function EmployeeMemosPage() {
  const router = useRouter();
  return (
    <EmployeeServiceFrame
      titleEn="Memos"
      titleAr="المذكرات الداخلية"
      descriptionEn="Request an internal HR memo. HR reviews and approves or rejects the request."
      descriptionAr="اطلب مذكرة داخلية من الموارد البشرية. تتم المراجعة ثم الاعتماد أو الرفض."
      actions={
        <Link
          href="/self-service/requests/new?service=MEMO_REQUEST"
          className="dash-chip"
        >
          New memo request
        </Link>
      }
    >
      {({ data, loading, ar }) => {
        const cases = (data?.cases ?? []).filter((c) =>
          c.caseType.toUpperCase().includes("MEMO"),
        );
        const requests = (data?.serviceRequests ?? []).filter(
          (r) =>
            r.serviceCode === "MEMO_REQUEST" ||
            r.definition?.code === "MEMO_REQUEST",
        );
        return (
          <div className="space-y-6">
            <EntityDataTable
              title={ar ? "طلبات المذكرات" : "Memo requests"}
              loading={loading}
              rows={requests}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا طلبات مذكرات" : "No memo requests"}
              onRowClick={(r) =>
                router.push(`/self-service/requests/${r.id}`)
              }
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
                {
                  key: "f",
                  header: ar ? "التنفيذ" : "Fulfillment",
                  render: (r) => r.fulfillmentStatus,
                },
              ]}
            />
            <EntityDataTable
              title={ar ? "المذكرات المسجّلة" : "Recorded memos"}
              rows={cases}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا مذكرات" : "No memo records"}
              columns={[
                {
                  key: "t",
                  header: ar ? "العنوان" : "Title",
                  render: (r) => r.title,
                },
                {
                  key: "sev",
                  header: ar ? "الأهمية" : "Severity",
                  render: (r) => r.severity,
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
