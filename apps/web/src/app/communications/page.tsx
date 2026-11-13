"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Notice = {
  id: string;
  title: string;
  body?: string | null;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
  company?: {
    code: string;
    nameEn: string;
    nameAr?: string | null;
  } | null;
};

export default function CommunicationsInboxPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { can, activeCompany } = useAuthStore();
  const canSend =
    can("communications.write") ||
    can("employee_relations.write") ||
    can("training.write");
  const { data: inbox, loading, error } = useCompanyApi<Notice[]>(
    "/notifications",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "المذكرات والإشعارات" : "Memos & Notices"}
        description={
          ar
            ? "صندوق الوارد فقط — أرسل إشعاراً أو بريداً من صفحة منفصلة."
            : "Inbox only — compose notices and email from a separate page."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canSend ? (
              <Link
                href="/communications/send"
                className="rounded-lg bg-[#e91e8c] px-4 py-2 text-[13px] font-semibold text-white"
              >
                {ar ? "+ إرسال إشعار / بريد" : "+ Send notice / mail"}
              </Link>
            ) : null}
            <Link href="/learning?tab=notices" className="dash-chip">
              {ar ? "إشعارات التعلم" : "Learning notices"}
            </Link>
          </div>
        }
      />

      {activeCompany ? (
        <div className="rounded-xl border border-[#071D27]/08 bg-white px-4 py-3 text-[13px]">
          <span className="opacity-55">{ar ? "الشركة الحالية" : "Active company"}: </span>
          <strong>{activeCompany.nameEn ?? activeCompany.code}</strong>
          {activeCompany.code ? (
            <span className="ms-2 text-[11px] opacity-50">
              ({activeCompany.code})
            </span>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="hr-card p-3 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div>
      ) : null}

      <EntityDataTable
        title={ar ? "صندوق التنبيهات" : "Your alerts inbox"}
        loading={loading}
        rows={inbox ?? []}
        rowKey={(r) => r.id}
        emptyTitle={ar ? "لا إشعارات" : "No notices yet"}
        columns={[
          {
            key: "co",
            header: ar ? "الشركة" : "Company",
            render: (r) =>
              r.company
                ? ar
                  ? r.company.nameAr || r.company.nameEn
                  : r.company.nameEn
                : activeCompany?.nameEn ?? "—",
          },
          {
            key: "t",
            header: ar ? "العنوان" : "Title",
            render: (r) => r.title,
          },
          {
            key: "b",
            header: ar ? "النص" : "Body",
            render: (r) => (r.body ? r.body.slice(0, 80) : "—"),
          },
          {
            key: "link",
            header: ar ? "رابط" : "Link",
            render: (r) =>
              r.href ? (
                <a
                  href={r.href}
                  className="text-[#1a73e8] underline-offset-2 hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open
                </a>
              ) : (
                "—"
              ),
          },
          {
            key: "d",
            header: ar ? "التاريخ" : "When",
            render: (r) => String(r.createdAt).slice(0, 16).replace("T", " "),
          },
          {
            key: "r",
            header: ar ? "الحالة" : "Read",
            render: (r) => (r.readAt ? "Read" : "Unread"),
          },
        ]}
      />
    </div>
  );
}
