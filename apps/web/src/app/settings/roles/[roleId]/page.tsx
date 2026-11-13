"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ImageUploadField } from "@/components/media/ImageUploadField";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Permission = { id: string; code: string; module: string; description?: string | null };
type Department = { id: string; code: string; nameEn: string; nameAr: string };
type Member = {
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
  };
};
type RoleDetail = {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  description?: string | null;
  jobLevel?: string | null;
  imageUrl?: string | null;
  departmentId?: string | null;
  isSystem: boolean;
  permissions: Array<{ permission: Permission }>;
  memberships: Member[];
  department?: { id: string; nameEn: string; nameAr: string } | null;
};
type AccessMember = {
  id: string;
  status: string;
  user: { id: string; email: string; fullNameEn: string };
  role: { id: string; code: string };
};

const inputClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

const JOB_LEVELS = [
  "CEO",
  "HR_HEAD",
  "DEPARTMENT_HEAD",
  "LINE_MANAGER",
  "HR_OFFICER",
  "EMPLOYEE",
  "CUSTOM",
];

export default function RoleDetailPage() {
  const params = useParams<{ roleId: string }>();
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [role, setRole] = useState<RoleDetail | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [members, setMembers] = useState<AccessMember[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [assignUserId, setAssignUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    nameEn: "",
    nameAr: "",
    description: "",
    jobLevel: "CUSTOM",
    imageUrl: "",
    departmentId: "",
  });

  function reload() {
    if (!accessToken || !activeCompany || !params.roleId) return;
    Promise.all([
      apiGet<RoleDetail>(`/settings/roles/${params.roleId}`, accessToken, activeCompany.id),
      apiGet<Permission[]>("/settings/permissions", accessToken, activeCompany.id),
      apiGet<Department[]>("/settings/departments", accessToken, activeCompany.id),
      apiGet<AccessMember[]>("/settings/access-members", accessToken, activeCompany.id),
    ])
      .then(([r, perms, depts, access]) => {
        setRole(r);
        setPermissions(perms);
        setDepartments(depts);
        setMembers(access);
        setForm({
          nameEn: r.nameEn,
          nameAr: r.nameAr ?? "",
          description: r.description ?? "",
          jobLevel: r.jobLevel ?? "CUSTOM",
          imageUrl: r.imageUrl ?? "",
          departmentId: r.departmentId ?? "",
        });
        setSelected(new Set(r.permissions.map((p) => p.permission.code)));
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"));
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, activeCompany?.id, params.roleId]);

  const byModule = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions) {
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [permissions]);

  const assignableUsers = useMemo(() => {
    const onRole = new Set(role?.memberships.map((m) => m.user.id) ?? []);
    return members.filter((m) => !onRole.has(m.user.id) || m.role.id !== role?.id);
  }, [members, role]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany || !params.roleId) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await apiPatch<RoleDetail>(
        `/settings/roles/${params.roleId}`,
        accessToken,
        {
          ...form,
          departmentId: form.departmentId || null,
          permissionCodes: Array.from(selected),
        },
        activeCompany.id,
      );
      setRole(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function assign() {
    if (!accessToken || !activeCompany || !assignUserId || !role) return;
    try {
      await apiPost(
        "/settings/access-members/assign",
        accessToken,
        { userId: assignUserId, roleId: role.id },
        activeCompany.id,
      );
      setAssignUserId("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assign failed");
    }
  }

  async function remove() {
    if (!accessToken || !activeCompany || !role || role.isSystem) return;
    setDeleting(true);
    try {
      await apiDelete(`/settings/roles/${role.id}`, accessToken, activeCompany.id);
      setConfirmDelete(false);
      router.push("/settings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      setDeleting(false);
    }
  }

  if (!role && !error) {
    return <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">Loading role…</div>;
  }

  return (
    <div>
      <PageHeader
        title={role ? (locale === "ar" ? role.nameAr ?? role.nameEn : role.nameEn) : "Role"}
        description={role ? `${role.code} · ${role.jobLevel ?? "CUSTOM"}` : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {role && !role.isSystem ? (
              <button
                type="button"
                disabled={deleting}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)] hover:bg-red-100 disabled:opacity-50"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </button>
            ) : null}
            <Link href="/settings?tab=roles" className="dash-chip">
              Back to roles
            </Link>
          </div>
        }
      />

      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      {saved ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-success)]">Role saved.</div> : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete role?"
        message="This permanently removes the role. People assigned to it will need a new role."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />

      {role ? (
        <form onSubmit={onSave} className="page-stack">
          <section className="hr-card space-y-3 p-5">
            <div className="grid gap-3 md:grid-cols-2">
              <input
                className={inputClass}
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                placeholder="Name EN"
              />
              <input
                className={inputClass}
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                placeholder="Name AR"
              />
              <select
                className={inputClass}
                value={form.jobLevel}
                onChange={(e) => setForm({ ...form, jobLevel: e.target.value })}
              >
                {JOB_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <select
                className={inputClass}
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {locale === "ar" ? d.nameAr : d.nameEn}
                  </option>
                ))}
              </select>
              <div className="md:col-span-2">
                <ImageUploadField
                  purpose="ROLE_IMAGE"
                  ownerType="ROLE"
                  ownerId={params.roleId}
                  label="Role image"
                  value={form.imageUrl}
                  onChange={(url) => setForm({ ...form, imageUrl: url })}
                />
              </div>
              <textarea
                className={`${inputClass} h-20 py-2 md:col-span-2`}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Description"
              />
            </div>
          </section>

          <section className="hr-card space-y-4 p-5">
            <h3 className="text-[14px] font-semibold">Module access</h3>
            {byModule.map(([module, perms]) => (
              <div key={module} className="rounded-xl border border-[#071D27]/08 p-3">
                <p className="mb-2 text-[13px] font-semibold capitalize">{module.replace(/_/g, " ")}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {perms.map((p) => (
                    <label key={p.code} className="flex items-start gap-2 text-[12px]">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={selected.has(p.code)}
                        onChange={() => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (next.has(p.code)) next.delete(p.code);
                            else next.add(p.code);
                            return next;
                          });
                        }}
                      />
                      <span>
                        <span className="font-medium">{p.code}</span>
                        {p.description ? (
                          <span className="block text-[var(--text-taupe)]">{p.description}</span>
                        ) : null}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="hr-card space-y-3 p-5">
            <h3 className="text-[14px] font-semibold">People with this role</h3>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                className={inputClass}
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
              >
                <option value="">Assign existing user…</option>
                {assignableUsers.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.fullNameEn} ({m.user.email}) — currently {m.role.code}
                  </option>
                ))}
              </select>
              <button type="button" className="dash-chip" onClick={assign} disabled={!assignUserId}>
                Assign
              </button>
            </div>
            <div className="divide-y divide-[#071D27]/6">
              {role.memberships.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13px]">
                  <div>
                    <p className="font-medium">{m.user.fullNameEn}</p>
                    <p className="text-[12px] text-[var(--text-taupe)]">
                      {m.user.email} · since {new Date(m.assignedAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
              ))}
              {!role.memberships.length ? (
                <p className="py-4 text-[13px] text-[var(--text-muted)]">No one assigned yet.</p>
              ) : null}
            </div>
          </section>

          <div className="flex justify-end pb-8">
            <button
              type="submit"
              disabled={saving}
              className="dash-primary-btn h-10 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save role"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
