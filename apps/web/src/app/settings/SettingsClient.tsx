"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Cable,
  ClipboardList,
  FormInput,
  Shield,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Integrations = {
  openai: string;
  whatsapp: string;
  s3: string;
  esign: string;
  government: Record<string, string>;
};

type Role = {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  jobLevel?: string | null;
  imageUrl?: string | null;
  isSystem: boolean;
  department?: { nameEn: string; nameAr: string } | null;
  permissions: Array<{ permission: { code: string; module: string } }>;
  _count?: { memberships: number };
};

type AccessMember = {
  id: string;
  status: string;
  assignedAt: string;
  revokedAt?: string | null;
  accessNotes?: string | null;
  user: {
    id: string;
    email: string;
    fullNameEn: string;
    fullNameAr?: string | null;
    lastLoginAt?: string | null;
    isActive: boolean;
  };
  role: {
    id: string;
    code: string;
    nameEn: string;
    jobLevel?: string | null;
    imageUrl?: string | null;
  };
};

type AuditPayload = {
  events: Array<{
    id: string;
    action: string;
    entityType?: string | null;
    entityId?: string | null;
    summary: string;
    createdAt: string;
    user?: { email: string; fullNameEn: string } | null;
  }>;
  accessAssignments: Array<{
    id: string;
    action: string;
    startedAt: string;
    endedAt?: string | null;
    notes?: string | null;
    user?: { email: string; fullNameEn: string } | null;
    assignedBy?: { email: string; fullNameEn: string } | null;
    role: { code: string; nameEn: string; jobLevel?: string | null };
  }>;
};

type FieldCustomization = {
  id: string;
  module: string;
  fieldKey: string;
  labelEn: string;
  labelAr?: string | null;
  options: string[];
  isActive: boolean;
};

