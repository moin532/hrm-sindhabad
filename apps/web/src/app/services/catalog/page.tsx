"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";

type Def = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  defaultSlaHours: number;
};

type Category = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  definitions: Def[];
};

export default function ServicesCatalogPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error } = useCompanyApi<Category[]>("/services/catalog");

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "كتالوج الخدمات" : "Service catalog"}
        description={
          ar
            ? "الخدمات المتاحة للموظفين حسب سياسة الشركة"
            : "Available employee services per company policy"
        }
        actions={
          <Link href="/self-service/requests/new" className="dash-chip">
            {ar ? "إنشاء طلب" : "Create request"}
          </Link>
        }
      />
      {loading && <p className="text-sm opacity-70">{ar ? "جاري التحميل…" : "Loading…"}</p>}
      {error && <p className="text-sm text-[var(--semantic-danger-fg)]">{error}</p>}
      <div className="space-y-6">
        {(data ?? []).map((cat) => (
          <section key={cat.id} className="hr-card p-5">
            <h2 className="mb-3 text-base font-semibold">
              {ar ? cat.nameAr : cat.nameEn}
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {cat.definitions.map((d) => (
                <article
                  key={d.id}
                  className="rounded-xl border border-black/5 bg-white/70 p-4"
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <h3 className="font-medium">{ar ? d.nameAr : d.nameEn}</h3>
                    <span className="text-xs opacity-60">{d.code}</span>
                  </div>
                  <p className="mb-3 text-sm opacity-70">
                    {ar ? d.descriptionAr : d.descriptionEn}
                  </p>
                  <p className="mb-3 text-xs opacity-60">
                    SLA: {d.defaultSlaHours}h
                  </p>
                  <Link
                    href={`/self-service/requests/new?service=${d.code}`}
                    className="dash-chip inline-flex"
                  >
                    {ar ? "اختر الخدمة" : "Choose service"}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
