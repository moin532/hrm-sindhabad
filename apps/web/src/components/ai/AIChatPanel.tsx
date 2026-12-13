"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  Send,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useT } from "@/i18n/useT";

type AiSource = { id: string; title: string; version?: number; folder?: string };
type AiLink = { label: string; href: string };
type PendingStatus = "PENDING" | "EXECUTED" | "CANCELLED" | "FAILED";
type PendingAction = {
  id: string;
  tool: string;
  summary: string;
  details: Array<{ label: string; value: string }>;
  warnings?: string[];
  status: PendingStatus;
  resultMessage?: string;
  links?: AiLink[];
};
type Msg = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  sources?: AiSource[];
  links?: AiLink[];
  pending?: PendingAction[];
};
type ProviderHealth = {
  configured: boolean;
  ok?: boolean;
  reason?: string;
  message?: { en: string; ar: string };
};
type ChatResponse = {
  conversationId: string;
  messageId: string;
  reply: string;
  provider: string;
  sources?: AiSource[];
  links?: AiLink[];
  pendingActions?: PendingAction[];
  providerError?: { reason: string; message: { en: string; ar: string } } | null;
};
type HistoryConversation = {
  id: string;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    toolCalls?: unknown;
  }>;
};
type ActionResult = {
  ok: boolean;
  action: PendingAction;
  message: string;
  links?: AiLink[];
};

const SUGGESTIONS: Array<{ en: string; ar: string }> = [
  { en: "Release an experience letter for an employee", ar: "إصدار خطاب خبرة لموظف" },
  { en: "Show me the dashboard summary", ar: "اعرض ملخص لوحة التحكم" },
  { en: "Who is absent today?", ar: "من الغائب اليوم؟" },
  { en: "List pending leave requests", ar: "اعرض طلبات الإجازة المعلقة" },
  { en: "Which iqamas or documents expire soon?", ar: "ما الإقامات أو المستندات التي ستنتهي قريباً؟" },
  { en: "Add a new employee", ar: "إضافة موظف جديد" },
  { en: "How do I release a letter manually?", ar: "كيف أصدر خطاباً يدوياً؟" },
];

/** Minimal, safe markdown: **bold**, bullet / numbered lists, line breaks. No HTML injection. */
function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) {
      out.push(
        <ul key={`ul-${out.length}`} className="my-1 list-disc space-y-0.5 ps-5">
          {list}
        </ul>,
      );
      list = [];
    }
  };
  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (bullet) {
      list.push(<li key={i}>{renderInline(bullet[1])}</li>);
      return;
    }
    flush();
    if (!line.trim()) {
      out.push(<div key={i} className="h-1.5" />);
    } else {
      out.push(<p key={i}>{renderInline(line)}</p>);
    }
  });
  flush();
  return <div className="space-y-0.5 leading-[1.5]">{out}</div>;
}

function metaToMsg(m: HistoryConversation["messages"][number]): Msg {
  const meta =
    m.toolCalls && typeof m.toolCalls === "object" && !Array.isArray(m.toolCalls)
      ? (m.toolCalls as {
          pending?: PendingAction[];
          links?: AiLink[];
          sources?: AiSource[];
        })
      : {};
  return {
    id: m.id,
    role: m.role === "user" ? "user" : "assistant",
    content: m.content,
    pending: meta.pending,
    links: meta.links,
    sources: meta.sources,
  };
}

