"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { API_BASE, absoluteApiUrlWithToken } from "@/lib/api-base";
import { BRAND } from "@/config/branding";

type ProgramMeta = {
  titleEn: string;
  titleAr?: string | null;
  description?: string | null;
  passScore: number;
  modules: Array<{ sortOrder: number; titleEn: string; summary?: string | null }>;
};

type LearnerState = {
  program: {
    titleEn: string;
    description?: string | null;
    passScore: number;
    slug: string;
  };
  currentStep: number;
  modules: Array<{
    sortOrder: number;
    titleEn: string;
    summary?: string | null;
    pdfUrl?: string | null;
    pdfFileName?: string | null;
    done: boolean;
  }>;
  quizUnlocked: boolean;
  quizCompleted: boolean;
  quizScorePct?: number | null;
  quizPassed?: boolean | null;
  questions: Array<{ id: string; relatedModule: number; questionText: string }>;
};

const tokenKey = (slug: string) => `${BRAND.learnTokenPrefix}${slug}`;

async function learnFetch<T>(
  path: string,
  init?: RequestInit & { token?: string },
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string>),
  };
  if (init?.token) headers["X-Learn-Token"] = init.token;
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export default function LearnPortalPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [meta, setMeta] = useState<ProgramMeta | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<LearnerState | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<{
    scorePct: number;
    passed: boolean;
    passScore: number;
    correct: number;
    total: number;
  } | null>(null);

  const loadState = useCallback(
    async (t: string) => {
      const s = await learnFetch<LearnerState>(`/learn/${slug}/me`, { token: t });
      setState(s);
      return s;
    },
    [slug],
  );

  useEffect(() => {
    if (!slug) return;
    learnFetch<ProgramMeta>(`/learn/${slug}`)
      .then(setMeta)
      .catch((err) => setError(err instanceof Error ? err.message : "Not found"));
    const saved = localStorage.getItem(tokenKey(slug));
    if (saved) {
      setToken(saved);
      loadState(saved).catch(() => {
        localStorage.removeItem(tokenKey(slug));
        setToken(null);
      });
    }
  }, [slug, loadState]);

  const activeModule = useMemo(() => {
    if (!state || state.currentStep > 3) return null;
    return state.modules.find((m) => m.sortOrder === state.currentStep) ?? null;
  }, [state]);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await learnFetch<{ token: string; program: LearnerState }>(
        `/learn/${slug}/login`,
        { method: "POST", body: JSON.stringify({ email, password }) },
      );
      localStorage.setItem(tokenKey(slug), res.token);
      setToken(res.token);
      setState(res.program);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  async function completeCourse() {
    if (!token || !activeModule) return;
    setBusy(true);
    setError(null);
    try {
      const res = await learnFetch<{ state: LearnerState }>(
        `/learn/${slug}/complete-module`,
        {
          method: "POST",
          token,
          body: JSON.stringify({ sortOrder: activeModule.sortOrder }),
        },
      );
      setState(res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark complete");
    } finally {
      setBusy(false);
    }
  }

  async function submitQuiz(e: FormEvent) {
    e.preventDefault();
    if (!token || !state) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        answers: state.questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] ?? "",
        })),
      };
      const res = await learnFetch<{
        scorePct: number;
        passed: boolean;
        passScore: number;
        correct: number;
        total: number;
        state: LearnerState;
        alreadySubmitted?: boolean;
      }>(`/learn/${slug}/quiz`, {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      });
      setQuizResult({
        scorePct: res.scorePct,
        passed: res.passed,
        passScore: res.passScore,
        correct: res.correct,
        total: res.total,
      });
      setState(res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quiz submit failed");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    if (slug) localStorage.removeItem(tokenKey(slug));
    setToken(null);
    setState(null);
    setQuizResult(null);
    setAnswers({});
  }

  if (error && !meta) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f2f2f2] p-6">
        <div className="hr-card max-w-md p-6 text-center text-[14px] text-[var(--semantic-danger-fg)]">{error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,#f2f2f2_0%,#e8eee9_45%,#f7f6f4_100%)]">
      <header className="border-b border-[#071D27]/08 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              {BRAND.learnerLabelEn}
            </p>
            <h1 className="text-[18px] font-semibold text-[#071D27]">
              {meta?.titleEn ?? "Training"}
            </h1>
          </div>
          {token ? (
            <button type="button" className="dash-chip" onClick={logout}>
              Sign out
            </button>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {!token || !state ? (
          <div className="mx-auto max-w-md rounded-[15px] bg-white p-6 shadow-[0_12px_40px_rgba(7,29,39,0.08)]">
            <h2 className="text-[16px] font-semibold text-[#071D27]">Temporary login</h2>
            <p className="mt-1 text-[13px] text-[var(--text-taupe)]">
              Use the email and temporary password provided by HR to open this learning path.
            </p>
            {meta?.description ? (
              <p className="mt-3 text-[13px] text-[var(--text-taupe)]">{meta.description}</p>
            ) : null}
            <ol className="mt-4 space-y-1 text-[12px] text-[var(--text-taupe)]">
              {(meta?.modules ?? []).map((m) => (
                <li key={m.sortOrder}>
                  {m.sortOrder}. {m.titleEn}
                </li>
              ))}
              <li>4. Final quiz (pass {meta?.passScore ?? 70}%)</li>
            </ol>
            <form className="mt-5 space-y-3" onSubmit={onLogin}>
              <input
                className="h-11 w-full rounded-lg border border-[#071D27]/12 px-3 text-[13px] outline-none focus:border-[#071D27]/3"
                placeholder="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="h-11 w-full rounded-lg border border-[#071D27]/12 px-3 text-[13px] outline-none focus:border-[#071D27]/3"
                placeholder="Temporary password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {error ? <p className="text-[12px] text-[var(--semantic-danger-fg)]">{error}</p> : null}
              <button
                type="submit"
                disabled={busy}
                className="dash-primary-btn h-11 w-full rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
              >
                Enter course
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-2 sm:grid-cols-4">
              {[1, 2, 3, 4].map((step) => {
                const label = step <= 3 ? `Course ${step}` : "Quiz";
                const done =
                  step <= 3
                    ? state.modules.find((m) => m.sortOrder === step)?.done
                    : state.quizCompleted;
                const current = state.currentStep === step || (step === 4 && state.currentStep >= 4 && !state.quizCompleted);
                return (
                  <div
                    key={step}
                    className={`rounded-xl px-3 py-3 text-center text-[12px] font-semibold ${
                      done
                        ? "status-chip status-chip--success"
                        : current
                          ? "bg-[#071D27] text-white"
                          : "bg-white text-[var(--text-muted)]"
                    }`}
                  >
                    {label}
                  </div>
                );
              })}
            </div>

            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-[var(--semantic-danger-fg)]">
                {error}
              </div>
            ) : null}

            {activeModule ? (
              <section className="rounded-[15px] bg-white p-5 shadow-[0_8px_30px_rgba(7,29,39,0.06)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Course {activeModule.sortOrder} of 3
                </p>
                <h2 className="mt-1 text-[18px] font-semibold text-[#071D27]">
                  {activeModule.titleEn}
                </h2>
                {activeModule.summary ? (
                  <p className="mt-2 text-[13px] text-[var(--text-taupe)]">{activeModule.summary}</p>
                ) : null}

                {activeModule.pdfUrl ? (
                  <div className="mt-4 overflow-hidden rounded-lg border border-[#071D27]/10">
                    <iframe
                      title={activeModule.titleEn}
                      src={absoluteApiUrlWithToken(activeModule.pdfUrl, token)}
                      className="h-[70vh] w-full bg-[#f7f6f4]"
                    />
                    <div className="flex justify-between gap-2 border-t border-[#071D27]/08 bg-[#f7f6f4] px-3 py-2">
                      <a
                        className="text-[12px] font-medium text-[var(--semantic-success)] underline"
                        href={absoluteApiUrlWithToken(activeModule.pdfUrl, token)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open PDF in new tab
                      </a>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {activeModule.pdfFileName}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-[13px] text-[var(--semantic-danger-fg)]">PDF not available for this course.</p>
                )}

                <button
                  type="button"
                  disabled={busy || !activeModule.pdfUrl}
                  onClick={completeCourse}
                  className="dash-primary-btn mt-4 h-11 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
                >
                  {activeModule.sortOrder === 3
                    ? "Finish course 3 · start quiz"
                    : `Mark course ${activeModule.sortOrder} complete · continue`}
                </button>
              </section>
            ) : null}

            {state.quizUnlocked && !state.quizCompleted ? (
              <section className="rounded-[15px] bg-white p-5 shadow-[0_8px_30px_rgba(7,29,39,0.06)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Final assessment
                </p>
                <h2 className="mt-1 text-[18px] font-semibold text-[#071D27]">
                  Answer from courses 1–3
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-taupe)]">
                  Type your answers. You need {state.program.passScore}% to pass.
                </p>
                <form className="mt-5 space-y-4" onSubmit={submitQuiz}>
                  {state.questions.map((q, i) => (
                    <div key={q.id} className="rounded-lg border border-[#071D27]/1 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                        Q{i + 1} · from course {q.relatedModule}
                      </p>
                      <p className="mt-1 text-[14px] font-medium text-[#071D27]">
                        {q.questionText}
                      </p>
                      <input
                        className="mt-2 h-10 w-full rounded-lg border border-[#071D27]/12 px-3 text-[13px] outline-none focus:border-[#071D27]/3"
                        placeholder="Type your answer"
                        value={answers[q.id] ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        required
                      />
                    </div>
                  ))}
                  <button
                    type="submit"
                    disabled={busy}
                    className="dash-primary-btn h-11 rounded-[0.9rem] px-5 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
                  >
                    Submit quiz · get score
                  </button>
                </form>
              </section>
            ) : null}

            {(state.quizCompleted || quizResult) && (
              <section className="rounded-[15px] bg-white p-6 text-center shadow-[0_8px_30px_rgba(7,29,39,0.06)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Learning score
                </p>
                <p
                  className={`mt-2 text-[48px] font-semibold leading-none ${
                    (quizResult?.passed ?? state.quizPassed)
                      ? "text-[var(--charcoal)]"
                      : "text-[#D21F1F]"
                  }`}
                >
                  {quizResult?.scorePct ?? state.quizScorePct ?? 0}%
                </p>
                <p className="mt-3 text-[14px] text-[#071D27]/7">
                  {(quizResult?.passed ?? state.quizPassed)
                    ? "Passed — you met the course learning threshold."
                    : `Not passed yet — required ${quizResult?.passScore ?? state.program.passScore}%.`}
                </p>
                {quizResult ? (
                  <p className="mt-1 text-[12px] text-[#071D27]/5">
                    {quizResult.correct} of {quizResult.total} answers correct
                  </p>
                ) : null}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
