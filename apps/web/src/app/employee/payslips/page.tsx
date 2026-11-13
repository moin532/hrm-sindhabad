"use client";

import Link from "next/link";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type PayslipRow = {
  id: string;
  issuedAt: string;
  payload?: {
    basic?: string | number;
    housing?: string | number;
    transport?: string | number;
    overtime?: string | number;
    deductions?: string | number;
    gosiEmployee?: string | number;
    gross?: string | number;
    net?: string | number;
  };
  run?: { period?: { label?: string } | null } | null;
};

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function EmployeePayslipsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data: apiPayslips, loading: apiLoading } =
    useCompanyApi<PayslipRow[]>("/payroll/me/payslips");

  return (
    <EmployeeServiceFrame
      titleEn="Payslips (salary slips)"
      titleAr="قسائم الرواتب"
      descriptionEn="Official salary record per pay period after payroll lock: earnings, deductions, GOSI, and net pay."
      descriptionAr="السجل الرسمي للراتب لكل فترة بعد قفل الرواتب: المستحقات والخصومات والتأمينات والصافي."
      actions={
        <Link href="/employee/loans" className="dash-chip">
          Advances
        </Link>
      }
    >
      {({ data, loading }) => {
        const rows =
          apiPayslips && apiPayslips.length > 0
            ? apiPayslips
            : ((data?.payslips ?? []) as PayslipRow[]);
        return (
          <EntityDataTable
            loading={loading || apiLoading}
            rows={rows}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا قسائم صادرة بعد" : "No payslips issued yet"}
            columns={[
              {
                key: "d",
                header: ar ? "تاريخ الإصدار" : "Issued",
                render: (r) =>
                  new Date(r.issuedAt).toLocaleDateString(
                    ar ? "ar-SA" : "en-SA",
                  ),
              },
              {
                key: "p",
                header: ar ? "الفترة" : "Period",
                render: (r) => r.run?.period?.label ?? "—",
              },
              {
                key: "g",
                header: ar ? "الإجمالي" : "Gross",
                render: (r) => money(r.payload?.gross ?? r.payload?.basic),
              },
              {
                key: "ded",
                header: ar ? "خصومات" : "Deductions",
                render: (r) => money(r.payload?.deductions),
              },
              {
                key: "gosi",
                header: "GOSI",
                render: (r) => money(r.payload?.gosiEmployee),
              },
              {
                key: "net",
                header: ar ? "الصافي" : "Net pay",
                render: (r) => <strong>{money(r.payload?.net)}</strong>,
              },
            ]}
          />
        );
      }}
    </EmployeeServiceFrame>
  );
}
