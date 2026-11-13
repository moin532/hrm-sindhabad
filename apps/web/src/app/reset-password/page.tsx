"use client";

import { FormEvent, Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useLocaleStore } from "@/stores/locale-store";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = useMemo(() => params.get("token") ?? "", [params]);
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError(ar ? "رابط غير صالح" : "Invalid reset link");
      return;
    }
    if (password.length < 8) {
      setError(
        ar ? "كلمة المرور 8 أحرف على الأقل" : "Password must be at least 8 characters",
      );
      return;
    }
    if (password !== confirm) {
      setError(ar ? "كلمتا المرور غير متطابقتين" : "Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Reset failed");
      setDone(true);
      setTimeout(() => router.replace("/login"), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-glass">
      <div className="mb-6 flex flex-col items-center gap-1.5">
        <BrandLogo size={64} priority />
        <h1 className="text-center text-[22px] font-semibold text-[#071D27]">
          {ar ? "تعيين كلمة مرور جديدة" : "Set a new password"}
        </h1>
      </div>

      {done ? (
        <p className="text-center text-[13px] text-[#071D27]/75">
          {ar
            ? "تم تحديث كلمة المرور. جاري التحويل لتسجيل الدخول…"
            : "Password updated. Redirecting to sign in…"}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="auth-lux-stack">
            <label className={`auth-lux-field ${password ? "is-filled" : ""}`}>
              <span className="auth-lux-label">
                {ar ? "كلمة المرور الجديدة" : "New password"}
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                dir="ltr"
              />
            </label>
            <label className={`auth-lux-field ${confirm ? "is-filled" : ""}`}>
              <span className="auth-lux-label">
                {ar ? "تأكيد كلمة المرور" : "Confirm password"}
              </span>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
                dir="ltr"
              />
            </label>
          </div>
          {error ? (
            <p className="text-[12px] text-[var(--semantic-danger-fg)]" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="auth-lux-btn" disabled={loading}>
            {loading
              ? ar
                ? "جاري الحفظ…"
                : "Saving…"
              : ar
                ? "حفظ كلمة المرور"
                : "Save password"}
          </button>
          <p className="text-center text-[12px]">
            <Link href="/login" className="underline-offset-2 hover:underline">
              {ar ? "العودة لتسجيل الدخول" : "Back to sign in"}
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="auth-stage">
      <div className="auth-dot-field" />
      <div className="auth-stage-inner">
        <Suspense
          fallback={
            <div className="auth-glass p-6 text-center text-[13px] text-[var(--text-taupe)]">
              Loading…
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
