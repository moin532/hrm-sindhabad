"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  CircleDollarSign,
  ArrowLeftRight,
  List,
  Minus,
  Square,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";
import { DECISION_CONFIGS, type DecisionRow } from "./_lib/decision-config";

const ICONS: Record<string, typeof Ban> = {
  TERMINATE: Ban,
  SUSPEND_SALARY: Square,
  CHANGE_SALARY: CircleDollarSign,
  PROMOTION: TrendingUp,
  ABSENT_LATE_DEDUCTION: Minus,
  TRANSFER: ArrowLeftRight,
};

export default function DecisionsHubPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const { data, loading, error } = useCompanyApi<DecisionRow[]>("/decisions");

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "القرارات" : "Decisions"}
        description={
          ar
            ? "كل نوع قرار له قائمة منفصلة وصفحة إنشاء منفصلة."
            : "Each decision type has its own list and a separate create page."
        }
        actions={
          <Link href="/pending-operations/decisions" className="dash-chip">
            {ar ? "القرارات المعلقة" : "Pending approvals"}
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DECISION_CONFIGS.map((t) => {
          const Icon = ICONS[t.code] ?? List;
          return (
            <Link
              key={t.code}
              href={`/decisions/${t.slug}`}
              className="hr-card flex items-start gap-3 p-4 transition hover:ring-2 hover:ring-sky-300"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#071D27]/08 text-[#071D27]">
                <Icon size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#071D27]">
                  {ar ? t.listTitleAr : t.listTitleEn}
                </p>
                <p className="mt-1 text-[11px] text-[#071D27]/60">
                  {ar ? t.descriptionAr : t.descriptionEn}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {error ? <div className="hr-card p-3 text-sm text-[var(--semantic-danger-fg)]">{error}</div> : null}

      <EntityDataTable
        title={ar ? "كل القرارات" : "All Decisions"}
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا قرارات بعد" : "No decisions yet"}
        onRowClick={(r) => router.push(`/decisions/${r.id}`)}
        columns={[
          {
            key: "t",
            header: ar ? "النوع" : "Type",
            render: (r) => r.decisionType.replaceAll("_", " "),
          },
          {
            key: "title",
            header: ar ? "العنوان" : "Title",
            render: (r) => r.titleEn,
          },
          {
            key: "e",
            header: ar ? "الموظف" : "Employee",
            render: (r) =>
              r.employee
                ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                : "—",
          },
          {
            key: "s",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "u",
            header: ar ? "آخر تحديث" : "Updated",
            render: (r) => String(r.updatedAt).slice(0, 16).replace("T", " "),
          },
        ]}
      />
    </div>
  );
}
