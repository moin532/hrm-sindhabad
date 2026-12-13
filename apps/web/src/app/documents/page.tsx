"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PaginationBar, paginateSlice } from "@/components/ui/PaginationBar";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Doc = {
  id: string;
  title: string;
  status: string;
  language: string;
  updatedAt: string;
  employee?: { firstNameEn: string; lastNameEn: string } | null;
};

type Template = {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  category?: string;
};
type Signatory = { id: string; nameEn: string; designationEn: string };

export default function DocumentsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const router = useRouter();

  // Sidebar "Document editor" opens this page with ?new=1 → go straight to the create dialog.
  const { accessToken } = useAuthStore();
  const { data, loading, error, reload, companyId } = useCompanyApi<Doc[]>("/documents");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const paged = useMemo(
    () => paginateSlice(data ?? [], page, pageSize),
    [data, page, pageSize],
  );
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current || typeof window === "undefined") return;
    if (!accessToken || !companyId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") !== "1") return;
    autoOpenedRef.current = true;
    router.replace("/documents");
    void openCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, companyId]);
  const { data: templates } = useCompanyApi<Template[]>("/documents/templates");
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<Doc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formEmployees, setFormEmployees] = useState<
    Array<{ id: string; employeeNumber: string; firstNameEn: string; lastNameEn: string }>
  >([]);
  const [formSignatories, setFormSignatories] = useState<Signatory[]>([]);
  const [form, setForm] = useState({
    templateId: "",
    employeeId: "",
    signatoryId: "",
    title: "Salary Certificate",
  });

  async function openCreate(preselectTemplateId?: string) {
    if (!accessToken || !companyId) return;
    const [employees, signatories, tplList] = await Promise.all([
      apiGet<Array<{ id: string; firstNameEn: string; lastNameEn: string; employeeNumber: string }>>(
        "/employees?status=ACTIVE",
        accessToken,
        companyId,
      ),
      apiGet<Signatory[]>("/documents/signatories", accessToken, companyId),
      apiGet<Template[]>("/documents/templates", accessToken, companyId),
    ]);
    setFormEmployees(employees);
    setFormSignatories(signatories);
    const pick =
      tplList.find((t) => t.id === preselectTemplateId) ||
      tplList.find((t) => t.code === "OFFER_LETTER") ||
      tplList[0];
    setForm({
      templateId: pick?.id ?? "",
      employeeId: employees[0]?.id ?? "",
      signatoryId: signatories[0]?.id ?? "",
      title: pick?.nameEn ?? "Document",
    });
    setOpen(true);
  }

  async function create() {
    if (!accessToken || !companyId) return;
    const doc = await apiPost<{ id: string }>("/documents", accessToken, form, companyId);
    setOpen(false);
    reload();
    router.push(`/documents/studio/${doc.id}`);
  }

  function goStudio(id: string) {
    setViewing(null);
    router.push(`/documents/studio/${id}`);
  }

  async function remove() {
    if (!accessToken || !companyId || !viewing) return;
    setBusy(true);
    try {
      await apiDelete(`/documents/${viewing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      setViewing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "المستندات والمحرر" : "Documents & Studio"}
        description={
          locale === "ar"
            ? "المستندات: إدارة الشهادات والخطابات الصادرة للموظفين. المحرر (Studio): إنشاء المستند من قالب معتمد، مراجعته، توقيعه، وإصدار ملف PDF رسمي."
            : "Documents: manage issued employee certificates and letters. Studio: generate a document from an approved template, review it, apply authorized signature, and issue an official PDF."
        }
        actions={
          <button
            type="button"
            onClick={() => void openCreate()}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            {locale === "ar" ? "مستند جديد" : "New document"}
          </button>
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {(templates ?? []).map((t) => (
          <button
            key={t.id}
            type="button"
            className="hr-card p-4 text-start transition hover:border-[#1a73e8]/30 hover:shadow-sm"
            onClick={() => void openCreate(t.id)}
          >
            <p className="label-caps">{t.code}</p>
            <p className="mt-1 text-[13px] font-semibold text-[#071D27]">
              {locale === "ar" ? t.nameAr ?? t.nameEn : t.nameEn}
            </p>
            <p className="mt-2 text-[11px] font-medium text-[#1a73e8]">
              {locale === "ar" ? "إنشاء من القالب →" : "Create from template →"}
            </p>
          </button>
        ))}
      </div>

      <EntityDataTable
        loading={loading}
        rows={paged.items}
        rowKey={(r) => r.id}
        emptyTitle="No documents yet"
        onRowClick={(r) => setViewing(r)}
        footer={
          <PaginationBar
            page={paged.page}
            pageSize={pageSize}
            total={data?.length ?? 0}
            locale={locale}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        }
        columns={[
          {
            key: "title",
            header: "Title",
            render: (r) => (
              <Link
                href={`/documents/studio/${r.id}`}
                className="font-medium text-[#071D27] underline-offset-2 hover:underline"
              >
                {r.title}
              </Link>
            ),
          },
          {
            key: "emp",
            header: "Employee",
            render: (r) =>
              r.employee ? `${r.employee.firstNameEn} ${r.employee.lastNameEn}` : "—",
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "updated",
            header: "Updated",
            render: (r) => new Date(r.updatedAt).toLocaleString(),
          },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <RowActions onView={() => setViewing(r)} onEdit={() => goStudio(r.id)} />
            ),
          },
        ]}
      />

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={viewing?.title ?? ""}
        fields={[
          {
            label: "Employee",
            value: viewing?.employee
              ? `${viewing.employee.firstNameEn} ${viewing.employee.lastNameEn}`
              : "—",
          },
          {
            label: "Status",
            value: viewing ? <StatusBadge status={viewing.status} /> : "—",
          },
          { label: "Language", value: viewing?.language ?? "—" },
          {
            label: "Updated",
            value: viewing ? new Date(viewing.updatedAt).toLocaleString() : "—",
          },
        ]}
        onClose={() => setViewing(null)}
        onEdit={viewing ? () => goStudio(viewing.id) : undefined}
        editLabel="Open studio"
        footerExtra={
          viewing && viewing.status !== "ISSUED" ? (
            <button
              type="button"
              disabled={busy}
              className="me-auto rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)] hover:bg-red-100 disabled:opacity-50"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          ) : null
        }
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete document?"
        message="This document will be permanently removed."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />

      {open ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#071D27]/35 p-4">
          <div className="hr-card w-full max-w-lg space-y-3 p-5">
            <h3 className="text-[15px] font-semibold">Create from template</h3>
            <select
              className={fieldClass}
              value={form.templateId}
              onChange={(e) => {
                const id = e.target.value;
                const t = (templates ?? []).find((x) => x.id === id);
                setForm({
                  ...form,
                  templateId: id,
                  title: t?.nameEn ?? form.title,
                });
              }}
            >
              {(templates ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nameEn} ({t.code})
                </option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            >
              {formEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                </option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={form.signatoryId}
              onChange={(e) => setForm({ ...form, signatoryId: e.target.value })}
            >
              {formSignatories.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameEn} · {s.designationEn}
                </option>
              ))}
            </select>
            <input
              className={fieldClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="dash-chip" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="dash-primary-btn h-9 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
                onClick={create}
              >
                Open studio
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
