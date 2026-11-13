"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useLocaleStore } from "@/stores/locale-store";
import type { SelfServicePayload } from "../_lib/types";

type Props = {
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  actions?: React.ReactNode;
  links?: Array<{ label: string; href: string }>;
  primaryAction?: {
    label: string;
    href?: string;
    onClick?: () => void;
    disabled?: boolean;
  };
  children: (ctx: {
    data: SelfServicePayload | null;
    loading: boolean;
    error: string | null;
    reload: () => void;
    accessToken: string | null;
    companyId: string | null;
    ar: boolean;
    locale: "en" | "ar";
  }) => React.ReactNode;
};

export function EmployeeServiceFrame({
  titleEn,
  titleAr,
  descriptionEn,
  descriptionAr,
  actions,
  links,
  primaryAction,
  children,
}: Props) {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error, reload, accessToken, companyId } =
    useCompanyApi<SelfServicePayload>("/self-service");

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? titleAr : titleEn}
        description={ar ? descriptionAr : descriptionEn}
        links={[
          ...(links ?? []),
          {
            label: ar ? "بوابة الموظف" : "Employee Hub",
            href: "/employee",
          },
        ]}
        primaryAction={primaryAction}
        actions={actions}
      />
      {error ? (
        <div className="hr-card space-y-2 border border-amber-200 bg-amber-50/70 p-4 text-sm text-[var(--charcoal)]">
          <p className="font-semibold">
            {ar
              ? "لا يوجد ملف موظف مرتبط بهذا الحساب في الشركة الحالية"
              : "No employee profile linked for this company"}
          </p>
          <p className="text-[13px] text-[var(--text-taupe)]">
            {error.includes("employee") || error.includes("mapping")
              ? ar
                ? "اطلب من الموارد البشرية تفعيل دخول البوابة على صفحة الموظف، أو بدّل الشركة إذا كان ملفك في شركة أخرى."
                : "Ask HR to enable portal access on your employee record, or switch company if your profile belongs to another company."
              : error}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/employee" className="page-hero__link-pill">
              {ar ? "بوابة الموظف" : "Employee portal"}
            </Link>
            <Link href="/employee/leaves" className="page-hero__link-pill">
              {ar ? "إجازاتي" : "My leave"}
            </Link>
          </div>
        </div>
      ) : null}
      {children({
        data,
        loading,
        error,
        reload,
        accessToken,
        companyId,
        ar,
        locale,
      })}
    </div>
  );
}
