"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { brandAiAssistant } from "@/config/branding";

type AiSource = { id: string; title: string; version?: number; folder?: string };

type Conversation = {
  id: string;
  title?: string | null;
  createdAt: string;
  messages: Array<{ role: string; content: string }>;
};

export default function AiPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const { data, loading, error, reload } = useCompanyApi<Conversation[]>("/ai/conversations");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [sources, setSources] = useState<AiSource[]>([]);
  const [provider, setProvider] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function chat() {
    if (!accessToken || !activeCompany || !message.trim()) return;
    setBusy(true);
    try {
      const res = await apiPost<{
        reply: string;
        provider: string;
        sources?: AiSource[];
      }>("/ai/chat", accessToken, { message }, activeCompany.id);
      setReply(res.reply);
      setSources(res.sources ?? []);
      setProvider(res.provider);
      setMessage("");
      reload();
    } catch (err) {
      setReply(err instanceof Error ? err.message : "Failed");
      setSources([]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={brandAiAssistant(locale)}
        description={
          locale === "ar"
            ? "أدوات مصرّح بها حسب الصلاحيات — لا تتجاوز عزل الشركات."
            : "Permission-aware tools — never bypasses company isolation."
        }
      />
      <div className="mb-4 rounded-lg border border-[#071D27]/10 bg-[#f7f6f4] px-3 py-2 text-[12px]">
        Provider:{" "}
        <strong>
          {provider === "openai"
            ? "Connected (OpenAI) — grounded on live company data"
            : provider
              ? "Local rules only (set OPENAI_API_KEY for full AI)"
              : "Ask a question to detect provider"}
        </strong>
      </div>
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <div className="hr-card mb-4 space-y-3 p-4">
        <textarea
          className={`${fieldClass} h-24 py-2`}
          placeholder="Who is on leave today? Search leave policy..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <button
          type="button"
          disabled={busy}
          onClick={chat}
          className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
        >
          Ask
        </button>
        {reply ? (
          <div className="space-y-2 rounded-lg bg-white p-3 text-[13px] text-[#071D27]">
            <div className="whitespace-pre-wrap">{reply}</div>
            {sources.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 border-t border-[#071D27]/8 pt-2">
                <span className="w-full text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Sources
                </span>
                {sources.map((s) => (
                  <Link
                    key={s.id}
                    href="/knowledge"
                    className="dash-chip !px-2 !py-0.5 text-[11px] hover:bg-[#071D27]/08"
                    title={s.folder ? `${s.folder} · v${s.version ?? 1}` : s.title}
                  >
                    {s.title}
                    {s.version != null ? ` v${s.version}` : ""}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No conversations yet"
        columns={[
          { key: "title", header: "Title", render: (r) => r.title ?? "Untitled" },
          {
            key: "created",
            header: "Created",
            render: (r) => new Date(r.createdAt).toLocaleString(),
          },
          {
            key: "msgs",
            header: "Messages",
            render: (r) => r.messages?.length ?? 0,
          },
        ]}
      />
    </div>
  );
}
