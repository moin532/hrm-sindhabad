"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import {
  type DecisionConfig,
  type DecisionRow,
  fmtLongDate,
  initials,
  money,
} from "../_lib/decision-config";

export function DecisionTypeList({ config }: { config: DecisionConfig }) {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const can = useAuthStore((s) => s.can);
  const canWrite =
    can("decisions.write") || can("employees.update") || can("employees.write");
  const [q, setQ] = useState("");

  const { data, loading, error } = useCompanyApi<DecisionRow[]>(
    `/decisions?type=${config.code}`,
  );

  const rows = useMemo(() => {
    const list = data ?? [];
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((r) => {
      const emp = r.employee;
      const hay = [
        emp?.employeeNumber,
        emp?.firstNameEn,
        emp?.lastNameEn,
        r.titleEn,
        r.status,
        r.createdBy?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [data, q]);

  const newHref = `/decisions/${config.slug}/new`;

  const columns =
    config.code === "TERMINATE"
      ? [
          {
            key: "emp",
            header: ar ? "الموظف" : "Employee",
            render: (r: DecisionRow) =>
              r.employee ? (
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--semantic-success)] text-[11px] font-semibold text-white">
                    {initials(r.employee.firstNameEn, r.employee.lastNameEn)}
                  </span>
                  <div>
                    <p className="font-medium">
                      {r.employee.firstNameEn} {r.employee.lastNameEn}
                    </p>
                    <p className="text-[11px] opacity-55">
                      {r.employee.employeeNumber}
                    </p>
                  </div>
                </div>
              ) : (
                "—"
              ),
          },
          {
            key: "yos",
            header: ar ? "سنوات الخدمة" : "Years Of Service",
            render: (r: DecisionRow) => r.yearsOfService?.label ?? "—",
          },
          {
            key: "lwd",
            header: ar ? "آخر يوم عمل" : "Last working day",
            render: (r: DecisionRow) => fmtLongDate(r.effectiveDate, ar),
          },
          {
            key: "eos",
            header: ar ? "مكافأة نهاية الخدمة" : "End of service reward",
            render: (r: DecisionRow) => money(r.endOfServiceReward),
          },
          {
            key: "by",
            header: ar ? "أنشئ بواسطة" : "Created By",
            render: (r: DecisionRow) => r.createdBy?.name ?? "—",
          },
          {
            key: "s",
            header: ar ? "الحالة" : "Status",
            render: (r: DecisionRow) => <StatusBadge status={r.status} />,
          },
          {
            key: "a",
            header: ar ? "إجراء" : "Action",
            render: (r: DecisionRow) => (
              <button
                type="button"
                className="rounded-md bg-[#1a73e8] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#1557b0]"
                onClick={() => router.push(`/decisions/${r.id}`)}
              >
                {ar ? "التفاصيل" : "Details"}
              </button>
            ),
          },
        ]
      : config.code === "CHANGE_SALARY" || config.code === "PROMOTION"
        ? [
            {
              key: "emp",
              header: ar ? "الموظف" : "Employee",
              render: (r: DecisionRow) =>
                r.employee
                  ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                  : "—",
            },
            {
              key: "cur",
              header: ar ? "الراتب الحالي" : "Current basic",
              render: (r: DecisionRow) => money(r.employee?.basicSalary),
            },
            {
              key: "new",
              header: ar ? "الراتب الجديد" : "New basic",
              render: (r: DecisionRow) =>
                money(
                  (r.details?.basicSalary as number | string | undefined) ??
                    r.amount,
                ),
            },
            {
              key: "eff",
              header: ar ? "تاريخ السريان" : "Effective",
              render: (r: DecisionRow) => fmtLongDate(r.effectiveDate, ar),
            },
            {
              key: "s",
              header: ar ? "الحالة" : "Status",
              render: (r: DecisionRow) => <StatusBadge status={r.status} />,
            },
            {
              key: "a",
              header: ar ? "إجراء" : "Action",
              render: (r: DecisionRow) => (
                <button
                  type="button"
                  className="rounded-md bg-[#1a73e8] px-3 py-1 text-[12px] font-medium text-white"
                  onClick={() => router.push(`/decisions/${r.id}`)}
                >
                  {ar ? "التفاصيل" : "Details"}
                </button>
              ),
            },
          ]
        : [
            {
              key: "emp",
              header: ar ? "الموظف" : "Employee",
              render: (r: DecisionRow) =>
                r.employee
                  ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                  : "—",
            },
            {
              key: "title",
              header: ar ? "العنوان" : "Title",
              render: (r: DecisionRow) => r.titleEn,
            },
            {
              key: "eff",
              header: ar ? "تاريخ السريان" : "Effective",
              render: (r: DecisionRow) => fmtLongDate(r.effectiveDate, ar),
            },
            {
              key: "amt",
              header: ar ? "المبلغ" : "Amount",
              render: (r: DecisionRow) =>
                r.amount != null ? money(r.amount) : "—",
            },
            {
              key: "s",
              header: ar ? "الحالة" : "Status",
              render: (r: DecisionRow) => <StatusBadge status={r.status} />,
            },
            {
              key: "a",
              header: ar ? "إجراء" : "Action",
              render: (r: DecisionRow) => (
                <button
                  type="button"
                  className="rounded-md bg-[#1a73e8] px-3 py-1 text-[12px] font-medium text-white"
                  onClick={() => router.push(`/decisions/${r.id}`)}
                >
                  {ar ? "التفاصيل" : "Details"}
                </button>
              ),
            },
          ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? config.listTitleAr : config.listTitleEn}
        description={ar ? config.descriptionAr : config.descriptionEn}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canWrite ? (
              <Link
                href={newHref}
                className="rounded-lg bg-[#e91e8c] px-4 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-[#c91878]"
              >
                {ar ? config.addLabelAr : config.addLabelEn}
              </Link>
            ) : null}
            <div className="flex items-center gap-1">
              <input
                className="h-9 rounded-lg border border-[#071D27]/12 bg-white px-3 text-[13px]"
                placeholder={ar ? "بحث…" : "Search…"}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <button
                type="button"
                className="rounded-lg bg-[#1a73e8] px-3 py-2 text-[12px] font-medium text-white"
              >
                {ar ? "بحث" : "Search"}
              </button>
            </div>
            <Link href="/decisions" className="dash-chip">
              {ar ? "كل القرارات" : "All Decisions"}
            </Link>
          </div>
        }
      />

      {error ? (
        <div className="hr-card p-3 text-sm text-[var(--semantic-danger-fg)]">{error}</div>
      ) : null}

      <EntityDataTable
        title={ar ? config.listTitleAr : config.listTitleEn}
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle={
          ar ? "لا سجلات بعد" : `No ${config.listTitleEn.toLowerCase()} yet`
        }
        emptyDescription={
          canWrite
            ? ar
              ? "أنشئ قراراً من الزر الوردي أعلاه."
              : "Create one with the pink button above."
            : undefined
        }
        onRowClick={(r) => router.push(`/decisions/${r.id}`)}
        columns={columns}
      />

      <p className="text-end text-[12px] text-[#071D27]/5">
        {ar ? "الإجمالي" : "Total"}: {rows.length}
      </p>
    </div>
  );
}
