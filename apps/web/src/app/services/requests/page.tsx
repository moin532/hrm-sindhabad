"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type Emp = {
  employeeNumber?: string;
  firstNameEn?: string;
  lastNameEn?: string;
  firstNameAr?: string | null;
  lastNameAr?: string | null;
};

type Def = { nameEn?: string; nameAr?: string; code?: string };

type Row = {
  id: string;
  requestNumber: string;
  status: string;
  fulfillmentStatus: string;
  priority: string;
  serviceCode: string;
  submittedAt?: string | null;
  slaDueAt?: string | null;
  employee?: Emp | null;
  definition?: Def | null;
  Employee?: Emp | null;
  ServiceDefinition?: Def | null;
};

function rowEmployee(r: Row): Emp {
  return r.employee ?? r.Employee ?? {};
}

function rowDefinition(r: Row): Def {
  return r.definition ?? r.ServiceDefinition ?? {};
}

export default function ServicesRequestsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const [status, setStatus] = useState("");
  const path = status
    ? `/services/requests?status=${encodeURIComponent(status)}`
    : "/services/requests";
  const { data, loading, error, reload } = useCompanyApi<Row[]>(path);

  const rows = useMemo(() => data ?? [], [data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "طلبات الخدمات" : "Service requests"}
        description={
          ar
            ? "معالجة طلبات الموظفين مع الحالة واتفاقية الخدمة"
            : "Process employee requests with status and SLA"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="ios-field"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">{ar ? "كل الحالات" : "All statuses"}</option>
              {[
                "SUBMITTED",
                "AWAITING_APPROVAL",
                "APPROVED",
                "IN_PROGRESS",
                "FULFILLED",
                "COMPLETED",
                "REJECTED",
              ].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button type="button" className="dash-chip" onClick={() => reload()}>
              {ar ? "تحديث" : "Refresh"}
            </button>
          </div>
        }
      />
      {error && <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p>}
      <EntityDataTable
        loading={loading}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا توجد طلبات" : "No requests"}
        onRowClick={(r) => router.push(`/services/requests/${r.id}`)}
        columns={[
          {
            key: "requestNumber",
            header: ar ? "الرقم" : "Number",
            render: (r) => r.requestNumber,
          },
          {
            key: "employee",
            header: ar ? "الموظف" : "Employee",
            render: (r) => {
              const e = rowEmployee(r);
              return ar
                ? `${e.firstNameAr ?? e.firstNameEn ?? "—"} ${e.lastNameAr ?? e.lastNameEn ?? ""}`.trim()
                : `${e.firstNameEn ?? "—"} ${e.lastNameEn ?? ""}`.trim();
            },
          },
          {
            key: "service",
            header: ar ? "الخدمة" : "Service",
            render: (r) => {
              const d = rowDefinition(r);
              return (ar ? d.nameAr : d.nameEn) || r.serviceCode || "—";
            },
          },
          {
            key: "status",
            header: ar ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "fulfillment",
            header: ar ? "التنفيذ" : "Fulfillment",
            render: (r) => r.fulfillmentStatus,
          },
          {
            key: "sla",
            header: ar ? "موعد SLA" : "SLA due",
            render: (r) =>
              r.slaDueAt
                ? new Date(r.slaDueAt).toLocaleString(ar ? "ar-SA" : "en-SA")
                : "—",
          },
          {
            key: "actions",
            header: "",
            render: (r) => (
              <Link href={`/services/requests/${r.id}`} className="dash-chip">
                {ar ? "عرض" : "View"}
              </Link>
            ),
          },
        ]}
        rows={rows}
      />
    </div>
  );
}
