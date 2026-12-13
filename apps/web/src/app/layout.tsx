import type { Metadata } from "next";
import { Quicksand, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import "./splash.css";
import { AppShell } from "@/components/layout/AppShell";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ToastHost } from "@/components/ui/ToastHost";
import { ThemeSync } from "@/components/providers/ThemeSync";
import { THEME_BOOTSTRAP } from "@/lib/theme";
import { SplashScreen } from "@/components/brand/SplashScreen";
import { LoginHandoffHost } from "@/components/auth/LoginHandoffHost";
import { SPLASH_BOOTSTRAP, SPLASH_MARKUP } from "@/components/brand/splash-markup";
import { BRAND } from "@/config/branding";
import "./login/login-motion.css";

const quicksand = Quicksand({
  variable: "--font-quicksand",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://hr.electi.sa"),
  title: {
    default: BRAND.title,
    template: BRAND.titleTemplate,
  },
  description: BRAND.descriptionEn,
  applicationName: BRAND.name,
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: BRAND.faviconPath, type: "image/png" }],
    shortcut: BRAND.faviconPath,
    apple: [{ url: BRAND.appleIconPath, type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    url: "https://hr.electi.sa",
    siteName: BRAND.name,
    title: BRAND.title,
    description: BRAND.descriptionEn,
    locale: "en_US",
    alternateLocale: ["ar_SA"],
    images: [
      {
        url: BRAND.ogImagePath,
        alt: BRAND.ogImageAlt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND.title,
    description: BRAND.descriptionEn,
    images: [BRAND.ogImagePath],
  },
  other: {
    "theme-color": "#faf9f6",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_BOOTSTRAP }} />
      </head>
      <body
        className={`${quicksand.variable} ${arabic.variable} ${quicksand.className} antialiased`}
      >
        <div dangerouslySetInnerHTML={{ __html: SPLASH_MARKUP }} />
        <SplashScreen />
        <LoginHandoffHost />
        <QueryProvider>
          <AppShell>{children}</AppShell>
          <ThemeSync />
          <ToastHost />
        </QueryProvider>
      </body>
    </html>
  );
}
