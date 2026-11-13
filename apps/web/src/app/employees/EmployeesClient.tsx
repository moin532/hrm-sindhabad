"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { WorkforceBadge } from "@/components/ui/WorkforceBadge";
import { RowActions } from "@/components/ui/RowActions";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type EmployeeRow = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  firstNameAr?: string | null;
  lastNameAr?: string | null;
  status: string;
  workforceType?: string | null;
  photoUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  jobTitleEn?: string | null;
  jobTitleAr?: string | null;
  department?: { nameEn: string; nameAr: string } | null;
};

export function EmployeesClient() {
  const locale = useLocaleStore((s) => s.locale);
  const router = useRouter();
  const { accessToken, activeCompany, can } = useAuthStore();
  const canCreate = can("employees.create");
  const canUpdate = can(["employees.update", "employees.create"]);
  const params = useSearchParams();
  const status = params.get("status") ?? undefined;
  const workforceParam = params.get("workforceType") ?? undefined;
  const [rows, setRows] = useState<EmployeeRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [workforceType, setWorkforceType] = useState(workforceParam ?? "");

  function openEmployee(id: string, edit = false) {
    router.push(edit ? `/employees/${id}?edit=1` : `/employees/${id}`);
  }

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (workforceType) qs.set("workforceType", workforceType);
    if (search.trim()) qs.set("search", search.trim());
    apiGet<EmployeeRow[]>(
      `/employees?${qs.toString()}`,
      accessToken,
      activeCompany.id,
    )
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"));
  }, [accessToken, activeCompany, status, search, workforceType]);

  function displayName(row: EmployeeRow) {
    return locale === "ar"
      ? `${row.firstNameAr ?? row.firstNameEn} ${row.lastNameAr ?? row.lastNameEn}`
      : `${row.firstNameEn} ${row.lastNameEn}`;
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={locale === "ar" ? "الموظفون" : "Employees"}
        description={
          locale === "ar"
            ? "دليل الموظفين للشركة المحددة حالياً فقط."
            : "Employee directory scoped to the active company."
        }
        primaryAction={
          canCreate
            ? {
                label: locale === "ar" ? "إضافة موظف" : "Add Employee",
                href: "/employees/new",
              }
            : undefined
        }
      />

      <div className="admin-toolbar sm:flex-row sm:items-center">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={locale === "ar" ? "بحث..." : "Search employees..."}
          className="ios-field h-11 w-full flex-1"
        />
        <select
          value={workforceType}
          onChange={(e) => setWorkforceType(e.target.value)}
          className="ios-select h-11 sm:w-44"
        >
          <option value="">{locale === "ar" ? "الكل" : "All workforce"}</option>
          <option value="SAUDI">{locale === "ar" ? "سعودي" : "Saudi"}</option>
          <option value="EXPAT">{locale === "ar" ? "وافد" : "Expat"}</option>
        </select>
      </div>

      {error ? (
        <div className="hr-card p-4 text-[13px] text-[#D21F1F]">{error}</div>
      ) : null}

      <div className="hr-card overflow-x-auto">
        <table className="admin-table w-full min-w-[720px] text-start text-[13px]">
          <thead>
            <tr>
              <th>ID</th>
              <th>{locale === "ar" ? "الاسم" : "Name"}</th>
              <th>{locale === "ar" ? "المسمى" : "Title"}</th>
              <th>{locale === "ar" ? "القسم" : "Department"}</th>
              <th>{locale === "ar" ? "القوى العاملة" : "Workforce"}</th>
              <th>{locale === "ar" ? "الحالة" : "Status"}</th>
              <th>{locale === "ar" ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="cursor-pointer"
                onClick={(e) => {
                  const target = e.target;
                  if (
                    target instanceof Element &&
                    target.closest(
                      "button, a, input, select, textarea, label, [data-no-row-click]",
                    )
                  ) {
                    return;
                  }
                  openEmployee(row.id);
                }}
              >
                <td className="font-medium">{row.employeeNumber}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <InitialsAvatar
                      name={displayName(row)}
                      photoUrl={row.photoUrl}
                      size={32}
                    />
                    <div className="min-w-0 text-start">
                      <p>{displayName(row)}</p>
                      <p className="table-meta">
                        {row.employeeNumber}
                        {row.email || row.phone
                          ? ` · ${row.email ?? row.phone}`
                          : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="text-[var(--text-taupe)]">
                  {locale === "ar"
                    ? row.jobTitleAr ?? row.jobTitleEn ?? "—"
                    : row.jobTitleEn ?? "—"}
                </td>
                <td className="text-[var(--text-taupe)]">
                  {locale === "ar"
                    ? row.department?.nameAr ?? "—"
                    : row.department?.nameEn ?? "—"}
                </td>
                <td>
                  <WorkforceBadge type={row.workforceType} />
                </td>
                <td>
                  <span className="inline-flex rounded-full bg-[var(--surface-mist)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#071D27]">
                    {row.status}
                  </span>
                </td>
                <td>
                  <RowActions
                    onView={() => openEmployee(row.id)}
                    onEdit={
                      canUpdate ? () => openEmployee(row.id, true) : undefined
                    }
                  />
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={7} className="!py-12 text-center text-[var(--text-muted)]">
                  {locale === "ar" ? "لا يوجد موظفون" : "No employees found"}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
