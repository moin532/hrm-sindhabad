"use client";

import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPatch } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useState } from "react";

type MyOnboarding = {
  employee: { id: string; employeeNumber: string; firstNameEn: string } | null;
  progress: number;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    dueDate?: string | null;
    description?: string | null;
  }>;
};

export default function EmployeeOnboardingPortal() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const { data, reload, loading, error } = useCompanyApi<MyOnboarding>(
    "/recruitment/onboarding/me",
  );
  const [busy, setBusy] = useState(false);

  async function complete(id: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPatch(
        `/recruitment/onboarding/tasks/${id}`,
        accessToken,
        { status: "DONE" },
        activeCompany.id,
      );
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const openTasks = (data?.tasks ?? []).filter(
    (t) => t.status === "PENDING" || t.status === "IN_PROGRESS",
  ).length;

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "تهيئتي" : "My onboarding"}
        description={
          locale === "ar"
            ? "تتبع مهام التهيئة وأكمل العناصر المطلوبة."
            : "Track your onboarding tasks and complete assigned items."
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[var(--semantic-danger-fg)] text-[13px]">{error}</div> : null}
      {!data?.employee ? (
        <div className="hr-card space-y-2 p-4 text-[13px] text-[#071D27]/75">
          <p className="font-semibold text-[#071D27]">
            {locale === "ar"
              ? "لا يوجد ملف موظف مرتبط بحسابك."
              : "No employee profile linked to your user account."}
          </p>
          <p>
            {locale === "ar"
              ? "اطلب من الموارد البشرية ربط بريدك بملف الموظف (Enable portal access على صفحة الموظف)."
              : "Ask HR to link your login email to your employee record (Enable portal access on the employee page)."}
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="hr-card p-4">
              <p className="label-caps">{locale === "ar" ? "التقدم" : "Progress"}</p>
              <p className="mt-2 text-[28px] font-semibold">{data.progress}%</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#071D27]/08">
                <div className="h-full bg-[var(--semantic-success)]" style={{ width: `${data.progress}%` }} />
              </div>
            </div>
            <div className="hr-card p-4">
              <p className="label-caps">{locale === "ar" ? "المهام المتبقية" : "Open tasks"}</p>
              <p className="mt-2 text-[28px] font-semibold">{openTasks}</p>
              <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
                {data.employee.employeeNumber} · {data.employee.firstNameEn}
              </p>
            </div>
          </div>
          <EntityDataTable
            loading={loading}
            rows={data.tasks}
            rowKey={(r) => r.id}
            emptyTitle={
              locale === "ar" ? "لا توجد مهام تهيئة" : "No onboarding tasks yet"
            }
            columns={[
              {
                key: "title",
                header: locale === "ar" ? "المهمة" : "Task",
                render: (r) => (
                  <div>
                    <p className="font-medium text-[#071D27]">{r.title}</p>
                    {r.description ? (
                      <p className="mt-0.5 text-[12px] text-[var(--text-taupe)]">{r.description}</p>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "due",
                header: locale === "ar" ? "الاستحقاق" : "Due",
                render: (r) => (r.dueDate ? r.dueDate.slice(0, 10) : "—"),
              },
              {
                key: "status",
                header: locale === "ar" ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "act",
                header: locale === "ar" ? "إجراءات" : "Actions",
                render: (r) =>
                  r.status === "PENDING" || r.status === "IN_PROGRESS" ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                      onClick={() => complete(r.id)}
                    >
                      {locale === "ar" ? "تم" : "Mark done"}
                    </button>
                  ) : (
                    "—"
                  ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
