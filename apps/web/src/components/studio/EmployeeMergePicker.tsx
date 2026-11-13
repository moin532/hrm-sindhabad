"use client";

import { useEffect, useMemo, useState } from "react";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { employeeToMergeValues, type MergeValues } from "./mergeFields";

type EmpRow = {
  id: string;
  firstNameEn: string;
  lastNameEn: string;
  firstNameAr?: string | null;
  lastNameAr?: string | null;
  employeeNumber: string;
  jobTitleEn?: string | null;
  nationality?: string | null;
  email?: string | null;
  phone?: string | null;
  hireDate?: string | null;
  basicSalary?: string | number | null;
  housingAllowance?: string | number | null;
  transportAllowance?: string | number | null;
  otherAllowances?: string | number | null;
  department?: { nameEn: string } | null;
  company?: { nameEn: string; nameAr: string; crNumber?: string | null } | null;
};

type Props = {
  selectedId: string | null;
  onSelect: (employeeId: string | null, values: MergeValues) => void;
};

export function EmployeeMergePicker({ selectedId, onSelect }: Props) {
  const { accessToken, activeCompany } = useAuthStore();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<EmpRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    let cancelled = false;
    setLoading(true);
    apiGet<EmpRow[]>("/employees", accessToken, activeCompany.id)
      .then((res) => {
        if (!cancelled) setRows(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, activeCompany]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows.slice(0, 12);
    return rows
      .filter((e) => {
        const name = `${e.firstNameEn} ${e.lastNameEn} ${e.employeeNumber}`.toLowerCase();
        return name.includes(needle);
      })
      .slice(0, 12);
  }, [q, rows]);

  const selected = rows.find((e) => e.id === selectedId);

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-white p-4">
      <label className="label-caps">Apply employee</label>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Type a name — every name, job, and salary chip in the letter fills automatically.
      </p>
      <div className="relative mt-3">
        <input
          value={selected && !open ? `${selected.firstNameEn} ${selected.lastNameEn}` : q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            if (selectedId) onSelect(null, {});
          }}
          onFocus={() => setOpen(true)}
          placeholder={loading ? "Loading roster…" : "Start typing employee name…"}
          className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--input-bg)] px-3 text-[13px] outline-none focus:border-[var(--accent-primary)]"
        />
        {selectedId && (
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            onClick={() => {
              setQ("");
              onSelect(null, {});
            }}
          >
            Clear
          </button>
        )}
        {open && !selectedId && (
          <ul className="ios-menu-panel absolute z-20 mt-1.5 max-h-56 w-full overflow-auto">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-xs text-[var(--text-muted)]">No match</li>
            )}
            {filtered.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-0.5 px-3 py-2 text-start hover:bg-[var(--surface-mist)]"
                  onClick={() => {
                    void (async () => {
                      let detail: EmpRow = e;
                      if (accessToken && activeCompany) {
                        try {
                          detail = await apiGet<EmpRow>(
                            `/employees/${e.id}`,
                            accessToken,
                            activeCompany.id,
                          );
                        } catch {
                          detail = e;
                        }
                      }
                      const values = employeeToMergeValues({
                        ...detail,
                        company:
                          detail.company ??
                          (activeCompany
                            ? {
                                nameEn: activeCompany.nameEn,
                                nameAr: activeCompany.nameAr,
                                crNumber:
                                  (activeCompany as { crNumber?: string | null })
                                    .crNumber ?? null,
                              }
                            : null),
                      });
                      setQ("");
                      setOpen(false);
                      onSelect(e.id, values);
                    })();
                  }}
                >
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {e.firstNameEn} {e.lastNameEn}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {e.employeeNumber}
                    {e.jobTitleEn ? ` · ${e.jobTitleEn}` : ""}
                    {e.department?.nameEn ? ` · ${e.department.nameEn}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {selected && (
        <p className="mt-2 text-[11px] text-[var(--charcoal)]">
          Filled: {selected.firstNameEn} {selected.lastNameEn} — chips update live in the draft.
        </p>
      )}
    </div>
  );
}
