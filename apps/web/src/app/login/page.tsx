"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiLogin } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { BrandMark } from "@/components/brand/BrandMark";
import { markSplashComplete } from "@/lib/splash";
import { useT } from "@/i18n/useT";
import {
  displayNameFromUser,
  prefersReducedMotion,
  writeHandoff,
  type LoginPhase,
} from "@/lib/login-choreography";

const LOGO_W = 56;

function dismissGlobalSplash() {
  const root = document.getElementById("electi-splash");
  if (root) root.remove();
  document.documentElement.classList.remove("electi-splash-show");
  document.documentElement.classList.add("electi-splash-skip");
  markSplashComplete();
}

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const locale = useLocaleStore((s) => s.locale);
  const toggle = useLocaleStore((s) => s.toggle);
  const t = useT();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<LoginPhase>("idle");
  const [shake, setShake] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const phaseRef = useRef<LoginPhase>("idle");

  useEffect(() => {
    dismissGlobalSplash();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (phaseRef.current === "submitting" || phaseRef.current === "handoff") return;

    setError(null);
    phaseRef.current = "submitting";
    setPhase("submitting");

    try {
      const session = await apiLogin(email, password);
      setSession(session);
      markSplashComplete();

      const name = displayNameFromUser(session.user, locale);
      const payload = {
        name,
        locale,
        startedAt: Date.now(),
      };
      writeHandoff(payload);
      phaseRef.current = "handoff";
      setPhase("handoff");

      window.dispatchEvent(
        new CustomEvent("electi:login-handoff", { detail: payload }),
      );

      router.prefetch("/dashboard");
      router.replace("/dashboard");
      phaseRef.current = "done";
      setPhase("done");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("validation.genericError");
      setError(msg);
      phaseRef.current = "error";
      setPhase("error");
      if (!prefersReducedMotion()) {
        setShake(true);
        window.setTimeout(() => setShake(false), 320);
      }
      window.setTimeout(() => {
        (email ? passwordRef.current : emailRef.current)?.focus();
      }, 40);
    }
  }

  const submitting = phase === "submitting";
  const locked = submitting || phase === "handoff" || phase === "done";

  return (
    <div className="auth-stage">
      <div className="auth-dot-field" />

      <div className="absolute end-4 top-4 z-20 flex items-center gap-2 sm:end-6 sm:top-6">
        <button
          type="button"
          onClick={toggle}
          className="auth-lang-btn"
          aria-label={locale === "ar" ? "English" : "العربية"}
        >
          {locale === "ar" ? "EN" : "ع"}
        </button>
      </div>

      <div className="auth-stage-inner">
        <div className={`auth-glass ${shake ? "is-shake" : ""}`}>
          <div className="mb-6 flex flex-col items-center gap-1.5">
            <BrandMark width={LOGO_W} markId="login-mark" />
            <h1 className="text-center text-[22px] font-semibold text-[var(--charcoal)]">
              {t("common.signIn")}
            </h1>
            <span className="auth-title-rule" aria-hidden />
          </div>

          <form onSubmit={onSubmit} className="space-y-5" aria-busy={submitting || undefined}>
            <div
              className={`auth-lux-stack ${locked ? "is-locked" : ""} ${
                error ? "is-danger" : ""
              }`}
            >
              <label className={`auth-lux-field ${email ? "is-filled" : ""}`}>
                <span className="auth-lux-label">{t("common.email")}</span>
                <input
                  ref={emailRef}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                  dir="ltr"
                  readOnly={locked}
                />
              </label>
              <label className={`auth-lux-field ${password ? "is-filled" : ""}`}>
                <span className="auth-lux-label">{t("common.password")}</span>
                <input
                  ref={passwordRef}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  dir="ltr"
                  readOnly={locked}
                />
              </label>
            </div>

            <div className="auth-error-live" role="alert" aria-live="assertive">
              {error ?? ""}
            </div>

            <button
              type="submit"
              className={`auth-lux-btn ${submitting ? "is-loading" : ""}`}
              disabled={locked}
              aria-busy={submitting || undefined}
            >
              <span className="auth-lux-btn__label">
                <span>{t("common.continue")}</span>
                <span className="auth-lux-btn__arrow" aria-hidden>
                  →
                </span>
              </span>
              <span className="auth-lux-btn__busy" aria-hidden>
                {t("common.loading")}
              </span>
              <span className="auth-lux-btn__progress" aria-hidden>
                <span />
              </span>
            </button>

            <button
              type="button"
              className="auth-forgot-link"
              onClick={() => {
                setForgotOpen(true);
                setForgotMsg(null);
              }}
            >
              {locale === "ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}
            </button>
            <p className="mt-3 text-center text-[12px]">
              <Link href="/signup" className="auth-forgot-link">
                {locale === "ar" ? "إنشاء حساب شركة جديد" : "New company? Create an account"}
              </Link>
            </p>
          </form>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {submitting ? t("common.loading") : ""}
      </span>

      {forgotOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071D27]/40 p-4">
          <div className="w-full max-w-md rounded-[1.1rem] bg-white p-5 shadow-xl">
            <h2 className="text-[16px] font-semibold text-[#071D27]">
              {locale === "ar" ? "إعادة تعيين كلمة المرور" : "Reset password"}
            </h2>
            <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
              {locale === "ar"
                ? "أدخل بريدك وسنرسل رابط إعادة التعيين إن وُجد الحساب."
                : "Enter your email and we’ll send a reset link if the account exists."}
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setForgotBusy(true);
                setForgotMsg(null);
                try {
                  const API_BASE =
                    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
                  const res = await fetch(`${API_BASE}/auth/forgot-password`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email }),
                  });
                  const body = await res.json().catch(() => ({}));
                  if (!res.ok) throw new Error(body.message ?? "Request failed");
                  setForgotMsg(
                    body.message ??
                      (locale === "ar"
                        ? "إذا وُجد الحساب، تم إرسال الرابط."
                        : "If an account exists, a reset link was sent."),
                  );
                } catch (err) {
                  setForgotMsg(
                    err instanceof Error ? err.message : "Request failed",
                  );
                } finally {
                  setForgotBusy(false);
                }
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={locale === "ar" ? "البريد الإلكتروني" : "Email"}
                className="h-11 w-full rounded-[0.9rem] border border-[#071D27]/12 bg-[#f7f6f4] px-3 text-[13px] outline-none"
                dir="ltr"
              />
              {forgotMsg ? (
                <p className="text-[12px] text-[#071D27]/7">{forgotMsg}</p>
              ) : null}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  className="dash-chip"
                  onClick={() => setForgotOpen(false)}
                >
                  {locale === "ar" ? "إغلاق" : "Close"}
                </button>
                <button
                  type="submit"
                  disabled={forgotBusy}
                  className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-50"
                >
                  {forgotBusy
                    ? locale === "ar"
                      ? "جاري الإرسال…"
                      : "Sending…"
                    : locale === "ar"
                      ? "إرسال الرابط"
                      : "Send reset link"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
