"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { WorkforceBadge } from "@/components/ui/WorkforceBadge";
import { RowActions } from "@/components/ui/RowActions";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { PaginationBar } from "@/components/ui/PaginationBar";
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

type EmployeesPage = {
  items: EmployeeRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function EmployeesClient() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const { accessToken, activeCompany, can } = useAuthStore();
  const canCreate = can("employees.create");
  const canUpdate = can(["employees.update", "employees.create"]);
  const params = useSearchParams();
  const status = params.get("status") ?? undefined;
  const workforceParam = params.get("workforceType") ?? undefined;
  const [rows, setRows] = useState<EmployeeRow[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [workforceType, setWorkforceType] = useState(workforceParam ?? "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  function openEmployee(id: string, edit = false) {
    router.push(edit ? `/employees/${id}?edit=1` : `/employees/${id}`);
  }

  // Debounce search so we don't hit the API on every keystroke
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [status, workforceType]);

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    const qs = new URLSearchParams();
    qs.set("page", String(page));
    qs.set("pageSize", String(pageSize));
    if (status) qs.set("status", status);
    if (workforceType) qs.set("workforceType", workforceType);
    if (search) qs.set("search", search);
    setLoading(true);
    setError(null);
    apiGet<EmployeesPage | EmployeeRow[]>(
      `/employees?${qs.toString()}`,
      accessToken,
      activeCompany.id,
    )
      .then((res) => {
        if (Array.isArray(res)) {
          setRows(res);
          setTotal(res.length);
        } else {
          setRows(res.items ?? []);
          setTotal(res.total ?? 0);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, [accessToken, activeCompany, status, search, workforceType, page, pageSize]);

  function displayName(row: EmployeeRow) {
    return ar
      ? `${row.firstNameAr ?? row.firstNameEn} ${row.lastNameAr ?? row.lastNameEn}`
      : `${row.firstNameEn} ${row.lastNameEn}`;
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "الموظفون" : "Employees"}
        description={
          ar
            ? "دليل الموظفين للشركة المحددة حالياً فقط."
            : "Employee directory scoped to the active company."
        }
        primaryAction={
          canCreate
            ? {
                label: ar ? "إضافة موظف" : "Add Employee",
                href: "/employees/new",
              }
            : undefined
        }
      />

      <div className="admin-toolbar sm:flex-row sm:items-center">
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={ar ? "بحث..." : "Search employees..."}
          className="ios-field h-11 w-full flex-1"
        />
        <select
          value={workforceType}
          onChange={(e) => setWorkforceType(e.target.value)}
          className="ios-select h-11 sm:w-44"
        >
          <option value="">{ar ? "الكل" : "All workforce"}</option>
          <option value="SAUDI">{ar ? "سعودي" : "Saudi"}</option>
          <option value="EXPAT">{ar ? "وافد" : "Expat"}</option>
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
              <th>{ar ? "الاسم" : "Name"}</th>
              <th>{ar ? "المسمى" : "Title"}</th>
              <th>{ar ? "القسم" : "Department"}</th>
              <th>{ar ? "القوى العاملة" : "Workforce"}</th>
              <th>{ar ? "الحالة" : "Status"}</th>
              <th>{ar ? "إجراءات" : "Actions"}</th>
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
                  {ar
                    ? row.jobTitleAr ?? row.jobTitleEn ?? "—"
                    : row.jobTitleEn ?? "—"}
                </td>
                <td className="text-[var(--text-taupe)]">
                  {ar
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
                  {loading
                    ? ar
                      ? "جاري التحميل…"
                      : "Loading…"
                    : ar
                      ? "لا يوجد موظفون"
                      : "No employees found"}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <PaginationBar
          page={page}
          pageSize={pageSize}
          total={total}
          locale={locale}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
