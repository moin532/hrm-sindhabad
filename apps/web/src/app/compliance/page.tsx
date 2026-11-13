"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { EntityModal } from "@/components/ui/EntityModal";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Doc = {
  id: string;
  docType: string;
  documentNo?: string | null;
  expiresAt?: string | null;
  status: string;
  employee?: { firstNameEn: string; lastNameEn: string; employeeNumber: string } | null;
};

type Task = {
  id: string;
  title: string;
  dueDate?: string | null;
  status: string;
  assignee?: string | null;
};

type CalItem = {
  id: string;
  label: string;
  date: string;
  kind: "doc" | "task";
  urgency: "overdue" | "soon" | "ok";
};

function urgencyFor(iso: string): CalItem["urgency"] {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return "overdue";
  if (days <= 30) return "soon";
  return "ok";
}

const urgencyClass: Record<CalItem["urgency"], string> = {
  overdue: "status-chip status-chip--danger border-red-200",
  soon: "bg-amber-100 text-amber-900 border-amber-200",
  ok: "status-chip status-chip--success border-[var(--semantic-success)]",
};

export default function CompliancePage() {
  const locale = useLocaleStore((s) => s.locale);
  const canWrite = useAuthStore((s) => s.can("compliance.write"));
  const {
    data: docs,
    loading,
    error,
    reload: reloadDocs,
    companyId,
    accessToken,
  } = useCompanyApi<Doc[]>("/compliance/documents");
  const { data: tasks, reload: reloadTasks } = useCompanyApi<Task[]>("/compliance/tasks");
  const { data: expiring, reload: reloadExpiring } = useCompanyApi<Doc[]>(
    "/compliance/expiring?withinDays=90",
  );
  const { data: peopleExpiry, reload: reloadPeople } = useCompanyApi<{
    count: number;
    items: Array<{
      employeeId: string;
      employeeNumber: string;
      name: string;
      kind: string;
      expiresAt: string;
      status: string;
    }>;
  }>("/employees/compliance/people-expiry?withinDays=60");
  type AlertRow = {
    id: string;
    title: string;
    body?: string | null;
    thresholdDays: number;
    sentAt: string;
    document: {
      docType: string;
      documentNo?: string | null;
      employee?: { firstNameEn: string; lastNameEn: string; employeeNumber: string } | null;
    };
  };
  const { data: alerts, reload: reloadAlerts } = useCompanyApi<AlertRow[]>(
    "/compliance/alerts",
  );
  const [viewingDoc, setViewingDoc] = useState<Doc | null>(null);
  const [viewingTask, setViewingTask] = useState<Task | null>(null);
  const [renewing, setRenewing] = useState<Doc | null>(null);
  const [newExpiresAt, setNewExpiresAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [monthCursor, setMonthCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });

  async function closeTask(id: string) {
    if (!accessToken || !companyId) return;
    await apiPost(`/compliance/tasks/${id}/close`, accessToken, {}, companyId);
    reloadTasks();
  }

  function openRenew(doc: Doc) {
    setRenewing(doc);
    setNewExpiresAt(
      doc.expiresAt
        ? new Date(new Date(doc.expiresAt).getTime() + 365 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10)
        : "",
    );
  }

  async function submitRenew() {
    if (!accessToken || !companyId || !renewing || !newExpiresAt) return;
    setBusy(true);
    try {
      await apiPost(
        `/compliance/documents/${renewing.id}/renew`,
        accessToken,
        { newExpiresAt },
        companyId,
      );
      setRenewing(null);
      reloadDocs();
      reloadTasks();
      reloadExpiring();
      reloadAlerts();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Renew failed");
    } finally {
      setBusy(false);
    }
  }

  async function runAlertScan() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      const res = await apiPost<{ scanned: number; alertsCreated: number }>(
        "/compliance/alerts/scan",
        accessToken,
        {},
        companyId,
      );
      alert(
        locale === "ar"
          ? `تم الفحص: ${res.scanned} مستند، تنبيهات جديدة: ${res.alertsCreated}`
          : `Scanned ${res.scanned} documents, created ${res.alertsCreated} new alerts`,
      );
      reloadAlerts();
      reloadDocs();
      reloadExpiring();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  const calItems: CalItem[] = [];
  for (const d of docs ?? []) {
    if (!d.expiresAt) continue;
    calItems.push({
      id: `doc-${d.id}`,
      label: d.docType,
      date: d.expiresAt.slice(0, 10),
      kind: "doc",
      urgency: urgencyFor(d.expiresAt),
    });
  }
  for (const t of tasks ?? []) {
    if (!t.dueDate) continue;
    calItems.push({
      id: `task-${t.id}`,
      label: t.title,
      date: t.dueDate.slice(0, 10),
      kind: "task",
      urgency: urgencyFor(t.dueDate),
    });
  }

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = new Date(year, month, 1).getDay();
  const monthLabel = monthCursor.toLocaleString(locale === "ar" ? "ar" : "en", {
    month: "long",
    year: "numeric",
  });

  const cells: Array<{ day: number | null; dateKey: string | null }> = [];
  for (let i = 0; i < startWeekday; i++) cells.push({ day: null, dateKey: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, dateKey: key });
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={locale === "ar" ? "الامتثال" : "Compliance"}
        description={
          locale === "ar"
            ? "تتبع انتهاء صلاحية المستندات والتنبيهات ومهام التجديد."
            : "Document expiry tracking, alerts, and renewal tasks."
        }
        actions={
          canWrite ? (
            <button
              type="button"
              disabled={busy}
              className="dash-primary-btn h-10 px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              onClick={runAlertScan}
            >
              {locale === "ar" ? "فحص التنبيهات" : "Scan expiry alerts"}
            </button>
          ) : null
        }
      />
      {error ? <div className="hr-card p-4 text-[13px] text-[#D21F1F]">{error}</div> : null}

      <div className="rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-900">
        Government sync: Manual Tracking (Qiwa / GOSI / Muqeem not connected)
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="hr-card p-4">
          <p className="label-caps">
            {locale === "ar" ? "تنتهي خلال 90 يوماً" : "Expiring ≤90 days"}
          </p>
          <p className="mt-2 text-[22px] font-semibold tracking-[-0.02em]">
            {expiring?.length ?? "—"}
          </p>
        </div>
        <div className="hr-card p-4">
          <p className="label-caps">
            {locale === "ar" ? "تنبيهات مرسلة" : "Alerts sent"}
          </p>
          <p className="mt-2 text-[22px] font-semibold">{alerts?.length ?? "—"}</p>
        </div>
        <div className="hr-card p-4">
          <p className="label-caps">
            {locale === "ar" ? "مهام مفتوحة" : "Open tasks"}
          </p>
          <p className="mt-2 text-[22px] font-semibold">
            {(tasks ?? []).filter((t) => t.status === "OPEN").length}
          </p>
        </div>
        <div className="hr-card p-4">
          <p className="label-caps">
            {locale === "ar" ? "انتهاء بيانات الموظفين" : "People expiry queue"}
          </p>
          <p className="mt-2 text-[22px] font-semibold">{peopleExpiry?.count ?? "—"}</p>
        </div>
      </div>

      <div className="mb-6">
        <EntityDataTable
          title={
            locale === "ar"
              ? "قائمة انتهاء الهوية/الإقامة/العقود"
              : "People compliance queue (Iqama / passport / contracts / docs)"
          }
          rows={peopleExpiry?.items ?? []}
          rowKey={(r) => `${r.employeeId}-${r.kind}-${r.expiresAt}`}
          emptyTitle="No upcoming people expiries"
          columns={[
            {
              key: "emp",
              header: "Employee",
              render: (r) => `${r.employeeNumber} — ${r.name}`,
            },
            { key: "kind", header: "Kind", render: (r) => r.kind },
            {
              key: "exp",
              header: "Expires",
              render: (r) => r.expiresAt.slice(0, 10),
            },
            {
              key: "st",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
          ]}
        />
        <button
          type="button"
          className="dash-chip mt-2"
          onClick={() => {
            reloadPeople();
            reloadExpiring();
            reloadDocs();
          }}
        >
          Refresh queues
        </button>
      </div>

      <div className="hr-card mb-6 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[#071D27]">
            {locale === "ar" ? "تقويم الامتثال" : "Compliance calendar"}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="dash-chip !px-2.5 !py-1 text-[11px]"
              onClick={() => setMonthCursor(new Date(year, month - 1, 1))}
            >
              ‹
            </button>
            <span className="min-w-[140px] text-center text-[12px] font-medium">{monthLabel}</span>
            <button
              type="button"
              className="dash-chip !px-2.5 !py-1 text-[11px]"
              onClick={() => setMonthCursor(new Date(year, month + 1, 1))}
            >
              ›
            </button>
          </div>
        </div>
        <div className="mb-2 flex flex-wrap gap-3 text-[10px] uppercase tracking-wide text-[var(--text-taupe)]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" /> Overdue
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> ≤30 days
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--semantic-success-bg)]" /> Later
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((c, i) => {
            const dayItems = c.dateKey
              ? calItems.filter((it) => it.date === c.dateKey)
              : [];
            return (
              <div
                key={i}
                className={`min-h-[72px] rounded-md border border-[#071D27]/6 p-1 ${
                  c.day ? "bg-white" : "bg-[var(--surface-mist)]/60"
                }`}
              >
                {c.day ? (
                  <p className="mb-1 text-[11px] font-medium text-[var(--text-taupe)]">{c.day}</p>
                ) : null}
                <div className="space-y-0.5">
                  {dayItems.slice(0, 3).map((it) => (
                    <div
                      key={it.id}
                      title={it.label}
                      className={`truncate rounded border px-1 py-0.5 text-[9px] leading-tight ${urgencyClass[it.urgency]}`}
                    >
                      {it.kind === "doc" ? "Doc · " : "Task · "}
                      {it.label}
                    </div>
                  ))}
                  {dayItems.length > 3 ? (
                    <p className="text-[9px] text-[var(--text-muted)]">+{dayItems.length - 3}</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mb-6">
        <EntityDataTable
          title={locale === "ar" ? "تنبيهات انتهاء الصلاحية" : "Expiry alerts"}
          rows={alerts ?? []}
          rowKey={(r) => r.id}
          emptyTitle={
            locale === "ar"
              ? "لا تنبيهات بعد — استخدم فحص التنبيهات"
              : "No alerts yet — run Scan expiry alerts"
          }
          columns={[
            {
              key: "title",
              header: locale === "ar" ? "التنبيه" : "Alert",
              render: (r) => r.title,
            },
            {
              key: "who",
              header: locale === "ar" ? "الموظف" : "Employee",
              render: (r) =>
                r.document.employee
                  ? `${r.document.employee.employeeNumber} · ${r.document.employee.firstNameEn}`
                  : "—",
            },
            {
              key: "thr",
              header: locale === "ar" ? "العتبة" : "Threshold",
              render: (r) =>
                r.thresholdDays < 0 ? "OVERDUE" : `${r.thresholdDays}d`,
            },
            {
              key: "sent",
              header: locale === "ar" ? "أُرسل" : "Sent",
              render: (r) =>
                new Date(r.sentAt).toLocaleString(
                  locale === "ar" ? "ar-SA" : "en-SA",
                ),
            },
          ]}
        />
      </div>

      <EntityDataTable
        title="Documents"
        loading={loading}
        rows={docs ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No compliance documents"
        onRowClick={(r) => setViewingDoc(r)}
        columns={[
          {
            key: "emp",
            header: "Employee",
            render: (r) =>
              r.employee
                ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                : "—",
          },
          { key: "type", header: "Type", render: (r) => r.docType },
          { key: "no", header: "Number", render: (r) => r.documentNo ?? "—" },
          {
            key: "exp",
            header: "Expires",
            render: (r) => (r.expiresAt ? r.expiresAt.slice(0, 10) : "—"),
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <RowActions onView={() => setViewingDoc(r)} />
                <button
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11px]"
                  onClick={() => openRenew(r)}
                >
                  Renew
                </button>
              </div>
            ),
          },
        ]}
      />

      <div className="mt-6">
        <EntityDataTable
          title="Expiry tasks"
          rows={tasks ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No open tasks"
          onRowClick={(r) => setViewingTask(r)}
          columns={[
            { key: "title", header: "Task", render: (r) => r.title },
            { key: "due", header: "Due", render: (r) => r.dueDate?.slice(0, 10) ?? "—" },
            { key: "assignee", header: "Assignee", render: (r) => r.assignee ?? "—" },
            { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
            {
              key: "act",
              header: "Actions",
              render: (r) => (
                <div className="flex flex-wrap items-center gap-1.5">
                  <RowActions onView={() => setViewingTask(r)} />
                  {r.status === "OPEN" ? (
                    <button
                      type="button"
                      className="dash-chip !px-2.5 !py-1 text-[11px]"
                      onClick={() => closeTask(r.id)}
                    >
                      Mark renewed
                    </button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </div>

      <ViewDetailsModal
        open={Boolean(viewingDoc)}
        title={viewingDoc?.docType ?? ""}
        subtitle={
          viewingDoc?.employee
            ? `${viewingDoc.employee.employeeNumber} · ${viewingDoc.employee.firstNameEn} ${viewingDoc.employee.lastNameEn}`
            : undefined
        }
        fields={[
          { label: "Number", value: viewingDoc?.documentNo ?? "—" },
          {
            label: "Expires",
            value: viewingDoc?.expiresAt ? viewingDoc.expiresAt.slice(0, 10) : "—",
          },
          {
            label: "Status",
            value: viewingDoc ? <StatusBadge status={viewingDoc.status} /> : "—",
          },
        ]}
        onClose={() => setViewingDoc(null)}
      />

      <ViewDetailsModal
        open={Boolean(viewingTask)}
        title={viewingTask?.title ?? ""}
        fields={[
          { label: "Due", value: viewingTask?.dueDate?.slice(0, 10) ?? "—" },
          { label: "Assignee", value: viewingTask?.assignee ?? "—" },
          {
            label: "Status",
            value: viewingTask ? <StatusBadge status={viewingTask.status} /> : "—",
          },
        ]}
        onClose={() => setViewingTask(null)}
      />

      <EntityModal
        open={Boolean(renewing)}
        mode="edit"
        title={renewing ? `Renew · ${renewing.docType}` : "Renew"}
        saveLabel="Renew"
        busy={busy}
        onClose={() => setRenewing(null)}
        onSave={submitRenew}
      >
        <p className="text-[12px] text-[var(--text-taupe)]">
          Enter the new expiry date for this compliance document.
        </p>
        <input
          type="date"
          className={fieldClass}
          value={newExpiresAt}
          onChange={(e) => setNewExpiresAt(e.target.value)}
        />
      </EntityModal>
    </div>
  );
}
