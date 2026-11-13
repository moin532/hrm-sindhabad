"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";

type Task = {
  id: string;
  title: string;
  owner?: string | null;
  dueDate?: string | null;
  status: string;
  employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
};

export default function OnboardingPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data, loading, error, reload, companyId, accessToken } = useCompanyApi<Task[]>(
    "/recruitment/onboarding/tasks",
  );
  const [viewing, setViewing] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);

  async function update(id: string, status: string) {
    if (!accessToken || !companyId) return;
    await apiPost(`/onboarding/${id}`, accessToken, { status }, companyId);
    reload();
  }

  async function ensureTemplate() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      await apiPost(
        "/recruitment/onboarding/templates/ensure-default",
        accessToken,
        {},
        companyId,
      );
      alert("Default onboarding template ready");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "تهيئة الموظف الجديد" : "New Employee Onboarding"}
        description={
          locale === "ar"
            ? "بعد إنشاء ملف الموظف، تتبّع مهام التهيئة (عقود، أجهزة، صلاحيات، تعريف بالسياسات) حتى اكتمالها."
            : "After an employee record is created, track setup tasks (contracts, devices, access, policy acknowledgment) until complete."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={ensureTemplate}
            >
              {locale === "ar" ? "قالب افتراضي" : "Ensure template"}
            </button>
            <Link href="/recruitment/offers" className="dash-chip">
              {locale === "ar" ? "العروض" : "Offers"}
            </Link>
            <Link href="/employees/new" className="dash-chip">
              {locale === "ar" ? "موظف جديد" : "New employee"}
            </Link>
            <Link href="/knowledge" className="dash-chip">
              {locale === "ar" ? "السياسات" : "Policies"}
            </Link>
          </div>
        }
      />
      <div className="hr-card mb-4 space-y-2 p-4 text-[12px] text-[#071D27]/75">
        <p className="font-semibold text-[#071D27]">
          {locale === "ar" ? "كيف تعمل التهيئة" : "How onboarding works"}
        </p>
        <ol className="list-decimal space-y-1 ps-4">
          {(locale === "ar"
            ? [
                "إنشاء الموظف وتعيين الدور والصلاحيات",
                "توليد / متابعة مهام التهيئة (عقد، أجهزة، تدريب، سياسات)",
                "إكمال كل مهمة بواسطة المالك حتى تصبح Done",
                "الموظف يصبح جاهزاً للعمل الكامل في النظام",
              ]
            : [
                "Create the employee and assign role/access",
                "Generate / track onboarding tasks (contract, devices, training, policies)",
                "Owners mark each task Done",
                "Employee is ready for full system use",
              ]
          ).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No onboarding tasks"
        onRowClick={(r) => setViewing(r)}
        columns={[
          {
            key: "emp",
            header: "Employee",
            render: (r) =>
              `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
          },
          { key: "title", header: "Task", render: (r) => r.title },
          { key: "owner", header: "Owner", render: (r) => r.owner ?? "—" },
          { key: "due", header: "Due", render: (r) => r.dueDate?.slice(0, 10) ?? "—" },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "act",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <RowActions onView={() => setViewing(r)} />
                {r.status !== "DONE" ? (
                  <button
                    type="button"
                    className="dash-chip !px-2.5 !py-1 text-[11px]"
                    onClick={() => update(r.id, "DONE")}
                  >
                    Mark done
                  </button>
                ) : null}
              </div>
            ),
          },
        ]}
      />

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={viewing?.title ?? ""}
        subtitle={
          viewing
            ? `${viewing.employee.employeeNumber} · ${viewing.employee.firstNameEn} ${viewing.employee.lastNameEn}`
            : undefined
        }
        fields={[
          { label: "Owner", value: viewing?.owner ?? "—" },
          { label: "Due", value: viewing?.dueDate?.slice(0, 10) ?? "—" },
          {
            label: "Status",
            value: viewing ? <StatusBadge status={viewing.status} /> : "—",
          },
        ]}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
