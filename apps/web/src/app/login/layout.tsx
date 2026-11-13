import type { Metadata } from "next";
import { BRAND } from "@/config/branding";

export const metadata: Metadata = {
  title: {
    absolute: `Sign in | ${BRAND.name} HR`,
  },
  description:
    "Sign in to ELECTI HR — bilingual (EN/AR) HRMS for Saudi Arabia.",
  robots: { index: true, follow: true },
  openGraph: {
    title: `Sign in | ${BRAND.name} HR`,
    description:
      "Sign in to ELECTI HR — bilingual (EN/AR) HRMS for Saudi Arabia.",
    locale: "en_US",
    alternateLocale: ["ar_SA"],
  },
  alternates: {
    canonical: "/login",
    languages: {
      en: "/login",
      ar: "/login",
      "x-default": "/login",
    },
  },
  other: {
    "electi:title-ar": `تسجيل الدخول | ${BRAND.nameAr}`,
    "electi:description-ar":
      "سجّل الدخول إلى إلكتي إتش آر — نظام موارد بشرية ثنائي اللغة للمملكة العربية السعودية.",
  },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
