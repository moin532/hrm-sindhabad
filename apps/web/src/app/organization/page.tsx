"use client";

import { Suspense, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Award,
  Building2,
  Coins,
  GitBranch,
  Network,
  Users,
  UserCog,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useSyncedTab } from "@/hooks/useSyncedTab";
import { apiDelete, apiPatch, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Named = {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  isActive?: boolean;
};

type Structure = {
  branches: Array<Named & { city?: string | null; isHQ?: boolean }>;
  departments: Array<Named & { parentId?: string | null }>;
  businessUnits: Named[];
  teams: Named[];
  jobGrades: Array<Named & { level?: number }>;
  costCenters: Named[];
  positions: Array<{
    id: string;
    code: string;
    titleEn: string;
    titleAr?: string | null;
    departmentId?: string | null;
    jobGradeId?: string | null;
  }>;
  managers: Array<{
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  }>;
};

type Tab =
  | "branches"
  | "departments"
  | "businessUnits"
  | "teams"
  | "grades"
  | "costCenters"
  | "positions"
  | "transfers";

const ORG_TABS = [
  "branches",
  "departments",
  "businessUnits",
  "teams",
  "grades",
  "costCenters",
  "positions",
  "transfers",
] as const satisfies readonly Tab[];

const ICON = { size: 15, strokeWidth: 1.7 } as const;

function OrganizationPageInner() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can } = useAuthStore();
  const canWrite = can(["companies.update", "settings.write", "employees.update"]);
  const { data, loading, error, reload, companyId } = useCompanyApi<Structure>(
    "/organization/structure",
  );
  const { data: transfers, reload: reloadTransfers } = useCompanyApi<
    Array<{
      id: string;
      status: string;
      effectiveDate: string;
      reason?: string | null;
      employee: {
        employeeNumber: string;
        firstNameEn: string;
        lastNameEn: string;
      };
    }>
  >("/organization/transfers");

  const [tab, setTab] = useSyncedTab<Tab>("tab", "departments", ORG_TABS);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    code: "",
    nameEn: "",
    nameAr: "",
    city: "",
    level: "1",
    titleEn: "",
    departmentId: "",
    employeeId: "",
    toDepartmentId: "",
    toBranchId: "",
    toManagerId: "",
    effectiveDate: "",
    reason: "",
  });

  const tabs = [
    {
      id: "branches" as const,
      label: ar ? "الفروع" : "Branches",
      icon: <Building2 {...ICON} />,
    },
    {
      id: "departments" as const,
      label: ar ? "الأقسام" : "Departments",
      icon: <Network {...ICON} />,
    },
    {
      id: "businessUnits" as const,
      label: ar ? "وحدات الأعمال" : "Business Units",
      icon: <GitBranch {...ICON} />,
    },
    {
      id: "teams" as const,
      label: ar ? "الفرق" : "Teams",
      icon: <Users {...ICON} />,
    },
    {
      id: "grades" as const,
      label: ar ? "الدرجات" : "Job Grades",
      icon: <Award {...ICON} />,
    },
    {
      id: "costCenters" as const,
      label: ar ? "مراكز التكلفة" : "Cost Centers",
      icon: <Coins {...ICON} />,
    },
    {
      id: "positions" as const,
      label: ar ? "المناصب" : "Positions",
      icon: <UserCog {...ICON} />,
    },
    {
      id: "transfers" as const,
      label: ar ? "التنقلات" : "Transfers",
      icon: <ArrowLeftRight {...ICON} />,
    },
  ];

  const rows = useMemo(() => {
    if (!data) return [];
    if (tab === "branches") return data.branches;
    if (tab === "departments") return data.departments;
    if (tab === "businessUnits") return data.businessUnits;
    if (tab === "teams") return data.teams;
    if (tab === "grades") return data.jobGrades;
    if (tab === "costCenters") return data.costCenters;
    if (tab === "positions") return data.positions;
    return [];
  }, [data, tab]);

  async function createUnit() {
    if (!accessToken || !companyId || !canWrite) return;
    setBusy(true);
    try {
      if (tab === "branches") {
        await apiPost(
          "/organization/branches",
          accessToken,
          {
            code: form.code,
            nameEn: form.nameEn,
            nameAr: form.nameAr || form.nameEn,
            city: form.city || undefined,
          },
          companyId,
        );
      } else if (tab === "departments") {
        await apiPost(
          "/organization/departments",
          accessToken,
          {
            code: form.code,
            nameEn: form.nameEn,
            nameAr: form.nameAr || form.nameEn,
          },
          companyId,
        );
      } else if (tab === "businessUnits") {
        await apiPost(
          "/organization/business-units",
          accessToken,
          {
            code: form.code,
            nameEn: form.nameEn,
            nameAr: form.nameAr || form.nameEn,
          },
          companyId,
        );
      } else if (tab === "teams") {
        await apiPost(
          "/organization/teams",
          accessToken,
          {
            code: form.code,
            nameEn: form.nameEn,
            nameAr: form.nameAr || form.nameEn,
            departmentId: form.departmentId || undefined,
          },
          companyId,
        );
      } else if (tab === "grades") {
        await apiPost(
          "/organization/job-grades",
          accessToken,
          {
            code: form.code,
            nameEn: form.nameEn,
            nameAr: form.nameAr || form.nameEn,
            level: Number(form.level) || 1,
          },
          companyId,
        );
      } else if (tab === "costCenters") {
        await apiPost(
          "/organization/cost-centers",
          accessToken,
          {
            code: form.code,
            nameEn: form.nameEn,
            nameAr: form.nameAr || form.nameEn,
          },
          companyId,
        );
      } else if (tab === "positions") {
        await apiPost(
          "/organization/positions",
          accessToken,
          {
            code: form.code,
            titleEn: form.titleEn || form.nameEn,
            titleAr: form.nameAr || form.nameEn,
            departmentId: form.departmentId || undefined,
          },
          companyId,
        );
      } else if (tab === "transfers") {
        await apiPost(
          "/organization/transfers",
          accessToken,
          {
            employeeId: form.employeeId,
            effectiveDate: form.effectiveDate,
            toDepartmentId: form.toDepartmentId || undefined,
            toBranchId: form.toBranchId || undefined,
            toManagerId: form.toManagerId || undefined,
            reason: form.reason || undefined,
            applyImmediately: true,
          },
          companyId,
        );
        await reloadTransfers();
      }
      setForm({
        code: "",
        nameEn: "",
        nameAr: "",
        city: "",
        level: "1",
        titleEn: "",
        departmentId: "",
        employeeId: "",
        toDepartmentId: "",
        toBranchId: "",
        toManagerId: "",
        effectiveDate: "",
        reason: "",
      });
      await reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(id: string) {
    if (!accessToken || !companyId || !canWrite) return;
    const path =
      tab === "branches"
        ? `/organization/branches/${id}`
        : tab === "departments"
          ? `/organization/departments/${id}`
          : null;
    if (!path) {
      await apiPatch(
        tab === "businessUnits"
          ? `/organization/business-units/${id}`
          : tab === "teams"
            ? `/organization/teams/${id}`
            : tab === "grades"
              ? `/organization/job-grades/${id}`
              : tab === "costCenters"
                ? `/organization/cost-centers/${id}`
                : `/organization/positions/${id}`,
        accessToken,
        { isActive: false, code: "x", nameEn: "x", titleEn: "x" },
        companyId,
      ).catch(() => undefined);
      await reload();
      return;
    }
    await apiDelete(path, accessToken, companyId);
    await reload();
  }

  async function decide(id: string, approve: boolean) {
    if (!accessToken || !companyId) return;
    await apiPost(
      `/organization/transfers/${id}/decide`,
      accessToken,
      { approve },
      companyId,
    );
    await reloadTransfers();
    await reload();
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "الهيكل التنظيمي" : "Organization Structure"}
        description={
          ar
            ? "الفروع والأقسام والوحدات والمناصب ومراكز التكلفة وتنقلات الموظفين."
            : "Branches, departments, units, positions, cost centers, and employee transfers."
        }
      />

      {error ? <div className="hr-card p-4 text-sm text-[var(--semantic-danger-fg)]">{error}</div> : null}

      <FolderTabs
        layoutGroup="org-structure"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={tabs}
      >
      {canWrite && tab !== "transfers" ? (
        <div className="hr-card grid gap-3 p-4 sm:grid-cols-4">
          <input
            className={fieldClass}
            placeholder="Code"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder={tab === "positions" ? "Title EN" : "Name EN"}
            value={tab === "positions" ? form.titleEn : form.nameEn}
            onChange={(e) =>
              setForm({
                ...form,
                ...(tab === "positions"
                  ? { titleEn: e.target.value, nameEn: e.target.value }
                  : { nameEn: e.target.value }),
              })
            }
          />
          <input
            className={fieldClass}
            placeholder="Name AR"
            value={form.nameAr}
            onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
          />
          {tab === "branches" ? (
            <input
              className={fieldClass}
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          ) : null}
          {tab === "grades" ? (
            <input
              className={fieldClass}
              placeholder="Level"
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
            />
          ) : null}
          {(tab === "teams" || tab === "positions") && data ? (
            <select
              className={fieldClass}
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
            >
              <option value="">Department (optional)</option>
              {data.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameEn}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-50"
            disabled={busy || !form.code || (!form.nameEn && !form.titleEn)}
            onClick={createUnit}
          >
            {ar ? "إضافة" : "Add"}
          </button>
        </div>
      ) : null}

      {canWrite && tab === "transfers" && data ? (
        <div className="hr-card grid gap-3 p-4 sm:grid-cols-3">
          <select
            className={fieldClass}
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
          >
            <option value="">Employee</option>
            {data.managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.employeeNumber} — {m.firstNameEn} {m.lastNameEn}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            value={form.toDepartmentId}
            onChange={(e) => setForm({ ...form, toDepartmentId: e.target.value })}
          >
            <option value="">To department</option>
            {data.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nameEn}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            value={form.toBranchId}
            onChange={(e) => setForm({ ...form, toBranchId: e.target.value })}
          >
            <option value="">To branch</option>
            {data.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nameEn}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            value={form.toManagerId}
            onChange={(e) => setForm({ ...form, toManagerId: e.target.value })}
          >
            <option value="">To manager</option>
            {data.managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.firstNameEn} {m.lastNameEn}
              </option>
            ))}
          </select>
          <input
            className={fieldClass}
            type="date"
            value={form.effectiveDate}
            onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="Reason"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <button
            type="button"
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
            disabled={busy || !form.employeeId || !form.effectiveDate}
            onClick={createUnit}
          >
            {ar ? "تنفيذ التنقل" : "Apply transfer"}
          </button>
        </div>
      ) : null}

      {tab === "transfers" ? (
        <EntityDataTable
          title={ar ? "التنقلات" : "Transfers"}
          loading={loading}
          rows={transfers ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No transfers"
          columns={[
            {
              key: "emp",
              header: "Employee",
              render: (r) =>
                `${r.employee.employeeNumber} — ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
            },
            {
              key: "eff",
              header: "Effective",
              render: (r) => r.effectiveDate.slice(0, 10),
            },
            { key: "status", header: "Status", render: (r) => r.status },
            { key: "reason", header: "Reason", render: (r) => r.reason ?? "—" },
            {
              key: "act",
              header: "Action",
              render: (r) =>
                r.status === "PENDING" && canWrite ? (
                  <div className="flex gap-2">
                    <button type="button" className="dash-chip" onClick={() => decide(r.id, true)}>
                      Approve
                    </button>
                    <button type="button" className="dash-chip" onClick={() => decide(r.id, false)}>
                      Reject
                    </button>
                  </div>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      ) : (
        <EntityDataTable
          title={tabs.find((t) => t.id === tab)?.label ?? "Units"}
          loading={loading}
          rows={rows as Array<Record<string, unknown> & { id: string }>}
          rowKey={(r) => r.id}
          emptyTitle="No records"
          columns={[
            {
              key: "code",
              header: "Code",
              render: (r) => String((r as { code?: string }).code ?? "—"),
            },
            {
              key: "name",
              header: "Name",
              render: (r) =>
                String(
                  (r as { nameEn?: string; titleEn?: string }).nameEn ??
                    (r as { titleEn?: string }).titleEn ??
                    "—",
                ),
            },
            {
              key: "active",
              header: "Active",
              render: (r) =>
                (r as { isActive?: boolean }).isActive === false ? "No" : "Yes",
            },
            {
              key: "act",
              header: "",
              render: (r) =>
                canWrite ? (
                  <button type="button" className="dash-chip" onClick={() => deactivate(r.id)}>
                    Deactivate
                  </button>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      )}
      </FolderTabs>
    </div>
  );
}

export default function OrganizationPage() {
  return (
    <Suspense fallback={<div className="hr-card p-4 text-sm opacity-70">Loading…</div>}>
      <OrganizationPageInner />
    </Suspense>
  );
}
