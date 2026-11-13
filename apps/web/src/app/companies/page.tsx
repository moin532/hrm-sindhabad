"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ViewDetailsModal } from "@/components/ui/ViewDetailsModal";
import { RowActions } from "@/components/ui/RowActions";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Company = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  tradeNameEn?: string | null;
  logoUrl?: string | null;
  crNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  nationalAddress?: string | null;
};

export default function CompaniesPage() {
  const locale = useLocaleStore((s) => s.locale);
  const router = useRouter();
  const { accessToken, activeCompany } = useAuthStore();
  const [rows, setRows] = useState<Company[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Company | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    apiGet<Company[]>("/companies", accessToken, activeCompany?.id)
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"));
  }, [accessToken, activeCompany]);

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "الشركات" : "Companies"}
        description={
          locale === "ar"
            ? "ماستر كي وسندباد — عرض أو تعديل بيانات الشركة."
            : "Master Key and Sindabad — view details or edit logo, legal details, and documents."
        }
        actions={
          <button
            type="button"
            onClick={() => router.push("/companies/new")}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
          >
            {locale === "ar" ? "إضافة شركة" : "Add company"}
          </button>
        }
      />

      {error ? (
        <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((company) => (
          <div
            key={company.id}
            className="hr-card cursor-pointer p-5"
            onClick={() => setViewing(company)}
          >
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#071D27]/08 bg-[#F4F7F6]">
                {company.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={company.logoUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Building2 className="h-7 w-7 text-[#071D27]/35" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="label-caps mb-1">{company.code}</p>
                <h2 className="text-[16px] font-semibold text-[#071D27]">
                  {locale === "ar" ? company.nameAr : company.nameEn}
                </h2>
                <p className="mt-2 text-[12px] text-[var(--text-taupe)]">
                  CR: {company.crNumber ?? "—"} · {company.email ?? "—"}
                </p>
                <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                  <RowActions
                    onView={() => setViewing(company)}
                    onEdit={() => router.push(`/companies/${company.id}`)}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ViewDetailsModal
        open={Boolean(viewing)}
        title={viewing ? (locale === "ar" ? viewing.nameAr : viewing.nameEn) : ""}
        subtitle={viewing?.code}
        fields={[
          { label: "Trade name", value: viewing?.tradeNameEn ?? "—" },
          { label: "CR number", value: viewing?.crNumber ?? "—" },
          { label: "Email", value: viewing?.email ?? "—" },
          { label: "Phone", value: viewing?.phone ?? "—" },
          { label: "Website", value: viewing?.website ?? "—" },
          { label: "Address", value: viewing?.nationalAddress ?? "—" },
        ]}
        onClose={() => setViewing(null)}
        onEdit={
          viewing
            ? () => {
                setViewing(null);
                router.push(`/companies/${viewing.id}`);
              }
            : undefined
        }
      />
    </div>
  );
}
