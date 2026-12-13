"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { PaginationBar, paginateSlice } from "@/components/ui/PaginationBar";
import {
  CheckCircle2,
  CircleDot,
  ClipboardPen,
  FolderOpen,
  Layers,
  Loader,
  UserCheck,
  XCircle,
} from "lucide-react";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { EntityModal } from "@/components/ui/EntityModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiPatch, apiPost } from "@/lib/api";

export type SupportTicket = {
  id: string;
  subject: string;
  description?: string | null;
  requester: string;
  department?: string | null;
  category: string;
  priority: string;
  assignee?: string | null;
  status: string;
  sla?: string | null;
  createdAt: string;
};

export default function TicketsClient() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, user } = useAuthStore();
  const params = useSearchParams();
  const { data, loading, error, reload, companyId } =
    useCompanyApi<SupportTicket[]>("/tickets");
  const rows = data ?? [];
  const [status, setStatus] = useState("");
  const [viewing, setViewing] = useState<SupportTicket | null>(null);
  const [editing, setEditing] = useState<SupportTicket | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    subject: "",
    description: "",
    category: "HR",
    priority: "Medium",
    department: "HR",
    status: "Open",
    assignee: "Unassigned",
  });

  useEffect(() => {
    if (params.get("raise") === "1") setCreating(true);
  }, [params]);

  const filtered = useMemo(
    () => (status ? rows.filter((r) => r.status === status) : rows),
    [rows, status],
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  useEffect(() => {
    setPage(1);
  }, [status]);
  const paged = useMemo(
    () => paginateSlice(filtered, page, pageSize),
    [filtered, page, pageSize],
  );

  function openCreate() {
    setForm({
      subject: "",
      description: "",
      category: "HR",
      priority: "Medium",
      department: "HR",
      status: "Open",
      assignee: "Unassigned",
    });
    setEditing(null);
    setCreating(true);
  }

  function openEdit(row: SupportTicket) {
    setViewing(null);
    setForm({
      subject: row.subject,
      description: row.description ?? "",
      category: row.category,
      priority: row.priority,
      department: row.department ?? "HR",
      status: row.status,
      assignee: row.assignee ?? "Unassigned",
    });
    setEditing(row);
    setCreating(false);
  }

  async function save() {
    if (!form.subject.trim() || !form.description.trim() || !accessToken || !companyId) {
      alert(
        locale === "ar"
          ? "الموضوع والوصف مطلوبان"
          : "Subject and description are required",
      );
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await apiPatch(
          `/tickets/${editing.id}`,
          accessToken,
          {
            subject: form.subject.trim(),
            description: form.description.trim(),
            category: form.category,
            priority: form.priority,
            department: form.department,
            status: form.status,
            assignee: form.assignee,
          },
          companyId,
        );
        setEditing(null);
      } else {
        await apiPost(
          "/tickets",
          accessToken,
          {
            subject: form.subject.trim(),
            description: form.description.trim(),
            category: form.category,
            priority: form.priority,
            department: form.department,
            assignee: form.assignee,
          },
          companyId,
        );
        setCreating(false);
      }
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing || !accessToken || !companyId) return;
    setBusy(true);
    try {
      await apiDelete(`/tickets/${editing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={locale === "ar" ? "التذاكر" : "Tickets"}
        description={
          locale === "ar"
            ? "مكتب مساعدة داخلي لبلاغات الدعم الفني أو الإداري — منفصل عن طلبات الموارد البشرية (إجازة، خطابات، سلف)."
            : "Internal helpdesk for IT/admin support issues — separate from HR service requests (leave, letters, advances)."
        }
        primaryAction={{
          label: locale === "ar" ? "رفع تذكرة" : "Raise a Ticket",
          onClick: openCreate,
        }}
      />

      {error ? (
        <div className="hr-card p-4 text-[13px] text-[#D21F1F]">{error}</div>
      ) : null}

      <section className="ticket-process" aria-label={locale === "ar" ? "خطوات معالجة التذكرة" : "Ticket process"}>
        <div className="ticket-process__head">
          <p className="ticket-process__eyebrow">
            <span className="ticket-process__eyebrow-line" aria-hidden />
            {locale === "ar" ? "مسار المعالجة" : "Process path"}
          </p>
          <h2 className="ticket-process__title">
            {locale === "ar" ? "خطوات معالجة التذكرة" : "Ticket process"}
          </h2>
          <p className="ticket-process__subtitle">
            {locale === "ar"
              ? "من رفع البلاغ حتى الإغلاق النهائي — مسار واضح لمكتب المساعدة."
              : "From raise to final close — a clear path for the helpdesk."}
          </p>
        </div>

        <ol className="ticket-process__track">
          {(
            locale === "ar"
              ? [
                  {
                    n: "01",
                    title: "رفع التذكرة",
                    body: "الموضوع والوصف والفئة",
                    Icon: ClipboardPen,
                  },
                  {
                    n: "02",
                    title: "مفتوحة",
                    body: "تُسجَّل بحالة Open",
                    Icon: FolderOpen,
                  },
                  {
                    n: "03",
                    title: "قيد التنفيذ",
                    body: "يُعيَّن مسؤول → In Progress",
                    Icon: UserCheck,
                  },
                  {
                    n: "04",
                    title: "تم الحل",
                    body: "بعد الإصلاح → Resolved",
                    Icon: CheckCircle2,
                  },
                  {
                    n: "05",
                    title: "مغلقة",
                    body: "الإغلاق النهائي → Closed",
                    Icon: XCircle,
                  },
                ]
              : [
                  {
                    n: "01",
                    title: "Raise",
                    body: "Subject, description & category",
                    Icon: ClipboardPen,
                  },
                  {
                    n: "02",
                    title: "Open",
                    body: "Logged and awaiting triage",
                    Icon: FolderOpen,
                  },
                  {
                    n: "03",
                    title: "In Progress",
                    body: "Owner assigned and working",
                    Icon: UserCheck,
                  },
                  {
                    n: "04",
                    title: "Resolved",
                    body: "Fix complete, ready to confirm",
                    Icon: CheckCircle2,
                  },
                  {
                    n: "05",
                    title: "Closed",
                    body: "Final close and archive",
                    Icon: XCircle,
                  },
                ]
          ).map((step, i, arr) => {
            const Icon = step.Icon;
            return (
              <li key={step.n} className="ticket-process__step">
                <div className="ticket-process__node">
                  <span className="ticket-process__index">{step.n}</span>
                  <span className="ticket-process__icon" aria-hidden>
                    <Icon size={16} strokeWidth={1.6} />
                  </span>
                </div>
                <div className="ticket-process__copy">
                  <p className="ticket-process__step-title">{step.title}</p>
                  <p className="ticket-process__step-body">{step.body}</p>
                </div>
                {i < arr.length - 1 ? (
                  <span className="ticket-process__connector" aria-hidden />
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>

      <FolderTabs
        layoutGroup="tickets"
        value={status || "all"}
        onChange={(id) => setStatus(id === "all" ? "" : id)}
        tabs={[
          {
            id: "all",
            label: "All",
            icon: <Layers size={15} strokeWidth={1.7} />,
          },
          {
            id: "Open",
            label: "Open",
            icon: <CircleDot size={15} strokeWidth={1.7} />,
          },
          {
            id: "In Progress",
            label: "In Progress",
            icon: <Loader size={15} strokeWidth={1.7} />,
          },
          {
            id: "Resolved",
            label: "Resolved",
            icon: <CheckCircle2 size={15} strokeWidth={1.7} />,
          },
          {
            id: "Closed",
            label: "Closed",
            icon: <XCircle size={15} strokeWidth={1.7} />,
          },
        ]}
      >
      <EntityDataTable
        rows={paged.items}
        loading={loading}
        rowKey={(r) => r.id}
        emptyTitle="No tickets yet"
        onRowClick={(r) => setViewing(r)}
        footer={
          <PaginationBar
            page={paged.page}
            pageSize={pageSize}
            total={filtered.length}
            locale={locale}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        }
        columns={[
          { key: "id", header: "ID", render: (r) => r.id.slice(0, 8) },
          { key: "subject", header: "Subject", render: (r) => r.subject },
          { key: "requester", header: "Requester", render: (r) => r.requester },
          { key: "category", header: "Category", render: (r) => r.category },
          {
            key: "priority",
            header: "Priority",
            render: (r) => <StatusBadge status={r.priority} />,
          },
          {
            key: "status",
            header: "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          { key: "sla", header: "SLA", render: (r) => r.sla ?? "—" },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <RowActions onView={() => setViewing(r)} onEdit={() => openEdit(r)} />
            ),
          },
        ]}
      />
      </FolderTabs>

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={viewing?.subject ?? ""}
        subtitle={viewing?.id}
        fields={[
          { label: "Requester", value: viewing?.requester },
          { label: "Description", value: viewing?.description || "—" },
          { label: "Department", value: viewing?.department },
          { label: "Category", value: viewing?.category },
          {
            label: "Priority",
            value: viewing ? <StatusBadge status={viewing.priority} /> : "—",
          },
          {
            label: "Status",
            value: viewing ? <StatusBadge status={viewing.status} /> : "—",
          },
          { label: "Assignee", value: viewing?.assignee },
          {
            label: "Created",
            value: viewing?.createdAt
              ? new Date(viewing.createdAt).toISOString().slice(0, 10)
              : "—",
          },
          { label: "SLA", value: viewing?.sla },
        ]}
        onClose={() => setViewing(null)}
        onEdit={() => viewing && openEdit(viewing)}
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={
          editing
            ? `Edit ticket`
            : locale === "ar"
              ? "رفع تذكرة دعم"
              : "Raise support ticket"
        }
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={save}
        busy={busy}
        onDelete={editing ? () => setConfirmDelete(true) : undefined}
      >
        <p className="text-[11px] text-[var(--text-muted)]">
          {user?.fullNameEn ?? user?.email ?? "Requester"}
        </p>
        <input
          className={fieldClass}
          placeholder={locale === "ar" ? "الموضوع *" : "Subject *"}
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          required
        />
        <textarea
          className={fieldClass}
          rows={4}
          placeholder={
            locale === "ar"
              ? "الوصف * — اشرح المشكلة أو الطلب بالتفصيل"
              : "Description * — explain the issue or request in detail"
          }
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          required
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            className={fieldClass}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {["HR", "Payroll", "Compliance", "Documents", "IT", "Access"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value })}
          >
            {["Low", "Medium", "High", "Critical"].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <select
          className={fieldClass}
          value={form.department}
          onChange={(e) => setForm({ ...form, department: e.target.value })}
        >
          {["HR", "Finance", "IT", "Operations", "Sales"].map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        {editing ? (
          <>
            <input
              className={fieldClass}
              placeholder="Assignee"
              value={form.assignee}
              onChange={(e) => setForm({ ...form, assignee: e.target.value })}
            />
            <select
              className={fieldClass}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {["Open", "In Progress", "Resolved", "Closed"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </>
        ) : null}
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete ticket?"
        message="This ticket will be permanently removed."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
