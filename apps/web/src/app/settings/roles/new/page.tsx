"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { ImageUploadField } from "@/components/media/ImageUploadField";
import { apiGet, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Permission = { id: string; code: string; module: string; description?: string | null };
type Department = { id: string; code: string; nameEn: string; nameAr: string };

const JOB_LEVELS = [
  { value: "CEO", label: "CEO / Executive" },
  { value: "HR_HEAD", label: "HR Head / CHRO" },
  { value: "DEPARTMENT_HEAD", label: "Department Head" },
  { value: "LINE_MANAGER", label: "Line / Head Manager" },
  { value: "HR_OFFICER", label: "HR Officer" },
  { value: "EMPLOYEE", label: "Employee" },
  { value: "CUSTOM", label: "Custom" },
];

const inputClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

export default function NewAccessRolePage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: "",
    nameEn: "",
    nameAr: "",
    description: "",
    jobLevel: "DEPARTMENT_HEAD",
    imageUrl: "",
    departmentId: "",
  });

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    Promise.all([
      apiGet<Permission[]>("/settings/permissions", accessToken, activeCompany.id),
      apiGet<Department[]>("/settings/departments", accessToken, activeCompany.id),
    ])
      .then(([perms, depts]) => {
        setPermissions(perms);
        setDepartments(depts);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, [accessToken, activeCompany]);

  const byModule = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions) {
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [permissions]);

  function toggleModule(module: string, codes: string[]) {
    setSelected((prev) => {
      const next = new Set(prev);
      const allOn = codes.every((c) => next.has(c));
      if (allOn) codes.forEach((c) => next.delete(c));
      else codes.forEach((c) => next.add(c));
      return next;
    });
  }

  function toggleCode(code: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany) return;
    setSaving(true);
    setError(null);
    try {
      const role = await apiPost<{ id: string }>(
        "/settings/roles",
        accessToken,
        {
          ...form,
          departmentId: form.departmentId || undefined,
          imageUrl: form.imageUrl || undefined,
          permissionCodes: Array.from(selected),
        },
        activeCompany.id,
      );
      router.push(`/settings/roles/${role.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create role");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "دور وصول جديد" : "New access role"}
        description="Define title level, department scope, module access, and optional role image."
        actions={
          <Link href="/settings?tab=roles" className="dash-chip">
            Back
          </Link>
        }
      />

      <form onSubmit={onSubmit} className="page-stack">
        {error ? <div className="hr-card p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}

        <section className="hr-card space-y-3 p-5">
          <h3 className="text-[14px] font-semibold">Role profile</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className={inputClass}
              required
              placeholder="Code * (e.g. CEO)"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <select
              className={inputClass}
              value={form.jobLevel}
              onChange={(e) => setForm({ ...form, jobLevel: e.target.value })}
            >
              {JOB_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
            <input
              className={inputClass}
              required
              placeholder="Name EN *"
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
            <input
              className={inputClass}
              placeholder="Name AR"
              value={form.nameAr}
              onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            />
            <select
              className={`${inputClass} md:col-span-2`}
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
                label="Role image"
                value={form.imageUrl}
                onChange={(url) => setForm({ ...form, imageUrl: url })}
              />
            </div>
            <textarea
              className={`${inputClass} h-20 py-2 md:col-span-2`}
              placeholder="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </section>

        <section className="hr-card space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[14px] font-semibold">Module access</h3>
            <p className="text-[12px] text-[var(--text-taupe)]">{selected.size} permissions selected</p>
          </div>
          <p className="text-[12px] text-[var(--text-taupe)]">
            Choose which modules this role can see and at what permission level.
          </p>
          <div className="page-stack">
            {byModule.map(([module, perms]) => {
              const codes = perms.map((p) => p.code);
              const allOn = codes.every((c) => selected.has(c));
              const someOn = codes.some((c) => selected.has(c));
              return (
                <div key={module} className="rounded-xl border border-[#071D27]/08 p-3">
                  <label className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-semibold capitalize text-[#071D27]">
                      {module.replace(/_/g, " ")}
                    </span>
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() => toggleModule(module, codes)}
                    >
                      {allOn ? "Clear module" : someOn ? "Select all" : "Enable module"}
                    </button>
                  </label>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {perms.map((p) => (
                      <label
                        key={p.code}
                        className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-[12px] hover:bg-[#071D27]/[0.03]"
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={selected.has(p.code)}
                          onChange={() => toggleCode(p.code)}
                        />
                        <span>
                          <span className="font-medium text-[#071D27]">{p.code}</span>
                          {p.description ? (
                            <span className="mt-0.5 block text-[var(--text-taupe)]">{p.description}</span>
                          ) : null}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end gap-2 pb-8">
          <Link href="/settings?tab=roles" className="dash-chip">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-60"
          >
            {saving ? "Saving…" : "Create role"}
          </button>
        </div>
      </form>
    </div>
  );
}
