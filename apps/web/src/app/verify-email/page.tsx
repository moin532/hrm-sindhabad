"use client";

import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useLocaleStore } from "@/stores/locale-store";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

function VerifyEmailContent() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const params = useSearchParams();
  const token = useMemo(() => params.get("token") ?? "", [params]);
  const [state, setState] = useState<"idle" | "checking" | "ok" | "error">(token ? "checking" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [resent, setResent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`${API_BASE}/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) throw new Error(body.message ?? "Verification failed");
        setMessage(body.message ?? null);
        setState("ok");
      })
      .catch((err) => {
        if (cancelled) return;
        setMessage(err instanceof Error ? err.message : "Verification failed");
        setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function resend(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/auth/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await res.json().catch(() => ({}));
      setResent(body.message ?? (ar ? "تم الإرسال" : "Request received"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-glass">
      <div className="mb-6 flex flex-col items-center gap-1.5">
        <BrandLogo size={56} priority />
        <h1 className="text-center text-[22px] font-semibold text-[#071D27]">
          {ar ? "تأكيد البريد الإلكتروني" : "Confirm your email"}
        </h1>
      </div>

      {state === "checking" ? (
        <p className="text-center text-[13px] text-[#071D27]/70">{ar ? "جاري التأكيد…" : "Confirming…"}</p>
      ) : null}

      {state === "ok" ? (
        <div className="space-y-4 text-center">
          <p className="text-[13px] text-[#071D27]/80">{message}</p>
          <Link href="/login" className="auth-lux-btn inline-flex justify-center">
            {ar ? "تسجيل الدخول" : "Sign in"}
          </Link>
        </div>
      ) : null}

      {state === "error" ? (
        <p className="mb-4 text-center text-[13px] text-[var(--semantic-danger-fg)]" role="alert">
          {message}
        </p>
      ) : null}

      {state !== "ok" ? (
        <form onSubmit={resend} className="mt-6 space-y-4">
          <p className="text-center text-[12px] text-[#071D27]/60">
            {ar ? "أدخل بريدك لإرسال رابط تأكيد جديد." : "Enter your email to receive a new confirmation link."}
          </p>
          <label className={`auth-lux-field ${email ? "is-filled" : ""}`}>
            <span className="auth-lux-label">{ar ? "البريد الإلكتروني" : "Email"}</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required dir="ltr" />
          </label>
          {resent ? <p className="text-center text-[12px] text-[#071D27]/70">{resent}</p> : null}
          <button type="submit" className="auth-lux-btn" disabled={busy}>
            {busy ? (ar ? "جاري الإرسال…" : "Sending…") : ar ? "إرسال رابط جديد" : "Send new link"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="auth-stage">
      <div className="auth-dot-field" />
      <div className="auth-stage-inner">
        <Suspense fallback={<div className="auth-glass p-6 text-center text-[13px]">Loading…</div>}>
          <VerifyEmailContent />
        </Suspense>
      </div>
    </div>
  );
}
