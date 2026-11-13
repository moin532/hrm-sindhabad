"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { DocumentUploadField } from "@/components/media/DocumentUploadField";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type CampaignLink = {
  label: string;
  channel: string;
  url: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  isPrimary: boolean;
  notes: string;
};

type Attachment = {
  title: string;
  category: string;
  fileUrl: string;
  fileName: string;
  shareLink: string;
  notes: string;
};

const inputClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";
const areaClass =
  "ios-field w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 py-2.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

const emptyLink = (): CampaignLink => ({
  label: "",
  channel: "JOB_BOARD",
  url: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  isPrimary: false,
  notes: "",
});

const emptyAttachment = (): Attachment => ({
  title: "",
  category: "JD",
  fileUrl: "",
  fileName: "",
  shareLink: "",
  notes: "",
});

export default function NewCampaignPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    campaignCode: "",
    campaignName: "",
    titleEn: "",
    titleAr: "",
    department: "Sales",
    location: "Riyadh",
    employmentType: "FULL_TIME",
    openingsCount: "1",
    description: "",
    requirements: "",
    responsibilities: "",
    benefits: "",
    offerSalaryMin: "",
    offerSalaryMax: "",
    offerCurrency: "SAR",
    offerHousing: "",
    offerTransport: "",
    offerNotes: "",
    targetHireDate: "",
    publishAt: "",
    closeAt: "",
    hiringManager: "",
    status: "DRAFT",
  });
  const [links, setLinks] = useState<CampaignLink[]>([
    { ...emptyLink(), label: "Careers page", channel: "CAREERS", isPrimary: true },
  ]);
  const [attachments, setAttachments] = useState<Attachment[]>([emptyAttachment()]);

  function update(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!accessToken || !activeCompany) return;
    setLoading(true);
    setError(null);
    try {
      const created = await apiPost<{ id: string }>(
        "/recruitment/jobs",
        accessToken,
        {
          ...form,
          openingsCount: Number(form.openingsCount) || 1,
          offerSalaryMin: form.offerSalaryMin ? Number(form.offerSalaryMin) : undefined,
          offerSalaryMax: form.offerSalaryMax ? Number(form.offerSalaryMax) : undefined,
          offerHousing: form.offerHousing ? Number(form.offerHousing) : undefined,
          offerTransport: form.offerTransport ? Number(form.offerTransport) : undefined,
          targetHireDate: form.targetHireDate || undefined,
          publishAt: form.publishAt || undefined,
          closeAt: form.closeAt || undefined,
          campaignName: form.campaignName || form.titleEn,
          campaignLinks: links
            .filter((l) => l.label.trim() && l.url.trim())
            .map((l) => ({
              label: l.label.trim(),
              channel: l.channel || undefined,
              url: l.url.trim(),
              utmSource: l.utmSource || undefined,
              utmMedium: l.utmMedium || undefined,
              utmCampaign: l.utmCampaign || undefined,
              isPrimary: l.isPrimary,
              notes: l.notes || undefined,
            })),
          attachments: attachments
            .filter((a) => a.title.trim() && (a.fileUrl.trim() || a.shareLink.trim()))
            .map((a) => ({
              title: a.title.trim(),
              category: a.category || "OTHER",
              fileUrl: a.fileUrl.trim() || a.shareLink.trim() || undefined,
              notes: a.notes || undefined,
            })),
        },
        activeCompany.id,
      );
      router.push(`/recruitment/campaigns/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create campaign");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "حملة توظيف جديدة" : "New recruitment campaign"}
        description={
          locale === "ar"
            ? "المسمى، العرض، روابط النشر والمرفقات في مكان واحد."
            : "Role, offer package, posting links, and campaign documents in one place."
        }
        actions={
          <Link href="/recruitment" className="dash-chip">
            Back
          </Link>
        }
      />

      <form onSubmit={onSubmit} className="page-stack">
        {error ? <div className="hr-card p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}

        <section className="hr-card space-y-3 p-5">
          <h3 className="text-[14px] font-semibold">Campaign & role</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className={inputClass}
              placeholder="Campaign code (e.g. MK-SALES-2026-Q2)"
              value={form.campaignCode}
              onChange={(e) => update("campaignCode", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Campaign name"
              value={form.campaignName}
              onChange={(e) => update("campaignName", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Job title EN *"
              required
              value={form.titleEn}
              onChange={(e) => update("titleEn", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Job title AR"
              value={form.titleAr}
              onChange={(e) => update("titleAr", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Department"
              value={form.department}
              onChange={(e) => update("department", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Location"
              value={form.location}
              onChange={(e) => update("location", e.target.value)}
            />
            <select
              className={inputClass}
              value={form.employmentType}
              onChange={(e) => update("employmentType", e.target.value)}
            >
              <option value="FULL_TIME">Full-time</option>
              <option value="PART_TIME">Part-time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
            </select>
            <input
              className={inputClass}
              type="number"
              min={1}
              placeholder="Openings"
              value={form.openingsCount}
              onChange={(e) => update("openingsCount", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Hiring manager"
              value={form.hiringManager}
              onChange={(e) => update("hiringManager", e.target.value)}
            />
            <select
              className={inputClass}
              value={form.status}
              onChange={(e) => update("status", e.target.value)}
            >
              <option value="DRAFT">Draft</option>
              <option value="OPEN">Open</option>
              <option value="PAUSED">Paused</option>
              <option value="CLOSED">Closed</option>
            </select>
            <label className="text-[12px] text-[var(--text-taupe)]">
              Target hire date
              <input
                className={`${inputClass} mt-1`}
                type="date"
                value={form.targetHireDate}
                onChange={(e) => update("targetHireDate", e.target.value)}
              />
            </label>
            <label className="text-[12px] text-[var(--text-taupe)]">
              Publish at
              <input
                className={`${inputClass} mt-1`}
                type="datetime-local"
                value={form.publishAt}
                onChange={(e) => update("publishAt", e.target.value)}
              />
            </label>
            <label className="text-[12px] text-[var(--text-taupe)]">
              Close at
              <input
                className={`${inputClass} mt-1`}
                type="datetime-local"
                value={form.closeAt}
                onChange={(e) => update("closeAt", e.target.value)}
              />
            </label>
          </div>
          <textarea
            className={`${areaClass} min-h-[88px]`}
            placeholder="Description *"
            required
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
          />
          <textarea
            className={`${areaClass} min-h-[72px]`}
            placeholder="Requirements"
            value={form.requirements}
            onChange={(e) => update("requirements", e.target.value)}
          />
          <textarea
            className={`${areaClass} min-h-[72px]`}
            placeholder="Responsibilities"
            value={form.responsibilities}
            onChange={(e) => update("responsibilities", e.target.value)}
          />
          <textarea
            className={`${areaClass} min-h-[72px]`}
            placeholder="Benefits"
            value={form.benefits}
            onChange={(e) => update("benefits", e.target.value)}
          />
        </section>

        <section className="hr-card space-y-3 p-5">
          <h3 className="text-[14px] font-semibold">Offer package</h3>
          <div className="grid gap-3 md:grid-cols-3">
            <input
              className={inputClass}
              type="number"
              placeholder="Salary min"
              value={form.offerSalaryMin}
              onChange={(e) => update("offerSalaryMin", e.target.value)}
            />
            <input
              className={inputClass}
              type="number"
              placeholder="Salary max"
              value={form.offerSalaryMax}
              onChange={(e) => update("offerSalaryMax", e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Currency"
              value={form.offerCurrency}
              onChange={(e) => update("offerCurrency", e.target.value)}
            />
            <input
              className={inputClass}
              type="number"
              placeholder="Housing allowance"
              value={form.offerHousing}
              onChange={(e) => update("offerHousing", e.target.value)}
            />
            <input
              className={inputClass}
              type="number"
              placeholder="Transport allowance"
              value={form.offerTransport}
              onChange={(e) => update("offerTransport", e.target.value)}
            />
          </div>
          <textarea
            className={`${areaClass} min-h-[64px]`}
            placeholder="Offer notes (visa, relocation, bonus, etc.)"
            value={form.offerNotes}
            onChange={(e) => update("offerNotes", e.target.value)}
          />
        </section>

        <section className="hr-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">Campaign links</h3>
            <button
              type="button"
              className="dash-chip inline-flex items-center gap-1"
              onClick={() => setLinks((prev) => [...prev, emptyLink()])}
            >
              <Plus className="h-3.5 w-3.5" /> Add link
            </button>
          </div>
          <p className="text-[12px] text-[var(--text-taupe)]">
            LinkedIn, Bayt, Indeed, careers site, referral QR — each with optional UTM tags.
          </p>
          {links.map((link, index) => (
            <div key={index} className="space-y-2 rounded-xl border border-[#071D27]/08 p-3">
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  className={inputClass}
                  placeholder="Label (e.g. LinkedIn)"
                  value={link.label}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, label: e.target.value };
                    setLinks(next);
                  }}
                />
                <select
                  className={inputClass}
                  value={link.channel}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, channel: e.target.value };
                    setLinks(next);
                  }}
                >
                  <option value="SOCIAL">Social</option>
                  <option value="JOB_BOARD">Job board</option>
                  <option value="CAREERS">Careers site</option>
                  <option value="REFERRAL">Referral</option>
                  <option value="OTHER">Other</option>
                </select>
                <input
                  className={`${inputClass} md:col-span-2`}
                  placeholder="URL *"
                  value={link.url}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, url: e.target.value };
                    setLinks(next);
                  }}
                />
                <input
                  className={inputClass}
                  placeholder="utm_source"
                  value={link.utmSource}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, utmSource: e.target.value };
                    setLinks(next);
                  }}
                />
                <input
                  className={inputClass}
                  placeholder="utm_medium"
                  value={link.utmMedium}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, utmMedium: e.target.value };
                    setLinks(next);
                  }}
                />
                <input
                  className={inputClass}
                  placeholder="utm_campaign"
                  value={link.utmCampaign}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, utmCampaign: e.target.value };
                    setLinks(next);
                  }}
                />
                <input
                  className={inputClass}
                  placeholder="Notes"
                  value={link.notes}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, notes: e.target.value };
                    setLinks(next);
                  }}
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-[12px]">
                  <input
                    type="checkbox"
                    checked={link.isPrimary}
                    onChange={(e) => {
                      const next = links.map((l, i) => ({
                        ...l,
                        isPrimary: i === index ? e.target.checked : false,
                      }));
                      setLinks(next);
                    }}
                  />
                  Primary posting link
                </label>
                {links.length > 1 ? (
                  <button
                    type="button"
                    className="dash-chip inline-flex items-center gap-1 text-[var(--semantic-danger-fg)]"
                    onClick={() => setLinks(links.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </section>

        <section className="hr-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">Documents & attachments</h3>
            <button
              type="button"
              className="dash-chip inline-flex items-center gap-1"
              onClick={() => setAttachments((prev) => [...prev, emptyAttachment()])}
            >
              <Plus className="h-3.5 w-3.5" /> Add document
            </button>
          </div>
          <p className="text-[12px] text-[var(--text-taupe)]">
            Upload PDF/images from your device, or paste a share link. JD, offer template, scorecard, brief, creatives.
          </p>
          {attachments.map((att, index) => (
            <div key={index} className="space-y-2 rounded-xl border border-[#071D27]/08 p-3">
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  className={inputClass}
                  placeholder="Document title"
                  value={att.title}
                  onChange={(e) => {
                    const next = [...attachments];
                    next[index] = { ...att, title: e.target.value };
                    setAttachments(next);
                  }}
                />
                <select
                  className={inputClass}
                  value={att.category}
                  onChange={(e) => {
                    const next = [...attachments];
                    next[index] = { ...att, category: e.target.value };
                    setAttachments(next);
                  }}
                >
                  <option value="JD">Job description</option>
                  <option value="OFFER_TEMPLATE">Offer template</option>
                  <option value="SCORECARD">Scorecard</option>
                  <option value="BRIEF">Campaign brief</option>
                  <option value="CAMPAIGN_CREATIVE">Campaign creative</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <DocumentUploadField
                label="Upload PDF / image from storage"
                value={att.fileUrl}
                fileName={att.fileName}
                onChange={(url, meta) => {
                  const next = [...attachments];
                  next[index] = {
                    ...att,
                    fileUrl: url,
                    fileName: meta?.originalName ?? att.fileName,
                    title: att.title || meta?.originalName || att.title,
                  };
                  setAttachments(next);
                }}
                hint="PDF or image from your computer · max 8MB"
              />
              <input
                className={inputClass}
                placeholder="Or paste a share link (optional)"
                value={att.shareLink}
                onChange={(e) => {
                  const next = [...attachments];
                  next[index] = { ...att, shareLink: e.target.value };
                  setAttachments(next);
                }}
              />
              <input
                className={inputClass}
                placeholder="Notes"
                value={att.notes}
                onChange={(e) => {
                  const next = [...attachments];
                  next[index] = { ...att, notes: e.target.value };
                  setAttachments(next);
                }}
              />
              {attachments.length > 1 ? (
                <button
                  type="button"
                  className="dash-chip inline-flex w-fit items-center gap-1 text-[var(--semantic-danger-fg)]"
                  onClick={() => setAttachments(attachments.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              ) : null}
            </div>
          ))}
        </section>

        <div className="flex justify-end gap-2 pb-8">
          <Link href="/recruitment" className="dash-chip">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-60"
          >
            {loading ? "Saving…" : "Create campaign"}
          </button>
        </div>
      </form>
    </div>
  );
}
