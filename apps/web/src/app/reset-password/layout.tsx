import type { Metadata } from "next";
import { BRAND } from "@/config/branding";

export const metadata: Metadata = {
  title: {
    absolute: `Reset password | ${BRAND.name} HR`,
  },
  description: "Reset your ELECTI HR account password.",
  robots: { index: true, follow: true },
  openGraph: {
    title: `Reset password | ${BRAND.name} HR`,
    description: "Reset your ELECTI HR account password.",
    locale: "en_US",
    alternateLocale: ["ar_SA"],
  },
  alternates: {
    canonical: "/reset-password",
    languages: {
      en: "/reset-password",
      ar: "/reset-password",
      "x-default": "/reset-password",
    },
  },
  other: {
    "electi:title-ar": `إعادة تعيين كلمة المرور | ${BRAND.nameAr}`,
    "electi:description-ar": "أعد تعيين كلمة مرور حساب إلكتي إتش آر.",
  },
};

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
