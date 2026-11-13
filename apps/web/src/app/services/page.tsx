"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type Overview = {
  open: number;
  breached: number;
  byStatus: Array<{ status: string; _count: number }>;
};

export default function ServicesHubPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error } = useCompanyApi<Overview>("/services/overview");

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "إدارة الخدمات" : "HR Services"}
        description={
          ar
            ? "كتالوج الطلبات وقوائم المعالجة والوفاء"
            : "Service catalog, processing queues, and fulfillment"
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/services/catalog" className="dash-chip">
              {ar ? "الكتالوج" : "Catalog"}
            </Link>
            <Link href="/services/requests" className="dash-chip">
              {ar ? "كل الطلبات" : "All requests"}
            </Link>
            <Link href="/services/my-queue" className="dash-chip">
              {ar ? "قائمتي" : "My queue"}
            </Link>
          </div>
        }
      />

      {loading && <p className="text-sm opacity-70">{ar ? "جاري التحميل…" : "Loading…"}</p>}
      {error && <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title={ar ? "طلبات مفتوحة" : "Open requests"}
          value={String(data?.open ?? "—")}
        />
        <MetricCard
          title={ar ? "تجاوزات اتفاقية الخدمة" : "SLA breaches"}
          value={String(data?.breached ?? "—")}
        />
        <MetricCard
          title={ar ? "حالات الحالة" : "Status buckets"}
          value={String(data?.byStatus?.length ?? "—")}
        />
      </div>

      <div className="hr-card p-5">
        <h2 className="mb-3 text-sm font-semibold">
          {ar ? "حسب الحالة" : "By status"}
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.byStatus ?? []).map((row) => (
            <li
              key={row.status}
              className="flex items-center justify-between rounded-lg border border-black/5 px-3 py-2 text-sm"
            >
              <span>{row.status}</span>
              <strong>{row._count}</strong>
            </li>
          ))}
          {!loading && (data?.byStatus?.length ?? 0) === 0 && (
            <li className="text-sm opacity-60">
              {ar ? "لا توجد طلبات بعد" : "No requests yet"}
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