const TABS = [
  { id: "integrations", labelEn: "Integrations", labelAr: "التكاملات" },
  { id: "roles", labelEn: "Access roles", labelAr: "أدوار الوصول" },
  { id: "people", labelEn: "People access", labelAr: "صلاحيات الأشخاص" },
  { id: "fields", labelEn: "Field customization", labelAr: "تخصيص الحقول" },
  { id: "audit", labelEn: "Audit log", labelAr: "سجل التدقيق" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const SETTINGS_ICONS: Record<TabId, ReactNode> = {
  integrations: <Cable size={15} strokeWidth={1.7} />,
  roles: <Shield size={15} strokeWidth={1.7} />,
  people: <Users size={15} strokeWidth={1.7} />,
  fields: <FormInput size={15} strokeWidth={1.7} />,
  audit: <ClipboardList size={15} strokeWidth={1.7} />,
};

export function SettingsClient() {
  const locale = useLocaleStore((s) => s.locale);
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tabParam = search.get("tab") as TabId | null;
  const [tab, setTabState] = useState<TabId>(tabParam && TABS.some((t) => t.id === tabParam) ? tabParam : "roles");
  const { accessToken, activeCompany } = useAuthStore();

  function setTab(id: TabId) {
    setTabState(id);
    const sp = new URLSearchParams(search.toString());
    if (id === "roles") sp.delete("tab");
    else sp.set("tab", id);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const [integrations, setIntegrations] = useState<Integrations | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [members, setMembers] = useState<AccessMember[]>([]);
  const [fields, setFields] = useState<FieldCustomization[]>([]);
  const [fieldForm, setFieldForm] = useState({
    module: "requests",
    fieldKey: "",
    labelEn: "",
    labelAr: "",
    optionsText: "",
  });
  const [fieldBusy, setFieldBusy] = useState(false);
  const [audit, setAudit] = useState<AuditPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (tabParam && TABS.some((t) => t.id === tabParam)) setTabState(tabParam);
  }, [tabParam]);

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    setLoading(true);
    setError(null);
    const load = async () => {
      try {
        if (tab === "integrations") {
          setIntegrations(
            await apiGet<Integrations>("/settings/integrations", accessToken, activeCompany.id),
          );
        } else if (tab === "roles") {
          setRoles(await apiGet<Role[]>("/settings/roles", accessToken, activeCompany.id));
        } else if (tab === "people") {
          setMembers(
            await apiGet<AccessMember[]>("/settings/access-members", accessToken, activeCompany.id),
          );
        } else if (tab === "fields") {
          setFields(
            await apiGet<FieldCustomization[]>(
              "/settings/field-customizations",
              accessToken,
              activeCompany.id,
            ),
          );
        } else if (tab === "audit") {
          setAudit(await apiGet<AuditPayload>("/settings/audit", accessToken, activeCompany.id));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [accessToken, activeCompany, tab]);

  const integrationRows = useMemo(
    () =>
      integrations
        ? [
            { key: "openai", label: "OpenAI / AI", status: integrations.openai },
            { key: "s3", label: "Object storage", status: integrations.s3 },
            { key: "esign", label: "E-sign", status: integrations.esign },
            ...Object.entries(integrations.government ?? {}).map(([k, v]) => ({
              key: k,
              label: `Gov · ${k.toUpperCase()}`,
              status: v,
            })),
          ]
        : [],
    [integrations],
  );

  async function revoke(membershipId: string) {
    if (!accessToken || !activeCompany) return;
    await apiPost(
      `/settings/access-members/${membershipId}/revoke`,
      accessToken,
      { notes: "Revoked from Settings → People access" },
      activeCompany.id,
    );
    setMembers(
      await apiGet<AccessMember[]>("/settings/access-members", accessToken, activeCompany.id),
    );
  }

  async function reloadFields() {
    if (!accessToken || !activeCompany) return;
    setFields(
      await apiGet<FieldCustomization[]>(
        "/settings/field-customizations",
        accessToken,
        activeCompany.id,
      ),
    );
  }

  async function saveField() {
    if (!accessToken || !activeCompany) return;
    if (!fieldForm.fieldKey.trim() || !fieldForm.labelEn.trim()) {
      alert(locale === "ar" ? "مفتاح الحقل والتسمية مطلوبان" : "Field key and label are required");
      return;
    }
    setFieldBusy(true);
    try {
      await apiPost(
        "/settings/field-customizations",
        accessToken,
        {
          module: fieldForm.module,
          fieldKey: fieldForm.fieldKey.trim(),
          labelEn: fieldForm.labelEn.trim(),
          labelAr: fieldForm.labelAr.trim() || null,
          options: fieldForm.optionsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        activeCompany.id,
      );
      setFieldForm({
        module: "requests",
        fieldKey: "",
        labelEn: "",
        labelAr: "",
        optionsText: "",
      });
      await reloadFields();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setFieldBusy(false);
    }
  }

  async function updateFieldOptions(row: FieldCustomization, optionsText: string) {
    if (!accessToken || !activeCompany) return;
    setFieldBusy(true);
    try {
      await apiPatch(
        `/settings/field-customizations/${row.id}`,
        accessToken,
        {
          options: optionsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        activeCompany.id,
      );
      await reloadFields();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Update failed");
    } finally {
      setFieldBusy(false);
    }
  }

  async function removeField(id: string) {
    if (!accessToken || !activeCompany) return;
    if (!confirm(locale === "ar" ? "حذف هذا الحقل؟" : "Delete this field customization?")) return;
    setFieldBusy(true);
    try {
      await apiDelete(`/settings/field-customizations/${id}`, accessToken, activeCompany.id);
      await reloadFields();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setFieldBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={locale === "ar" ? "الإعدادات" : "Settings"}
        description={
          locale === "ar"
            ? "أدوار الوصول والصلاحيات وتخصيص الحقول ومسارات الاعتماد وسجل التدقيق والتكاملات."
            : "Access roles, field/label customization, approval workflows, people assignments, and audit trail."
        }
        links={[
          {
            label: locale === "ar" ? "مسارات الاعتماد" : "Workflows",
            href: "/workflows",
          },
        ]}
        primaryAction={
          tab === "roles"
            ? {
                label: locale === "ar" ? "دور وصول جديد" : "New Access Role",
                href: "/settings/roles/new",
              }
            : undefined
        }
      />

      <div className="mb-4 hr-card p-4 text-[12px] text-[#071D27]/75">
        {locale === "ar"
          ? "مسارات الاعتماد (Workflows) تقع تحت الإعدادات: تحدد خطوات الموافقة على الطلبات. حقل «الأنواع / Types» في تخصيص الحقول يتيح تخصيص خيارات القوائم المنسدلة (مثل نوع الطلب أو فئة الأصل) دون تعديل الكود."
          : "Workflows now live under Settings: they define approval steps for requests. The Types / field-customization options let admins configure dropdown choices (request type, asset category, etc.) without code changes."}
      </div>

      <FolderTabs
        layoutGroup="settings"
        value={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={TABS.map((t) => ({
          id: t.id,
          label: locale === "ar" ? t.labelAr : t.labelEn,
          icon: SETTINGS_ICONS[t.id],
        }))}
      >
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      {loading ? <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">Loading…</div> : null}

      {!loading && tab === "integrations" ? (
        <EntityDataTable
          title="Integrations"
          rows={integrationRows}
          rowKey={(r) => r.key}
          emptyTitle="No integrations"
          columns={[
            { key: "label", header: "Service", render: (r) => r.label },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
          ]}
        />
      ) : null}

      {!loading && tab === "roles" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((role) => {
            const modules = Array.from(
              new Set(role.permissions.map((p) => p.permission.module)),
            );
            return (
              <Link
                key={role.id}
                href={`/settings/roles/${role.id}`}
                className="hr-card block p-5 transition hover:shadow-[0_8px_24px_rgba(7,29,39,0.06)]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#071D27]/08 bg-[#F4F7F6]">
                    {role.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={role.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                        {role.code.slice(0, 3)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-start">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      {role.jobLevel ?? "CUSTOM"}
                      {role.isSystem ? " · SYSTEM" : ""}
                    </p>
                    <h3 className="mt-1 text-[15px] font-semibold text-[#071D27]">
                      {locale === "ar" ? role.nameAr ?? role.nameEn : role.nameEn}
                    </h3>
                    <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
                      {role.code}
                      {role.department
                        ? ` · ${locale === "ar" ? role.department.nameAr : role.department.nameEn}`
                        : ""}
                    </p>
                    <p className="mt-3 text-[12px] text-[var(--text-taupe)]">
                      {role.permissions.length} permissions · {modules.length} modules ·{" "}
                      {role._count?.memberships ?? 0} people
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
          {!roles.length ? (
            <div className="hr-card col-span-full p-6 text-[13px] text-[var(--text-muted)]">
              No access roles yet. Create CEO, HR Head, or department manager roles.
            </div>
          ) : null}
        </div>
      ) : null}

      {!loading && tab === "people" ? (
        <EntityDataTable
          title="People with company access"
          rows={members}
          rowKey={(r) => r.id}
          emptyTitle="No access assignments"
          columns={[
            {
              key: "person",
              header: "Person",
              render: (r) => (
                <div className="text-start">
                  <p className="font-medium">{r.user.fullNameEn}</p>
                  <p className="text-[11px] text-[var(--text-taupe)]">{r.user.email}</p>
                </div>
              ),
            },
            {
              key: "role",
              header: "Role",
              render: (r) => (
                <Link href={`/settings/roles/${r.role.id}`} className="link-theme">
                  {r.role.nameEn} ({r.role.code})
                </Link>
              ),
            },
            {
              key: "since",
              header: "Access since",
              render: (r) => new Date(r.assignedAt).toLocaleString(),
            },
            {
              key: "ended",
              header: "Access ended",
              render: (r) => (r.revokedAt ? new Date(r.revokedAt).toLocaleString() : "—"),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "act",
              header: "",
              render: (r) =>
                r.status === "ACTIVE" ? (
                  <button type="button" className="dash-chip text-[var(--semantic-danger-fg)]" onClick={() => revoke(r.id)}>
                    Revoke
                  </button>
                ) : null,
            },
          ]}
        />
      ) : null}

      {!loading && tab === "fields" ? (
        <div className="page-stack">
          <div className="hr-card space-y-3 p-5">
            <h3 className="text-[15px] font-semibold text-[#071D27]">
              {locale === "ar" ? "إضافة حقل / خيارات" : "Add field / options"}
            </h3>
            <p className="text-[12px] text-[#071D27]/60">
              {locale === "ar"
                ? "حقل «الأنواع» هنا يخصص خيارات القوائم المنسدلة ديناميكياً (فئات الأصول، أنواع الإجازات، أولوية الطلبات، وغيرها) دون تغيير الكود."
                : "“Types” here means configurable dropdown option lists (asset categories, leave types, request priority, and more) — edit labels and choices without changing code."}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <select
                className="ios-field"
                value={fieldForm.module}
                onChange={(e) => setFieldForm({ ...fieldForm, module: e.target.value })}
              >
                <option value="requests">Requests</option>
                <option value="leave">Leave</option>
                <option value="assets">Assets</option>
                <option value="general">General</option>
              </select>
              <input
                className="ios-field"
                placeholder={locale === "ar" ? "مفتاح الحقل (مثل category)" : "Field key (e.g. category)"}
                value={fieldForm.fieldKey}
                onChange={(e) => setFieldForm({ ...fieldForm, fieldKey: e.target.value })}
              />
              <input
                className="ios-field"
                placeholder={locale === "ar" ? "التسمية بالإنجليزية" : "Label (EN)"}
                value={fieldForm.labelEn}
                onChange={(e) => setFieldForm({ ...fieldForm, labelEn: e.target.value })}
              />
              <input
                className="ios-field"
                placeholder={locale === "ar" ? "التسمية بالعربية" : "Label (AR)"}
                value={fieldForm.labelAr}
                onChange={(e) => setFieldForm({ ...fieldForm, labelAr: e.target.value })}
              />
              <textarea
                className="ios-field md:col-span-2"
                rows={4}
                placeholder={
                  locale === "ar"
                    ? "الخيارات (سطر لكل خيار)"
                    : "Options (one per line)"
                }
                value={fieldForm.optionsText}
                onChange={(e) => setFieldForm({ ...fieldForm, optionsText: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              disabled={fieldBusy}
              onClick={saveField}
            >
              {locale === "ar" ? "حفظ" : "Save field"}
            </button>
          </div>

          <div className="space-y-3">
            {fields.map((row) => (
              <div key={row.id} className="hr-card space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      {row.module} · {row.fieldKey}
                    </p>
                    <h4 className="mt-1 text-[15px] font-semibold text-[#071D27]">
                      {locale === "ar" ? row.labelAr || row.labelEn : row.labelEn}
                    </h4>
                  </div>
                  <button
                    type="button"
                    className="dash-chip text-[var(--semantic-danger-fg)]"
                    disabled={fieldBusy}
                    onClick={() => removeField(row.id)}
                  >
                    {locale === "ar" ? "حذف" : "Delete"}
                  </button>
                </div>
                <textarea
                  className="ios-field"
                  rows={3}
                  defaultValue={row.options.join("\n")}
                  onBlur={(e) => {
                    const next = e.target.value;
                    const prev = row.options.join("\n");
                    if (next !== prev) updateFieldOptions(row, next);
                  }}
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  {locale === "ar"
                    ? "عدّل الخيارات ثم انقر خارج الحقل للحفظ."
                    : "Edit options, then click outside the box to save."}
                </p>
              </div>
            ))}
            {!fields.length ? (
              <div className="hr-card p-6 text-[13px] text-[var(--text-muted)]">
                {locale === "ar" ? "لا توجد تخصيصات بعد." : "No field customizations yet."}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {!loading && tab === "audit" ? (
        <div className="page-stack">
          <EntityDataTable
            title="Access assignment history"
            rows={audit?.accessAssignments ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No access assignment logs"
            columns={[
              {
                key: "who",
                header: "Person",
                render: (r) => r.user?.fullNameEn ?? r.user?.email ?? "—",
              },
              {
                key: "role",
                header: "Role",
                render: (r) => `${r.role.nameEn} (${r.role.code})`,
              },
              {
                key: "action",
                header: "Action",
                render: (r) => <StatusBadge status={r.action} />,
              },
              {
                key: "start",
                header: "Started",
                render: (r) => new Date(r.startedAt).toLocaleString(),
              },
              {
                key: "end",
                header: "Ended",
                render: (r) => (r.endedAt ? new Date(r.endedAt).toLocaleString() : "Active"),
              },
              {
                key: "by",
                header: "By",
                render: (r) => r.assignedBy?.fullNameEn ?? "—",
              },
            ]}
          />

          <EntityDataTable
            title="System activity audit"
            rows={audit?.events ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No audit events"
            columns={[
              {
                key: "when",
                header: "When",
                render: (r) => new Date(r.createdAt).toLocaleString(),
              },
              {
                key: "who",
                header: "Actor",
                render: (r) => r.user?.fullNameEn ?? r.user?.email ?? "System",
              },
              {
                key: "action",
                header: "Action",
                render: (r) => <StatusBadge status={r.action} />,
              },
              {
                key: "entity",
                header: "Entity",
                render: (r) => r.entityType ?? "—",
              },
              {
                key: "summary",
                header: "Details",
                render: (r) => r.summary,
              },
            ]}
          />
        </div>
      ) : null}
      </FolderTabs>
    </div>
  );
}
