"use client";

import { useEffect, useMemo, useState } from "react";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type ComponentRow = {
  code: string;
  nameEn: string;
  componentType: string;
  calcMethod: string;
  calcBase?: string | null;
  amount: string | number;
  percent?: number | null;
  gosiEligible?: boolean;
  sortOrder?: number;
};

type Structure = {
  id: string;
  code: string;
  nameEn: string;
  description?: string | null;
  currency: string;
  version: number;
  isActive: boolean;
  effectiveFrom?: string;
  components: ComponentRow[];
  _count?: { assignments: number };
};

type Revision = {
  id: string;
  status: string;
  reason?: string | null;
  effectiveFrom: string;
  previousBasic: string | number;
  newBasic: string | number;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type CompRow = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  basicSalary?: string | number | null;
  housingAllowance?: string | number | null;
  transportAllowance?: string | number | null;
  otherAllowances?: string | number | null;
  grossSalary: number;
  status: string;
  department?: { nameEn: string } | null;
  assignment?: {
    id: string;
    effectiveFrom: string;
    structure: { id: string; code: string; nameEn: string; version: number };
  } | null;
  compensationHistory?: Array<{
    id: string;
    effectiveFrom: string;
    basicSalary: string | number;
    reason?: string | null;
  }>;
};

type Assignment = {
  id: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
  structure?: { code: string; nameEn: string; version: number } | null;
};

type Gosi = {
  id: string;
  employeeRatePct: number;
  employerRatePct: number;
  contributableBase: string;
  isActive: boolean;
  legalReviewNote: string;
};