export function AIChatPanel({
  open,
  onClose,
  embedded = false,
}: {
  open: boolean;
  onClose: () => void;
  /** Render as an in-page card (used by /ai) instead of the slide-over panel. */
  embedded?: boolean;
}) {
  const locale = useLocaleStore((s) => s.locale);
  const t = useT();
  const pathname = usePathname();
  const { accessToken, activeCompany } = useAuthStore();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [mode, setMode] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [health, setHealth] = useState<ProviderHealth | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ar = locale === "ar";

  // Focus the box whenever the panel opens or a reply arrives, and reset its height after sending.
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open, busy]);
  useEffect(() => {
    if (!input && inputRef.current) inputRef.current.style.height = "44px";
  }, [input]);

  // Load provider status + the latest conversation once per open session.
  useEffect(() => {
    if (!open || historyLoaded || !accessToken || !activeCompany) return;
    setHistoryLoaded(true);
    apiGet<ProviderHealth>("/ai/status?probe=1", accessToken, activeCompany.id)
      .then((s) => {
        setConfigured(s.configured);
        setHealth(s);
      })
      .catch(() => undefined);
    apiGet<HistoryConversation[]>("/ai/conversations", accessToken, activeCompany.id)
      .then((list) => {
        const latest = list?.[0];
        // Restore only conversations created by the current assistant (messages carry a provider);
        // older-format chats are skipped so you start fresh.
        const modern =
          latest?.messages?.some(
            (m) =>
              m.role === "assistant" &&
              m.toolCalls &&
              typeof m.toolCalls === "object" &&
              !Array.isArray(m.toolCalls) &&
              "provider" in (m.toolCalls as object),
          ) ?? false;
        if (latest?.messages?.length && modern) {
          setConversationId(latest.id);
          setMessages(latest.messages.map(metaToMsg));
        }
      })
      .catch(() => undefined);
  }, [open, historyLoaded, accessToken, activeCompany]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = useCallback(
    async (override?: string) => {
      const text = (override ?? input).trim();
      if (!accessToken || !activeCompany || !text || busy) return;
      setInput("");
      setMessages((m) => [...m, { role: "user", content: text }]);
      setBusy(true);
      try {
        const res = await apiPost<ChatResponse>(
          "/ai/chat",
          accessToken,
          { message: text, conversationId, path: pathname },
          activeCompany.id,
        );
        setConversationId(res.conversationId);
        setMode(res.provider);
        if (res.provider === "openai") {
          setHealth((h) => ({ ...(h ?? { configured: true }), configured: true, ok: true }));
        } else if (res.providerError) {
          setHealth({
            configured: res.providerError.reason !== "not_configured",
            ok: false,
            reason: res.providerError.reason,
            message: res.providerError.message,
          });
        }
        setMessages((m) => [
          ...m,
          {
            id: res.messageId,
            role: "assistant",
            content: res.reply,
            sources: res.sources ?? [],
            links: res.links ?? [],
            pending: res.pendingActions ?? [],
          },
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
    },
    [accessToken, activeCompany, busy, conversationId, input, pathname],
  );

  async function resolveAction(msg: Msg, action: PendingAction, kind: "confirm" | "cancel") {
    if (!accessToken || !activeCompany || !msg.id || actionBusy) return;
    setActionBusy(action.id);
    try {
      const res = await apiPost<ActionResult>(
        `/ai/messages/${msg.id}/actions/${action.id}/${kind}`,
        accessToken,
        {},
        activeCompany.id,
      );
      setMessages((all) =>
        all.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                pending: (m.pending ?? []).map((p) =>
                  p.id === action.id
                    ? { ...p, status: res.action.status, resultMessage: res.message, links: res.links }
                    : p,
                ),
              }
            : m,
        ),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Action failed";
      setMessages((all) =>
        all.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                pending: (m.pending ?? []).map((p) =>
                  p.id === action.id ? { ...p, status: "FAILED" as const, resultMessage: message } : p,
                ),
              }
            : m,
        ),
      );
    } finally {
      setActionBusy(null);
    }
  }

  function newChat() {
    setMessages([]);
    setConversationId(undefined);
    setMode(null);
  }

  if (!open) return null;

  const unhealthy = health?.ok === false;
  const live = mode ? mode === "openai" : configured === true && !unhealthy;
  const statusLabel =
    mode === "openai-unavailable" || (unhealthy && health?.configured)
      ? ar
        ? "المزود غير متاح مؤقتاً"
        : "AI provider unavailable"
      : live
        ? ar
          ? "متصل"
          : "Live AI"
        : configured === false || mode === "local-rules"
          ? ar
            ? "وضع محدود (بدون مفتاح)"
            : "Limited mode (no API key)"
          : ar
            ? "جاهز"
            : "Ready";
  const statusColor =
    mode === "openai-unavailable" || (unhealthy && health?.configured)
      ? "bg-amber-500"
      : live
        ? "bg-emerald-500"
        : "bg-slate-400";

  return (
    <div
      className={
        embedded
          ? "hr-card flex h-[calc(100vh-15rem)] min-h-[28rem] w-full flex-col overflow-hidden bg-white"
          : "fixed inset-y-0 end-0 z-[70] flex w-full max-w-md flex-col border-s border-[#071D27]/10 bg-white ltr:shadow-[-12px_0_40px_rgba(7,29,39,0.08)] rtl:shadow-[12px_0_40px_rgba(7,29,39,0.08)]"
      }
    >
      <div className="flex items-center justify-between border-b border-[#071D27]/8 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot size={16} />
          <div>
            <p className="text-[13px] font-semibold text-[#071D27]">{t("brand.aiAssistant")}</p>
            <p className="label-caps mt-0.5 flex items-center gap-1.5">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${statusColor}`} />
              {statusLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="dash-chip"
            onClick={newChat}
            title={ar ? "محادثة جديدة" : "New chat"}
            aria-label={ar ? "محادثة جديدة" : "New chat"}
          >
            <Plus size={14} />
          </button>
          {embedded ? null : (
            <button type="button" className="dash-chip" onClick={onClose} aria-label={t("common.close")}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {unhealthy && health?.message ? (
        <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-[12px] text-amber-900">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              {ar ? "الذكاء الاصطناعي في وضع محدود" : "AI is running in limited mode"}
            </p>
            <p>{ar ? health.message.ar : health.message.en}</p>
          </div>
        </div>
      ) : null}

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2 text-[12px] text-[var(--text-taupe)]">
              <Sparkles size={14} className="mt-0.5 shrink-0" />
              <p>
                {ar
                  ? "أستطيع قراءة بيانات الموظفين والإجازات والحضور والامتثال واللوحات، وإضافة أو تعديل موظف، وإصدار الخطابات والشهادات، والموافقة على الإجازات (بعد تأكيدك). لا أستطيع الحذف أبداً."
                  : "I can read employees, leave, attendance, compliance and dashboards, create or edit employees, release letters & certificates, and decide leave — always after you confirm. I can never delete anything."}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.en}
                  type="button"
                  className="dash-chip !px-2.5 !py-1 text-[11.5px] hover:bg-[#071D27]/08"
                  onClick={() => send(ar ? s.ar : s.en)}
                >
                  {ar ? s.ar : s.en}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((m, i) => (
          <div
            key={m.id ?? i}
            className={`rounded-xl px-3 py-2 text-[13px] ${
              m.role === "user" ? "ms-8 bg-[#071D27] text-white" : "me-4 bg-[#f7f6f4] text-[#071D27]"
            }`}
          >
            {m.role === "assistant" ? (
              <RichText text={m.content} />
            ) : (
              <div className="whitespace-pre-wrap">{m.content}</div>
            )}

            {m.role === "assistant" && m.pending && m.pending.length > 0 ? (
              <div className="mt-2.5 space-y-2">
                {m.pending.map((p) => (
                  <ActionCard
                    key={p.id}
                    action={p}
                    ar={ar}
                    busy={actionBusy === p.id}
                    disabled={Boolean(actionBusy)}
                    onConfirm={() => resolveAction(m, p, "confirm")}
                    onCancel={() => resolveAction(m, p, "cancel")}
                    onNavigate={onClose}
                  />
                ))}
              </div>
            ) : null}

            {m.role === "assistant" && m.links && m.links.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#071D27]/8 pt-2">
                {m.links.map((l) => (
                  <Link
                    key={l.href + l.label}
                    href={l.href}
                    onClick={onClose}
                    className="dash-chip inline-flex items-center gap-1 !px-2 !py-0.5 text-[11px] hover:bg-[#071D27]/08"
                  >
                    <ExternalLink size={10} />
                    {l.label}
                  </Link>
                ))}
              </div>
            ) : null}

            {m.role === "assistant" && m.sources && m.sources.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#071D27]/8 pt-2">
                <span className="w-full text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Sources
                </span>
                {m.sources.map((s) => (
                  <Link
                    key={s.id}
                    href="/knowledge"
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

        {busy ? (
          <div className="me-4 flex items-center gap-2 rounded-xl bg-[#f7f6f4] px-3 py-2 text-[12px] text-[var(--text-taupe)]">
            <Loader2 size={13} className="animate-spin" />
            {ar ? "جارٍ التفكير…" : "Thinking…"}
          </div>
        ) : null}
      </div>

      <div className="border-t border-[#071D27]/8 p-3">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            dir="auto"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={(e) => {
              setInput(e.target.value);
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
            }}
            onKeyDown={(e) => {
              // Never let page-level shortcuts (e.g. "/" search) see keystrokes typed here.
              e.stopPropagation();
              // Ignore Enter while an IME / Arabic / predictive keyboard is composing text.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            onKeyUp={(e) => e.stopPropagation()}
            placeholder={ar ? "اكتب سؤالك أو طلبك..." : "Ask or tell me what to do..."}
            className="ios-field min-h-[44px] flex-1 resize-none rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 py-3 text-[14px] leading-[1.35] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]"
            style={{ height: 44, maxHeight: 140 }}
          />
          <button
            type="button"
            disabled={busy || !input.trim()}
            onClick={() => void send()}
            className="dash-primary-btn flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-[0.9rem] disabled:opacity-50"
            aria-label="Send"
          >
            <Send size={14} />
          </button>
        </div>
        <p className="mt-1.5 text-[10.5px] text-[var(--text-muted)]">
          {ar
            ? "تُنفَّذ التغييرات فقط بعد تأكيدك. لا يمكن للمساعد الحذف."
            : "Changes run only after you confirm. The assistant cannot delete anything."}
        </p>
      </div>
    </div>
  );
}

function ActionCard({
  action,
  ar,
  busy,
  disabled,
  onConfirm,
  onCancel,
  onNavigate,
}: {
  action: PendingAction;
  ar: boolean;
  busy: boolean;
  disabled: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onNavigate: () => void;
}) {
  const border =
    action.status === "EXECUTED"
      ? "border-emerald-300 bg-emerald-50/60"
      : action.status === "FAILED"
        ? "border-red-300 bg-red-50/60"
        : action.status === "CANCELLED"
          ? "border-slate-200 bg-white/70"
          : "border-[#071D27]/15 bg-white";
  return (
    <div className={`rounded-lg border p-2.5 text-[12px] ${border}`}>
      <div className="flex items-start gap-1.5 font-semibold">
        {action.status === "EXECUTED" ? (
          <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
        ) : action.status === "FAILED" ? (
          <XCircle size={14} className="mt-0.5 shrink-0 text-red-600" />
        ) : action.status === "CANCELLED" ? (
          <XCircle size={14} className="mt-0.5 shrink-0 text-slate-400" />
        ) : (
          <Sparkles size={14} className="mt-0.5 shrink-0" />
        )}
        <span>{action.summary}</span>
      </div>

      {action.status === "PENDING" ? (
        <>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            {action.details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="text-[var(--text-muted)]">{d.label}</dt>
                <dd className="break-words">{d.value}</dd>
              </div>
            ))}
          </dl>
          {action.warnings && action.warnings.length > 0 ? (
            <div className="mt-2 space-y-0.5 text-amber-700">
              {action.warnings.map((w) => (
                <div key={w} className="flex items-start gap-1">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={onConfirm}
              className="dash-primary-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] disabled:opacity-60"
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
              {ar ? "تأكيد" : "Confirm"}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={onCancel}
              className="dash-chip !px-3 !py-1 text-[12px] disabled:opacity-60"
            >
              {ar ? "إلغاء" : "Cancel"}
            </button>
          </div>
        </>
      ) : (
        <div className="mt-1.5">
          {action.resultMessage ? <p>{action.resultMessage}</p> : null}
          {action.links && action.links.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {action.links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={onNavigate}
                  className="dash-chip inline-flex items-center gap-1 !px-2 !py-0.5 text-[11px]"
                >
                  <ExternalLink size={10} />
                  {l.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
