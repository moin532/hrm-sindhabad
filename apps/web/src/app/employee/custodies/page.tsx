"use client";

import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";

export default function EmployeeCustodiesPage() {
  return (
    <EmployeeServiceFrame
      titleEn="Custodies"
      titleAr="العهد"
      descriptionEn="Company assets assigned to you."
      descriptionAr="أصول الشركة المعهودة إليك."
    >
      {({ data, loading, ar }) => (
        <EntityDataTable
          loading={loading}
          rows={data?.assets ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا عهد" : "No assigned assets"}
          columns={[
            { key: "a", header: ar ? "الأصل" : "Asset", render: (r) => r.asset.name },
            { key: "c", header: ar ? "الفئة" : "Category", render: (r) => r.asset.category ?? "—" },
            {
              key: "d",
              header: ar ? "تاريخ العهدة" : "Assigned",
              render: (r) => r.assignedAt.slice(0, 10),
            },
            {
              key: "r",
              header: ar ? "الإرجاع" : "Returned",
              render: (r) => (r.returnedAt ? r.returnedAt.slice(0, 10) : "—"),
            },
          ]}
        />
      )}
    </EmployeeServiceFrame>
  );
}
