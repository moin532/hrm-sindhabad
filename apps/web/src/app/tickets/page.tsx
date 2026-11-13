import { Suspense } from "react";
import TicketsClient from "./TicketsClient";

export default function TicketsPage() {
  return (
    <Suspense
      fallback={
        <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">Loading tickets…</div>
      }
    >
      <TicketsClient />
    </Suspense>
  );
}
