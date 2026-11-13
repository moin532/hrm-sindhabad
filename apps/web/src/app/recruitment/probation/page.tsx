"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Emp = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  status: string;
  probationEndDate?: string | null;
  department?: { nameEn: string } | null;
  probationReviews: Array<{ id: string; decision: string; rating?: number | null }>;
};

type ProbationPayload = {
  company?: { code: string; nameEn: string; nameAr?: string | null } | null;
  items: Emp[];
};

export default function ProbationListPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const can = useAuthStore((s) => s.can);
  const canWrite =
    can("employees.update") ||
    can("employees.write") ||
    can("recruitment.write");
  const { data, loading, error } = useCompanyApi<ProbationPayload | Emp[]>(
    "/recruitment/probation",
  );

  const company =
    data && !Array.isArray(data) ? data.company : null;
  const rows: Emp[] = Array.isArray(data)
    ? data
    : (data?.items ?? []);

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "فترة التجربة والتثبيت" : "Probation & confirmation"}
        description={
          ar
            ? "القائمة فقط — أضف موظفاً للتجربة أو راجع التفاصيل من صفحات منفصلة."
            : "List only — put someone on probation or review on separate pages."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <Link
                href="/recruitment/probation/new"
                className="rounded-lg bg-[#e91e8c] px-4 py-2 text-[13px] font-semibold text-white"
              >
                {ar ? "+ إضافة للتجربة" : "+ Add to probation"}
              </Link>
            ) : null}
            <Link href="/recruitment" className="dash-chip">
              {ar ? "التوظيف" : "Hub"}
            </Link>
          </div>
        }
      />

      {company ? (
        <div className="rounded-xl border border-[#071D27]/08 bg-white px-4 py-3 text-[13px]">
          <span className="opacity-55">{ar ? "الشركة" : "Company"}: </span>
          <strong>
            {ar ? company.nameAr || company.nameEn : company.nameEn}
          </strong>
          <span className="ms-2 text-[11px] opacity-50">({company.code})</span>
        </div>
      ) : null}

      {error ? (
        <div className="hr-card space-y-2 border border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-800">
          <p className="font-semibold">{error}</p>
          <button
            type="button"
            className="dash-chip"
            onClick={() => window.location.reload()}
          >
            {ar ? "إعادة المحاولة" : "Retry"}
          </button>
        </div>
      ) : null}

      <EntityDataTable
        title={ar ? "موظفو التجربة" : "Employees on probation"}
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا موظفون في التجربة" : "No employees on probation"}
        emptyDescription={
          canWrite
            ? ar
              ? "أضف موظفاً من زر «إضافة للتجربة»."
              : "Add someone with the Add to probation button."
            : undefined
        }
        onRowClick={(r) =>
          router.push(`/recruitment/probation/${r.id}/review`)
        }
        columns={[
          {
            key: "emp",
            header: ar ? "الموظف" : "Employee",
            render: (r) => (
              <Link
                href={`/employees/${r.id}`}
                className="underline-offset-2 hover:underline"
              >
                {r.employeeNumber} · {r.firstNameEn} {r.lastNameEn}
              </Link>
            ),
          },
          {
            key: "dept",
            header: ar ? "القسم" : "Department",
            render: (r) => r.department?.nameEn ?? "—",
          },
          {
            key: "end",
            header: ar ? "نهاية التجربة" : "Probation end",
            render: (r) =>
              r.probationEndDate ? r.probationEndDate.slice(0, 10) : "—",
          },
          {
            key: "status",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "reviews",
            header: ar ? "المراجعات" : "Reviews",
            render: (r) =>
              r.probationReviews.map((x) => x.decision).join(", ") || "—",
          },
          {
            key: "act",
            header: ar ? "إجراءات" : "Actions",
            render: (r) => (
              <Link
                href={`/recruitment/probation/${r.id}/review`}
                className="rounded-md bg-[#071D27] px-3 py-1 text-[12px] font-medium text-white"
              >
                {ar ? "مراجعة" : "Review"}
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
