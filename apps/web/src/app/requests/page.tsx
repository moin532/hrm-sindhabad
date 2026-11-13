"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Row = {
  id: string;
  requestNumber: string;
  status: string;
  fulfillmentStatus: string;
  serviceCode: string;
  definition: { nameEn: string; nameAr: string };
};

type SelfSvc = { serviceRequests?: Row[] };

type EmployeeOpt = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

export default function RequestsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const can = useAuthStore((s) => s.can);
  const { accessToken, activeCompany } = useAuthStore();
  const canAssign = can([
    "services.request.read_all",
    "services.request.approve",
    "services.request.assign",
    "services.catalog.write",
    "employees.update",
    "employees.create",
    "employee_relations.write",
  ]);
  const { data, loading, error } = useCompanyApi<SelfSvc>("/self-service");
  const [employees, setEmployees] = useState<EmployeeOpt[]>([]);
  const [forEmployee, setForEmployee] = useState("");

  useEffect(() => {
    if (!canAssign || !accessToken || !activeCompany) return;
    let cancelled = false;
    apiGet<EmployeeOpt[]>("/employees?status=ACTIVE", accessToken, activeCompany.id)
      .then((rows) => {
        if (!cancelled) setEmployees(rows ?? []);
      })
      .catch(() => {
        if (!cancelled) setEmployees([]);
      });
    return () => {
      cancelled = true;
    };
  }, [canAssign, accessToken, activeCompany]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "الطلبات" : "Requests"}
        description={
          ar
            ? "طلبات الخدمات والشهادات والاستئذانات والسلف — مع إمكانية الإنشاء نيابة عن موظف."
            : "Service requests: certificates, permissions, advances — including create-on-behalf for HR."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/self-service/requests/new" className="dash-primary-btn inline-flex h-10 items-center rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]">
              {ar ? "طلب جديد" : "New request"}
            </Link>
            <Link href="/employee/requests" className="dash-chip">
              {ar ? "طلباتي" : "My requests"}
            </Link>
          </div>
        }
      />

      {canAssign ? (
        <section className="hr-card space-y-3 border border-[var(--semantic-success)] bg-[var(--semantic-success-bg)]/50 p-5">
          <h2 className="text-[14px] font-semibold text-[var(--semantic-success-fg)]">
            {ar ? "إنشاء طلب نيابة عن موظف" : "Create request on behalf of an employee"}
          </h2>
          <p className="text-[12px] text-[var(--semantic-success-fg)]/80">
            {ar
              ? "اختر الموظف ثم اضغط متابعة. سيظهر الطلب في حساب الموظف تحت «طلباتي»."
              : "Pick the employee, then continue. The request will appear in that employee’s My Requests."}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-[240px] flex-1 text-sm">
              <span className="mb-1 block opacity-70">{ar ? "الموظف" : "Employee"}</span>
              <select
                className="ios-field w-full"
                value={forEmployee}
                onChange={(e) => setForEmployee(e.target.value)}
              >
                <option value="">{ar ? "اختر موظفاً…" : "Select employee…"}</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} — {e.firstNameEn} {e.lastNameEn}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
              disabled={!forEmployee}
              onClick={() =>
                router.push(
                  `/self-service/requests/new?forEmployee=${encodeURIComponent(forEmployee)}`,
                )
              }
            >
              {ar ? "متابعة" : "Continue"}
            </button>
          </div>
        </section>
      ) : null}

      {error ? <div className="hr-card p-4 text-sm text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={data?.serviceRequests ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا طلبات" : "No requests"}
        onRowClick={(r) => router.push(`/self-service/requests/${r.id}`)}
        columns={[
          { key: "n", header: ar ? "الرقم" : "Number", render: (r) => r.requestNumber },
          {
            key: "s",
            header: ar ? "الخدمة" : "Service",
            render: (r) =>
              (ar ? r.definition?.nameAr : r.definition?.nameEn) ||
              r.serviceCode ||
              "—",
          },
          { key: "st", header: ar ? "الحالة" : "Status", render: (r) => <StatusBadge status={r.status} /> },
          { key: "f", header: ar ? "التنفيذ" : "Fulfillment", render: (r) => r.fulfillmentStatus },
        ]}
      />
    </div>
  );
}
