"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ImageUploadField } from "@/components/media/ImageUploadField";
import { apiGet, apiPatch } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type BrandAsset = {
  id?: string;
  kind: string;
  label: string;
  fileUrl: string;
};

type CompanyDetail = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  tradeNameEn?: string | null;
  tradeNameAr?: string | null;
  crNumber?: string | null;
  taxNumber?: string | null;
  nationalAddress?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  branches: Array<{
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    city?: string | null;
    isActive: boolean;
  }>;
  departments: Array<{
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    isActive: boolean;
  }>;
  brandAssets: Array<{
    id: string;
    kind: string;
    label?: string | null;
    fileUrl: string;
  }>;
};

const inputClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";
const areaClass =
  "ios-field w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 py-2.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

const DOC_KINDS = [
  { value: "LOGO", label: "Logo" },
  { value: "CR_CERTIFICATE", label: "CR certificate" },
  { value: "VAT_CERTIFICATE", label: "VAT / Tax certificate" },
  { value: "LETTERHEAD", label: "Letterhead" },
  { value: "STAMP", label: "Company stamp" },
  { value: "SIGNATURE", label: "Authorized signature" },
  { value: "LICENSE", label: "Municipal / activity license" },
  { value: "OTHER", label: "Other document" },
];

const IMAGE_ASSET_KINDS = new Set(["LOGO", "LETTERHEAD", "STAMP", "SIGNATURE"]);

function purposeForKind(
  kind: string,
): "LOGO" | "LETTERHEAD" | "STAMP" | "SIGNATURE" | "OTHER" {
  if (kind === "LOGO") return "LOGO";
  if (kind === "LETTERHEAD") return "LETTERHEAD";
  if (kind === "STAMP") return "STAMP";
  if (kind === "SIGNATURE") return "SIGNATURE";
  return "OTHER";
}

