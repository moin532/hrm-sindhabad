"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import type { SelfServicePayload } from "../_lib/types";

type BalanceRow = SelfServicePayload["leaveBalances"][number] & {
  remaining: number;
};

function fmtJoined(iso: string | null | undefined, ar: boolean) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ar ? "ar-SA" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function initials(first?: string | null, last?: string | null) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "EE";
}

function num(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function LeaveBalancesTable({
  data,
  loading,
  ar,
}: {
  data: SelfServicePayload | null;
  loading: boolean;
  ar: boolean;
}) {
  const [viewing, setViewing] = useState<BalanceRow | null>(null);
  const [yearFilter, setYearFilter] = useState<string>("current");
  const employee = data?.employee ?? null;
  const currentYear = new Date().getFullYear();
  const joined = employee?.hireDate ?? employee?.createdAt ?? null;

  const allRows: BalanceRow[] = useMemo(() => {
    return (data?.leaveBalances ?? []).map((b) => {
      const entitled = num(b.entitled);
      const used = num(b.used);
      const pending = num(b.pending);
      const carried = num(b.carriedForward);
      // Remaining = entitled − taken − pending (carried forward is shown separately)
      return {
        ...b,
        remaining: Math.max(0, entitled - used - pending),
        carriedForward: carried,
      };
    });
  }, [data?.leaveBalances]);

  const years = useMemo(() => {
    const set = new Set(allRows.map((r) => r.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [allRows]);

  const rows = useMemo(() => {
    if (yearFilter === "all") return allRows;
    const y = yearFilter === "current" ? currentYear : Number(yearFilter);
    return allRows.filter((r) => r.year === y);
  }, [allRows, yearFilter, currentYear]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[12px] text-[#071D27]/6">
          {ar ? "السنة" : "Year"}
        </label>
        <select
          className="rounded-lg border border-[#071D27]/12 bg-white px-3 py-1.5 text-[13px]"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
        >
          <option value="current">
            {ar ? `الحالية (${currentYear})` : `Current (${currentYear})`}
          </option>
          <option value="all">{ar ? "كل السنوات" : "All years"}</option>
          {years
            .filter((y) => y !== currentYear)
            .map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
        </select>
        <Link href="/employee/leaves" className="dash-chip !text-[12px]">
          {ar ? "طلبات الإجازة" : "Leave requests"}
        </Link>
      </div>

      <EntityDataTable
        loading={loading}
        title={ar ? "أرصدة الإجازات" : "Leave Balances"}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا أرصدة إجازة" : "No leave balances"}
        emptyDescription={
          ar
            ? "ستظهر الأنواع هنا بعد تفعيل سياسة الإجازات لهذا الموظف."
            : "Leave types will appear here once policies are set up for this employee."
        }
        onRowClick={(r) => setViewing(r)}
        columns={[
          {
            key: "emp",
            header: ar ? "الموظف" : "Employee",
            render: () =>
              employee ? (
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--semantic-success)] text-[11px] font-semibold text-white">
                    {initials(employee.firstNameEn, employee.lastNameEn)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#071D27]">
                      {employee.firstNameEn} {employee.lastNameEn}
                    </p>
                    <p className="text-[11px] text-[#071D27]/5">
                      {employee.employeeNumber}
                    </p>
                  </div>
                </div>
              ) : (
                "—"
              ),
          },
          {
            key: "joined",
            header: ar ? "تاريخ الالتحاق" : "Joined Date",
            render: () => fmtJoined(joined, ar),
          },
          {
            key: "type",
            header: ar ? "نوع الإجازة" : "Leave Type",
            render: (r) =>
              ar ? r.leaveType.nameAr ?? r.leaveType.nameEn : r.leaveType.nameEn,
          },
          {
            key: "year",
            header: ar ? "السنة" : "Year",
            render: (r) => r.year,
          },
          {
            key: "cf",
            header: ar ? "مرحّل" : "Balance Carried Forward",
            render: (r) => num(r.carriedForward),
          },
          {
            key: "taken",
            header: ar ? "مستخدم" : "Taken",
            render: (r) => num(r.used),
          },
          {
            key: "pending",
            header: ar ? "معلق" : "Pending",
            render: (r) => num(r.pending),
          },
          {
            key: "bal",
            header: ar ? "الرصيد" : "Balance",
            render: (r) => (
              <span className="font-semibold tabular-nums">{r.remaining}</span>
            ),
          },
          {
            key: "act",
            header: ar ? "إجراءات" : "Actions",
            render: (r) => (
              <button
                type="button"
                className="rounded-md bg-[#1a73e8] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#1557b0]"
                onClick={() => setViewing(r)}
              >
                {ar ? "التفاصيل" : "Details"}
              </button>
            ),
          },
        ]}
      />

      <p className="text-end text-[12px] text-[#071D27]/5">
        {ar ? "الإجمالي" : "Total"}: {rows.length}
      </p>

      <ViewDetailsModal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={
          viewing
            ? ar
              ? viewing.leaveType.nameAr ?? viewing.leaveType.nameEn
              : viewing.leaveType.nameEn
            : ""
        }
        subtitle={
          employee
            ? `${employee.employeeNumber} · ${employee.firstNameEn} ${employee.lastNameEn}`
            : undefined
        }
        fields={
          viewing
            ? [
                {
                  label: ar ? "نوع الإجازة" : "Leave Type",
                  value: ar
                    ? viewing.leaveType.nameAr ?? viewing.leaveType.nameEn
                    : viewing.leaveType.nameEn,
                },
                { label: ar ? "السنة" : "Year", value: viewing.year },
                {
                  label: ar ? "تاريخ الالتحاق" : "Joined Date",
                  value: fmtJoined(joined, ar),
                },
                {
                  label: ar ? "مرحّل" : "Carried Forward",
                  value: num(viewing.carriedForward),
                },
                {
                  label: ar ? "مستحق" : "Entitled",
                  value: num(viewing.entitled),
                },
                {
                  label: ar ? "مستخدم (Taken)" : "Taken",
                  value: num(viewing.used),
                },
                {
                  label: ar ? "معلق" : "Pending",
                  value: num(viewing.pending),
                },
                {
                  label: ar ? "الرصيد المتبقي" : "Balance",
                  value: viewing.remaining,
                },
              ]
            : []
        }
        footerExtra={
          <Link href="/employee/leaves" className="dash-chip">
            {ar ? "طلب إجازة" : "Request leave"}
          </Link>
        }
      />
    </>
  );
}

export default function EmployeeLeaveBalancesPage() {
  return (
    <EmployeeServiceFrame
      titleEn="Leave Balances"
      titleAr="أرصدة الإجازات"
      descriptionEn="Entitled, used, pending, and remaining leave balances by type."
      descriptionAr="الأرصدة المستحقة والمستخدمة والمعلقة والمتبقية حسب النوع."
    >
      {({ data, loading, ar }) => (
        <LeaveBalancesTable data={data} loading={loading} ar={ar} />
      )}
    </EmployeeServiceFrame>
  );
}
