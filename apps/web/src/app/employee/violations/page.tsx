"use client";

import { useState } from "react";
import Link from "next/link";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RowActions } from "@/components/ui/RowActions";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { trCode } from "@/i18n/tr";
import type { SelfServicePayload } from "../_lib/types";

type CaseRow = NonNullable<SelfServicePayload["cases"]>[number];

/** Case types that represent a breach of company rules / policies. */
const VIOLATION_TYPES = ["VIOLATION", "DISCIPLINARY"];

function isViolation(c: CaseRow) {
  const t = String(c.caseType ?? "").toUpperCase();
  return VIOLATION_TYPES.some((v) => t.includes(v));
}

function fmtDate(iso: string | undefined, ar: boolean) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ar ? "ar-SA" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function EmployeeViolationsPage() {
  const [viewing, setViewing] = useState<CaseRow | null>(null);

  return (
    <EmployeeServiceFrame
      titleEn="Violation of Company Rules"
      titleAr="مخالفات أنظمة الشركة"
      descriptionEn="Company policy violations recorded for you by HR. Open a record to see the details and current status."
      descriptionAr="مخالفات أنظمة الشركة المسجّلة بحقك من قِبل الموارد البشرية. افتح السجل لعرض التفاصيل والحالة الحالية."
      links={[
        { label: "Notices / Warnings", href: "/employee/notices" },
        { label: "Policies", href: "/knowledge" },
      ]}
    >
      {({ data, loading, ar }) => {
        const rows = (data?.cases ?? []).filter(isViolation);
        return (
          <div className="space-y-6">
            <EntityDataTable
              title={ar ? "سجل المخالفات" : "Violation records"}
              loading={loading}
              rows={rows}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا توجد مخالفات مسجّلة" : "No violations on record"}
              emptyDescription={
                ar
                  ? "لا توجد أي مخالفات لأنظمة الشركة مسجّلة بحقك."
                  : "There are no company policy violations recorded for you."
              }
              onRowClick={(r) => setViewing(r)}
              columns={[
                {
                  key: "title",
                  header: ar ? "المخالفة" : "Violation",
                  render: (r) => r.title,
                },
                {
                  key: "sev",
                  header: ar ? "الأهمية" : "Severity",
                  render: (r) => trCode(r.severity),
                },
                {
                  key: "st",
                  header: ar ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
                {
                  key: "date",
                  header: ar ? "التاريخ" : "Date",
                  render: (r) => fmtDate(r.createdAt, ar),
                },
                {
                  key: "actions",
                  header: ar ? "الإجراءات" : "Actions",
                  render: (r) => <RowActions onView={() => setViewing(r)} />,
                },
              ]}
            />

            <div className="hr-card p-4 text-[12.5px] text-[var(--text-taupe)]">
              {ar ? (
                <>
                  للاطلاع على الإشعارات والإنذارات الرسمية انتقل إلى{" "}
                  <Link href="/employee/notices" className="underline">
                    الإشعارات والإنذارات
                  </Link>
                  ، ولمراجعة لوائح الشركة افتح{" "}
                  <Link href="/knowledge" className="underline">
                    السياسات
                  </Link>
                  .
                </>
              ) : (
                <>
                  Formal notices and warnings are listed under{" "}
                  <Link href="/employee/notices" className="underline">
                    Notices &amp; Warnings
                  </Link>
                  . Company rules and regulations are available under{" "}
                  <Link href="/knowledge" className="underline">
                    Policies
                  </Link>
                  .
                </>
              )}
            </div>

            <ViewDetailsModal
              open={Boolean(viewing)}
              title={viewing?.title ?? ""}
              onClose={() => setViewing(null)}
              fields={[
                { label: ar ? "النوع" : "Type", value: trCode(viewing?.caseType) },
                { label: ar ? "الأهمية" : "Severity", value: trCode(viewing?.severity) },
                { label: ar ? "الحالة" : "Status", value: trCode(viewing?.status) },
                { label: ar ? "التاريخ" : "Date", value: fmtDate(viewing?.createdAt, ar) },
                { label: ar ? "ملاحظات الموارد البشرية" : "HR notes", value: viewing?.notes || "—" },
              ]}
            />
          </div>
        );
      }}
    </EmployeeServiceFrame>
  );
}
