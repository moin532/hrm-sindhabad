"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet, apiPost } from "@/lib/api";
import { DocumentUploadField } from "@/components/media/DocumentUploadField";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Dash = {
  coursesPublished: number;
  coursesDraft?: number;
  coursesTotal?: number;
  enrollments: number;
  completed: number;
  completionRate: number;
  sessionsUpcoming: number;
  certificates: number;
  overdueMandatory: number;
  budgetAllocated: number;
  budgetSpent: number;
  budgetRemaining: number;
};

type Course = {
  id: string;
  code: string;
  titleEn: string;
  description?: string | null;
  category?: string | null;
  status: string;
  deliveryType: string;
  durationHours: number;
  cost: string | number;
  currency?: string;
  instructor?: string | null;
  provider?: string | null;
  mandatory: boolean;
  learningObjectives?: string | null;
  externalUrl?: string | null;
  materials?: unknown;
  passScore?: number;
  competencies?: Array<{ competency: { id: string; code: string; nameEn: string } }>;
  _count?: { enrollments: number; sessions: number; certificates?: number };
};

type Enrollment = {
  id: string;
  status: string;
  progressPct: number;
  course?: { id?: string; code: string; titleEn: string } | null;
  employee?: {
    id?: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type Session = {
  id: string;
  titleEn: string;
  startsAt: string;
  capacity: number;
  enrolledCount: number;
  status: string;
  venue?: string | null;
  course?: { code: string; titleEn: string } | null;
};

type Path = {
  id: string;
  code: string;
  nameEn: string;
  pathType: string;
  status?: string;
  items: Array<{ course: { titleEn: string; code?: string } }>;
};

type Cert = {
  id: string;
  certificateNo: string;
  titleEn: string;
  issuedAt: string;
  expiresAt?: string | null;
  verificationCode?: string | null;
  employee?: { employeeNumber: string; firstNameEn: string } | null;
  course?: { code: string } | null;
};

type Budget = {
  id: string;
  year: number;
  nameEn: string;
  allocatedAmount: string | number;
  spentAmount: string | number;
  currency: string;
};

type Assessment = {
  id: string;
  titleEn: string;
  passScore: number;
  course?: { code: string } | null;
  _count?: { questions: number; attempts: number };
};

type MyLearning = {
  enrollments: Enrollment[];
  certificates: Cert[];
  catalog: Course[];
  teamPending: Enrollment[];
};

const TABS = [
  "dashboard",
  "courses",
  "paths",
  "sessions",
  "enrollments",
  "assessments",
  "certificates",
  "compliance",
  "budgets",
  "gaps",
  "notices",
  "mine",
] as const;

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const emptyCourseForm = {
  code: "SAFE-01",
  titleEn: "Workplace Safety",
  description: "",
  category: "Compliance",
  deliveryType: "ONLINE",
  durationHours: "2",
  cost: "0",
  currency: "SAR",
  instructor: "",
  provider: "",
  learningObjectives: "",
  externalUrl: "",
  materials: "",
  mandatory: false,
  competencyId: "",
  passScore: "70",
};

export default function LearningPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can } = useAuthStore();
  const canWrite = can("training.write");
  const canRead = can("training.read") || canWrite || can("self_service.read");
  const [tab, setTab] = useState<(typeof TABS)[number]>("dashboard");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [takeQuiz, setTakeQuiz] = useState<{
    id: string;
    titleEn: string;
    questions: Array<{ id: string; prompt: string; questionType: string; options: string[] }>;
  } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q && (TABS as readonly string[]).includes(q)) {
      setTab(q as (typeof TABS)[number]);
    }
  }, []);

  const { data: dash, reload: reloadDash, companyId, error: dashErr, loading: dashLoading } =
    useCompanyApi<Dash>(canRead ? "/learning/dashboard" : null);
  const { data: courses, reload: reloadCourses, loading: coursesLoading, error: coursesErr } =
    useCompanyApi<Course[]>("/learning/courses");
  const { data: paths, reload: reloadPaths } =
    useCompanyApi<Path[]>("/learning/paths");
  const { data: sessions, reload: reloadSessions } =
    useCompanyApi<Session[]>("/learning/sessions");
  const { data: enrollments, reload: reloadEnroll } =
    useCompanyApi<Enrollment[]>("/learning/enrollments");
  const { data: assessments, reload: reloadAssess } =
    useCompanyApi<Assessment[]>("/learning/assessments");
  const { data: certificates, reload: reloadCerts } =
    useCompanyApi<Cert[]>("/learning/certificates");
  const { data: mandatory, reload: reloadMand } =
    useCompanyApi<
      Array<{
        id: string;
        scopeType: string;
        dueDate?: string | null;
        course?: { code: string; titleEn: string } | null;
      }>
    >("/learning/mandatory");
  const { data: budgets, reload: reloadBudgets } =
    useCompanyApi<Budget[]>("/learning/budgets");
  const { data: mine, reload: reloadMine } =
    useCompanyApi<MyLearning>("/learning/me");
  const { data: employees } = useCompanyApi<
    Array<{
      id: string;
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
    }>
  >("/employees?status=ACTIVE");
  const { data: competencies } = useCompanyApi<
    Array<{ id: string; code: string; nameEn: string }>
  >("/pm/competencies");

  const [courseForm, setCourseForm] = useState(emptyCourseForm);
  const [pathForm, setPathForm] = useState({
    code: "ONBOARD",
    nameEn: "New hire path",
    pathType: "ONBOARDING",
    courseId: "",
  });
  const [sessionForm, setSessionForm] = useState({
    courseId: "",
    titleEn: "Classroom session",
    startsAt: "",
    endsAt: "",
    capacity: "15",
    venue: "HQ Training Room",
  });
  const [enrollForm, setEnrollForm] = useState({
    courseId: "",
    employeeId: "",
  });
  const [assessForm, setAssessForm] = useState({
    courseId: "",
    titleEn: "Safety quiz",
    q1: "Is PPE required in the workplace?",
    q2: "Select all that apply: hard hat",
  });
  const [budgetForm, setBudgetForm] = useState({
    year: String(new Date().getFullYear()),
    nameEn: "Annual L&D",
    allocatedAmount: "50000",
  });
  const [mandForm, setMandForm] = useState({
    courseId: "",
    scopeType: "COMPANY",
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });
  const [gapEmployeeId, setGapEmployeeId] = useState("");
  const [gapResult, setGapResult] = useState<{
    gaps: Array<{ nameEn: string; gap: number }>;
    recommendations: Array<{
      competencyName: string;
      course: { titleEn: string; code: string };
    }>;
  } | null>(null);
  const [noticeForm, setNoticeForm] = useState({
    title: "Learning update",
    body: "",
    scope: "COMPANY",
    employeeId: "",
    courseId: "",
  });
  const [materialCourseId, setMaterialCourseId] = useState("");
  const [materialTitle, setMaterialTitle] = useState("");

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = courses ?? [];
    if (!q) return rows;
    return rows.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.titleEn.toLowerCase().includes(q) ||
        (c.category ?? "").toLowerCase().includes(q),
    );
  }, [courses, search]);

  async function post(path: string, body: Record<string, unknown> = {}) {
    if (!accessToken || !companyId) return null;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiPost(path, accessToken, body, companyId);
      setMsg(ar ? "تم بنجاح" : "Saved successfully");
      reloadDash();
      reloadCourses();
      reloadPaths();
      reloadSessions();
      reloadEnroll();
      reloadAssess();
      reloadCerts();
      reloadMand();
      reloadBudgets();
      reloadMine();
      return res;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function openCourse(id: string) {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      const res = await apiGet<Record<string, unknown>>(
        `/learning/courses/${id}`,
        accessToken,
        companyId,
      );
      setDetail(res);
      const c = res as unknown as Course;
      setCourseForm({
        code: c.code,
        titleEn: c.titleEn,
        description: c.description ?? "",
        category: c.category ?? "",
        deliveryType: c.deliveryType,
        durationHours: String(c.durationHours ?? 1),
        cost: String(Number(c.cost ?? 0)),
        currency: c.currency ?? "SAR",
        instructor: c.instructor ?? "",
        provider: c.provider ?? "",
        learningObjectives: c.learningObjectives ?? "",
        externalUrl: c.externalUrl ?? "",
        materials:
          typeof c.materials === "string"
            ? c.materials
            : c.materials
              ? JSON.stringify(c.materials)
              : "",
        mandatory: Boolean(c.mandatory),
        competencyId: c.competencies?.[0]?.competency?.id ?? "",
        passScore: String(c.passScore ?? 70),
      });
      setTab("courses");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to load course");
    } finally {
      setBusy(false);
    }
  }

  async function saveCourse(publish: boolean) {
    let materials: unknown = courseForm.materials || null;
    if (typeof materials === "string" && materials.trim()) {
      try {
        materials = JSON.parse(materials);
      } catch {
        materials = { notes: materials };
      }
    }
    const created = await post("/learning/courses", {
      code: courseForm.code,
      titleEn: courseForm.titleEn,
      description: courseForm.description || null,
      category: courseForm.category || null,
      deliveryType: courseForm.deliveryType,
      durationHours: Number(courseForm.durationHours),
      cost: Number(courseForm.cost),
      currency: courseForm.currency,
      instructor: courseForm.instructor || null,
      provider: courseForm.provider || null,
      learningObjectives: courseForm.learningObjectives || null,
      externalUrl: courseForm.externalUrl || null,
      materials,
      mandatory: courseForm.mandatory,
      passScore: Number(courseForm.passScore),
      status: publish ? "PUBLISHED" : "DRAFT",
      competencyIds: courseForm.competencyId
        ? [courseForm.competencyId]
        : [],
    });
    if (created && publish && (created as { id?: string }).id) {
      await post(`/learning/courses/${(created as { id: string }).id}/publish`);
    }
    if (created) setDetail(null);
  }

  const published = (courses ?? []).filter((c) => c.status === "PUBLISHED");

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? "التعلم والتطوير" : "Learning & Development"}
        description={
          ar
            ? "نظام تعلم تشغيلي: دورات، مسارات، جلسات، تسجيل، تقييمات، شهادات وامتثال."
            : "Operational LMS: courses, paths, sessions, enrollments, assessments, certificates & compliance."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
                onClick={() => {
                  setCourseForm(emptyCourseForm);
                  setDetail(null);
                  setTab("courses");
                }}
              >
                {ar ? "دورة جديدة" : "Create course"}
              </button>
            ) : null}
            <Link href="/training" className="dash-chip">
              {ar ? "برامج PDF" : "PDF programs"}
            </Link>
          </div>
        }
      />

      {(dashErr || coursesErr) && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm">
          {dashErr || coursesErr}
        </div>
      )}
      {msg ? (
        <div className="rounded-lg border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-[12px]">
          {msg}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`dash-chip ${tab === t ? "ring-2 ring-sky-400" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
        <input
          className={`${fieldClass} ms-auto max-w-xs`}
          placeholder={ar ? "بحث الدورات…" : "Search courses…"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {tab === "dashboard" ? (
        <div className="space-y-4">
          {dashLoading ? (
            <div className="hr-card p-4 text-sm opacity-60">Loading metrics…</div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-4">
            {(
              [
                ["Published courses", dash?.coursesPublished, "courses"],
                ["Enrollments", dash?.enrollments, "enrollments"],
                ["Completed", dash?.completed, "enrollments"],
                ["Completion %", dash?.completionRate, "enrollments"],
                ["Upcoming sessions", dash?.sessionsUpcoming, "sessions"],
                ["Certificates", dash?.certificates, "certificates"],
                ["Overdue mandatory", dash?.overdueMandatory, "compliance"],
                ["Budget remaining", money(dash?.budgetRemaining), "budgets"],
              ] as const
            ).map(([l, v, target]) => (
              <button
                key={String(l)}
                type="button"
                className="hr-card p-4 text-start transition hover:ring-2 hover:ring-sky-300"
                onClick={() => setTab(target)}
              >
                <p className="label-caps">{l}</p>
                <p className="mt-2 text-[22px] font-semibold">
                  {v == null ? (dashLoading ? "…" : "0") : String(v)}
                </p>
                <p className="mt-1 text-[11px] text-[var(--semantic-info-fg)]">Open {target} →</p>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <>
                <button type="button" className="dash-chip" onClick={() => setTab("courses")}>
                  Manage courses
                </button>
                <button type="button" className="dash-chip" onClick={() => setTab("paths")}>
                  Add learning path
                </button>
                <button type="button" className="dash-chip" onClick={() => setTab("sessions")}>
                  Create session
                </button>
                <button type="button" className="dash-chip" onClick={() => setTab("enrollments")}>
                  Assign training
                </button>
                <button type="button" className="dash-chip" onClick={() => setTab("assessments")}>
                  Create assessment
                </button>
                <button type="button" className="dash-chip" onClick={() => setTab("compliance")}>
                  Mandatory training
                </button>
                <button type="button" className="dash-chip" onClick={() => setTab("budgets")}>
                  Manage budgets
                </button>
              </>
            ) : null}
            <button type="button" className="dash-chip" onClick={() => setTab("mine")}>
              My learning
            </button>
          </div>
          {(dash?.coursesDraft ?? 0) > 0 && (dash?.coursesPublished ?? 0) === 0 ? (
            <div className="hr-card p-5 text-sm text-[var(--text-taupe)]">
              {dash?.coursesDraft} draft course(s) exist but none are published yet.
              Open <button type="button" className="underline" onClick={() => setTab("courses")}>Courses</button> and click Publish.
            </div>
          ) : null}
          {(courses ?? []).length === 0 && !coursesLoading ? (
            <div className="hr-card p-5 text-sm text-[var(--text-taupe)]">
              No courses yet for this company.{" "}
              {canWrite
                ? "Use Create course to add the first draft, then publish."
                : "Ask HR to publish courses."}
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "courses" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card space-y-3 p-4">
              <div className="text-[13px] font-semibold">
                {detail ? "Edit course" : "Create / update course"}
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input className={fieldClass} value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} placeholder="Code" />
                <input className={fieldClass} value={courseForm.titleEn} onChange={(e) => setCourseForm({ ...courseForm, titleEn: e.target.value })} placeholder="Title" />
                <input className={fieldClass} value={courseForm.category} onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })} placeholder="Category" />
                <select className={fieldClass} value={courseForm.deliveryType} onChange={(e) => setCourseForm({ ...courseForm, deliveryType: e.target.value })}>
                  {["ONLINE", "CLASSROOM", "VIRTUAL", "HYBRID", "EXTERNAL", "BLENDED"].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input className={fieldClass} value={courseForm.durationHours} onChange={(e) => setCourseForm({ ...courseForm, durationHours: e.target.value })} placeholder="Duration hours" />
                <input className={fieldClass} value={courseForm.cost} onChange={(e) => setCourseForm({ ...courseForm, cost: e.target.value })} placeholder="Cost" />
                <input className={fieldClass} value={courseForm.instructor} onChange={(e) => setCourseForm({ ...courseForm, instructor: e.target.value })} placeholder="Instructor" />
                <input className={fieldClass} value={courseForm.provider} onChange={(e) => setCourseForm({ ...courseForm, provider: e.target.value })} placeholder="Provider" />
                <input className={fieldClass} value={courseForm.externalUrl} onChange={(e) => setCourseForm({ ...courseForm, externalUrl: e.target.value })} placeholder="External URL" />
                <select className={fieldClass} value={courseForm.competencyId} onChange={(e) => setCourseForm({ ...courseForm, competencyId: e.target.value })}>
                  <option value="">Competency (optional)</option>
                  {(competencies ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.code} · {c.nameEn}</option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-[12px]">
                  <input type="checkbox" checked={courseForm.mandatory} onChange={(e) => setCourseForm({ ...courseForm, mandatory: e.target.checked })} />
                  Mandatory
                </label>
                <textarea className={`${fieldClass} sm:col-span-3`} rows={2} value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} placeholder="Description" />
                <textarea className={`${fieldClass} sm:col-span-3`} rows={2} value={courseForm.learningObjectives} onChange={(e) => setCourseForm({ ...courseForm, learningObjectives: e.target.value })} placeholder="Learning objectives / outcomes" />
                <textarea className={`${fieldClass} sm:col-span-3`} rows={2} value={courseForm.materials} onChange={(e) => setCourseForm({ ...courseForm, materials: e.target.value })} placeholder='Materials JSON or notes e.g. {"modules":["Intro","Safety"]}' />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="dash-chip" disabled={busy} onClick={() => saveCourse(false)}>Save draft</button>
                <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy} onClick={() => saveCourse(true)}>Save & publish</button>
                {detail ? (
                  <button type="button" className="dash-chip" onClick={() => { setDetail(null); setCourseForm(emptyCourseForm); }}>Clear selection</button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="text-[12px] opacity-60">training.write required to create courses.</div>
          )}

          {detail ? (
            <div className="hr-card space-y-3 p-4 text-sm">
              <div className="font-semibold">Course details & materials</div>
              <pre className="overflow-auto text-xs">{JSON.stringify({
                code: detail.code,
                titleEn: detail.titleEn,
                status: detail.status,
                stats: detail.stats,
                deliveryType: detail.deliveryType,
                learningObjectives: detail.learningObjectives,
              }, null, 2)}</pre>
              <div className="space-y-2 border-t border-[#071D27]/08 pt-3">
                <p className="text-[12px] font-semibold">Learning documents (PDF)</p>
                <p className="text-[11px] opacity-60">
                  Upload a PDF employees can open from this course. Uses existing media storage.
                </p>
                <input
                  className={fieldClass}
                  value={materialTitle}
                  onChange={(e) => setMaterialTitle(e.target.value)}
                  placeholder="Material title (optional)"
                />
                <DocumentUploadField
                  label="Upload PDF / document"
                  accept="application/pdf,.pdf"
                  hint="PDF · max 8MB"
                  onChange={async (url, meta) => {
                    const courseId = String(detail.id ?? "");
                    if (!courseId) return;
                    const mediaId = url.includes("/media/")
                      ? url.split("/media/")[1]?.split("/")[0]
                      : undefined;
                    await post(`/learning/courses/${courseId}/materials`, {
                      url,
                      mediaId,
                      originalName: meta?.originalName,
                      mimeType: meta?.mimeType ?? "application/pdf",
                      title: materialTitle || meta?.originalName,
                    });
                    await openCourse(courseId);
                  }}
                />
                {Array.isArray(
                  (detail.materials as { documents?: Array<{ id: string; title?: string; originalName: string; url: string }> } | null)
                    ?.documents,
                )
                  ? (
                      (detail.materials as { documents: Array<{ id: string; title?: string; originalName: string; url: string }> })
                        .documents
                    ).map((d) => (
                      <div key={d.id} className="flex flex-wrap items-center gap-2 text-[12px]">
                        <a href={d.url} target="_blank" rel="noreferrer" className="underline">
                          {d.title || d.originalName}
                        </a>
                        {canWrite ? (
                          <button
                            type="button"
                            className="dash-chip"
                            disabled={busy}
                            onClick={async () => {
                              await post(
                                `/learning/courses/${String(detail.id)}/materials/${d.id}/remove`,
                              );
                              await openCourse(String(detail.id));
                            }}
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>
                    ))
                  : null}
              </div>
            </div>
          ) : null}

          {canWrite ? (
            <div className="hr-card space-y-2 p-4">
              <p className="text-[13px] font-semibold">Quick attach PDF to a course</p>
              <select
                className={fieldClass}
                value={materialCourseId}
                onChange={(e) => setMaterialCourseId(e.target.value)}
              >
                <option value="">Select course</option>
                {(courses ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.titleEn}
                  </option>
                ))}
              </select>
              {materialCourseId ? (
                <DocumentUploadField
                  label="Upload learning PDF"
                  accept="application/pdf,.pdf"
                  hint="PDF · max 8MB — employees open this from the course"
                  onChange={async (url, meta) => {
                    const mediaId = url.includes("/media/")
                      ? url.split("/media/")[1]?.split("/")[0]
                      : undefined;
                    await post(`/learning/courses/${materialCourseId}/materials`, {
                      url,
                      mediaId,
                      originalName: meta?.originalName,
                      mimeType: meta?.mimeType ?? "application/pdf",
                      title: meta?.originalName,
                    });
                    setMsg("PDF attached to course");
                  }}
                />
              ) : null}
            </div>
          ) : null}

          <EntityDataTable
            title="Courses"
            rows={filteredCourses}
            loading={coursesLoading}
            rowKey={(r) => r.id}
            emptyTitle="No courses for this company"
            emptyDescription={canWrite ? "Create a course with the form above." : undefined}
            columns={[
              { key: "c", header: "Code", render: (r) => r.code },
              { key: "t", header: "Title", render: (r) => r.titleEn },
              { key: "cat", header: "Category", render: (r) => r.category ?? "—" },
              { key: "d", header: "Delivery", render: (r) => r.deliveryType },
              { key: "hrs", header: "Hours", render: (r) => String(r.durationHours) },
              { key: "cost", header: "Cost", render: (r) => money(r.cost) },
              { key: "e", header: "Enrolled", render: (r) => String(r._count?.enrollments ?? 0) },
              { key: "s", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
              {
                key: "a",
                header: "Actions",
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    <button type="button" className="dash-chip" disabled={busy} onClick={() => openCourse(r.id)}>View/Edit</button>
                    {canWrite && r.status !== "PUBLISHED" ? (
                      <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/courses/${r.id}/publish`)}>Publish</button>
                    ) : null}
                    {canWrite && r.status === "PUBLISHED" ? (
                      <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/courses/${r.id}/archive`)}>Archive</button>
                    ) : null}
                    {canWrite && r.status === "DRAFT" ? (
                      <button type="button" className="dash-chip" disabled={busy} onClick={() => {
                        if (confirm("Delete draft course?")) post(`/learning/courses/${r.id}/delete`);
                      }}>Delete</button>
                    ) : null}
                    {canWrite ? (
                      <button type="button" className="dash-chip" onClick={() => { setEnrollForm({ ...enrollForm, courseId: r.id }); setTab("enrollments"); }}>Enroll</button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "paths" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <input className={fieldClass} value={pathForm.code} onChange={(e) => setPathForm({ ...pathForm, code: e.target.value })} placeholder="Code" />
              <input className={fieldClass} value={pathForm.nameEn} onChange={(e) => setPathForm({ ...pathForm, nameEn: e.target.value })} placeholder="Name" />
              <select className={fieldClass} value={pathForm.courseId} onChange={(e) => setPathForm({ ...pathForm, courseId: e.target.value })}>
                <option value="">Course</option>
                {published.map((c) => (<option key={c.id} value={c.id}>{c.code}</option>))}
              </select>
              <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy || !pathForm.courseId} onClick={() => post("/learning/paths", { code: pathForm.code, nameEn: pathForm.nameEn, pathType: pathForm.pathType, courseIds: [pathForm.courseId] })}>Save path</button>
            </div>
          ) : null}
          <EntityDataTable rows={paths ?? []} rowKey={(r) => r.id} emptyTitle="No learning paths" columns={[
            { key: "c", header: "Code", render: (r) => r.code },
            { key: "n", header: "Name", render: (r) => r.nameEn },
            { key: "t", header: "Type", render: (r) => r.pathType },
            { key: "i", header: "Courses", render: (r) => r.items?.map((i) => i.course?.code ?? i.course?.titleEn).join(", ") || "—" },
          ]} />
        </div>
      ) : null}

      {tab === "sessions" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              <select className={fieldClass} value={sessionForm.courseId} onChange={(e) => setSessionForm({ ...sessionForm, courseId: e.target.value })}>
                <option value="">Course</option>
                {published.map((c) => (<option key={c.id} value={c.id}>{c.code}</option>))}
              </select>
              <input className={fieldClass} value={sessionForm.titleEn} onChange={(e) => setSessionForm({ ...sessionForm, titleEn: e.target.value })} placeholder="Session title" />
              <input type="datetime-local" className={fieldClass} value={sessionForm.startsAt} onChange={(e) => setSessionForm({ ...sessionForm, startsAt: e.target.value })} />
              <input type="datetime-local" className={fieldClass} value={sessionForm.endsAt} onChange={(e) => setSessionForm({ ...sessionForm, endsAt: e.target.value })} />
              <input className={fieldClass} value={sessionForm.venue} onChange={(e) => setSessionForm({ ...sessionForm, venue: e.target.value })} placeholder="Venue / virtual link" />
              <input className={fieldClass} value={sessionForm.capacity} onChange={(e) => setSessionForm({ ...sessionForm, capacity: e.target.value })} placeholder="Capacity" />
              <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy || !sessionForm.courseId} onClick={() => post("/learning/sessions", {
                courseId: sessionForm.courseId,
                titleEn: sessionForm.titleEn,
                startsAt: sessionForm.startsAt ? new Date(sessionForm.startsAt).toISOString() : new Date(Date.now() + 86400000).toISOString(),
                endsAt: sessionForm.endsAt ? new Date(sessionForm.endsAt).toISOString() : new Date(Date.now() + 90000000).toISOString(),
                capacity: Number(sessionForm.capacity),
                venue: sessionForm.venue,
              })}>Create session</button>
            </div>
          ) : null}
          <EntityDataTable rows={sessions ?? []} rowKey={(r) => r.id} emptyTitle="No sessions" columns={[
            { key: "t", header: "Title", render: (r) => r.titleEn },
            { key: "c", header: "Course", render: (r) => r.course?.code ?? "—" },
            { key: "d", header: "Starts", render: (r) => new Date(r.startsAt).toLocaleString() },
            { key: "cap", header: "Seats", render: (r) => `${r.enrolledCount}/${r.capacity}` },
            { key: "s", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
            { key: "a", header: "", render: (r) => canWrite && r.status !== "CANCELLED" ? (
              <button type="button" className="dash-chip" disabled={busy} onClick={() => { if (confirm("Cancel session?")) post(`/learning/sessions/${r.id}/cancel`); }}>Cancel</button>
            ) : "—" },
          ]} />
        </div>
      ) : null}

      {tab === "enrollments" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              <select className={fieldClass} value={enrollForm.courseId} onChange={(e) => setEnrollForm({ ...enrollForm, courseId: e.target.value })}>
                <option value="">Course</option>
                {published.map((c) => (<option key={c.id} value={c.id}>{c.code} · {c.titleEn}</option>))}
              </select>
              <select className={fieldClass} value={enrollForm.employeeId} onChange={(e) => setEnrollForm({ ...enrollForm, employeeId: e.target.value })}>
                <option value="">Employee</option>
                {(employees ?? []).map((e) => (<option key={e.id} value={e.id}>{e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}</option>))}
              </select>
              <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy || !enrollForm.courseId || !enrollForm.employeeId} onClick={() => post("/learning/enrollments", { courseId: enrollForm.courseId, employeeId: enrollForm.employeeId })}>Enroll / assign</button>
            </div>
          ) : null}
          <EntityDataTable rows={enrollments ?? []} rowKey={(r) => r.id} emptyTitle="No enrollments" columns={[
            { key: "e", header: "Employee", render: (r) => r.employee ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}` : "—" },
            { key: "c", header: "Course", render: (r) => r.course?.code ?? "—" },
            { key: "s", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
            { key: "p", header: "%", render: (r) => `${r.progressPct}%` },
            { key: "a", header: "Actions", render: (r) => (
              <div className="flex flex-wrap gap-1">
                {canWrite && r.status === "REQUESTED" ? (
                  <>
                    <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/enrollments/${r.id}/decide`, { approve: true })}>Approve</button>
                    <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/enrollments/${r.id}/decide`, { approve: false })}>Reject</button>
                  </>
                ) : null}
                {(r.status === "ENROLLED" || r.status === "IN_PROGRESS") ? (
                  <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/enrollments/${r.id}/progress`, { complete: true, scorePct: 90 })}>Mark complete</button>
                ) : null}
              </div>
            ) },
          ]} />
        </div>
      ) : null}

      {tab === "assessments" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-2">
              <select className={fieldClass} value={assessForm.courseId} onChange={(e) => setAssessForm({ ...assessForm, courseId: e.target.value })}>
                <option value="">Course</option>
                {published.map((c) => (<option key={c.id} value={c.id}>{c.code}</option>))}
              </select>
              <input className={fieldClass} value={assessForm.titleEn} onChange={(e) => setAssessForm({ ...assessForm, titleEn: e.target.value })} placeholder="Assessment title" />
              <input className={fieldClass} value={assessForm.q1} onChange={(e) => setAssessForm({ ...assessForm, q1: e.target.value })} placeholder="True/False question" />
              <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy || !assessForm.courseId} onClick={() => post("/learning/assessments", {
                courseId: assessForm.courseId,
                titleEn: assessForm.titleEn,
                passScore: 70,
                questions: [
                  { questionType: "TRUE_FALSE", prompt: assessForm.q1, options: ["true", "false"], correctKeys: ["true"] },
                ],
              })}>Create assessment</button>
            </div>
          ) : null}
          <EntityDataTable rows={assessments ?? []} rowKey={(r) => r.id} emptyTitle="No assessments" columns={[
            { key: "t", header: "Title", render: (r) => r.titleEn },
            { key: "c", header: "Course", render: (r) => r.course?.code ?? "—" },
            { key: "p", header: "Pass %", render: (r) => String(r.passScore) },
            { key: "q", header: "Questions", render: (r) => String(r._count?.questions ?? 0) },
            { key: "a", header: "Attempts", render: (r) => String(r._count?.attempts ?? 0) },
            { key: "act", header: "", render: (r) => (
              <button type="button" className="dash-chip" disabled={busy || !accessToken || !companyId} onClick={async () => {
                if (!accessToken || !companyId) return;
                setBusy(true);
                try {
                  const quiz = await apiGet<typeof takeQuiz>(`/learning/assessments/${r.id}/take`, accessToken, companyId);
                  setTakeQuiz(quiz);
                  setQuizAnswers({});
                  if ((quiz as { questions?: unknown[] })?.questions) {
                    // keys never included by design
                  }
                } catch (e) {
                  setMsg(e instanceof Error ? e.message : "Failed");
                } finally {
                  setBusy(false);
                }
              }}>Take (learner)</button>
            ) },
          ]} />
          {takeQuiz ? (
            <div className="hr-card space-y-3 p-4">
              <div className="font-semibold">{takeQuiz.titleEn}</div>
              <p className="text-[11px] opacity-60">Answer keys are never returned by the take API.</p>
              {takeQuiz.questions?.map((q) => (
                <div key={q.id} className="space-y-1">
                  <div className="text-sm">{q.prompt}</div>
                  <select className={fieldClass} value={quizAnswers[q.id] ?? ""} onChange={(e) => setQuizAnswers({ ...quizAnswers, [q.id]: e.target.value })}>
                    <option value="">—</option>
                    {(q.options ?? []).map((o) => (<option key={o} value={o}>{o}</option>))}
                  </select>
                </div>
              ))}
              <button type="button" className="dash-chip" disabled={busy} onClick={async () => {
                const res = await post(`/learning/assessments/${takeQuiz.id}/attempt`, {
                  answers: Object.entries(quizAnswers).map(([questionId, key]) => ({ questionId, keys: [key] })),
                });
                if (res) setTakeQuiz(null);
              }}>Submit attempt</button>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "certificates" ? (
        <EntityDataTable rows={certificates ?? []} rowKey={(r) => r.id} emptyTitle="No certificates" columns={[
          { key: "n", header: "No.", render: (r) => r.certificateNo },
          { key: "t", header: "Title", render: (r) => r.titleEn },
          { key: "e", header: "Employee", render: (r) => r.employee ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}` : "—" },
          { key: "i", header: "Issued", render: (r) => String(r.issuedAt).slice(0, 10) },
          { key: "x", header: "Expires", render: (r) => r.expiresAt ? String(r.expiresAt).slice(0, 10) : "—" },
          { key: "v", header: "Verify", render: (r) => r.verificationCode ?? "—" },
        ]} />
      ) : null}

      {tab === "compliance" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <select className={fieldClass} value={mandForm.courseId} onChange={(e) => setMandForm({ ...mandForm, courseId: e.target.value })}>
                <option value="">Course</option>
                {published.map((c) => (<option key={c.id} value={c.id}>{c.code}</option>))}
              </select>
              <select className={fieldClass} value={mandForm.scopeType} onChange={(e) => setMandForm({ ...mandForm, scopeType: e.target.value })}>
                {["COMPANY", "DEPARTMENT", "EMPLOYEE"].map((s) => (<option key={s} value={s}>{s}</option>))}
              </select>
              <input type="date" className={fieldClass} value={mandForm.dueDate} onChange={(e) => setMandForm({ ...mandForm, dueDate: e.target.value })} />
              <button type="button" className="dash-chip" disabled={busy || !mandForm.courseId} onClick={() => post("/learning/mandatory", { courseId: mandForm.courseId, scopeType: mandForm.scopeType, dueDate: mandForm.dueDate })}>Assign mandatory</button>
            </div>
          ) : null}
          <EntityDataTable rows={mandatory ?? []} rowKey={(r) => r.id} emptyTitle="No mandatory assignments" columns={[
            { key: "c", header: "Course", render: (r) => r.course?.code ?? "—" },
            { key: "s", header: "Scope", render: (r) => r.scopeType },
            { key: "d", header: "Due", render: (r) => r.dueDate ? String(r.dueDate).slice(0, 10) : "—" },
          ]} />
        </div>
      ) : null}

      {tab === "budgets" ? (
        <div className="space-y-4">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              <input className={fieldClass} value={budgetForm.year} onChange={(e) => setBudgetForm({ ...budgetForm, year: e.target.value })} placeholder="Year" />
              <input className={fieldClass} value={budgetForm.nameEn} onChange={(e) => setBudgetForm({ ...budgetForm, nameEn: e.target.value })} placeholder="Name" />
              <input className={fieldClass} value={budgetForm.allocatedAmount} onChange={(e) => setBudgetForm({ ...budgetForm, allocatedAmount: e.target.value })} placeholder="Allocated" />
              <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy} onClick={() => post("/learning/budgets", { year: Number(budgetForm.year), nameEn: budgetForm.nameEn, allocatedAmount: Number(budgetForm.allocatedAmount) })}>Save budget</button>
            </div>
          ) : null}
          <EntityDataTable rows={budgets ?? []} rowKey={(r) => r.id} emptyTitle="No budgets" columns={[
            { key: "y", header: "Year", render: (r) => String(r.year) },
            { key: "n", header: "Name", render: (r) => r.nameEn },
            { key: "a", header: "Allocated", render: (r) => money(r.allocatedAmount) },
            { key: "s", header: "Spent", render: (r) => money(r.spentAmount) },
            { key: "r", header: "Remaining", render: (r) => money(Number(r.allocatedAmount) - Number(r.spentAmount)) },
          ]} />
        </div>
      ) : null}

      {tab === "gaps" ? (
        <div className="space-y-4">
          <p className="text-[12px] text-[var(--text-taupe)]">
            Wave 11 competency gaps → recommend published courses → assign enrollments + development activities. Course completion does <strong>not</strong> auto-raise competency levels.
          </p>
          <div className="flex flex-wrap gap-2">
            <select className={fieldClass} value={gapEmployeeId} onChange={(e) => setGapEmployeeId(e.target.value)}>
              <option value="">Employee</option>
              {(employees ?? []).map((e) => (<option key={e.id} value={e.id}>{e.employeeNumber} · {e.firstNameEn}</option>))}
            </select>
            <button type="button" className="dash-chip" disabled={busy || !gapEmployeeId || !accessToken || !companyId} onClick={async () => {
              if (!accessToken || !companyId || !gapEmployeeId) return;
              setBusy(true);
              try {
                const res = await apiGet<typeof gapResult>(`/learning/gaps?employeeId=${gapEmployeeId}`, accessToken, companyId);
                setGapResult(res);
              } catch (e) {
                setMsg(e instanceof Error ? e.message : "Failed");
              } finally {
                setBusy(false);
              }
            }}>Recommend courses</button>
            {canWrite ? (
              <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]" disabled={busy || !gapEmployeeId} onClick={() => post("/learning/recommendations/assign", { employeeId: gapEmployeeId, createDevelopmentPlan: true })}>Assign from gaps</button>
            ) : null}
          </div>
          {gapResult ? (
            <div className="hr-card space-y-2 p-4 text-[13px]">
              <p>Gaps: {gapResult.gaps.length ? gapResult.gaps.map((g) => `${g.nameEn} (−${g.gap})`).join(", ") : "none"}</p>
              <p>Recommendations: {gapResult.recommendations.length ? gapResult.recommendations.map((r) => `${r.course.code} for ${r.competencyName}`).join("; ") : "none (map competencies on courses first)"}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "notices" ? (
        <div className="space-y-4">
          <p className="text-[12px] text-[#071D27]/60">
            Send a learning notice to one employee or the whole company. It appears in{" "}
            <strong>Alerts</strong> and is emailed when SMTP is configured.
          </p>
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-2">
              <input
                className={fieldClass}
                value={noticeForm.title}
                onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                placeholder="Title"
              />
              <select
                className={fieldClass}
                value={noticeForm.scope}
                onChange={(e) => setNoticeForm({ ...noticeForm, scope: e.target.value })}
              >
                <option value="COMPANY">All company employees</option>
                <option value="EMPLOYEE">Particular employee</option>
              </select>
              {noticeForm.scope === "EMPLOYEE" ? (
                <select
                  className={fieldClass}
                  value={noticeForm.employeeId}
                  onChange={(e) =>
                    setNoticeForm({ ...noticeForm, employeeId: e.target.value })
                  }
                >
                  <option value="">Employee</option>
                  {(employees ?? []).map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                    </option>
                  ))}
                </select>
              ) : null}
              <select
                className={fieldClass}
                value={noticeForm.courseId}
                onChange={(e) => setNoticeForm({ ...noticeForm, courseId: e.target.value })}
              >
                <option value="">Related course (optional)</option>
                {(courses ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.titleEn}
                  </option>
                ))}
              </select>
              <textarea
                className={`${fieldClass} sm:col-span-2`}
                rows={4}
                value={noticeForm.body}
                onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })}
                placeholder="Message body — employees will see this in Alerts and email"
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={
                  busy ||
                  !noticeForm.body.trim() ||
                  (noticeForm.scope === "EMPLOYEE" && !noticeForm.employeeId)
                }
                onClick={() =>
                  post("/learning/notices", {
                    title: noticeForm.title,
                    body: noticeForm.body,
                    scope: noticeForm.scope,
                    employeeId: noticeForm.employeeId || undefined,
                    courseId: noticeForm.courseId || undefined,
                  })
                }
              >
                Send notice (in-app + email)
              </button>
            </div>
          ) : (
            <div className="text-[12px] opacity-60">training.write required to send notices.</div>
          )}
        </div>
      ) : null}

      {tab === "mine" ? (
        <div className="space-y-4">
          <EntityDataTable title="My enrollments" rows={mine?.enrollments ?? []} rowKey={(r) => r.id} emptyTitle="No enrollments" columns={[
            { key: "c", header: "Course", render: (r) => r.course?.titleEn ?? "—" },
            { key: "s", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
            { key: "p", header: "%", render: (r) => `${r.progressPct}%` },
            { key: "a", header: "", render: (r) => (r.status === "ENROLLED" || r.status === "IN_PROGRESS") ? (
              <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/enrollments/${r.id}/progress`, { progressPct: Math.min(100, (r.progressPct || 0) + 25) })}>Progress +25%</button>
            ) : "—" },
          ]} />
          <EntityDataTable title="My certificates" rows={mine?.certificates ?? []} rowKey={(r) => r.id} emptyTitle="No certificates" columns={[
            { key: "n", header: "No.", render: (r) => r.certificateNo },
            { key: "t", header: "Title", render: (r) => r.titleEn },
            { key: "v", header: "Verification", render: (r) => r.verificationCode ?? "—" },
          ]} />
          <EntityDataTable title="Published catalog" rows={mine?.catalog ?? []} rowKey={(r) => r.id} emptyTitle="No published courses" columns={[
            { key: "c", header: "Code", render: (r) => r.code },
            { key: "t", header: "Title", render: (r) => r.titleEn },
            { key: "a", header: "", render: (r) => (
              <button type="button" className="dash-chip" disabled={busy} onClick={() => post("/learning/enrollments", { courseId: r.id })}>Request enroll</button>
            ) },
          ]} />
          <EntityDataTable title="Team requests (manager)" rows={mine?.teamPending ?? []} rowKey={(r) => r.id} emptyTitle="No pending team requests" columns={[
            { key: "e", header: "Employee", render: (r) => r.employee ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}` : "—" },
            { key: "c", header: "Course", render: (r) => r.course?.code ?? "—" },
            { key: "a", header: "", render: (r) => (
              <button type="button" className="dash-chip" disabled={busy} onClick={() => post(`/learning/enrollments/${r.id}/decide`, { approve: true })}>Approve</button>
            ) },
          ]} />
        </div>
      ) : null}
    </div>
  );
}
