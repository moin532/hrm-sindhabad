"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Dash = {
  campaignsActive: number;
  surveysActive: number;
  responses: number;
  recognitions: number;
  pendingRedemptions: number;
  actionPlans: number;
  rewards: number;
};

type Campaign = {
  id: string;
  code: string;
  nameEn: string;
  category: string;
  status: string;
  audienceType: string;
  _count?: { surveys: number };
};

type SurveyQ = {
  id: string;
  prompt: string;
  questionType: string;
  required: boolean;
  scaleMin: number;
  scaleMax: number;
  section?: string | null;
};

type Survey = {
  id: string;
  code: string;
  titleEn: string;
  surveyType: string;
  privacyMode: string;
  status: string;
  isPulse: boolean;
  minResponses: number;
  questions?: SurveyQ[];
  _count?: { invitations: number; responses: number };
};

type Recognition = {
  id: string;
  sourceType: string;
  category: string;
  message: string;
  status: string;
  pointsAwarded: number;
  visibility: string;
  fromEmployee?: { firstNameEn: string; lastNameEn: string } | null;
  toEmployee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type Reward = {
  id: string;
  code: string;
  nameEn: string;
  category: string;
  pointsCost: number;
  inventory: number | null;
  isActive: boolean;
};

type Redemption = {
  id: string;
  status: string;
  pointsSpent: number;
  item?: Reward | null;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type ActionPlan = {
  id: string;
  titleEn: string;
  findingSummary: string;
  status: string;
  progressPct: number;
  dueDate?: string | null;
};

type Milestone = {
  id: string;
  code: string;
  nameEn: string;
  triggerType: string;
  yearsOfService?: number | null;
  pointsAward: number;
  isActive: boolean;
};

type MyEngagement = {
  surveys: Array<{
    invitationId: string;
    status: string;
    survey: Survey & { instructions?: string | null; endDate?: string | null };
  }>;
  recognitions: Recognition[];
  points: number;
  redemptions: Redemption[];
  feed: Recognition[];
};

type Analytics = {
  surveyId: string;
  privacyMode: string;
  responseCount: number;
  invited: number;
  completed: number;
  responseRate: number;
  thresholdMet: boolean;
  minResponses: number;
  message?: string;
  questionResults: Array<{
    questionId: string;
    prompt: string;
    questionType: string;
    average: number | null;
    n: number;
    choiceCounts: Record<string, number>;
  }>;
  rawResponsesAvailable?: boolean;
};

const TABS = [
  "dashboard",
  "campaigns",
  "surveys",
  "analytics",
  "pulse",
  "recognition",
  "rewards",
  "redemptions",
  "milestones",
  "action-plans",
  "reports",
  "mine",
  "settings",
] as const;

export default function EngagementPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can } = useAuthStore();
  const canWrite =
    can("engagement.write") || can("communications.write");
  const [tab, setTab] = useState<(typeof TABS)[number]>("dashboard");
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q && (TABS as readonly string[]).includes(q)) {
      setTab(q as (typeof TABS)[number]);
    }
  }, []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [analyticsId, setAnalyticsId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | number>>({});

  const { data: dash, reload: reloadDash, companyId } =
    useCompanyApi<Dash>("/engagement/dashboard");
  const { data: campaigns, reload: reloadCampaigns } =
    useCompanyApi<Campaign[]>("/engagement/campaigns");
  const { data: surveys, reload: reloadSurveys } =
    useCompanyApi<Survey[]>("/engagement/surveys");
  const { data: recognition, reload: reloadRec } =
    useCompanyApi<Recognition[]>("/engagement/recognition");
  const { data: rewards, reload: reloadRewards } =
    useCompanyApi<Reward[]>("/engagement/rewards");
  const { data: redemptions, reload: reloadRed } =
    useCompanyApi<Redemption[]>("/engagement/redemptions");
  const { data: plans, reload: reloadPlans } =
    useCompanyApi<ActionPlan[]>("/engagement/action-plans");
  const { data: milestones, reload: reloadMiles } =
    useCompanyApi<Milestone[]>("/engagement/milestones");
  const { data: mine, reload: reloadMine } =
    useCompanyApi<MyEngagement>("/engagement/my");
  const { data: reports, reload: reloadReports } = useCompanyApi<{
    pointsIssued: number;
    pointsRedeemed: number;
    recognitionByCategory: Array<{ category: string; _count: { _all: number } }>;
    surveys: Array<{
      code: string;
      titleEn: string;
      responseRate: number;
      privacyMode: string;
      _count: { responses: number; invitations: number };
    }>;
  }>("/engagement/reports");
  const { data: analytics, reload: reloadAnalytics } = useCompanyApi<Analytics>(
    analyticsId ? `/engagement/surveys/${analyticsId}/analytics` : null,
  );
  const { data: employees } = useCompanyApi<
    Array<{
      id: string;
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
    }>
  >("/employees?status=ACTIVE");

  const [campaignForm, setCampaignForm] = useState({
    code: "ENG-Q4",
    nameEn: "Q4 Engagement Drive",
    category: "ENGAGEMENT",
    audienceType: "COMPANY",
    objective: "Improve belonging scores",
  });
  const [surveyForm, setSurveyForm] = useState({
    code: "PULSE-01",
    titleEn: "Monthly pulse",
    surveyType: "PULSE",
    privacyMode: "ANONYMOUS",
    minResponses: "5",
    isPulse: true,
    pulseCadenceDays: "30",
    q1: "I feel valued at work",
    q2: "I would recommend this company as a place to work",
  });
  const [recogForm, setRecogForm] = useState({
    toEmployeeId: "",
    message: "Great collaboration this week!",
    category: "APPRECIATION",
    sourceType: "PEER",
    pointsAwarded: "10",
    valuesTags: "TEAMWORK",
  });
  const [rewardForm, setRewardForm] = useState({
    code: "COFFEE",
    nameEn: "Coffee voucher",
    category: "PERKS",
    pointsCost: "50",
    inventory: "20",
  });
  const [planForm, setPlanForm] = useState({
    titleEn: "Improve manager feedback cadence",
    findingSummary: "Aggregate scores show feedback gap",
  });
  const [mileForm, setMileForm] = useState({
    code: "Y1",
    nameEn: "1-year anniversary",
    triggerType: "ANNIVERSARY",
    yearsOfService: "1",
    pointsAward: "100",
    templateMessage: "Happy work anniversary!",
  });

  async function post(path: string, body?: unknown) {
    if (!accessToken || !companyId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiPost(path, accessToken, body ?? {}, companyId);
      setMsg(typeof res === "object" && res && "message" in (res as object)
        ? String((res as { message?: string }).message ?? "OK")
        : "OK");
      reloadDash();
      reloadCampaigns();
      reloadSurveys();
      reloadRec();
      reloadRewards();
      reloadRed();
      reloadPlans();
      reloadMiles();
      reloadMine();
      reloadReports();
      if (analyticsId) reloadAnalytics();
      return res;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const pulseSurveys = useMemo(
    () => (surveys ?? []).filter((s) => s.isPulse),
    [surveys],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={ar ? "المشاركة والاستبيانات والمكافآت" : "Engagement, Surveys & Rewards"}
        description={ar ? "حملات واستبيانات آمنة وسرية وتقدير ونقاط ومكافآت." : "Campaigns, anonymous-safe surveys, recognition, points ledger, and rewards."}
      />

      {msg && (
        <div className="rounded-lg border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-sm text-[var(--semantic-info-fg)]">
          {msg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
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
      </div>

      {tab === "dashboard" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Active campaigns", dash?.campaignsActive],
            ["Active surveys", dash?.surveysActive],
            ["Responses", dash?.responses],
            ["Recognitions", dash?.recognitions],
            ["Pending redemptions", dash?.pendingRedemptions],
            ["Action plans", dash?.actionPlans],
            ["Rewards", dash?.rewards],
            ["My points", mine?.points],
          ].map(([label, value]) => (
            <div key={String(label)} className="hr-card p-4">
              <div className="text-xs text-[#071D27]/60">{label}</div>
              <div className="mt-1 text-2xl font-semibold">{value ?? "—"}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "campaigns" && (
        <div className="space-y-4">
          {canWrite && (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              {(["code", "nameEn", "category", "audienceType", "objective"] as const).map(
                (k) => (
                  <input
                    key={k}
                    className={fieldClass}
                    placeholder={k}
                    value={campaignForm[k]}
                    onChange={(e) =>
                      setCampaignForm({ ...campaignForm, [k]: e.target.value })
                    }
                  />
                ),
              )}
              <button
                type="button"
                disabled={busy}
                className="dash-chip"
                onClick={() => post("/engagement/campaigns", campaignForm)}
              >
                Save campaign
              </button>
            </div>
          )}
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={campaigns ?? []}
            columns={[
              { key: "code", header: "Code", render: (r) => r.code },
              { key: "name", header: "Name", render: (r) => r.nameEn },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "audience",
                header: "Audience",
                render: (r) => r.audienceType,
              },
              {
                key: "acts",
                header: "Actions",
                render: (r) =>
                  canWrite ? (
                    <div className="flex flex-wrap gap-1">
                      {["SCHEDULED", "ACTIVE", "COMPLETED", "ARCHIVED"].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="dash-chip"
                          disabled={busy}
                          onClick={() =>
                            post(`/engagement/campaigns/${r.id}/status`, {
                              status: s,
                            })
                          }
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : (
                    "—"
                  ),
              },
            ]}
            emptyTitle="No campaigns yet"
          />
        </div>
      )}

      {tab === "surveys" && (
        <div className="space-y-4">
          {canWrite && (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              <input
                className={fieldClass}
                placeholder="code"
                value={surveyForm.code}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, code: e.target.value })
                }
              />
              <input
                className={fieldClass}
                placeholder="title"
                value={surveyForm.titleEn}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, titleEn: e.target.value })
                }
              />
              <select
                className={fieldClass}
                value={surveyForm.surveyType}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, surveyType: e.target.value })
                }
              >
                {[
                  "ENGAGEMENT",
                  "SATISFACTION",
                  "PULSE",
                  "ONBOARDING",
                  "EXIT",
                  "MANAGER",
                  "TRAINING",
                  "WORKPLACE",
                  "CUSTOM",
                ].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                className={fieldClass}
                value={surveyForm.privacyMode}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, privacyMode: e.target.value })
                }
              >
                {["ANONYMOUS", "CONFIDENTIAL", "IDENTIFIED"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                className={fieldClass}
                placeholder="minResponses"
                value={surveyForm.minResponses}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, minResponses: e.target.value })
                }
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={surveyForm.isPulse}
                  onChange={(e) =>
                    setSurveyForm({ ...surveyForm, isPulse: e.target.checked })
                  }
                />
                Pulse
              </label>
              <input
                className={fieldClass}
                placeholder="Q1 Likert"
                value={surveyForm.q1}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, q1: e.target.value })
                }
              />
              <input
                className={fieldClass}
                placeholder="Q2 Likert"
                value={surveyForm.q2}
                onChange={(e) =>
                  setSurveyForm({ ...surveyForm, q2: e.target.value })
                }
              />
              <button
                type="button"
                disabled={busy}
                className="dash-chip"
                onClick={() =>
                  post("/engagement/surveys", {
                    ...surveyForm,
                    minResponses: Number(surveyForm.minResponses),
                    pulseCadenceDays: Number(surveyForm.pulseCadenceDays),
                    questions: [
                      {
                        prompt: surveyForm.q1,
                        questionType: "LIKERT",
                        scaleMin: 1,
                        scaleMax: 5,
                        required: true,
                        section: "Engagement",
                      },
                      {
                        prompt: surveyForm.q2,
                        questionType: "LIKERT",
                        scaleMin: 1,
                        scaleMax: 5,
                        required: true,
                        section: "Engagement",
                      },
                    ],
                  })
                }
              >
                Save survey
              </button>
            </div>
          )}
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={surveys ?? []}
            columns={[
              { key: "code", header: "Code", render: (r) => r.code },
              {
                key: "title",
                header: "Title",
                render: (r) => r.titleEn,
              },
              {
                key: "privacy",
                header: "Privacy",
                render: (r) => r.privacyMode,
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "counts",
                header: "Inv/Resp",
                render: (r) =>
                  `${r._count?.invitations ?? 0}/${r._count?.responses ?? 0}`,
              },
              {
                key: "acts",
                header: "Actions",
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    {canWrite && (
                      <>
                        <button
                          type="button"
                          className="dash-chip"
                          disabled={busy}
                          onClick={() =>
                            post(`/engagement/surveys/${r.id}/publish`)
                          }
                        >
                          Publish
                        </button>
                        <button
                          type="button"
                          className="dash-chip"
                          disabled={busy}
                          onClick={() =>
                            post(`/engagement/surveys/${r.id}/close`)
                          }
                        >
                          Close
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() => {
                        setAnalyticsId(r.id);
                        setTab("analytics");
                      }}
                    >
                      Analytics
                    </button>
                  </div>
                ),
              },
            ]}
            emptyTitle="No surveys"
          />
        </div>
      )}

      {tab === "analytics" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <select
              className={fieldClass}
              value={analyticsId}
              onChange={(e) => setAnalyticsId(e.target.value)}
            >
              <option value="">Select survey</option>
              {(surveys ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.titleEn}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="dash-chip"
              onClick={() => reloadAnalytics()}
            >
              Refresh
            </button>
          </div>
          {!analyticsId && (
            <div className="hr-card p-4 text-sm text-[var(--text-taupe)]">
              Select a survey to view privacy-aware analytics.
            </div>
          )}
          {analytics && (
            <div className="space-y-3">
              <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
                <div>
                  <div className="text-xs opacity-60">Privacy</div>
                  <div className="font-medium">{analytics.privacyMode}</div>
                </div>
                <div>
                  <div className="text-xs opacity-60">Response rate</div>
                  <div className="font-medium">{analytics.responseRate}%</div>
                </div>
                <div>
                  <div className="text-xs opacity-60">Responses</div>
                  <div className="font-medium">
                    {analytics.responseCount}/{analytics.invited}
                  </div>
                </div>
                <div>
                  <div className="text-xs opacity-60">Threshold</div>
                  <div className="font-medium">
                    {analytics.thresholdMet
                      ? "Met"
                      : `Need ${analytics.minResponses}`}
                  </div>
                </div>
              </div>
              {!analytics.thresholdMet && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
                  {analytics.message}
                </div>
              )}
              {analytics.thresholdMet &&
                analytics.questionResults.map((q) => (
                  <div key={q.questionId} className="hr-card p-4">
                    <div className="font-medium">{q.prompt}</div>
                    <div className="mt-1 text-sm text-[var(--text-taupe)]">
                      {q.questionType} · n={q.n}
                      {q.average != null ? ` · avg ${q.average}` : ""}
                    </div>
                    {Object.keys(q.choiceCounts).length > 0 && (
                      <div className="mt-2 text-xs">
                        {Object.entries(q.choiceCounts)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" · ")}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {tab === "pulse" && (
        <div className="space-y-4">
          {canWrite && (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={() => post("/engagement/pulse/tick")}
            >
              Run pulse tick
            </button>
          )}
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={pulseSurveys}
            columns={[
              { key: "code", header: "Code", render: (r) => r.code },
              {
                key: "title",
                header: "Title",
                render: (r) => r.titleEn,
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
            ]}
            emptyTitle="No pulse surveys"
          />
        </div>
      )}

      {tab === "recognition" && (
        <div className="space-y-4">
          <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
            <select
              className={fieldClass}
              value={recogForm.toEmployeeId}
              onChange={(e) =>
                setRecogForm({ ...recogForm, toEmployeeId: e.target.value })
              }
            >
              <option value="">Recipient</option>
              {(employees ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeNumber} — {e.firstNameEn} {e.lastNameEn}
                </option>
              ))}
            </select>
            <input
              className={fieldClass}
              value={recogForm.message}
              onChange={(e) =>
                setRecogForm({ ...recogForm, message: e.target.value })
              }
            />
            <input
              className={fieldClass}
              placeholder="points"
              value={recogForm.pointsAwarded}
              onChange={(e) =>
                setRecogForm({ ...recogForm, pointsAwarded: e.target.value })
              }
            />
            <button
              type="button"
              className="dash-chip"
              disabled={busy || !recogForm.toEmployeeId}
              onClick={() =>
                post("/engagement/recognition", {
                  ...recogForm,
                  pointsAwarded: Number(recogForm.pointsAwarded),
                  valuesTags: recogForm.valuesTags
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            >
              Give recognition
            </button>
          </div>
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={recognition ?? []}
            columns={[
              {
                key: "to",
                header: "To",
                render: (r) =>
                  r.toEmployee
                    ? `${r.toEmployee.firstNameEn} ${r.toEmployee.lastNameEn}`
                    : "—",
              },
              {
                key: "msg",
                header: "Message",
                render: (r) => r.message.slice(0, 80),
              },
              {
                key: "pts",
                header: "Points",
                render: (r) => r.pointsAwarded,
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "acts",
                header: "Actions",
                render: (r) =>
                  canWrite && r.status === "PENDING" ? (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className="dash-chip"
                        onClick={() =>
                          post(`/engagement/recognition/${r.id}/decide`, {
                            approve: true,
                          })
                        }
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="dash-chip"
                        onClick={() =>
                          post(`/engagement/recognition/${r.id}/decide`, {
                            approve: false,
                          })
                        }
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    "—"
                  ),
              },
            ]}
            emptyTitle="No recognition yet"
          />
        </div>
      )}

      {tab === "rewards" && (
        <div className="space-y-4">
          {canWrite && (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              {(["code", "nameEn", "category", "pointsCost", "inventory"] as const).map(
                (k) => (
                  <input
                    key={k}
                    className={fieldClass}
                    placeholder={k}
                    value={rewardForm[k]}
                    onChange={(e) =>
                      setRewardForm({ ...rewardForm, [k]: e.target.value })
                    }
                  />
                ),
              )}
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() =>
                  post("/engagement/rewards", {
                    ...rewardForm,
                    pointsCost: Number(rewardForm.pointsCost),
                    inventory: Number(rewardForm.inventory),
                  })
                }
              >
                Save reward
              </button>
            </div>
          )}
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={rewards ?? []}
            columns={[
              { key: "code", header: "Code", render: (r) => r.code },
              {
                key: "name",
                header: "Name",
                render: (r) => r.nameEn,
              },
              {
                key: "cost",
                header: "Points",
                render: (r) => r.pointsCost,
              },
              {
                key: "inv",
                header: "Inventory",
                render: (r) => r.inventory ?? "∞",
              },
              {
                key: "acts",
                header: "Actions",
                render: (r) => (
                  <button
                    type="button"
                    className="dash-chip"
                    disabled={busy || !r.isActive}
                    onClick={() => {
                      if (
                        confirm(
                          ar
                            ? "تأكيد استبدال النقاط؟"
                            : "Confirm redemption with your points?",
                        )
                      ) {
                        post(`/engagement/rewards/${r.id}/redeem`);
                      }
                    }}
                  >
                    Redeem
                  </button>
                ),
              },
            ]}
            emptyTitle="No rewards in catalog"
          />
        </div>
      )}

      {tab === "redemptions" && (
        <EntityDataTable
          rowKey={(r) => r.id}
          rows={redemptions ?? []}
          columns={[
            {
              key: "emp",
              header: "Employee",
              render: (r) =>
                r.employee
                  ? `${r.employee.employeeNumber} ${r.employee.firstNameEn}`
                  : "—",
            },
            {
              key: "item",
              header: "Reward",
              render: (r) => r.item?.nameEn ?? "—",
            },
            {
              key: "pts",
              header: "Points",
              render: (r) => r.pointsSpent,
            },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "acts",
              header: "Actions",
              render: (r) =>
                canWrite && r.status === "PENDING" ? (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() =>
                        post(`/engagement/redemptions/${r.id}/decide`, {
                          approve: true,
                        })
                      }
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() =>
                        post(`/engagement/redemptions/${r.id}/decide`, {
                          approve: false,
                        })
                      }
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  "—"
                ),
            },
          ]}
          emptyTitle="No redemptions"
        />
      )}

      {tab === "milestones" && (
        <div className="space-y-4">
          {canWrite && (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              {(["code", "nameEn", "triggerType", "yearsOfService", "pointsAward", "templateMessage"] as const).map(
                (k) => (
                  <input
                    key={k}
                    className={fieldClass}
                    placeholder={k}
                    value={mileForm[k]}
                    onChange={(e) =>
                      setMileForm({ ...mileForm, [k]: e.target.value })
                    }
                  />
                ),
              )}
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() =>
                  post("/engagement/milestones", {
                    ...mileForm,
                    yearsOfService: Number(mileForm.yearsOfService),
                    pointsAward: Number(mileForm.pointsAward),
                  })
                }
              >
                Save rule
              </button>
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() => post("/engagement/milestones/run")}
              >
                Run milestones
              </button>
            </div>
          )}
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={milestones ?? []}
            columns={[
              { key: "code", header: "Code", render: (r) => r.code },
              {
                key: "name",
                header: "Name",
                render: (r) => r.nameEn,
              },
              {
                key: "trigger",
                header: "Trigger",
                render: (r) => r.triggerType,
              },
              {
                key: "pts",
                header: "Points",
                render: (r) => r.pointsAward,
              },
            ]}
            emptyTitle="No milestone rules"
          />
        </div>
      )}

      {tab === "action-plans" && (
        <div className="space-y-4">
          {canWrite && (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-2">
              <input
                className={fieldClass}
                placeholder="title"
                value={planForm.titleEn}
                onChange={(e) =>
                  setPlanForm({ ...planForm, titleEn: e.target.value })
                }
              />
              <input
                className={fieldClass}
                placeholder="finding summary (aggregates only)"
                value={planForm.findingSummary}
                onChange={(e) =>
                  setPlanForm({ ...planForm, findingSummary: e.target.value })
                }
              />
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() => post("/engagement/action-plans", planForm)}
              >
                Create action plan
              </button>
            </div>
          )}
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={plans ?? []}
            columns={[
              {
                key: "title",
                header: "Title",
                render: (r) => r.titleEn,
              },
              {
                key: "finding",
                header: "Finding",
                render: (r) => r.findingSummary.slice(0, 60),
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "acts",
                header: "Actions",
                render: (r) =>
                  canWrite ? (
                    <div className="flex flex-wrap gap-1">
                      {["APPROVED", "ACTIVE", "COMPLETED", "CANCELLED"].map(
                        (s) => (
                          <button
                            key={s}
                            type="button"
                            className="dash-chip"
                            onClick={() =>
                              post(`/engagement/action-plans/${r.id}/status`, {
                                status: s,
                              })
                            }
                          >
                            {s}
                          </button>
                        ),
                      )}
                    </div>
                  ) : (
                    "—"
                  ),
              },
            ]}
            emptyTitle="No action plans"
          />
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="hr-card p-4">
              <div className="text-xs opacity-60">Points issued</div>
              <div className="text-2xl font-semibold">
                {reports?.pointsIssued ?? "—"}
              </div>
            </div>
            <div className="hr-card p-4">
              <div className="text-xs opacity-60">Points redeemed</div>
              <div className="text-2xl font-semibold">
                {reports?.pointsRedeemed ?? "—"}
              </div>
            </div>
            <div className="hr-card p-4">
              <div className="text-xs opacity-60">Recognition categories</div>
              <div className="text-sm">
                {(reports?.recognitionByCategory ?? [])
                  .map((c) => `${c.category}: ${c._count._all}`)
                  .join(" · ") || "—"}
              </div>
            </div>
          </div>
          <EntityDataTable
            rowKey={(r) => r.code}
            rows={reports?.surveys ?? []}
            columns={[
              {
                key: "code",
                header: "Survey",
                render: (r) => r.code,
              },
              {
                key: "privacy",
                header: "Privacy",
                render: (r) => r.privacyMode,
              },
              {
                key: "rate",
                header: "Response %",
                render: (r) => `${r.responseRate}%`,
              },
              {
                key: "n",
                header: "Responses",
                render: (r) => r._count.responses,
              },
            ]}
            emptyTitle="No survey report rows"
          />
        </div>
      )}

      {tab === "mine" && (
        <div className="space-y-4">
          <div className="hr-card p-4">
            <div className="text-xs opacity-60">My points balance</div>
            <div className="text-3xl font-semibold">{mine?.points ?? 0}</div>
          </div>
          <h3 className="text-sm font-semibold">
            {ar ? "استبياناتي" : "My surveys"}
          </h3>
          {(mine?.surveys ?? []).length === 0 && (
            <div className="hr-card p-4 text-sm opacity-70">
              {ar ? "لا توجد دعوات نشطة" : "No active survey invitations"}
            </div>
          )}
          {(mine?.surveys ?? []).map((inv) => (
            <div key={inv.invitationId} className="hr-card space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{inv.survey.titleEn}</div>
                  <div className="text-xs opacity-60">
                    {inv.survey.privacyMode} · {inv.status}
                  </div>
                </div>
                <StatusBadge status={inv.status} />
              </div>
              {inv.status !== "COMPLETED" &&
                (inv.survey.questions ?? []).map((q) => (
                  <div key={q.id} className="space-y-1">
                    <label className="text-sm">{q.prompt}</label>
                    {q.questionType === "TEXT" ? (
                      <input
                        className={fieldClass}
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
              {inv.status !== "COMPLETED" && (
                <button
                  type="button"
                  className="dash-chip"
                  disabled={busy}
                  onClick={() =>
                    post(`/engagement/surveys/${inv.survey.id}/submit`, {
                      answers,
                    })
                  }
                >
                  Submit survey
                </button>
              )}
            </div>
          ))}
          <h3 className="text-sm font-semibold">
            {ar ? "سجل التقدير" : "Recognition feed"}
          </h3>
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={mine?.feed ?? []}
            columns={[
              {
                key: "who",
                header: "To",
                render: (r) =>
                  r.toEmployee
                    ? `${r.toEmployee.firstNameEn} ${r.toEmployee.lastNameEn}`
                    : "—",
              },
              {
                key: "msg",
                header: "Message",
                render: (r) => r.message.slice(0, 100),
              },
            ]}
            emptyTitle="Feed empty"
          />
        </div>
      )}

      {tab === "settings" && (
        <div className="hr-card space-y-2 p-4 text-sm">
          <p>
            Anonymous surveys never store employee identity on response rows.
            Analytics stay suppressed until the survey minimum response
            threshold is met. Points balances are derived from the immutable
            ledger. Recognition points never auto-create payroll earnings.
          </p>
          <p className="opacity-70">
            Permissions: engagement.read / engagement.write (also accepts
            communications.*). Wave 10–12 modules remain unchanged.
          </p>
        </div>
      )}
    </div>
  );
}
