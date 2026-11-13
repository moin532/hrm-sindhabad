import type { Metadata } from "next";
import { BRAND } from "@/config/branding";

type PageMeta = {
  titleEn: string;
  titleAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  /** Public pages may be indexed; authenticated must not. */
  publicPage?: boolean;
};

/**
 * Build bilingual metadata. Auth pages default to noindex.
 * Titles use the shared brand template.
 */
export function buildPageMetadata({
  titleEn,
  titleAr,
  descriptionEn,
  descriptionAr,
  publicPage = false,
}: PageMeta): Metadata {
  const title = titleEn;
  const description = descriptionEn ?? BRAND.descriptionEn;
  return {
    title,
    description,
    alternates: publicPage
      ? {
          canonical: undefined,
          languages: {
            en: undefined,
            ar: undefined,
            "x-default": undefined,
          },
        }
      : undefined,
    robots: publicPage
      ? { index: true, follow: true }
      : { index: false, follow: false, googleBot: { index: false, follow: false } },
    openGraph: publicPage
      ? {
          title: titleEn,
          description,
          locale: "en_US",
          alternateLocale: ["ar_SA"],
          siteName: BRAND.name,
        }
      : {
          title: titleEn,
          description,
        },
    other: {
      "electi:title-ar": titleAr,
      ...(descriptionAr ? { "electi:description-ar": descriptionAr } : {}),
    },
  };
}
