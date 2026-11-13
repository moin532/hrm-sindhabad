"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, Suspense } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RowActions } from "@/components/ui/RowActions";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { useState } from "react";
import {
  type BenefitEnrollment,
  type BenefitPlan,
  money,
} from "./_lib/types";

function OffersBenefitsInner() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const search = useSearchParams();
  const tab = search.get("tab") === "enrollments" ? "enrollments" : "plans";
  const { can } = useAuthStore();
  const canPayroll = can("payroll.read");
  const canWrite =
    can("payroll.run") || can("payroll.approve") || can("employees.update");

  const { data: plans, loading: plansLoading } = useCompanyApi<BenefitPlan[]>(
    canPayroll ? "/payroll/benefits/plans" : null,
  );
  const { data: enrollments, loading: enrollLoading } = useCompanyApi<
    BenefitEnrollment[]
  >(canPayroll ? "/payroll/benefits/enrollments" : null);

  const [viewingPlan, setViewingPlan] = useState<BenefitPlan | null>(null);
  const [viewingEnroll, setViewingEnroll] = useState<BenefitEnrollment | null>(
    null,
  );

  const planCount = plans?.length ?? 0;
  const enrollCount = enrollments?.length ?? 0;

  const tabs = useMemo(
    () => [
      {
        key: "plans" as const,
        label: ar ? `الخطط (${planCount})` : `Plans (${planCount})`,
      },
      {
        key: "enrollments" as const,
        label: ar
          ? `التسجيلات (${enrollCount})`
          : `Enrollments (${enrollCount})`,
      },
    ],
    [ar, planCount, enrollCount],
  );

  if (!canPayroll) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={ar ? "العروض والمزايا" : "Offers & benefits"}
          description={
            ar
              ? "اطّلع على قسائم الرواتب من بوابة الموظف."
              : "Review payslips from the Employee portal."
          }
        />
        <div className="hr-card space-y-3 p-5 text-sm text-[#071D27]/75">
          <p>
            {ar
              ? "لا تملك صلاحية إدارة خطط المزايا."
              : "You do not have permission to manage benefit plans."}
          </p>
          <Link href="/employee/payslips" className="dash-chip">
            {ar ? "كشوف الرواتب" : "Payslips"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "العروض والمزايا" : "Offers & benefits"}
        description={
          ar
            ? "إدارة خطط المزايا وتسجيل الموظفين — إضافة وتعديل من صفحات منفصلة."
            : "Manage benefit plans and enrollments — add and edit on separate pages."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <>
                <Link
                  href="/offers-benefits/plans/new"
                  className="dash-primary-btn rounded-[0.9rem] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em]"
                >
                  {ar ? "خطة جديدة" : "Add plan"}
                </Link>
                <Link href="/offers-benefits/enroll/new" className="dash-chip">
                  {ar ? "تسجيل موظف" : "Enroll employee"}
                </Link>
              </>
            ) : null}
            <Link href="/payroll/admin?section=benefits" className="dash-chip">
              {ar ? "الرواتب" : "Payroll"}
            </Link>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-[#071D27]/08 pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${
              tab === t.key
                ? "bg-[#071D27] text-white"
                : "bg-[#071D27]/05 text-[#071D27]/7 hover:bg-[#071D27]/08"
            }`}
            onClick={() =>
              router.replace(
                t.key === "plans"
                  ? "/offers-benefits"
                  : "/offers-benefits?tab=enrollments",
              )
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "plans" ? (
        <EntityDataTable
          title={ar ? "خطط المزايا" : "Benefit plans"}
          loading={plansLoading}
          rows={plans ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا خطط بعد" : "No benefit plans yet"}
          emptyDescription={
            canWrite
              ? ar
                ? "أنشئ خطة جديدة من زر «خطة جديدة»."
                : "Create a plan with the Add plan button."
              : undefined
          }
          actions={
            canWrite ? (
              <Link href="/offers-benefits/plans/new" className="dash-chip">
                {ar ? "إضافة" : "Add"}
              </Link>
            ) : null
          }
          columns={[
            { key: "c", header: ar ? "الرمز" : "Code", render: (r) => r.code },
            {
              key: "n",
              header: ar ? "الاسم" : "Name",
              render: (r) => (ar ? r.nameAr || r.nameEn : r.nameEn),
            },
            {
              key: "cat",
              header: ar ? "الفئة" : "Category",
              render: (r) => r.category,
            },
            {
              key: "ee",
              header: ar ? "خصم الموظف" : "Employee cost",
              render: (r) => money(r.employeeCost),
            },
            {
              key: "er",
              header: ar ? "تكلفة الشركة" : "Employer cost",
              render: (r) => money(r.employerCost),
            },
            {
              key: "en",
              header: ar ? "المسجلون" : "Enrolled",
              render: (r) => r._count?.enrollments ?? 0,
            },
            {
              key: "s",
              header: ar ? "الحالة" : "Status",
              render: (r) => (
                <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
              ),
            },
            {
              key: "a",
              header: ar ? "إجراءات" : "Actions",
              render: (r) => (
                <RowActions
                  onView={() => setViewingPlan(r)}
                  onEdit={
                    canWrite
                      ? () =>
                          router.push(`/offers-benefits/plans/${r.id}/edit`)
                      : undefined
                  }
                />
              ),
            },
          ]}
        />
      ) : (
        <EntityDataTable
          title={ar ? "تسجيلات الموظفين" : "Employee enrollments"}
          loading={enrollLoading}
          rows={enrollments ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا تسجيلات" : "No enrollments"}
          emptyDescription={
            canWrite
              ? ar
                ? "سجّل موظفاً في خطة من زر «تسجيل موظف»."
                : "Enroll an employee with the Enroll employee button."
              : undefined
          }
          actions={
            canWrite ? (
              <Link href="/offers-benefits/enroll/new" className="dash-chip">
                {ar ? "تسجيل" : "Enroll"}
              </Link>
            ) : null
          }
          columns={[
            {
              key: "e",
              header: ar ? "الموظف" : "Employee",
              render: (r) =>
                r.employee
                  ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}${
                      r.employee.lastNameEn ? ` ${r.employee.lastNameEn}` : ""
                    }`
                  : "—",
            },
            {
              key: "p",
              header: ar ? "الخطة" : "Plan",
              render: (r) =>
                r.plan ? `${r.plan.code} · ${r.plan.nameEn}` : "—",
            },
            {
              key: "s",
              header: ar ? "الحالة" : "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "a",
              header: ar ? "إجراءات" : "Actions",
              render: (r) => (
                <RowActions onView={() => setViewingEnroll(r)} />
              ),
            },
          ]}
        />
      )}

      <ViewDetailsModal
        open={Boolean(viewingPlan)}
        onClose={() => setViewingPlan(null)}
        title={viewingPlan?.nameEn ?? ""}
        subtitle={viewingPlan?.code}
        fields={
          viewingPlan
            ? [
                { label: ar ? "الرمز" : "Code", value: viewingPlan.code },
                {
                  label: ar ? "الاسم" : "Name",
                  value: ar
                    ? viewingPlan.nameAr || viewingPlan.nameEn
                    : viewingPlan.nameEn,
                },
                {
                  label: ar ? "الفئة" : "Category",
                  value: viewingPlan.category,
                },
                {
                  label: ar ? "خصم الموظف" : "Employee cost",
                  value: money(viewingPlan.employeeCost),
                },
                {
                  label: ar ? "تكلفة الشركة" : "Employer cost",
                  value: money(viewingPlan.employerCost),
                },
                {
                  label: ar ? "المسجلون" : "Enrolled",
                  value: viewingPlan._count?.enrollments ?? 0,
                },
                {
                  label: ar ? "الحالة" : "Status",
                  value: viewingPlan.isActive ? "ACTIVE" : "INACTIVE",
                },
              ]
            : []
        }
        onEdit={
          canWrite && viewingPlan
            ? () =>
                router.push(`/offers-benefits/plans/${viewingPlan.id}/edit`)
            : undefined
        }
      />

      <ViewDetailsModal
        open={Boolean(viewingEnroll)}
        onClose={() => setViewingEnroll(null)}
        title={
          viewingEnroll?.plan
            ? `${viewingEnroll.plan.code} · ${viewingEnroll.plan.nameEn}`
            : ar
              ? "تسجيل"
              : "Enrollment"
        }
        fields={
          viewingEnroll
            ? [
                {
                  label: ar ? "الموظف" : "Employee",
                  value: viewingEnroll.employee
                    ? `${viewingEnroll.employee.employeeNumber} · ${viewingEnroll.employee.firstNameEn}`
                    : "—",
                },
                {
                  label: ar ? "الخطة" : "Plan",
                  value: viewingEnroll.plan?.nameEn ?? "—",
                },
                {
                  label: ar ? "الحالة" : "Status",
                  value: viewingEnroll.status,
                },
              ]
            : []
        }
      />
    </div>
  );
}

export default function OffersBenefitsPage() {
  return (
    <Suspense
      fallback={
        <div className="hr-card p-6 text-sm opacity-60">Loading…</div>
      }
    >
      <OffersBenefitsInner />
    </Suspense>
  );
}
