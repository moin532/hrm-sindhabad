import { Suspense } from "react";
import { SettingsClient } from "./SettingsClient";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={<div className="hr-card p-6 text-[13px] text-[var(--text-muted)]">Loading…</div>}
    >
      <SettingsClient />
    </Suspense>
  );
}
