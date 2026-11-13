"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { absoluteApiUrlWithToken } from "@/lib/api-base";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type ModuleForm = {
  id?: string;
  sortOrder: number;
  titleEn: string;
  summary: string;
  pdfUrl?: string | null;
  pdfFileName?: string | null;
  pdfBase64?: string;
};

type QuestionForm = {
  relatedModule: number;
  questionText: string;
  correctAnswer: string;
};

type Program = {
  id: string;
  code: string;
  titleEn: string;
  titleAr?: string | null;
  description?: string | null;
  slug: string;
  isPublished: boolean;
  passScore: number;
  modules: ModuleForm[];
  questions: Array<QuestionForm & { id?: string; sortOrder?: number }>;
  accesses?: Array<{
    id: string;
    email: string;
    fullName?: string | null;
    tempPassword?: string | null;
    progress?: { currentStep: number; quizScorePct?: number | null; quizPassed?: boolean | null } | null;
  }>;
  _count?: { accesses: number };
};

const defaultModules = (): ModuleForm[] =>
  [1, 2, 3].map((n) => ({
    sortOrder: n,
    titleEn: `Course ${n}`,
    summary: "",
    pdfUrl: null,
    pdfFileName: null,
  }));

function readPdfAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read PDF"));
    reader.readAsDataURL(file);
  });
}

