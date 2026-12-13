"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useLocaleStore } from "@/stores/locale-store";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export default function SignupPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const [form, setForm] = useState({
    companyName: "",
    companyNameAr: "",
    fullName: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.password.length < 8) {
      setError(ar ? "كلمة المرور 8 أحرف على الأقل" : "Password must be at least 8 characters");
      return;
    }
    if (form.password !== form.confirm) {
      setError(ar ? "كلمتا المرور غير متطابقتين" : "Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: form.companyName,
          companyNameAr: form.companyNameAr || undefined,
          fullName: form.fullName,
          email: form.email,
          password: form.password,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(body.message) ? body.message.join(", ") : body.message;
        throw new Error(msg ?? "Sign-up failed");
      }
      setDone(body.message ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-up failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-stage">
      <div className="auth-dot-field" />
      <div className="auth-stage-inner">
        <div className="auth-glass">
          <div className="mb-6 flex flex-col items-center gap-1.5">
            <BrandLogo size={56} priority />
            <h1 className="text-center text-[22px] font-semibold text-[#071D27]">
              {ar ? "إنشاء حساب شركة" : "Create your company account"}
            </h1>
            <p className="text-center text-[12px] text-[#071D27]/60">
              {ar
                ? "ابدأ بشركتك وأنشئ حساب المدير. سنرسل رابط تأكيد إلى بريدك."
                : "Set up your company and admin account. We will email you a confirmation link."}
            </p>
          </div>

          {done ? (
            <div className="space-y-4 text-center">
              <p className="text-[13px] text-[#071D27]/80">{done}</p>
              <p className="text-[12px] text-[#071D27]/60">
                {ar ? "لم تصلك الرسالة؟ تحقق من مجلد الرسائل غير المرغوب فيها." : "Did not get the email? Check your spam folder."}
              </p>
              <Link href="/verify-email" className="auth-lux-btn inline-flex justify-center">
                {ar ? "إعادة إرسال رابط التأكيد" : "Resend confirmation link"}
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5">
              <div className="auth-lux-stack">
                <label className={`auth-lux-field ${form.companyName ? "is-filled" : ""}`}>
                  <span className="auth-lux-label">{ar ? "اسم الشركة (إنجليزي)" : "Company name (English)"}</span>
                  <input value={form.companyName} onChange={set("companyName")} required minLength={2} />
                </label>
                <label className={`auth-lux-field ${form.companyNameAr ? "is-filled" : ""}`}>
                  <span className="auth-lux-label">{ar ? "اسم الشركة (عربي، اختياري)" : "Company name (Arabic, optional)"}</span>
                  <input value={form.companyNameAr} onChange={set("companyNameAr")} dir="rtl" />
                </label>
                <label className={`auth-lux-field ${form.fullName ? "is-filled" : ""}`}>
                  <span className="auth-lux-label">{ar ? "اسمك الكامل" : "Your full name"}</span>
                  <input value={form.fullName} onChange={set("fullName")} required minLength={2} />
                </label>
                <label className={`auth-lux-field ${form.email ? "is-filled" : ""}`}>
                  <span className="auth-lux-label">{ar ? "البريد الإلكتروني للعمل" : "Work email"}</span>
                  <input type="email" value={form.email} onChange={set("email")} required dir="ltr" autoComplete="email" />
                </label>
                <label className={`auth-lux-field ${form.password ? "is-filled" : ""}`}>
                  <span className="auth-lux-label">{ar ? "كلمة المرور" : "Password"}</span>
                  <input type="password" value={form.password} onChange={set("password")} required minLength={8} dir="ltr" autoComplete="new-password" />
                </label>
                <label className={`auth-lux-field ${form.confirm ? "is-filled" : ""}`}>
                  <span className="auth-lux-label">{ar ? "تأكيد كلمة المرور" : "Confirm password"}</span>
                  <input type="password" value={form.confirm} onChange={set("confirm")} required minLength={8} dir="ltr" autoComplete="new-password" />
                </label>
              </div>
              {error ? (
                <p className="text-[12px] text-[var(--semantic-danger-fg)]" role="alert">
                  {error}
                </p>
              ) : null}
              <button type="submit" className="auth-lux-btn" disabled={loading}>
                {loading ? (ar ? "جاري الإنشاء…" : "Creating…") : ar ? "إنشاء الحساب" : "Create account"}
              </button>
              <p className="text-center text-[12px]">
                <Link href="/login" className="underline-offset-2 hover:underline">
                  {ar ? "لديك حساب بالفعل؟ تسجيل الدخول" : "Already have an account? Sign in"}
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
