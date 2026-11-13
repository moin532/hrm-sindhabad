/**
 * Central product branding for ELECTI (the software platform).
 * Do not confuse with tenant company names (Master Key, Sindabad, etc.).
 */

export const BRAND = {
  /** Official product name — English / Latin */
  name: "ELECTI",
  /** Official product name — Arabic (brand kept Latin; optional localized form) */
  nameAr: "إلكتي",
  /** Short mark for tight UI */
  shortName: "ELECTI",
  /** Browser / PWA title */
  title: "ELECTI HR — AI-Powered HRMS for Saudi Arabia",
  titleTemplate: "%s | ELECTI HR",
  /** Meta description */
  descriptionEn:
    "ELECTI HR is an AI-powered, bilingual (EN/AR) multi-company HR operating system for Saudi Arabia — employees, attendance, leave, payroll, and compliance in one platform.",
  descriptionAr:
    "إلكتي إتش آر نظام موارد بشرية متعدد الشركات مدعوم بالذكاء الاصطناعي (عربي/إنجليزي) للمملكة العربية السعودية — الموظفون، الحضور، الإجازات، الرواتب، والامتثال في منصة واحدة.",
  /** AI product surface */
  aiAssistantEn: "AI Assistant",
  aiAssistantAr: "المساعد الذكي",
  /** Learner / public footers */
  learnerLabelEn: "ELECTI · Learner",
  learnerLabelAr: "إلكتي · المتعلم",
  /** Document verify platform attribution (issuer company remains separate) */
  platformIssuedEn: "Verified on the ELECTI platform.",
  platformIssuedAr: "تم التحقق عبر منصة إلكتي.",
  /** Control panel caption under logo */
  controlPanelEn: "Control Panel",
  controlPanelAr: "لوحة التحكم",
  /** Asset paths */
  logoPath: "/images/electi-logo.png",
  /** Favicon / apple touch — ELECTI AI mark */
  faviconPath: "/favicon.png",
  appleIconPath: "/apple-touch-icon.png",
  /** Open Graph / social share image */
  ogImagePath: "/images/og-share.png",
  ogImageAlt: "ELECTI AI",
  /** Persist keys (formerly hr360.*) */
  authPersistKey: "electi.auth",
  localePersistKey: "electi.locale",
  learnTokenPrefix: "electi-learn-token:",
} as const;

export type BrandLocale = "en" | "ar";

export function brandName(locale: BrandLocale = "en") {
  return locale === "ar" ? BRAND.nameAr : BRAND.name;
}

export function brandAiAssistant(locale: BrandLocale = "en") {
  return locale === "ar" ? BRAND.aiAssistantAr : BRAND.aiAssistantEn;
}

export function brandPageFallback(locale: BrandLocale = "en") {
  return brandName(locale);
}