export default function TrainingPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const { data, loading, error, reload, companyId } = useCompanyApi<Program[]>(
    "/training/programs",
  );

  const [viewing, setViewing] = useState<Program | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [issued, setIssued] = useState<{
    email: string;
    tempPassword: string;
    learnUrlPath: string;
    slug: string;
  } | null>(null);

  const [code, setCode] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [description, setDescription] = useState("");
  const [passScore, setPassScore] = useState(70);
  const [modules, setModules] = useState<ModuleForm[]>(defaultModules);
  const [questions, setQuestions] = useState<QuestionForm[]>([
    { relatedModule: 1, questionText: "", correctAnswer: "" },
    { relatedModule: 2, questionText: "", correctAnswer: "" },
    { relatedModule: 3, questionText: "", correctAnswer: "" },
  ]);
  const [issueEmail, setIssueEmail] = useState("");
  const [issueName, setIssueName] = useState("");

  const origin = useMemo(
    () => (typeof window !== "undefined" ? window.location.origin : ""),
    [],
  );

  function resetBuilder() {
    setEditingId(null);
    setCode("");
    setTitleEn("");
    setDescription("");
    setPassScore(70);
    setModules(defaultModules());
    setQuestions([
      { relatedModule: 1, questionText: "", correctAnswer: "" },
      { relatedModule: 2, questionText: "", correctAnswer: "" },
      { relatedModule: 3, questionText: "", correctAnswer: "" },
    ]);
    setIssueEmail("");
    setIssueName("");
  }

  function openCreate() {
    resetBuilder();
    setBuilderOpen(true);
  }

  async function openEdit(row: Program) {
    setViewing(null);
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      const full = await apiGet<Program>(`/training/programs/${row.id}`, accessToken, companyId);
      setEditingId(full.id);
      setCode(full.code);
      setTitleEn(full.titleEn);
      setDescription(full.description ?? "");
      setPassScore(full.passScore);
      const mods = [1, 2, 3].map((n) => {
        const m = full.modules.find((x) => x.sortOrder === n);
        return {
          id: m?.id,
          sortOrder: n,
          titleEn: m?.titleEn ?? `Course ${n}`,
          summary: m?.summary ?? "",
          pdfUrl: m?.pdfUrl,
          pdfFileName: m?.pdfFileName,
        };
      });
      setModules(mods);
      setQuestions(
        full.questions.length
          ? full.questions.map((q) => ({
              relatedModule: q.relatedModule,
              questionText: q.questionText,
              correctAnswer: q.correctAnswer,
            }))
          : [
              { relatedModule: 1, questionText: "", correctAnswer: "" },
              { relatedModule: 2, questionText: "", correctAnswer: "" },
              { relatedModule: 3, questionText: "", correctAnswer: "" },
            ],
      );
      setBuilderOpen(true);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to load program");
    } finally {
      setBusy(false);
    }
  }

  async function onPdfPick(index: number, file: File | null) {
    if (!file) return;
    if (file.type !== "application/pdf") {
      alert("Please attach a PDF file");
      return;
    }
    const pdfBase64 = await readPdfAsBase64(file);
    setModules((prev) =>
      prev.map((m, i) =>
        i === index
          ? { ...m, pdfBase64, pdfFileName: file.name, pdfUrl: m.pdfUrl }
          : m,
      ),
    );
  }

  async function saveProgram() {
    if (!accessToken || !companyId) return;
    if (!titleEn.trim() || !code.trim()) {
      alert("Code and title are required");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        code,
        titleEn,
        description,
        passScore,
        modules: modules.map((m) => ({
          id: m.id,
          sortOrder: m.sortOrder,
          titleEn: m.titleEn,
          summary: m.summary,
          pdfUrl: m.pdfUrl ?? undefined,
          pdfFileName: m.pdfFileName ?? undefined,
          pdfBase64: m.pdfBase64,
        })),
        questions: questions.filter((q) => q.questionText.trim() && q.correctAnswer.trim()),
      };
      if (editingId) {
        await apiPatch(`/training/programs/${editingId}`, accessToken, payload, companyId);
      } else {
        const created = await apiPost<Program>(
          "/training/programs",
          accessToken,
          payload,
          companyId,
        );
        setEditingId(created.id);
      }
      reload();
      alert("Program saved. Attach all 3 PDFs, add questions, then generate a learner link.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function issueAccess() {
    if (!accessToken || !companyId || !editingId) {
      alert("Save the program first");
      return;
    }
    if (!issueEmail.trim()) {
      alert("Enter learner email");
      return;
    }
    setBusy(true);
    try {
      const res = await apiPost<{
        email: string;
        tempPassword: string;
        learnUrlPath: string;
        slug: string;
      }>(
        `/training/programs/${editingId}/access`,
        accessToken,
        { email: issueEmail.trim(), fullName: issueName.trim() || undefined, expiresInDays: 30 },
        companyId,
      );
      setIssued(res);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not issue access");
    } finally {
      setBusy(false);
    }
  }

  async function removeProgram() {
    if (!accessToken || !companyId || !editingId) return;
    setBusy(true);
    try {
      await apiDelete(`/training/programs/${editingId}`, accessToken, companyId);
      setConfirmDelete(false);
      setBuilderOpen(false);
      resetBuilder();
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    // keep activeCompany referenced for HMR clarity
    void activeCompany?.id;
  }, [activeCompany]);

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "التدريب الآلي" : "Automated training"}
        description={
          locale === "ar"
            ? "ارفق 3 دورات PDF، أضف أسئلة، وأنشئ رابط دخول مؤقت للمتدرب."
            : "Attach 3 PDF courses, add quiz questions, generate a shareable link with temporary learner login."
        }
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            New learning path
          </button>
        }
      />

      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}

      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No learning paths yet"
        onRowClick={(r) => setViewing(r)}
        columns={[
          { key: "code", header: "Code", render: (r) => r.code },
          { key: "title", header: "Program", render: (r) => r.titleEn },
          {
            key: "pdfs",
            header: "PDFs",
            render: (r) => `${r.modules?.filter((m) => m.pdfUrl).length ?? 0}/3`,
          },
          {
            key: "q",
            header: "Questions",
            render: (r) => r.questions?.length ?? 0,
          },
          {
            key: "learners",
            header: "Learners",
            render: (r) => r._count?.accesses ?? 0,
          },
          {
            key: "pub",
            header: "Status",
            render: (r) => (
              <StatusBadge status={r.isPublished ? "PUBLISHED" : "DRAFT"} />
            ),
          },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <RowActions onView={() => setViewing(r)} onEdit={() => openEdit(r)} />
            ),
          },
        ]}
      />

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={viewing?.titleEn ?? ""}
        subtitle={viewing?.code}
        fields={[
          { label: "Slug", value: viewing?.slug },
          {
            label: "Learn link",
            value: viewing ? `${origin}/learn/${viewing.slug}` : "—",
          },
          {
            label: "PDFs",
            value: `${viewing?.modules?.filter((m) => m.pdfUrl).length ?? 0} / 3 attached`,
          },
          { label: "Questions", value: viewing?.questions?.length ?? 0 },
          { label: "Pass score", value: `${viewing?.passScore ?? 70}%` },
          {
            label: "Status",
            value: viewing ? (
              <StatusBadge status={viewing.isPublished ? "PUBLISHED" : "DRAFT"} />
            ) : (
              "—"
            ),
          },
        ]}
        onClose={() => setViewing(null)}
        onEdit={() => viewing && openEdit(viewing)}
      />

      {builderOpen ? (
        <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[#071D27]/40 p-4 py-8">
          <div className="hr-card w-full max-w-3xl space-y-5 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  {editingId ? "Edit learning path" : "Create learning path"}
                </p>
                <h3 className="mt-0.5 text-[16px] font-semibold text-[#071D27]">
                  3 PDF courses → temp login → quiz score
                </h3>
              </div>
              {editingId ? (
                <button
                  type="button"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)]"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className={fieldClass}
                placeholder="Code (e.g. SAFETY-101)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={Boolean(editingId)}
              />
              <input
                className={fieldClass}
                placeholder="Program title"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>
            <textarea
              className={`${fieldClass} h-20 py-2`}
              placeholder="Description for learners"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <label className="block text-[12px] text-[var(--text-taupe)]">
              Pass score %
              <input
                type="number"
                min={1}
                max={100}
                className={`${fieldClass} mt-1`}
                value={passScore}
                onChange={(e) => setPassScore(Number(e.target.value))}
              />
            </label>

            <div className="space-y-3 border-t border-[#071D27]/8 pt-4">
              <h4 className="text-[13px] font-semibold text-[#071D27]">
                Courses 1 → 2 → 3 (PDF required)
              </h4>
              {modules.map((m, idx) => (
                <div key={m.sortOrder} className="rounded-lg border border-[#071D27]/10 bg-[#f7f6f4] p-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Course {m.sortOrder}
                  </p>
                  <input
                    className={fieldClass}
                    placeholder={`Course ${m.sortOrder} title`}
                    value={m.titleEn}
                    onChange={(e) =>
                      setModules((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, titleEn: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <textarea
                    className={`${fieldClass} mt-2 h-16 py-2`}
                    placeholder="Short summary"
                    value={m.summary}
                    onChange={(e) =>
                      setModules((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, summary: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      accept="application/pdf"
                      className="text-[12px]"
                      onChange={(e) => onPdfPick(idx, e.target.files?.[0] ?? null)}
                    />
                    {m.pdfFileName || m.pdfUrl ? (
                      <span className="text-[12px] text-[var(--charcoal)]">
                        {m.pdfBase64
                          ? `Ready to upload: ${m.pdfFileName}`
                          : m.pdfUrl
                            ? (
                                <a
                                  className="underline"
                                  href={absoluteApiUrlWithToken(m.pdfUrl, accessToken)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {m.pdfFileName ?? "View PDF"}
                                </a>
                              )
                            : null}
                      </span>
                    ) : (
                      <span className="text-[12px] text-[var(--semantic-danger-fg)]">No PDF yet</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-[#071D27]/8 pt-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[13px] font-semibold text-[#071D27]">
                  Quiz questions (type answers expected from courses 1–3)
                </h4>
                <button
                  type="button"
                  className="dash-chip"
                  onClick={() =>
                    setQuestions((q) => [
                      ...q,
                      { relatedModule: 1, questionText: "", correctAnswer: "" },
                    ])
                  }
                >
                  Add question
                </button>
              </div>
              {questions.map((q, idx) => (
                <div key={idx} className="grid gap-2 rounded-lg border border-[#071D27]/10 p-3 sm:grid-cols-[110px_1fr_1fr_auto]">
                  <select
                    className={fieldClass}
                    value={q.relatedModule}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, relatedModule: Number(e.target.value) }
                            : x,
                        ),
                      )
                    }
                  >
                    <option value={1}>Course 1</option>
                    <option value={2}>Course 2</option>
                    <option value={3}>Course 3</option>
                  </select>
                  <input
                    className={fieldClass}
                    placeholder="Question"
                    value={q.questionText}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, questionText: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <input
                    className={fieldClass}
                    placeholder="Correct answer"
                    value={q.correctAnswer}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, correctAnswer: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="dash-chip"
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {editingId ? (
              <div className="space-y-2 rounded-lg border border-dashed border-[#071D27]/15 bg-[#f7f6f4] p-4">
                <h4 className="text-[13px] font-semibold text-[#071D27]">
                  Generate learner link + temporary login
                </h4>
                <p className="text-[12px] text-[var(--text-taupe)]">
                  Learner opens the link, signs in with the temp email/password, finishes courses
                  1→2→3, then takes the quiz for a % score.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className={fieldClass}
                    placeholder="Learner email"
                    value={issueEmail}
                    onChange={(e) => setIssueEmail(e.target.value)}
                  />
                  <input
                    className={fieldClass}
                    placeholder="Full name (optional)"
                    value={issueName}
                    onChange={(e) => setIssueName(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  className="dash-chip"
                  onClick={issueAccess}
                >
                  Generate access
                </button>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-[#071D27]/8 pt-3">
              <button
                type="button"
                className="dash-chip"
                onClick={() => {
                  setBuilderOpen(false);
                  resetBuilder();
                }}
              >
                Close
              </button>
              <button
                type="button"
                disabled={busy}
                className="dash-primary-btn h-9 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
                onClick={saveProgram}
              >
                {editingId ? "Save path" : "Create path"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {issued ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#071D27]/45 p-4">
          <div className="hr-card w-full max-w-md space-y-3 p-5">
            <h3 className="text-[15px] font-semibold text-[#071D27]">Learner access ready</h3>
            <p className="text-[12px] text-[#071D27]/60">
              Share these credentials once — the temporary password is shown here for admin convenience.
            </p>
            <div className="rounded-lg bg-[#f7f6f4] p-3 text-[13px]">
              <p>
                <span className="text-[var(--text-taupe)]">Link: </span>
                <a
                  className="font-medium text-[var(--semantic-success)] underline"
                  href={`${origin}${issued.learnUrlPath}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {origin}
                  {issued.learnUrlPath}
                </a>
              </p>
              <p className="mt-2">
                <span className="text-[var(--text-taupe)]">Email: </span>
                {issued.email}
              </p>
              <p className="mt-1">
                <span className="text-[var(--text-taupe)]">Temp password: </span>
                <code className="rounded bg-white px-1.5 py-0.5">{issued.tempPassword}</code>
              </p>
            </div>
            <button type="button" className="dash-primary-btn h-9 w-full rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.16em]" onClick={() => setIssued(null)}>
              Done
            </button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete learning path?"
        message="This removes courses, quiz questions, and learner access for this program."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={removeProgram}
      />
    </div>
  );
}
