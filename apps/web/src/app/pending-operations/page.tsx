"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type QueueRow = { id: string };
type InboxRow = { id: string; status?: string };

export default function PendingOperationsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const queue = useCompanyApi<QueueRow[]>("/services/my-queue");
  const inbox = useCompanyApi<InboxRow[]>("/workflows/inbox");
  const reqCount = queue.data?.length ?? 0;
  const decCount = (inbox.data ?? []).filter((r) =>
    ["PENDING", "OPEN", "WAITING"].includes(String(r.status ?? "PENDING").toUpperCase()),
  ).length || (inbox.data?.length ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "العمليات المعلقة" : "Pending operations"}
        description={
          ar
            ? "الطلبات والقرارات التي تحتاج إجراءك."
            : "Requests and decisions waiting on your action."
        }
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/pending-operations/requests" className="hr-card block p-5 transition hover:shadow-[0px_8px_24px_rgba(7,29,39,0.06)]">
          <p className="label-caps">{ar ? "الطلبات المعلقة" : "Pending requests"}</p>
          <p className="mt-2 text-[28px] font-semibold text-[#071D27]">{reqCount}</p>
          <p className="mt-1 text-[12px] text-[#071D27]/60">
            {ar ? "من قائمة الخدمات المسندة إليك" : "From your assigned service queue"}
          </p>
        </Link>
        <Link href="/pending-operations/decisions" className="hr-card block p-5 transition hover:shadow-[0px_8px_24px_rgba(7,29,39,0.06)]">
          <p className="label-caps">{ar ? "القرارات المعلقة" : "Pending decisions"}</p>
          <p className="mt-2 text-[28px] font-semibold text-[#071D27]">{decCount}</p>
          <p className="mt-1 text-[12px] text-[#071D27]/60">
            {ar ? "من صندوق اعتماد سير العمل" : "From workflow approval inbox"}
          </p>
        </Link>
      </div>
    </div>
  );
}
