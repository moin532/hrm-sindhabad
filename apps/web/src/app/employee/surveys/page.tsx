"use client";

import { useState } from "react";
import Link from "next/link";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";

type SurveyQ = {
  id: string;
  prompt: string;
  questionType: string;
  required: boolean;
  scaleMin: number;
  scaleMax: number;
};

type Invite = {
  invitationId: string;
  status: string;
  completedAt?: string | null;
  survey: {
    id: string;
    code: string;
    titleEn: string;
    titleAr?: string | null;
    description?: string | null;
    instructions?: string | null;
    surveyType: string;
    privacyMode: string;
    endDate?: string | null;
    questions: SurveyQ[];
  };
};

export default function EmployeeSurveysPage() {
  const { accessToken, activeCompany } = useAuthStore();
  const { data, reload, error, loading } =
    useCompanyApi<Invite[]>("/engagement/my/surveys");
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(surveyId: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiPost<{ message?: string; receipt?: string }>(
        `/engagement/surveys/${surveyId}/submit`,
        accessToken,
        { answers },
        activeCompany.id,
      );
      setMsg(
        res.receipt
          ? `${res.message ?? "Submitted"} (receipt ${res.receipt})`
          : res.message ?? "Submitted",
      );
      setAnswers({});
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EmployeeServiceFrame
      titleEn="Surveys"
      titleAr="الاستبيانات"
      descriptionEn="Surveys assigned to you. Anonymous surveys never store your identity with your answers."
      descriptionAr="الاستبيانات المعيّنة لك. الاستبيانات المجهولة لا تخزّن هويتك مع إجاباتك."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/engagement" className="dash-chip">
            Engagement
          </Link>
          <Link href="/employee/requests" className="dash-chip">
            My Requests
          </Link>
        </div>
      }
    >
      {({ ar }) => (
        <div className="space-y-4">
          {msg && (
            <div className="rounded-xl border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-[12px] text-[var(--semantic-info-fg)]">
              {msg}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px]">
              {error}
            </div>
          )}
          {loading && (
            <div className="hr-card p-5 text-sm opacity-70">
              {ar ? "جاري التحميل…" : "Loading…"}
            </div>
          )}
          {!loading && (data ?? []).length === 0 && (
            <div className="hr-card p-5 text-sm text-[var(--text-taupe)]">
              {ar
                ? "لا توجد استبيانات مرتبطة بملفك حالياً."
                : "No surveys linked to your profile yet."}
            </div>
          )}
          {(data ?? []).map((inv) => (
            <div key={inv.invitationId} className="hr-card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-medium text-[#071D27]">
                    {ar && inv.survey.titleAr
                      ? inv.survey.titleAr
                      : inv.survey.titleEn}
                  </div>
                  <div className="mt-1 text-[12px] text-[#071D27]/60">
                    {inv.survey.privacyMode} · {inv.survey.surveyType}
                    {inv.survey.endDate
                      ? ` · due ${String(inv.survey.endDate).slice(0, 10)}`
                      : ""}
                  </div>
                </div>
                <StatusBadge status={inv.status} />
              </div>
              {inv.survey.instructions && (
                <p className="text-[12px] text-[var(--text-taupe)]">
                  {inv.survey.instructions}
                </p>
              )}
              {inv.survey.privacyMode === "ANONYMOUS" && (
                <div className="rounded-lg border border-[var(--semantic-success)] bg-[var(--semantic-success-bg)] px-3 py-2 text-[12px] text-[var(--semantic-success-fg)]">
                  {ar
                    ? "هذا الاستبيان مجهول: لن تُربط إجاباتك بهويتك."
                    : "This survey is anonymous: your answers are not linked to your identity."}
                </div>
              )}
              {inv.status !== "COMPLETED" &&
                inv.survey.questions.map((q) => (
                  <div key={q.id} className="space-y-1">
                    <label className="text-[13px]">
                      {q.prompt}
                      {q.required ? " *" : ""}
                    </label>
                    {q.questionType === "TEXT" ? (
                      <textarea
                        className={fieldClass}
                        rows={3}
                        value={String(answers[q.id] ?? "")}
                        onChange={(e) =>
                          setAnswers({ ...answers, [q.id]: e.target.value })
                        }
                      />
                    ) : (
                      <select
                        className={fieldClass}
                        value={String(answers[q.id] ?? "")}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            [q.id]: Number(e.target.value),
                          })
                        }
                      >
                        <option value="">—</option>
                        {Array.from(
                          { length: q.scaleMax - q.scaleMin + 1 },
                          (_, i) => q.scaleMin + i,
                        ).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              {inv.status !== "COMPLETED" ? (
                <button
                  type="button"
                  className="dash-chip"
                  disabled={busy}
                  onClick={() => submit(inv.survey.id)}
                >
                  {ar ? "إرسال" : "Submit"}
                </button>
              ) : (
                <div className="text-[12px] text-[#071D27]/60">
                  {ar ? "تم الإرسال" : "Completed"}
                  {inv.completedAt
                    ? ` · ${String(inv.completedAt).slice(0, 16)}`
                    : ""}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </EmployeeServiceFrame>
  );
}
