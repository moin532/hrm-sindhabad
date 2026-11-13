"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Send, X } from "lucide-react";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useT } from "@/i18n/useT";

type AiSource = { id: string; title: string; version?: number; folder?: string };
type Msg = { role: "user" | "assistant"; content: string; sources?: AiSource[] };

export function AIChatPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const locale = useLocaleStore((s) => s.locale);
  const t = useT();
  const { accessToken, activeCompany } = useAuthStore();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [mode, setMode] = useState<string | null>(null);

  if (!open) return null;

  async function send() {
    if (!accessToken || !activeCompany || !input.trim() || busy) return;
    const text = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setBusy(true);
    try {
      const res = await apiPost<{
        conversationId: string;
        reply: string;
        provider: string;
        sources?: AiSource[];
        toolCalls?: unknown[];
      }>(
        "/ai/chat",
        accessToken,
        { message: text, conversationId },
        activeCompany.id,
      );
      setConversationId(res.conversationId);
      setMode(res.provider);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: res.reply, sources: res.sources ?? [] },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: err instanceof Error ? err.message : "AI request failed",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-y-0 end-0 z-[70] flex w-full max-w-md flex-col border-s border-[#071D27]/10 bg-white ltr:shadow-[-12px_0_40px_rgba(7,29,39,0.08)] rtl:shadow-[12px_0_40px_rgba(7,29,39,0.08)]">
      <div className="flex items-center justify-between border-b border-[#071D27]/8 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot size={16} />
          <div>
            <p className="text-[13px] font-semibold text-[#071D27]">
              {t("brand.aiAssistant")}
            </p>
            <p className="label-caps mt-0.5">
              {mode === "openai"
                ? "Connected"
                : mode
                  ? "Manual / Demo mode"
                  : "Ready"}
            </p>
          </div>
        </div>
        <button type="button" className="dash-chip" onClick={onClose} aria-label={t("common.close")}>
          <X size={14} />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="text-[12px] text-[var(--text-taupe)]">
            {locale === "ar"
              ? "اسأل عن الموظفين أو الإجازات أو الامتثال. الأدوات تخضع لنفس صلاحياتك."
              : "Ask about employees, leave, or compliance. Tools respect your permissions."}
          </p>
        ) : null}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-xl px-3 py-2 text-[13px] ${
              m.role === "user"
                ? "ms-8 bg-[#071D27] text-white"
                : "me-8 bg-[#f7f6f4] text-[#071D27]"
            }`}
          >
            <div className="whitespace-pre-wrap">{m.content}</div>
            {m.role === "assistant" && m.sources && m.sources.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#071D27]/8 pt-2">
                <span className="w-full text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Sources
                </span>
                {m.sources.map((s) => (
                  <Link
                    key={s.id}
                    href={`/knowledge`}
                    className="dash-chip !px-2 !py-0.5 text-[11px] hover:bg-[#071D27]/08"
                    title={s.folder ? `${s.folder} · v${s.version ?? 1}` : s.title}
                    onClick={onClose}
                  >
                    {s.title}
                    {s.version != null ? ` v${s.version}` : ""}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <div className="border-t border-[#071D27]/8 p-3">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder={locale === "ar" ? "اكتب سؤالك..." : "Ask a question..."}
            className="ios-field h-11 flex-1 rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={send}
            className="dash-primary-btn flex h-10 w-10 items-center justify-center rounded-[0.9rem]"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
