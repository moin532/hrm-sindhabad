"use client";

import { useToastStore, type ToastTone } from "@/stores/toast-store";

const toneStyles: Record<
  ToastTone,
  { wrap: string; iconBg: string; title: string; bar: string }
> = {
  success: {
    wrap: "border-[var(--semantic-success)]/80 bg-white shadow-[0_12px_40px_-12px_rgba(79,87,48,0.28)]",
    iconBg: "bg-[var(--color-success-bg)] text-[var(--color-success-text)]",
    title: "text-[var(--color-success-text)]",
    bar: "bg-[var(--olive-500)]",
  },
  error: {
    wrap: "border-red-200/80 bg-white shadow-[0_12px_40px_-12px_rgba(220,38,38,0.3)]",
    iconBg: "bg-red-500 text-white",
    title: "text-red-900",
    bar: "bg-red-500",
  },
  info: {
    wrap: "border-[var(--semantic-info)]/80 bg-white shadow-[0_12px_40px_-12px_rgba(14,165,233,0.3)]",
    iconBg: "bg-[var(--semantic-info-bg)] text-white",
    title: "text-[var(--semantic-info-fg)]",
    bar: "bg-[var(--semantic-info-bg)]",
  },
};

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden>
      <path
        fillRule="evenodd"
        d="M16.704 5.29a1 1 0 010 1.42l-7.25 7.25a1 1 0 01-1.42 0l-3.25-3.25a1 1 0 111.42-1.42l2.54 2.54 6.54-6.54a1 1 0 011.42 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden>
      <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
    </svg>
  );
}

export function ToastHost() {
  const items = useToastStore((s) => s.items);
  const dismiss = useToastStore((s) => s.dismiss);

  if (!items.length) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[10050] flex w-[min(100vw-2rem,22rem)] flex-col gap-2.5"
      aria-live="polite"
      aria-relevant="additions"
    >
      {items.map((t) => {
        const style = toneStyles[t.tone];
        return (
          <div
            key={t.id}
            role="status"
            className={`hr-toast-in pointer-events-auto overflow-hidden rounded-2xl border ${style.wrap}`}
          >
            <div className="flex items-start gap-3 px-3.5 py-3">
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${style.iconBg}`}
              >
                {t.tone === "error" ? <XIcon /> : <CheckIcon />}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className={`text-[13px] font-semibold leading-snug ${style.title}`}>
                  {t.title}
                </p>
                {t.description ? (
                  <p className="mt-0.5 text-[12px] leading-snug text-[#071D27]/60">
                    {t.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                className="rounded-lg p-1 text-[#071D27]/35 transition hover:bg-[#071D27]/05 hover:text-[var(--text-taupe)]"
                aria-label="Dismiss"
                onClick={() => dismiss(t.id)}
              >
                <XIcon />
              </button>
            </div>
            <div className={`h-0.5 w-full opacity-80 ${style.bar}`} />
          </div>
        );
      })}
    </div>
  );
}
