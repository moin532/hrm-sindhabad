"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Dash = {
  date: string;
  totals: Record<string, number>;
  exceptions: Array<{
    id: string;
    exceptionType: string;
    message: string;
    status: string;
    employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
  }>;
};

type Availability = Array<{
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  state: string;
}>;

export default function WorkforcePage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tab, setTab] = useState<"overview" | "availability" | "timesheets" | "plans" | "devices" | "policies">("overview");
  const { data: dash, reload: reloadDash } = useCompanyApi<Dash>(
    `/workforce/dashboard?date=${date}`,
    [date],
  );
  const { data: availability, reload: reloadAvail } = useCompanyApi<Availability>(
    `/workforce/availability?date=${date}`,
    [date],
  );
  const { data: timesheets, reload: reloadTs } = useCompanyApi<
    Array<{
      id: string;
      status: string;
      totalMinutes: number;
      periodStart: string;
      periodEnd: string;
      employee: { employeeNumber: string; firstNameEn: string; lastNameEn: string };
    }>
  >("/workforce/timesheets");
  const { data: plans, reload: reloadPlans } = useCompanyApi<
    Array<{
      id: string;
      code: string;
      nameEn: string;
      year: number;
      status: string;
      positions: Array<{ jobTitle: string; approvedHeadcount: number; currentHeadcount: number; plannedHires: number }>;
    }>
  >("/workforce/plans");
  const { data: devices, reload: reloadDevices } = useCompanyApi<
    Array<{ id: string; code: string; name: string; deviceType: string; status: string; lastSyncAt?: string | null }>
  >("/workforce/devices");
  const { data: attPolicies, reload: reloadPol } = useCompanyApi<
    Array<{ id: string; code: string; nameEn: string; workStart: string; workEnd: string; graceInMinutes: number; countryCode: string; isActive: boolean }>
  >("/workforce/policies/attendance");
  const { data: otPolicies, reload: reloadOt } = useCompanyApi<
    Array<{ id: string; code: string; nameEn: string; weekdayMultiplier: number; weekendMultiplier: number; isActive: boolean }>
  >("/workforce/policies/overtime");
  const { data: reports } = useCompanyApi<{
    summary: Record<string, number>;
  }>(`/workforce/reports?from=${date.slice(0, 8)}01&to=${date}`, [date]);

  const [busy, setBusy] = useState(false);
  const [deviceForm, setDeviceForm] = useState({ code: "", name: "", deviceType: "BIOMETRIC", location: "" });
  const [planForm, setPlanForm] = useState({
    code: `PLAN-${new Date().getFullYear()}`,
    nameEn: `Headcount ${new Date().getFullYear()}`,
    year: String(new Date().getFullYear()),
    jobTitle: "",
    approvedHeadcount: "1",
  });
  const [tsForm, setTsForm] = useState({
    periodStart: date,
    periodEnd: date,
    minutes: "480",
  });

  const cards = useMemo(() => {
    const t = dash?.totals ?? {};
    return [
      { label: locale === "ar" ? "القوى العاملة" : "Active workforce", value: t.activeWorkforce ?? 0 },
      { label: locale === "ar" ? "حاضرون" : "Present", value: t.presentToday ?? 0 },
      { label: locale === "ar" ? "غائبون" : "Absent", value: t.absentToday ?? 0 },
      { label: locale === "ar" ? "متأخرون" : "Late", value: t.lateArrivals ?? 0 },
      { label: locale === "ar" ? "انصراف مبكر" : "Early leave", value: t.earlyDepartures ?? 0 },
      { label: locale === "ar" ? "إجازة" : "On leave", value: t.onLeave ?? 0 },
      { label: locale === "ar" ? "عن بُعد" : "Remote", value: t.remoteToday ?? 0 },
      { label: locale === "ar" ? "ورديات" : "On shifts", value: t.onShifts ?? 0 },
      { label: locale === "ar" ? "ساعات إضافية" : "OT hours", value: t.overtimeHours ?? 0 },
      { label: locale === "ar" ? "استثناءات" : "Exceptions", value: t.attendanceExceptions ?? 0 },
      { label: locale === "ar" ? "تصحيحات معلّقة" : "Pending corrections", value: t.pendingCorrections ?? 0 },
      { label: locale === "ar" ? "OT معلّق" : "Pending OT", value: t.pendingOvertimeApprovals ?? 0 },
    ];
  }, [dash, locale]);

  async function runDaily() {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost("/workforce/calculations/daily", accessToken, { date }, activeCompany.id);
      reloadDash();
      reloadAvail();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function ensurePolicies() {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(
        "/workforce/policies/attendance",
        accessToken,
        {
          code: "DEFAULT",
          nameEn: "Default SA policy",
          countryCode: "SA",
          weekendDays: [5, 6],
          workStart: "09:00",
          workEnd: "18:00",
          graceInMinutes: 15,
          weeklyHours: 48,
        },
        activeCompany.id,
      );
      await apiPost(
        "/workforce/policies/overtime",
        accessToken,
        {
          code: "DEFAULT",
          nameEn: "Default OT",
          weekdayMultiplier: 1.5,
          weekendMultiplier: 2,
          holidayMultiplier: 2.5,
        },
        activeCompany.id,
      );
      reloadPol();
      reloadOt();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveTimesheet() {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      const sheet = await apiPost<{ id: string }>(
        "/workforce/timesheets",
        accessToken,
        {
          periodStart: tsForm.periodStart,
          periodEnd: tsForm.periodEnd,
          entries: [
            {
              workDate: tsForm.periodStart,
              minutes: Number(tsForm.minutes),
            },
          ],
        },
        activeCompany.id,
      );
      await apiPost(
        `/workforce/timesheets/${sheet.id}/transition`,
        accessToken,
        { action: "submit" },
        activeCompany.id,
      );
      reloadTs();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function approveTs(id: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(`/workforce/timesheets/${id}/transition`, accessToken, { action: "approve" }, activeCompany.id);
      reloadTs();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function savePlan() {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(
        "/workforce/plans",
        accessToken,
        {
          code: planForm.code,
          nameEn: planForm.nameEn,
          year: Number(planForm.year),
          positions: planForm.jobTitle
            ? [
                {
                  jobTitle: planForm.jobTitle,
                  approvedHeadcount: Number(planForm.approvedHeadcount),
                  plannedHires: Number(planForm.approvedHeadcount),
                },
              ]
            : [],
        },
        activeCompany.id,
      );
      reloadPlans();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function registerDevice() {
    if (!accessToken || !activeCompany || !deviceForm.code || !deviceForm.name) return;
    setBusy(true);
    try {
      await apiPost("/workforce/devices", accessToken, deviceForm, activeCompany.id);
      setDeviceForm({ code: "", name: "", deviceType: "BIOMETRIC", location: "" });
      reloadDevices();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function resolveException(id: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(`/workforce/exceptions/${id}/resolve`, accessToken, { note: "Resolved" }, activeCompany.id);
      reloadDash();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const tabs = [
    { id: "overview" as const, label: locale === "ar" ? "نظرة عامة" : "Overview" },
    { id: "availability" as const, label: locale === "ar" ? "التوفر" : "Availability" },
    { id: "timesheets" as const, label: locale === "ar" ? "الجداول الزمنية" : "Timesheets" },
    { id: "plans" as const, label: locale === "ar" ? "التخطيط" : "Planning" },
    { id: "devices" as const, label: locale === "ar" ? "الأجهزة" : "Devices" },
    { id: "policies" as const, label: locale === "ar" ? "السياسات" : "Policies" },
  ];

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "إدارة القوى العاملة" : "Workforce management"}
        description={
          locale === "ar"
            ? "الحضور، الورديات، الساعات الإضافية، الجداول، والتخطيط — بيانات حقيقية."
            : "Attendance, shifts, overtime, timesheets, and planning — live data."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/attendance" className="dash-chip">
              {locale === "ar" ? "الحضور" : "Attendance"}
            </Link>
            <Link href="/employee/attendance" className="dash-chip">
              ESS
            </Link>
            <button type="button" className="dash-chip" disabled={busy} onClick={runDaily}>
              {locale === "ar" ? "حساب يومي" : "Run daily calc"}
            </button>
            <input className={fieldClass} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`dash-chip ${tab === t.id ? "!bg-[#071D27] !text-white" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.label} className="hr-card p-4">
                <p className="label-caps">{c.label}</p>
                <p className="mt-2 text-[22px] font-semibold text-[#071D27]">{c.value}</p>
              </div>
            ))}
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="hr-card p-4">
              <p className="label-caps">Report: present days</p>
              <p className="mt-2 text-[20px] font-semibold">{reports?.summary.presentDays ?? 0}</p>
            </div>
            <div className="hr-card p-4">
              <p className="label-caps">Report: OT approved hrs</p>
              <p className="mt-2 text-[20px] font-semibold">{reports?.summary.otHoursApproved ?? 0}</p>
            </div>
            <div className="hr-card p-4">
              <p className="label-caps">Report: open exceptions</p>
              <p className="mt-2 text-[20px] font-semibold">{reports?.summary.openExceptions ?? 0}</p>
            </div>
          </div>
          <EntityDataTable
            rows={dash?.exceptions ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No open exceptions"
            columns={[
              {
                key: "emp",
                header: "Employee",
                render: (r) =>
                  `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
              },
              { key: "type", header: "Type", render: (r) => r.exceptionType },
              { key: "msg", header: "Message", render: (r) => r.message },
              { key: "st", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
              {
                key: "act",
                header: "Actions",
                render: (r) => (
                  <button
                    type="button"
                    className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                    disabled={busy}
                    onClick={() => resolveException(r.id)}
                  >
                    Resolve
                  </button>
                ),
              },
            ]}
          />
        </>
      ) : null}

      {tab === "availability" ? (
        <EntityDataTable
          rows={availability ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No employees"
          columns={[
            {
              key: "emp",
              header: "Employee",
              render: (r) => `${r.employeeNumber} · ${r.firstNameEn} ${r.lastNameEn}`,
            },
            { key: "state", header: "State", render: (r) => <StatusBadge status={r.state} /> },
          ]}
        />
      ) : null}

      {tab === "timesheets" ? (
        <div className="space-y-4">
          <div className="hr-card grid gap-3 p-4 sm:grid-cols-4">
            <input className={fieldClass} type="date" value={tsForm.periodStart} onChange={(e) => setTsForm({ ...tsForm, periodStart: e.target.value })} />
            <input className={fieldClass} type="date" value={tsForm.periodEnd} onChange={(e) => setTsForm({ ...tsForm, periodEnd: e.target.value })} />
            <input className={fieldClass} placeholder="Minutes" value={tsForm.minutes} onChange={(e) => setTsForm({ ...tsForm, minutes: e.target.value })} />
            <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase" disabled={busy} onClick={saveTimesheet}>
              Save & submit my timesheet
            </button>
          </div>
          <EntityDataTable
            rows={timesheets ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No timesheets"
            columns={[
              {
                key: "emp",
                header: "Employee",
                render: (r) =>
                  `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`,
              },
              {
                key: "period",
                header: "Period",
                render: (r) => `${r.periodStart.slice(0, 10)} → ${r.periodEnd.slice(0, 10)}`,
              },
              { key: "mins", header: "Minutes", render: (r) => r.totalMinutes },
              { key: "st", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
              {
                key: "act",
                header: "Actions",
                render: (r) =>
                  r.status === "SUBMITTED" ? (
                    <button type="button" className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]" disabled={busy} onClick={() => approveTs(r.id)}>
                      Approve
                    </button>
                  ) : (
                    "—"
                  ),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "plans" ? (
        <div className="space-y-4">
          <div className="hr-card grid gap-3 p-4 sm:grid-cols-3">
            <input className={fieldClass} value={planForm.code} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })} placeholder="Code" />
            <input className={fieldClass} value={planForm.nameEn} onChange={(e) => setPlanForm({ ...planForm, nameEn: e.target.value })} placeholder="Name" />
            <input className={fieldClass} value={planForm.year} onChange={(e) => setPlanForm({ ...planForm, year: e.target.value })} placeholder="Year" />
            <input className={fieldClass} value={planForm.jobTitle} onChange={(e) => setPlanForm({ ...planForm, jobTitle: e.target.value })} placeholder="Position title" />
            <input className={fieldClass} value={planForm.approvedHeadcount} onChange={(e) => setPlanForm({ ...planForm, approvedHeadcount: e.target.value })} placeholder="Approved HC" />
            <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase" disabled={busy} onClick={savePlan}>
              Save plan
            </button>
          </div>
          {(plans ?? []).map((p) => (
            <div key={p.id} className="hr-card p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-semibold">{p.nameEn} ({p.year})</p>
                <StatusBadge status={p.status} />
              </div>
              <EntityDataTable
                rows={p.positions}
                rowKey={(r) =>
                  `${r.jobTitle}-${r.approvedHeadcount}-${r.currentHeadcount}-${r.plannedHires}`
                }
                emptyTitle="No positions"
                columns={[
                  { key: "t", header: "Title", render: (r) => r.jobTitle },
                  { key: "a", header: "Approved", render: (r) => r.approvedHeadcount },
                  { key: "c", header: "Current", render: (r) => r.currentHeadcount },
                  { key: "h", header: "Planned hires", render: (r) => r.plannedHires },
                  {
                    key: "v",
                    header: "Variance",
                    render: (r) => r.approvedHeadcount - r.currentHeadcount,
                  },
                ]}
              />
            </div>
          ))}
        </div>
      ) : null}

      {tab === "devices" ? (
        <div className="space-y-4">
          <p className="text-[12px] text-[var(--text-taupe)]">
            Device registry + import architecture. Live biometric providers are not claimed without real integration.
          </p>
          <div className="hr-card grid gap-3 p-4 sm:grid-cols-4">
            <input className={fieldClass} placeholder="Code" value={deviceForm.code} onChange={(e) => setDeviceForm({ ...deviceForm, code: e.target.value })} />
            <input className={fieldClass} placeholder="Name" value={deviceForm.name} onChange={(e) => setDeviceForm({ ...deviceForm, name: e.target.value })} />
            <select className={fieldClass} value={deviceForm.deviceType} onChange={(e) => setDeviceForm({ ...deviceForm, deviceType: e.target.value })}>
              <option value="BIOMETRIC">BIOMETRIC</option>
              <option value="RFID">RFID</option>
              <option value="FACE">FACE</option>
              <option value="GPS_MOBILE">GPS_MOBILE</option>
            </select>
            <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase" disabled={busy} onClick={registerDevice}>
              Register
            </button>
          </div>
          <EntityDataTable
            rows={devices ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No devices registered"
            columns={[
              { key: "code", header: "Code", render: (r) => r.code },
              { key: "name", header: "Name", render: (r) => r.name },
              { key: "type", header: "Type", render: (r) => r.deviceType },
              { key: "st", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
              {
                key: "sync",
                header: "Last sync",
                render: (r) => (r.lastSyncAt ? r.lastSyncAt.slice(0, 16).replace("T", " ") : "—"),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "policies" ? (
        <div className="space-y-4">
          <button type="button" className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase" disabled={busy} onClick={ensurePolicies}>
            Ensure default SA attendance + OT policies
          </button>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="hr-card p-4">
              <p className="mb-2 font-semibold">Attendance policies</p>
              <EntityDataTable
                rows={attPolicies ?? []}
                rowKey={(r) => r.id}
                emptyTitle="None"
                columns={[
                  { key: "code", header: "Code", render: (r) => r.code },
                  { key: "name", header: "Name", render: (r) => r.nameEn },
                  { key: "hours", header: "Hours", render: (r) => `${r.workStart}–${r.workEnd}` },
                  { key: "grace", header: "Grace", render: (r) => r.graceInMinutes },
                  { key: "cc", header: "Country", render: (r) => r.countryCode },
                ]}
              />
            </div>
            <div className="hr-card p-4">
              <p className="mb-2 font-semibold">Overtime policies</p>
              <EntityDataTable
                rows={otPolicies ?? []}
                rowKey={(r) => r.id}
                emptyTitle="None"
                columns={[
                  { key: "code", header: "Code", render: (r) => r.code },
                  { key: "name", header: "Name", render: (r) => r.nameEn },
                  { key: "wd", header: "Weekday ×", render: (r) => r.weekdayMultiplier },
                  { key: "we", header: "Weekend ×", render: (r) => r.weekendMultiplier },
                ]}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