type Loan = {
  id: string;
  loanType: string;
  principal: string | number;
  remaining: string | number;
  status: string;
  installmentsPaid: number;
  installmentsTotal: number;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type Analytics = {
  openRevisions: number;
  activeLoans: number;
  pendingAdjustments: number;
  lockedRuns: Array<{
    id: string;
    period: string;
    status: string;
    employees: number;
    net: number;
    gross: number;
  }>;
};

type BenefitPlan = {
  id: string;
  code: string;
  nameEn: string;
  category: string;
  employeeCost: string | number;
  employerCost: string | number;
  isActive: boolean;
};

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const TABS = [
  "structures",
  "compensation",
  "revisions",
  "gosi",
  "loans",
  "benefits",
  "analytics",
] as const;

const DEFAULT_COMPONENTS: ComponentRow[] = [
  {
    code: "BASIC",
    nameEn: "Basic salary",
    componentType: "EARNING",
    calcMethod: "FIXED",
    amount: 0,
    sortOrder: 0,
  },
  {
    code: "HOUSING",
    nameEn: "Housing allowance",
    componentType: "ALLOWANCE",
    calcMethod: "FIXED",
    amount: 2500,
    gosiEligible: true,
    sortOrder: 1,
  },
  {
    code: "TRANSPORT",
    nameEn: "Transport allowance",
    componentType: "ALLOWANCE",
    calcMethod: "FIXED",
    amount: 500,
    sortOrder: 2,
  },
];

export function PayrollAdminPanels({
  initialTab = "structures",
}: {
  initialTab?: (typeof TABS)[number];
}) {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can } = useAuthStore();
  const canRun = can("payroll.run");
  const canApprove = can("payroll.approve");
  const [tab, setTab] = useState<(typeof TABS)[number]>(
    TABS.includes(initialTab) ? initialTab : "structures",
  );
  useEffect(() => {
    if (TABS.includes(initialTab)) setTab(initialTab);
  }, [initialTab]);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  const [selectedStructureId, setSelectedStructureId] = useState("");

  const {
    data: structures,
    reload: reloadStructures,
    companyId,
    loading: structLoading,
    error: structError,
  } = useCompanyApi<Structure[]>("/payroll/structures");
  const {
    data: compensation,
    reload: reloadComp,
    loading: compLoading,
    error: compError,
  } = useCompanyApi<CompRow[]>("/payroll/compensation");
  const { data: assignments, reload: reloadAsg } =
    useCompanyApi<Assignment[]>("/payroll/assignments");
  const { data: revisions, reload: reloadRevisions } =
    useCompanyApi<Revision[]>("/payroll/revisions");
  const { data: gosiRows, reload: reloadGosi } =
    useCompanyApi<Gosi[]>("/payroll/gosi-config");
  const { data: loans } = useCompanyApi<Loan[]>("/payroll/loans");
  const { data: plans, reload: reloadPlans } =
    useCompanyApi<BenefitPlan[]>("/payroll/benefits/plans");
  const { data: analytics } = useCompanyApi<Analytics>("/payroll/analytics");
  const { data: employees } = useCompanyApi<
    Array<{
      id: string;
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
      basicSalary?: string | number;
    }>
  >("/employees?status=ACTIVE");

  const [structForm, setStructForm] = useState({
    code: "STD",
    nameEn: "Standard structure",
    description: "",
    currency: "SAR",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    components: DEFAULT_COMPONENTS,
  });
  const [assignForm, setAssignForm] = useState({
    structureId: "",
    employeeId: "",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    previewBasic: "10000",
  });
  const [revForm, setRevForm] = useState({
    employeeId: "",
    structureId: "",
    newBasic: "",
    newHousing: "",
    newTransport: "",
    reason: "Annual increase",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    retroactive: false,
  });
  const [gosiForm, setGosiForm] = useState({
    employeeRatePct: "9.75",
    employerRatePct: "11.75",
    contributableBase: "BASIC_HOUSING",
  });
  const [benefitForm, setBenefitForm] = useState({
    code: "MEDICAL",
    nameEn: "Medical insurance",
    employeeCost: "150",
    employerCost: "350",
  });

  const activeGosi = useMemo(
    () => (gosiRows ?? []).find((g) => g.isActive) ?? gosiRows?.[0],
    [gosiRows],
  );

  const filteredStructures = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = structures ?? [];
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.nameEn.toLowerCase().includes(q),
    );
  }, [structures, search]);

  const filteredComp = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = compensation ?? [];
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.employeeNumber.toLowerCase().includes(q) ||
        r.firstNameEn.toLowerCase().includes(q) ||
        r.lastNameEn.toLowerCase().includes(q) ||
        (r.assignment?.structure.code ?? "").toLowerCase().includes(q),
    );
  }, [compensation, search]);

  async function post(path: string, body?: unknown) {
    if (!accessToken || !companyId) return null;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiPost(path, accessToken, body ?? {}, companyId);
      setMsg(ar ? "تم" : "Saved");
      reloadStructures();
      reloadComp();
      reloadAsg();
      reloadRevisions();
      reloadGosi();
      reloadPlans();
      return res;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function loadStructureIntoForm(s: Structure) {
    setStructForm({
      code: s.code,
      nameEn: s.nameEn,
      description: s.description ?? "",
      currency: s.currency || "SAR",
      effectiveFrom: s.effectiveFrom
        ? String(s.effectiveFrom).slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      components:
        s.components?.length > 0
          ? s.components.map((c, i) => ({
              code: c.code,
              nameEn: c.nameEn,
              componentType: c.componentType,
              calcMethod: c.calcMethod,
              calcBase: c.calcBase,
              amount: Number(c.amount ?? 0),
              percent: c.percent,
              gosiEligible: Boolean(c.gosiEligible),
              sortOrder: c.sortOrder ?? i,
            }))
          : DEFAULT_COMPONENTS,
    });
    setSelectedStructureId(s.id);
    setAssignForm((f) => ({ ...f, structureId: s.id }));
  }

  async function saveStructure() {
    if (!canRun) return;
    await post("/payroll/structures", {
      code: structForm.code,
      nameEn: structForm.nameEn,
      description: structForm.description || null,
      currency: structForm.currency,
      effectiveFrom: structForm.effectiveFrom,
      isActive: true,
      components: structForm.components.map((c, i) => ({
        ...c,
        amount: Number(c.amount ?? 0),
        percent: c.percent != null ? Number(c.percent) : null,
        sortOrder: i,
        gosiEligible: Boolean(c.gosiEligible),
      })),
    });
  }

  async function runPreview(structureId?: string) {
    const sid = structureId || assignForm.structureId || selectedStructureId;
    const res = await post("/payroll/structures/preview", {
      structureId: sid || undefined,
      basicSalary: Number(assignForm.previewBasic || 0),
      components: sid ? undefined : structForm.components,
    });
    if (res) setPreview(res as Record<string, unknown>);
  }

  return (
    <section className="page-stack">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#071D27]">
            {ar ? "التعويضات وهياكل الرواتب" : "Compensation & salary structures"}
          </h2>
          <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
            {ar
              ? "هياكل حية من قاعدة البيانات — بدون بيانات وهمية."
              : "Live structures from the database — no fabricated rows."}
          </p>
        </div>
        <input
          className={`${fieldClass} max-w-xs`}
          placeholder={ar ? "بحث…" : "Search…"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`dash-chip ${tab === t ? "is-active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {msg ? (
        <div className="rounded-lg border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-[12px] text-[var(--semantic-info-fg)]">
          {msg}
        </div>
      ) : null}

      {tab === "structures" ? (
        <div className="page-stack">
          {structError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm">
              {structError}
            </div>
          ) : null}

          {canRun ? (
            <div className="hr-card space-y-3 p-4">
              <div className="text-[13px] font-semibold">
                {ar ? "إنشاء / تحديث هيكل" : "Create / update structure"}
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  className={fieldClass}
                  value={structForm.code}
                  onChange={(e) =>
                    setStructForm({ ...structForm, code: e.target.value })
                  }
                  placeholder="Code"
                />
                <input
                  className={fieldClass}
                  value={structForm.nameEn}
                  onChange={(e) =>
                    setStructForm({ ...structForm, nameEn: e.target.value })
                  }
                  placeholder="Name"
                />
                <input
                  className={fieldClass}
                  value={structForm.currency}
                  onChange={(e) =>
                    setStructForm({ ...structForm, currency: e.target.value })
                  }
                  placeholder="Currency"
                />
                <input
                  type="date"
                  className={fieldClass}
                  value={structForm.effectiveFrom}
                  onChange={(e) =>
                    setStructForm({
                      ...structForm,
                      effectiveFrom: e.target.value,
                    })
                  }
                />
                <input
                  className={`${fieldClass} sm:col-span-4`}
                  value={structForm.description}
                  onChange={(e) =>
                    setStructForm({
                      ...structForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Description"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-medium opacity-70">
                    Components
                  </div>
                  <button
                    type="button"
                    className="dash-chip"
                    onClick={() =>
                      setStructForm({
                        ...structForm,
                        components: [
                          ...structForm.components,
                          {
                            code: `COMP${structForm.components.length + 1}`,
                            nameEn: "New component",
                            componentType: "ALLOWANCE",
                            calcMethod: "FIXED",
                            amount: 0,
                            sortOrder: structForm.components.length,
                          },
                        ],
                      })
                    }
                  >
                    Add component
                  </button>
                </div>
                {structForm.components.map((c, idx) => (
                  <div
                    key={`${c.code}-${idx}`}
                    className="grid gap-2 rounded-lg border border-[#071D27]/08 p-2 sm:grid-cols-7"
                  >
                    <input
                      className={fieldClass}
                      value={c.code}
                      onChange={(e) => {
                        const next = [...structForm.components];
                        next[idx] = { ...c, code: e.target.value };
                        setStructForm({ ...structForm, components: next });
                      }}
                      placeholder="Code"
                    />
                    <input
                      className={fieldClass}
                      value={c.nameEn}
                      onChange={(e) => {
                        const next = [...structForm.components];
                        next[idx] = { ...c, nameEn: e.target.value };
                        setStructForm({ ...structForm, components: next });
                      }}
                      placeholder="Name"
                    />
                    <select
                      className={fieldClass}
                      value={c.componentType}
                      onChange={(e) => {
                        const next = [...structForm.components];
                        next[idx] = { ...c, componentType: e.target.value };
                        setStructForm({ ...structForm, components: next });
                      }}
                    >
                      {[
                        "EARNING",
                        "ALLOWANCE",
                        "DEDUCTION",
                        "EMPLOYER_CONTRIBUTION",
                        "BENEFIT",
                      ].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <select
                      className={fieldClass}
                      value={c.calcMethod}
                      onChange={(e) => {
                        const next = [...structForm.components];
                        next[idx] = { ...c, calcMethod: e.target.value };
                        setStructForm({ ...structForm, components: next });
                      }}
                    >
                      <option value="FIXED">FIXED</option>
                      <option value="PERCENT">PERCENT</option>
                    </select>
                    <input
                      className={fieldClass}
                      value={String(c.amount ?? "")}
                      onChange={(e) => {
                        const next = [...structForm.components];
                        next[idx] = { ...c, amount: e.target.value };
                        setStructForm({ ...structForm, components: next });
                      }}
                      placeholder="Amount"
                    />
                    <input
                      className={fieldClass}
                      value={c.percent ?? ""}
                      onChange={(e) => {
                        const next = [...structForm.components];
                        next[idx] = {
                          ...c,
                          percent: e.target.value
                            ? Number(e.target.value)
                            : null,
                        };
                        setStructForm({ ...structForm, components: next });
                      }}
                      placeholder="%"
                    />
                    <label className="flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={Boolean(c.gosiEligible)}
                        onChange={(e) => {
                          const next = [...structForm.components];
                          next[idx] = {
                            ...c,
                            gosiEligible: e.target.checked,
                          };
                          setStructForm({ ...structForm, components: next });
                        }}
                      />
                      GOSI
                    </label>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
                  disabled={busy}
                  onClick={saveStructure}
                >
                  {ar ? "حفظ الهيكل" : "Save structure"}
                </button>
                <button
                  type="button"
                  className="dash-chip"
                  disabled={busy}
                  onClick={() => runPreview()}
                >
                  Preview (form)
                </button>
              </div>
            </div>
          ) : null}

          <EntityDataTable
            title={ar ? "هياكل الرواتب" : "Salary structures"}
            rows={filteredStructures}
            loading={structLoading}
            rowKey={(r) => r.id}
            emptyTitle={
              structLoading
                ? ar
                  ? "جاري التحميل…"
                  : "Loading…"
                : ar
                  ? "لا هياكل محفوظة لهذه الشركة"
                  : "No salary structures for this company"
            }
            emptyDescription={
              canRun
                ? ar
                  ? "أنشئ هيكلاً باستخدام النموذج أعلاه."
                  : "Create one with the form above."
                : undefined
            }
            columns={[
              { key: "c", header: "Code", render: (r) => r.code },
              { key: "n", header: ar ? "الاسم" : "Name", render: (r) => r.nameEn },
              {
                key: "v",
                header: "Ver",
                render: (r) => String(r.version),
              },
              {
                key: "comp",
                header: ar ? "مكونات" : "Components",
                render: (r) => String(r.components?.length ?? 0),
              },
              {
                key: "a",
                header: ar ? "تعيينات" : "Assigned",
                render: (r) => String(r._count?.assignments ?? 0),
              },
              {
                key: "eff",
                header: ar ? "السريان" : "Effective",
                render: (r) =>
                  r.effectiveFrom
                    ? String(r.effectiveFrom).slice(0, 10)
                    : "—",
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => (
                  <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
                ),
              },
              {
                key: "act",
                header: ar ? "إجراءات" : "Actions",
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() => loadStructureIntoForm(r)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="dash-chip"
                      disabled={busy}
                      onClick={() => {
                        setAssignForm((f) => ({
                          ...f,
                          structureId: r.id,
                        }));
                        runPreview(r.id);
                      }}
                    >
                      Preview
                    </button>
                    {canRun ? (
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() =>
                          post(`/payroll/structures/${r.id}/active`, {
                            isActive: !r.isActive,
                          })
                        }
                      >
                        {r.isActive ? "Deactivate" : "Activate"}
                      </button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />

          {canRun ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <div className="sm:col-span-4 text-[13px] font-semibold">
                {ar ? "تعيين هيكل لموظف" : "Assign structure to employee"}
              </div>
              <select
                className={fieldClass}
                value={assignForm.structureId}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, structureId: e.target.value })
                }
              >
                <option value="">Structure</option>
                {(structures ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.nameEn} (v{s.version})
                  </option>
                ))}
              </select>
              <select
                className={fieldClass}
                value={assignForm.employeeId}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, employeeId: e.target.value })
                }
              >
                <option value="">Employee</option>
                {(employees ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                  </option>
                ))}
              </select>
              <input
                type="date"
                className={fieldClass}
                value={assignForm.effectiveFrom}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    effectiveFrom: e.target.value,
                  })
                }
              />
              <button
                type="button"
                className="dash-chip"
                disabled={
                  busy || !assignForm.structureId || !assignForm.employeeId
                }
                onClick={() => {
                  if (
                    confirm(
                      ar
                        ? "تأكيد تعيين الهيكل؟ سيتم إغلاق التعيين السابق."
                        : "Confirm assignment? Prior open assignment will be closed.",
                    )
                  ) {
                    post("/payroll/structures/assign", {
                      structureId: assignForm.structureId,
                      employeeId: assignForm.employeeId,
                      effectiveFrom: assignForm.effectiveFrom,
                    });
                  }
                }}
              >
                Assign
              </button>
              <input
                className={fieldClass}
                value={assignForm.previewBasic}
                onChange={(e) =>
                  setAssignForm({
                    ...assignForm,
                    previewBasic: e.target.value,
                  })
                }
                placeholder="Preview basic"
              />
              <button
                type="button"
                className="dash-chip"
                disabled={busy || !assignForm.structureId}
                onClick={() => runPreview(assignForm.structureId)}
              >
                Preview structure
              </button>
            </div>
          ) : null}

          {preview ? (
            <div className="hr-card p-4 text-sm">
              <div className="font-medium">Structure preview</div>
              <p className="mt-1 text-xs opacity-60">
                {String(preview.note ?? "")}
              </p>
              <pre className="mt-2 overflow-auto text-xs">
                {JSON.stringify(preview, null, 2)}
              </pre>
            </div>
          ) : null}

          <EntityDataTable
            title={ar ? "سجل التعيينات" : "Assignment history"}
            rows={assignments ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No assignments"
            columns={[
              {
                key: "e",
                header: "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              {
                key: "s",
                header: "Structure",
                render: (r) =>
                  r.structure
                    ? `${r.structure.code} v${r.structure.version}`
                    : "—",
              },
              {
                key: "f",
                header: "From",
                render: (r) => String(r.effectiveFrom).slice(0, 10),
              },
              {
                key: "t",
                header: "To",
                render: (r) =>
                  r.effectiveTo ? String(r.effectiveTo).slice(0, 10) : "Open",
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "compensation" ? (
        <div className="space-y-3">
          {compError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm">
              {compError}
            </div>
          ) : null}
          <EntityDataTable
            title={ar ? "تعويضات الموظفين" : "Employee compensation"}
            rows={filteredComp}
            loading={compLoading}
            rowKey={(r) => r.id}
            emptyTitle="No active employees"
            columns={[
              {
                key: "e",
                header: "Employee",
                render: (r) =>
                  `${r.employeeNumber} · ${r.firstNameEn} ${r.lastNameEn}`,
              },
              {
                key: "d",
                header: "Dept",
                render: (r) => r.department?.nameEn ?? "—",
              },
              {
                key: "st",
                header: "Structure",
                render: (r) =>
                  r.assignment
                    ? `${r.assignment.structure.code} v${r.assignment.structure.version}`
                    : "—",
              },
              {
                key: "b",
                header: "Basic",
                render: (r) => money(r.basicSalary),
              },
              {
                key: "h",
                header: "Housing",
                render: (r) => money(r.housingAllowance),
              },
              {
                key: "tr",
                header: "Transport",
                render: (r) => money(r.transportAllowance),
              },
              {
                key: "g",
                header: "Gross",
                render: (r) => money(r.grossSalary),
              },
              {
                key: "hist",
                header: "History",
                render: (r) => String(r.compensationHistory?.length ?? 0),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "revisions" ? (
        <div className="page-stack">
          {canRun ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <select
                className={fieldClass}
                value={revForm.employeeId}
                onChange={(e) => {
                  const emp = (employees ?? []).find(
                    (x) => x.id === e.target.value,
                  );
                  const comp = (compensation ?? []).find(
                    (x) => x.id === e.target.value,
                  );
                  setRevForm({
                    ...revForm,
                    employeeId: e.target.value,
                    newBasic: emp?.basicSalary
                      ? String(Number(emp.basicSalary))
                      : revForm.newBasic,
                    newHousing: comp?.housingAllowance
                      ? String(Number(comp.housingAllowance))
                      : revForm.newHousing,
                    newTransport: comp?.transportAllowance
                      ? String(Number(comp.transportAllowance))
                      : revForm.newTransport,
                    structureId: comp?.assignment?.structure.id ?? "",
                  });
                }}
              >
                <option value="">{ar ? "موظف" : "Employee"}</option>
                {(employees ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                  </option>
                ))}
              </select>
              <select
                className={fieldClass}
                value={revForm.structureId}
                onChange={(e) =>
                  setRevForm({ ...revForm, structureId: e.target.value })
                }
              >
                <option value="">Structure (optional)</option>
                {(structures ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
              </select>
              <input
                className={fieldClass}
                value={revForm.newBasic}
                onChange={(e) =>
                  setRevForm({ ...revForm, newBasic: e.target.value })
                }
                placeholder="New basic"
              />
              <input
                className={fieldClass}
                value={revForm.newHousing}
                onChange={(e) =>
                  setRevForm({ ...revForm, newHousing: e.target.value })
                }
                placeholder="New housing"
              />
              <input
                className={fieldClass}
                value={revForm.newTransport}
                onChange={(e) =>
                  setRevForm({ ...revForm, newTransport: e.target.value })
                }
                placeholder="New transport"
              />
              <input
                type="date"
                className={fieldClass}
                value={revForm.effectiveFrom}
                onChange={(e) =>
                  setRevForm({ ...revForm, effectiveFrom: e.target.value })
                }
              />
              <input
                className={fieldClass}
                value={revForm.reason}
                onChange={(e) =>
                  setRevForm({ ...revForm, reason: e.target.value })
                }
                placeholder="Reason"
              />
              <label className="flex items-center gap-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={revForm.retroactive}
                  onChange={(e) =>
                    setRevForm({ ...revForm, retroactive: e.target.checked })
                  }
                />
                Retro
              </label>
              <button
                type="button"
                className="dash-chip"
                disabled={busy || !revForm.employeeId}
                onClick={() =>
                  post("/payroll/revisions", {
                    employeeId: revForm.employeeId,
                    structureId: revForm.structureId || null,
                    newBasic: Number(revForm.newBasic),
                    newHousing: Number(revForm.newHousing || 0),
                    newTransport: Number(revForm.newTransport || 0),
                    reason: revForm.reason,
                    effectiveFrom: revForm.effectiveFrom,
                    retroactive: revForm.retroactive,
                  })
                }
              >
                Draft revision
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={revisions ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا مراجعات" : "No salary revisions"}
            columns={[
              {
                key: "e",
                header: ar ? "الموظف" : "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              {
                key: "from",
                header: ar ? "من" : "From",
                render: (r) => money(r.previousBasic),
              },
              {
                key: "to",
                header: ar ? "إلى" : "To",
                render: (r) => money(r.newBasic),
              },
              {
                key: "eff",
                header: ar ? "السريان" : "Effective",
                render: (r) => String(r.effectiveFrom).slice(0, 10),
              },
              {
                key: "st",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "act",
                header: "",
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    {r.status === "DRAFT" && canRun ? (
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() =>
                          post(`/payroll/revisions/${r.id}/submit`)
                        }
                      >
                        Submit
                      </button>
                    ) : null}
                    {r.status === "SUBMITTED" && canApprove ? (
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() =>
                          post(`/payroll/revisions/${r.id}/approve`)
                        }
                      >
                        Approve
                      </button>
                    ) : null}
                    {r.status === "APPROVED" && canRun ? (
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              ar
                                ? "تطبيق المراجعة؟ يحفظ التاريخ."
                                : "Apply revision? History will be preserved.",
                            )
                          ) {
                            post(`/payroll/revisions/${r.id}/apply`);
                          }
                        }}
                      >
                        Apply
                      </button>
                    ) : null}
                    {["DRAFT", "SUBMITTED"].includes(r.status) && canRun ? (
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() =>
                          post(`/payroll/revisions/${r.id}/reject`)
                        }
                      >
                        Reject
                      </button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "gosi" ? (
        <div className="page-stack">
          {canRun ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <input
                className={fieldClass}
                value={gosiForm.employeeRatePct}
                onChange={(e) =>
                  setGosiForm({ ...gosiForm, employeeRatePct: e.target.value })
                }
                placeholder="Employee %"
              />
              <input
                className={fieldClass}
                value={gosiForm.employerRatePct}
                onChange={(e) =>
                  setGosiForm({ ...gosiForm, employerRatePct: e.target.value })
                }
                placeholder="Employer %"
              />
              <select
                className={fieldClass}
                value={gosiForm.contributableBase}
                onChange={(e) =>
                  setGosiForm({
                    ...gosiForm,
                    contributableBase: e.target.value,
                  })
                }
              >
                <option value="BASIC">BASIC</option>
                <option value="BASIC_HOUSING">BASIC_HOUSING</option>
                <option value="GROSS">GROSS</option>
              </select>
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() =>
                  post("/payroll/gosi-config", {
                    employeeRatePct: Number(gosiForm.employeeRatePct),
                    employerRatePct: Number(gosiForm.employerRatePct),
                    contributableBase: gosiForm.contributableBase,
                  })
                }
              >
                Save GOSI config
              </button>
            </div>
          ) : null}
          <div className="hr-card p-4 text-sm">
            {activeGosi ? (
              <>
                <div>
                  Employee {activeGosi.employeeRatePct}% · Employer{" "}
                  {activeGosi.employerRatePct}% · Base{" "}
                  {activeGosi.contributableBase}
                </div>
                <div className="mt-1 text-xs opacity-60">
                  {activeGosi.legalReviewNote}
                </div>
              </>
            ) : (
              "No GOSI config"
            )}
          </div>
        </div>
      ) : null}

      {tab === "loans" ? (
        <EntityDataTable
          rows={loans ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No loans"
          columns={[
            {
              key: "e",
              header: "Employee",
              render: (r) =>
                r.employee
                  ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                  : "—",
            },
            { key: "t", header: "Type", render: (r) => r.loanType },
            {
              key: "p",
              header: "Principal",
              render: (r) => money(r.principal),
            },
            {
              key: "r",
              header: "Remaining",
              render: (r) => money(r.remaining),
            },
            {
              key: "i",
              header: "Installments",
              render: (r) =>
                `${r.installmentsPaid}/${r.installmentsTotal}`,
            },
            {
              key: "s",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
          ]}
        />
      ) : null}

      {tab === "benefits" ? (
        <div className="page-stack">
          {canRun ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <input
                className={fieldClass}
                value={benefitForm.code}
                onChange={(e) =>
                  setBenefitForm({ ...benefitForm, code: e.target.value })
                }
                placeholder="Code"
              />
              <input
                className={fieldClass}
                value={benefitForm.nameEn}
                onChange={(e) =>
                  setBenefitForm({ ...benefitForm, nameEn: e.target.value })
                }
                placeholder="Name"
              />
              <input
                className={fieldClass}
                value={benefitForm.employeeCost}
                onChange={(e) =>
                  setBenefitForm({
                    ...benefitForm,
                    employeeCost: e.target.value,
                  })
                }
                placeholder="Employee cost"
              />
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() =>
                  post("/payroll/benefits/plans", {
                    code: benefitForm.code,
                    nameEn: benefitForm.nameEn,
                    employeeCost: Number(benefitForm.employeeCost),
                    employerCost: Number(benefitForm.employerCost),
                  })
                }
              >
                Save plan
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={plans ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No benefit plans"
            columns={[
              { key: "c", header: "Code", render: (r) => r.code },
              { key: "n", header: "Name", render: (r) => r.nameEn },
              {
                key: "ee",
                header: "Employee",
                render: (r) => money(r.employeeCost),
              },
              {
                key: "er",
                header: "Employer",
                render: (r) => money(r.employerCost),
              },
              {
                key: "s",
                header: "Status",
                render: (r) => (
                  <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
                ),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "analytics" ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="hr-card p-4">
              <div className="text-xs opacity-60">Open revisions</div>
              <div className="text-2xl font-semibold">
                {analytics?.openRevisions ?? "—"}
              </div>
            </div>
            <div className="hr-card p-4">
              <div className="text-xs opacity-60">Active loans</div>
              <div className="text-2xl font-semibold">
                {analytics?.activeLoans ?? "—"}
              </div>
            </div>
            <div className="hr-card p-4">
              <div className="text-xs opacity-60">Pending adjustments</div>
              <div className="text-2xl font-semibold">
                {analytics?.pendingAdjustments ?? "—"}
              </div>
            </div>
          </div>
          <EntityDataTable
            rows={analytics?.lockedRuns ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No locked runs"
            columns={[
              { key: "p", header: "Period", render: (r) => r.period },
              {
                key: "s",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "e",
                header: "Employees",
                render: (r) => String(r.employees),
              },
              { key: "g", header: "Gross", render: (r) => money(r.gross) },
              { key: "n", header: "Net", render: (r) => money(r.net) },
            ]}
          />
        </div>
      ) : null}
    </section>
  );
}
