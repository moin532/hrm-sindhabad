"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type Ticket = {
  id: string;
  subject?: string;
  title?: string;
  status: string;
  priority?: string;
  createdAt: string;
};

type Task = {
  id: string;
  title: string;
  status: string;
  dueDate?: string | null;
};

export default function ActivitiesPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const tickets = useCompanyApi<Ticket[]>("/tickets");
  const tasks = useCompanyApi<Task[]>("/compliance/tasks");

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "المهام التشغيلية" : "Activities"}
        description={
          ar
            ? "الغرض: قائمة عمل تشغيلية لفريق الموارد البشرية لمتابعة مهام الامتثال وتذاكر الدعم اليومية. ليست لطلبات الموظفين ولا لتسجيل الحضور، بل لمتابعة الأعمال المفتوحة حتى إغلاقها."
            : "Purpose: HR operational worklist for compliance tasks and support tickets. It is not for employee service requests or attendance punches — use it to track open HR follow-ups until closed."
        }
        actions={
          <Link href="/tickets?raise=1" className="dash-chip">
            {ar ? "تذكرة جديدة" : "Raise ticket"}
          </Link>
        }
      />
      <EntityDataTable
        title={ar ? "المهام" : "Task list"}
        loading={tasks.loading}
        rows={tasks.data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا مهام" : "No tasks"}
        columns={[
          { key: "t", header: ar ? "المهمة" : "Task", render: (r) => r.title },
          { key: "st", header: ar ? "الحالة" : "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "d",
            header: ar ? "الاستحقاق" : "Due",
            render: (r) => (r.dueDate ? r.dueDate.slice(0, 10) : "—"),
          },
        ]}
      />
      <EntityDataTable
        title={ar ? "التذاكر" : "Tickets"}
        loading={tickets.loading}
        rows={tickets.data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا تذاكر" : "No tickets"}
        onRowClick={() => router.push("/tickets")}
        columns={[
          {
            key: "s",
            header: ar ? "الموضوع" : "Subject",
            render: (r) => r.subject ?? r.title ?? r.id,
          },
          { key: "st", header: ar ? "الحالة" : "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "p",
            header: ar ? "الأولوية" : "Priority",
            render: (r) => r.priority ?? "—",
          },
          {
            key: "d",
            header: ar ? "التاريخ" : "Date",
            render: (r) => r.createdAt.slice(0, 10),
          },
        ]}
      />
    </div>
  );
}
