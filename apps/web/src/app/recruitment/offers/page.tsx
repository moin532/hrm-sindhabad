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

type Offer = {
  id: string;
  status: string;
  basicSalary: string | number;
  currency: string;
  revision: number;
  candidate: { id: string; fullNameEn: string };
  job: { id: string; titleEn: string };
  application: { id: string; status: string };
};

type Pipeline = {
  columns: Array<{
    stage: string;
    items: Array<{
      id: string;
      status: string;
      candidate: { id: string; fullNameEn: string };
      job: { id: string; titleEn: string };
    }>;
  }>;
};

export default function OffersPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite = can("recruitment.write");
  const { data, reload, loading, error } = useCompanyApi<Offer[]>(
    "/recruitment/offers",
  );
  const { data: pipeline } = useCompanyApi<Pipeline>("/recruitment/pipeline");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    applicationId: "",
    basicSalary: "9000",
    housingAllowance: "2000",
    transportAllowance: "500",
    joiningDate: "",
  });

  const applications = useMemo(() => {
    const rows: Array<{ id: string; label: string }> = [];
    for (const col of pipeline?.columns ?? []) {
      for (const item of col.items ?? []) {
        if (["REJECTED", "WITHDRAWN", "HIRED"].includes(item.status)) continue;
        rows.push({
          id: item.id,
          label: `${item.candidate.fullNameEn} · ${item.job.titleEn} (${item.status})`,
        });
      }
    }
    return rows;
  }, [pipeline]);

  async function createOffer() {
    if (!accessToken || !activeCompany || !form.applicationId) return;
    setBusy(true);
    try {
      await apiPost(
        "/recruitment/offers",
        accessToken,
        {
          applicationId: form.applicationId,
          basicSalary: Number(form.basicSalary),
          housingAllowance: form.housingAllowance
            ? Number(form.housingAllowance)
            : undefined,
          transportAllowance: form.transportAllowance
            ? Number(form.transportAllowance)
            : undefined,
          joiningDate: form.joiningDate || undefined,
        },
        activeCompany.id,
      );
      setForm({
        applicationId: "",
        basicSalary: "9000",
        housingAllowance: "2000",
        transportAllowance: "500",
        joiningDate: "",
      });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, action: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(
        `/recruitment/offers/${id}/transition`,
        accessToken,
        { action },
        activeCompany.id,
      );
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function hire(offerId: string) {
    if (!accessToken || !activeCompany) return;
    if (
      !confirm(
        "Convert accepted offer to employee? This creates Employee Master + onboarding tasks.",
      )
    )
      return;
    setBusy(true);
    try {
      const result = await apiPost<{
        employee: { id: string; employeeNumber: string };
      }>("/recruitment/hire", accessToken, { offerId }, activeCompany.id);
      alert(`Hired ${result.employee.employeeNumber}`);
      reload();
      window.location.href = `/employees/${result.employee.id}`;
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "إدارة العروض" : "Offer management"}
        description={
          locale === "ar"
            ? "مسودة → موافقة → إصدار → قبول → تحويل لموظف."
            : "Draft → approve → issue → accept → convert to employee."
        }
        actions={
          <Link href="/recruitment" className="dash-chip">
            Hub
          </Link>
        }
      />
      {error ? (
        <div className="hr-card mb-4 space-y-2 p-4 text-[13px] text-[var(--semantic-danger-fg)]">
          <p>{error}</p>
          <button type="button" className="dash-chip" onClick={() => reload()}>
            Retry
          </button>
        </div>
      ) : null}

      {canWrite ? (
        <div className="hr-card mb-4 grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <select
            className={fieldClass}
            value={form.applicationId}
            onChange={(e) =>
              setForm({ ...form, applicationId: e.target.value })
            }
          >
            <option value="">Application</option>
            {applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <input
            className={fieldClass}
            value={form.basicSalary}
            onChange={(e) => setForm({ ...form, basicSalary: e.target.value })}
            placeholder="Basic salary"
          />
          <input
            className={fieldClass}
            value={form.housingAllowance}
            onChange={(e) =>
              setForm({ ...form, housingAllowance: e.target.value })
            }
            placeholder="Housing"
          />
          <input
            className={fieldClass}
            value={form.transportAllowance}
            onChange={(e) =>
              setForm({ ...form, transportAllowance: e.target.value })
            }
            placeholder="Transport"
          />
          <input
            type="date"
            className={fieldClass}
            value={form.joiningDate}
            onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
          />
          <button
            type="button"
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] sm:col-span-2 lg:col-span-5 lg:max-w-xs"
            disabled={busy || !form.applicationId || !form.basicSalary}
            onClick={createOffer}
          >
            Create offer draft
          </button>
        </div>
      ) : null}

      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No offers yet"
        emptyDescription="Create a draft offer from an application above, then approve → issue → accept → hire."
        columns={[
          {
            key: "cand",
            header: "Candidate",
            render: (r) => (
              <Link
                href={`/recruitment/candidates/${r.candidate.id}`}
                className="underline-offset-2 hover:underline"
              >
                {r.candidate.fullNameEn}
              </Link>
            ),
          },
          { key: "job", header: "Job", render: (r) => r.job.titleEn },
          {
            key: "comp",
            header: "Compensation",
            render: (r) =>
              `${Number(r.basicSalary).toLocaleString()} ${r.currency} · r${r.revision}`,
          },
          {
            key: "status",
            header: "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap gap-1">
                {r.status === "DRAFT" ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                    onClick={() => act(r.id, "submit")}
                  >
                    Submit
                  </button>
                ) : null}
                {r.status === "PENDING_APPROVAL" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                      onClick={() => act(r.id, "approve")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="text-[10px] font-semibold uppercase text-[var(--semantic-danger-fg)]"
                      onClick={() => act(r.id, "reject")}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
                {r.status === "APPROVED" ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                    onClick={() => act(r.id, "issue")}
                  >
                    Issue
                  </button>
                ) : null}
                {r.status === "ISSUED" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                      onClick={() => act(r.id, "accept")}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="text-[10px] font-semibold uppercase text-[var(--semantic-danger-fg)]"
                      onClick={() => act(r.id, "decline")}
                    >
                      Decline
                    </button>
                  </>
                ) : null}
                {r.status === "ACCEPTED" ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                    onClick={() => hire(r.id)}
                  >
                    Hire
                  </button>
                ) : null}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