export default function CompanyDetailPage() {
  const params = useParams<{ companyId: string }>();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany, companies, setSession, user, permissions, refreshToken } =
    useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState("");
  const [branches, setBranches] = useState<CompanyDetail["branches"]>([]);
  const [departments, setDepartments] = useState<CompanyDetail["departments"]>([]);
  const [form, setForm] = useState({
    nameEn: "",
    nameAr: "",
    tradeNameEn: "",
    tradeNameAr: "",
    crNumber: "",
    taxNumber: "",
    nationalAddress: "",
    email: "",
    phone: "",
    website: "",
    logoUrl: "",
  });
  const [assets, setAssets] = useState<BrandAsset[]>([]);

  function update(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  useEffect(() => {
    if (!accessToken || !params.companyId) return;
    setLoading(true);
    apiGet<CompanyDetail>(`/companies/${params.companyId}`, accessToken, activeCompany?.id)
      .then((company) => {
        setCode(company.code);
        setBranches(company.branches ?? []);
        setDepartments(company.departments ?? []);
        setForm({
          nameEn: company.nameEn ?? "",
          nameAr: company.nameAr ?? "",
          tradeNameEn: company.tradeNameEn ?? "",
          tradeNameAr: company.tradeNameAr ?? "",
          crNumber: company.crNumber ?? "",
          taxNumber: company.taxNumber ?? "",
          nationalAddress: company.nationalAddress ?? "",
          email: company.email ?? "",
          phone: company.phone ?? "",
          website: company.website ?? "",
          logoUrl: company.logoUrl ?? "",
        });
        setAssets(
          (company.brandAssets ?? []).map((a) => ({
            id: a.id,
            kind: a.kind,
            label: a.label ?? "",
            fileUrl: a.fileUrl,
          })),
        );
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, [accessToken, activeCompany?.id, params.companyId]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!accessToken || !params.companyId) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await apiPatch<CompanyDetail>(
        `/companies/${params.companyId}`,
        accessToken,
        {
          ...form,
          brandAssets: assets
            .filter((a) => a.kind && a.fileUrl.trim())
            .map((a) => ({
              id: a.id,
              kind: a.kind,
              label: a.label || undefined,
              fileUrl: a.fileUrl.trim(),
            })),
        },
        activeCompany?.id,
      );
      setForm({
        nameEn: updated.nameEn ?? "",
        nameAr: updated.nameAr ?? "",
        tradeNameEn: updated.tradeNameEn ?? "",
        tradeNameAr: updated.tradeNameAr ?? "",
        crNumber: updated.crNumber ?? "",
        taxNumber: updated.taxNumber ?? "",
        nationalAddress: updated.nationalAddress ?? "",
        email: updated.email ?? "",
        phone: updated.phone ?? "",
        website: updated.website ?? "",
        logoUrl: updated.logoUrl ?? "",
      });
      setAssets(
        (updated.brandAssets ?? []).map((a) => ({
          id: a.id,
          kind: a.kind,
          label: a.label ?? "",
          fileUrl: a.fileUrl,
        })),
      );

      // Keep switcher / session in sync when editing this company
      if (user && accessToken && activeCompany) {
        setSession({
          accessToken,
          refreshToken: refreshToken ?? "",
          user,
          activeCompany:
            activeCompany.id === updated.id
              ? {
                  ...activeCompany,
                  nameEn: updated.nameEn,
                  nameAr: updated.nameAr,
                  logoUrl: updated.logoUrl ?? null,
                }
              : activeCompany,
          companies: companies.map((c) =>
            c.id === updated.id
              ? { ...c, nameEn: updated.nameEn, nameAr: updated.nameAr }
              : c,
          ),
          permissions,
        });
      }
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="hr-card p-6 text-[var(--text-muted)]">Loading company…</div>;
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? form.nameAr || code : form.nameEn || code}
        description={
          locale === "ar"
            ? "تعديل الشعار والبيانات القانونية والمستندات."
            : "Edit logo, legal profile, contact details, and company documents."
        }
        actions={
          <Link href="/companies" className="dash-chip">
            Back
          </Link>
        }
      />

      <form onSubmit={onSubmit} className="space-y-6">
        {error ? <div className="hr-card p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
        {saved ? (
          <div className="hr-card p-4 text-[13px] text-[var(--semantic-success)]">Company saved.</div>
        ) : null}

        <section className="hr-card space-y-4 p-5">
          <h3 className="text-[14px] font-semibold">Brand & logo</h3>
          <ImageUploadField
            purpose="LOGO"
            ownerType="COMPANY"
            ownerId={params.companyId}
            label={`Company logo · ${code}`}
            value={form.logoUrl}
            onChange={(url) => update("logoUrl", url)}
          />
        </section>

        <section className="hr-card space-y-3 p-5">
          <h3 className="text-[14px] font-semibold">Legal & trade names</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className={inputClass}
              required
              placeholder="Legal name EN *"
              value={form.nameEn}
              onChange={(e) => update("nameEn", e.target.value)}
            />
            <input
              className={inputClass}
              required
              placeholder="Legal name AR *"
              value={form.nameAr}
              onChange={(e) => update("nameAr", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Trade name EN"
              value={form.tradeNameEn}
              onChange={(e) => update("tradeNameEn", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Trade name AR"
              value={form.tradeNameAr}
              onChange={(e) => update("tradeNameAr", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="CR number"
              value={form.crNumber}
              onChange={(e) => update("crNumber", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="VAT / Tax number"
              value={form.taxNumber}
              onChange={(e) => update("taxNumber", e.target.value)}
            />
          </div>
          <textarea
            className={`${areaClass} min-h-[72px]`}
            placeholder="National address"
            value={form.nationalAddress}
            onChange={(e) => update("nationalAddress", e.target.value)}
          />
        </section>

        <section className="hr-card space-y-3 p-5">
          <h3 className="text-[14px] font-semibold">Contact</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className={inputClass}
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
            />
            <input
              className={`${inputClass} md:col-span-2`}
              placeholder="Website"
              value={form.website}
              onChange={(e) => update("website", e.target.value)}
            />
          </div>
        </section>

        <section className="hr-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">Company documents & brand assets</h3>
            <button
              type="button"
              className="dash-chip inline-flex items-center gap-1"
              onClick={() =>
                setAssets((prev) => [
                  ...prev,
                  { kind: "OTHER", label: "", fileUrl: "" },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add document
            </button>
          </div>
          <p className="text-[12px] text-[var(--text-taupe)]">
            Logos, letterhead, stamp, and signatures upload securely. Certificates
            and other docs can still use a share link.
          </p>
          {assets.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">No documents yet.</p>
          ) : (
            assets.map((asset, index) => (
              <div
                key={asset.id ?? `new-${index}`}
                className="grid gap-2 rounded-xl border border-[#071D27]/08 p-3 md:grid-cols-2"
              >
                <select
                  className={inputClass}
                  value={asset.kind}
                  onChange={(e) => {
                    const next = [...assets];
                    next[index] = { ...asset, kind: e.target.value, fileUrl: "" };
                    setAssets(next);
                  }}
                >
                  {DOC_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
                <input
                  className={inputClass}
                  placeholder="Label"
                  value={asset.label}
                  onChange={(e) => {
                    const next = [...assets];
                    next[index] = { ...asset, label: e.target.value };
                    setAssets(next);
                  }}
                />
                {IMAGE_ASSET_KINDS.has(asset.kind) ? (
                  <div className="md:col-span-2">
                    <ImageUploadField
                      purpose={purposeForKind(asset.kind)}
                      ownerType="BRAND"
                      ownerId={params.companyId}
                      label={`${DOC_KINDS.find((k) => k.value === asset.kind)?.label ?? "Image"} upload`}
                      value={asset.fileUrl}
                      onChange={(url) => {
                        const next = [...assets];
                        next[index] = { ...asset, fileUrl: url };
                        setAssets(next);
                      }}
                    />
                  </div>
                ) : (
                  <input
                    className={`${inputClass} md:col-span-2`}
                    placeholder="File URL *"
                    value={asset.fileUrl}
                    onChange={(e) => {
                      const next = [...assets];
                      next[index] = { ...asset, fileUrl: e.target.value };
                      setAssets(next);
                    }}
                  />
                )}
                <button
                  type="button"
                  className="dash-chip inline-flex w-fit items-center gap-1 text-[var(--semantic-danger-fg)]"
                  onClick={() => setAssets(assets.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ))
          )}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="hr-card p-5">
            <h3 className="mb-3 text-[14px] font-semibold">Branches</h3>
            <ul className="space-y-2 text-[13px] text-[#071D27]/75">
              {branches.map((b) => (
                <li key={b.id}>
                  <span className="font-medium">{locale === "ar" ? b.nameAr : b.nameEn}</span>
                  {b.city ? ` · ${b.city}` : ""}
                  {!b.isActive ? " (inactive)" : ""}
                </li>
              ))}
            </ul>
          </div>
          <div className="hr-card p-5">
            <h3 className="mb-3 text-[14px] font-semibold">Departments</h3>
            <ul className="space-y-2 text-[13px] text-[#071D27]/75">
              {departments.map((d) => (
                <li key={d.id}>
                  <span className="font-medium">{locale === "ar" ? d.nameAr : d.nameEn}</span>
                  <span className="text-[var(--text-muted)]"> · {d.code}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="flex justify-end gap-2 pb-8">
          <Link href="/companies" className="dash-chip">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save company"}
          </button>
        </div>
      </form>
    </div>
  );
}
