"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { EntityModal } from "@/components/ui/EntityModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PaginationBar, paginateSlice } from "@/components/ui/PaginationBar";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { tr, trCode } from "@/i18n/tr";

type Case = {
  id: string;
  caseType: string;
  title: string;
  severity: string;
  status: string;
  notes?: string | null;
  employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
};

export default function EmployeeRelationsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data, loading, error, reload, companyId, accessToken } = useCompanyApi<Case[]>(
    "/employee-relations",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const paged = useMemo(
    () => paginateSlice(data ?? [], page, pageSize),
    [data, page, pageSize],
  );
  const [employees, setEmployees] = useState<
    Array<{ id: string; employeeNumber: string; firstNameEn: string; lastNameEn: string }>
  >([]);
  const [viewing, setViewing] = useState<Case | null>(null);
  const [editing, setEditing] = useState<Case | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    caseType: "GRIEVANCE",
    title: "",
    severity: "MEDIUM",
    notes: "",
    status: "OPEN",
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    scope: "EMPLOYEE",
    employeeId: "",
    title: "",
    body: "",
  });

  async function openCreate() {
    if (!accessToken || !companyId) return;
    const rows = await apiGet<typeof employees>("/employees?status=ACTIVE", accessToken, companyId);
    setEmployees(rows);
    setForm({
      employeeId: rows[0]?.id ?? "",
      caseType: "GRIEVANCE",
      title: "",
      severity: "MEDIUM",
      notes: "",
      status: "OPEN",
    });
    setEditing(null);
    setCreating(true);
  }

  function openEdit(row: Case) {
    setViewing(null);
    setForm({
      employeeId: "",
      caseType: row.caseType,
      title: row.title,
      severity: row.severity,
      notes: row.notes ?? "",
      status: row.status,
    });
    setEditing(row);
    setCreating(false);
  }

  async function save() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      if (editing) {
        await apiPatch(
          `/employee-relations/${editing.id}`,
          accessToken,
          {
            caseType: form.caseType,
            title: form.title,
            severity: form.severity,
            notes: form.notes,
            status: form.status,
          },
          companyId,
        );
      } else {
        await apiPost("/employee-relations", accessToken, form, companyId);
      }
      setCreating(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : tr("Save failed", "فشل الحفظ"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!accessToken || !companyId || !editing) return;
    setBusy(true);
    try {
      await apiDelete(`/employee-relations/${editing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : tr("Delete failed", "فشل الحذف"));
    } finally {
      setBusy(false);
    }
  }

  async function openNotice() {
    if (!accessToken || !companyId) return;
    const rows = await apiGet<typeof employees>("/employees?status=ACTIVE", accessToken, companyId);
    setEmployees(rows);
    setNoticeForm({
      scope: "EMPLOYEE",
      employeeId: rows[0]?.id ?? "",
      title: "",
      body: "",
    });
    setNoticeOpen(true);
  }

  async function sendNotice() {
    if (!accessToken || !companyId) return;
    if (!noticeForm.title.trim() || !noticeForm.body.trim()) {
      alert(locale === "ar" ? "العنوان والنص مطلوبان" : "Title and body are required");
      return;
    }
    setBusy(true);
    try {
      if (noticeForm.scope === "EMPLOYEE" && noticeForm.employeeId) {
        // Persists NOTICE case + alerts/emails the employee (backend notify on create).
        await apiPost(
          "/employee-relations",
          accessToken,
          {
            employeeId: noticeForm.employeeId,
            caseType: "NOTICE",
            title: noticeForm.title.trim(),
            severity: "MEDIUM",
            notes: noticeForm.body.trim(),
          },
          companyId,
        );
        reload();
        setNoticeOpen(false);
        alert(locale === "ar" ? "تم إرسال الإشعار للموظف" : "Notice sent to employee");
      } else {
        const result = await apiPost<{ notified: number }>(
          "/notifications/send",
          accessToken,
          {
            title: noticeForm.title.trim(),
            body: noticeForm.body.trim(),
            scope: "COMPANY",
            href: "/employee/notices",
            channels: ["IN_APP", "EMAIL"],
          },
          companyId,
        );
        setNoticeOpen(false);
        alert(
          locale === "ar"
            ? `تم إرسال إشعار الشركة (${result.notified ?? 0})`
            : `Company notice sent (${result.notified ?? 0} recipient(s))`,
        );
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to send notice");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "علاقات الموظفين" : "Employee Relations"}
        description={
          locale === "ar"
            ? "إدارة حالات الشكاوى والمخالفات لأنظمة الشركة والنزاعات والعلاقات السرية من جانب الموارد البشرية. تظهر المخالفات للموظف في «مخالفات أنظمة الشركة». ليست مثل الإشعارات/الإنذارات (تنبيه للموظف) ولا مثل القرارات الإدارية (نتيجة معتمدة)."
            : "HR-managed grievances, company-rule violations, disputes, and confidential ER cases. Violations appear to the employee under “Violation of Company Rules”. Different from Notices/Warnings (alerts issued to an employee) and from Administrative Decisions (approved outcomes)."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/employee/notices" className="dash-chip">
              {locale === "ar" ? "إشعارات الموظف" : "Employee notices"}
            </Link>
            <button type="button" onClick={openNotice} className="dash-chip">
              {locale === "ar" ? "إرسال إشعار" : "Send notice"}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              {tr("Open case", "فتح حالة")}
            </button>
          </div>
        }
      />
      <div className="hr-card mb-4 p-4 text-[12px] text-[#071D27]/75">
        {locale === "ar"
          ? "الغرض: تسجيل ومتابعة شكاوى الموظفين والتحقيقات والإجراءات التصحيحية بسرية. يفتحها الموارد البشرية أو الإدارة المختصة — وليست طلب خدمة ذاتية عادياً."
          : "Purpose: log and track employee grievances, investigations, and corrective actions confidentially. Opened by HR/management — not a normal self-service request."}
      </div>
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <EntityDataTable
        loading={loading}
        rows={paged.items}
        rowKey={(r) => r.id}
        emptyTitle={tr("No cases", "لا توجد حالات")}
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
            key: "emp",
            header: tr("Employee", "الموظف"),
            render: (r) => `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`,
          },
          { key: "type", header: tr("Type", "النوع"), render: (r) => trCode(r.caseType) },
          { key: "title", header: tr("Title", "العنوان"), render: (r) => r.title },
          { key: "sev", header: tr("Severity", "الأهمية"), render: (r) => trCode(r.severity) },
          { key: "status", header: tr("Status", "الحالة"), render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "actions",
            header: tr("Actions", "الإجراءات"),
            render: (r) => (
              <RowActions onView={() => setViewing(r)} onEdit={() => openEdit(r)} />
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
          { label: tr("Type", "النوع"), value: trCode(viewing?.caseType) },
          { label: tr("Severity", "الأهمية"), value: trCode(viewing?.severity) },
          { label: tr("Status", "الحالة"), value: viewing ? <StatusBadge status={viewing.status} /> : "—" },
          { label: tr("Notes", "ملاحظات"), value: viewing?.notes || "—" },
        ]}
        onClose={() => setViewing(null)}
        onEdit={() => viewing && openEdit(viewing)}
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={editing ? editing.title : tr("New ER case", "حالة علاقات موظفين جديدة")}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={save}
        onDelete={editing ? () => setConfirmDelete(true) : undefined}
        busy={busy}
      >
        {creating ? (
          <select
            className={fieldClass}
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
          >
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn}
              </option>
            ))}
          </select>
        ) : null}
        <input
          className={fieldClass}
          placeholder={tr("Title", "العنوان")}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <select
          className={fieldClass}
          value={form.caseType}
          onChange={(e) => setForm({ ...form, caseType: e.target.value })}
        >
          <option value="GRIEVANCE">{tr("Grievance", "شكوى")}</option>
          <option value="VIOLATION">{tr("Violation of company rules", "مخالفة لأنظمة الشركة")}</option>
          <option value="DISCIPLINARY">{tr("Disciplinary", "إجراء تأديبي")}</option>
          <option value="NOTICE">{tr("Notice", "إشعار")}</option>
          <option value="WARNING">{tr("Warning", "إنذار")}</option>
          <option value="MEMO">{tr("Memo", "مذكرة")}</option>
          <option value="OTHER">{tr("Other", "أخرى")}</option>
        </select>
        <select
          className={fieldClass}
          value={form.severity}
          onChange={(e) => setForm({ ...form, severity: e.target.value })}
        >
          <option value="LOW">{tr("Low", "منخفضة")}</option>
          <option value="MEDIUM">{tr("Medium", "متوسطة")}</option>
          <option value="HIGH">{tr("High", "عالية")}</option>
        </select>
        <textarea
          className={`${fieldClass} h-20 py-2`}
          placeholder={tr("Notes", "ملاحظات")}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
        {editing ? (
          <select
            className={fieldClass}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="OPEN">{tr("Open", "مفتوحة")}</option>
            <option value="IN_PROGRESS">{tr("In progress", "قيد المعالجة")}</option>
            <option value="CLOSED">{tr("Closed", "مغلقة")}</option>
          </select>
        ) : null}
      </EntityModal>

      <EntityModal
        open={noticeOpen}
        mode="create"
        title={locale === "ar" ? "إرسال إشعار" : "Send notice to employee"}
        onClose={() => setNoticeOpen(false)}
        onSave={sendNotice}
        busy={busy}
      >
        <select
          className={fieldClass}
          value={noticeForm.scope}
          onChange={(e) => setNoticeForm({ ...noticeForm, scope: e.target.value })}
        >
          <option value="EMPLOYEE">{locale === "ar" ? "موظف واحد" : "One employee"}</option>
          <option value="COMPANY">{locale === "ar" ? "كل الشركة" : "Whole company"}</option>
        </select>
        {noticeForm.scope === "EMPLOYEE" ? (
          <select
            className={fieldClass}
            value={noticeForm.employeeId}
            onChange={(e) => setNoticeForm({ ...noticeForm, employeeId: e.target.value })}
          >
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
              </option>
            ))}
          </select>
        ) : null}
        <input
          className={fieldClass}
          placeholder={locale === "ar" ? "عنوان الإشعار" : "Notice title"}
          value={noticeForm.title}
          onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
        />
        <textarea
          className={`${fieldClass} h-24 py-2`}
          placeholder={locale === "ar" ? "نص الإشعار" : "Notice message"}
          value={noticeForm.body}
          onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })}
        />
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title={tr("Delete case?", "حذف الحالة؟")}
        message={tr("This ER case will be permanently removed.", "سيتم حذف هذه الحالة نهائياً.")}
        confirmLabel={tr("Delete", "حذف")}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
