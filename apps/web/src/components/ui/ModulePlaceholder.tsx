"use client";

import { PageHeader } from "./PageHeader";
import { useLocaleStore } from "@/stores/locale-store";

type Props = {
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  phase: string;
};

export function ModulePlaceholder({
  titleEn,
  titleAr,
  descriptionEn,
  descriptionAr,
  phase,
}: Props) {
  const locale = useLocaleStore((s) => s.locale);
  return (
    <div>
      <PageHeader
        title={locale === "ar" ? titleAr : titleEn}
        description={locale === "ar" ? descriptionAr : descriptionEn}
      />
      <div className="hr-card p-6">
        <p className="label-caps mb-3">{phase}</p>
        <p className="max-w-2xl text-[13px] leading-relaxed text-[var(--text-taupe)]">
          {locale === "ar"
            ? "هذه الوحدة موصولة بهيكل التنقّل ونظام التصميم. التنفيذ الكامل للواجهات وواجهات البرمجة وقاعدة البيانات يتم وفق خطة المراحل — وليست صفحة تجميلية منفصلة عن المنصة."
            : "This module is wired into navigation and the design system. Full UI, API, and database implementation follows the phased roadmap — not a disconnected mock page."}
        </p>
      </div>
    </div>
  );
}
