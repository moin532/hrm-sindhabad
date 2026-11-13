"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { useCompanyApi } from "@/hooks/useCompanyApi";

type LoanRow = {
  id: string;
  loanType: string;
  principal: string | number;
  remaining: string | number;
  status: string;
  installmentsPaid: number;
  installmentsTotal: number;
  installments?: Array<{
    id: string;
    sequence: number;
    amount: string | number;
    status: string;
    dueDate: string;
  }>;
};

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function EmployeeLoansPage() {
  const router = useRouter();
  const { data: loans, loading: loansLoading } =
    useCompanyApi<LoanRow[]>("/payroll/me/loans");

  return (
    <EmployeeServiceFrame
      titleEn="Loans / Receivables"
      titleAr="السلف / المستحقات"
      descriptionEn="Active loan schedules recovered through payroll. New advances still start as service requests."
      descriptionAr="جداول السلف النشطة المستردة عبر الرواتب. الطلبات الجديدة تبدأ من طلبات الخدمة."
      actions={
        <Link
          href="/self-service/requests/new?service=SALARY_ADVANCE"
          className="dash-chip"
        >
          Apply for advance
        </Link>
      }
    >
      {({ data, loading, ar: frameAr }) => {
        const scheduleRows = loans ?? [];
        const requestRows = (data?.serviceRequests ?? []).filter((r) =>
          ["SALARY_ADVANCE", "PAYMENT_REIMBURSEMENT", "LOAN_REQUEST"].includes(
            r.serviceCode,
          ),
        );
        return (
          <div className="space-y-6">
            <EntityDataTable
              title={frameAr ? "جداول الاسترداد" : "Recovery schedules"}
              loading={loansLoading}
              rows={scheduleRows}
              rowKey={(r) => r.id}
              emptyTitle={
                frameAr ? "لا جداول سلف" : "No loan schedules yet"
              }
              columns={[
                {
                  key: "t",
                  header: frameAr ? "النوع" : "Type",
                  render: (r) => r.loanType,
                },
                {
                  key: "p",
                  header: frameAr ? "الأصل" : "Principal",
                  render: (r) => money(r.principal),
                },
                {
                  key: "r",
                  header: frameAr ? "المتبقي" : "Remaining",
                  render: (r) => money(r.remaining),
                },
                {
                  key: "i",
                  header: frameAr ? "أقساط" : "Installments",
                  render: (r) =>
                    `${r.installmentsPaid}/${r.installmentsTotal}`,
                },
                {
                  key: "s",
                  header: frameAr ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
            <EntityDataTable
              title={frameAr ? "طلبات السلف" : "Advance requests"}
              loading={loading}
              rows={requestRows}
              rowKey={(r) => r.id}
              emptyTitle={frameAr ? "لا طلبات" : "No advance requests"}
              onRowClick={(r) =>
                router.push(`/self-service/requests/${r.id}`)
              }
              columns={[
                {
                  key: "n",
                  header: frameAr ? "الرقم" : "Number",
                  render: (r) => r.requestNumber,
                },
                {
                  key: "s",
                  header: frameAr ? "النوع" : "Type",
                  render: (r) =>
                    frameAr ? r.definition.nameAr : r.definition.nameEn,
                },
                {
                  key: "st",
                  header: frameAr ? "الحالة" : "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </div>
        );
      }}
    </EmployeeServiceFrame>
  );
}
