"use client";

import Link from "next/link";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { formatExact } from "../_lib/types";

export default function EmployeeActivityPage() {
  return (
    <EmployeeServiceFrame
      titleEn="Career Activity Log"
      titleAr="سجل النشاط الوظيفي"
      descriptionEn="A chronological log of your workplace activity (clock punches and related events). Use it to verify timekeeping — not for filing requests or viewing payslips."
      descriptionAr="سجل زمني لنشاطك في العمل (البصمات والأحداث المرتبطة). للتحقق من أوقات الحضور — وليس لتقديم الطلبات أو عرض قسائم الرواتب."
      actions={
        <Link href="/employee/attendance" className="dash-chip">
          Attendance
        </Link>
      }
    >
      {({ data, loading, ar, locale }) => (
        <EntityDataTable
          loading={loading}
          rows={data?.punches ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا نشاط" : "No activity"}
          columns={[
            {
              key: "t",
              header: ar ? "النوع" : "Type",
              render: (r) => <StatusBadge status={r.eventType} />,
            },
            {
              key: "time",
              header: ar ? "الوقت" : "Time",
              render: (r) => formatExact(r.originalPunchedAt, locale),
            },
            { key: "s", header: ar ? "المصدر" : "Source", render: (r) => r.sourceSystem },
          ]}
        />
      )}
    </EmployeeServiceFrame>
  );
}
