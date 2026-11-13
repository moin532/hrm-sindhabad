import { Suspense } from "react";
import { EmployeesClient } from "./EmployeesClient";

export default function EmployeesPage() {
  return (
    <Suspense
      fallback={<div className="hr-card p-6 text-[13px] text-[var(--text-muted)]">Loading…</div>}
    >
      <EmployeesClient />
    </Suspense>
  );
}
