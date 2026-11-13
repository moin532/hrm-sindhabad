"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useLocaleStore } from "@/stores/locale-store";
import { BRAND } from "@/config/branding";
import { navGroups, type NavChild, type NavItem } from "@/config/nav";

function flattenNav(): Array<{ href: string; labelEn: string; labelAr: string }> {
  const out: Array<{ href: string; labelEn: string; labelAr: string }> = [];
  function walk(nodes: Array<NavItem | NavChild>) {
    for (const n of nodes) {
      out.push({ href: n.href, labelEn: n.labelEn, labelAr: n.labelAr });
      if (n.children?.length) walk(n.children);
    }
  }
  for (const g of navGroups) walk(g.items);
  return out;
}

const FLAT = flattenNav();

function titleFromPath(pathname: string, locale: "en" | "ar"): string {
  const exact = FLAT.find((i) => i.href === pathname);
  if (exact) return locale === "ar" ? exact.labelAr : exact.labelEn;

  const prefix = FLAT.filter(
    (i) => pathname.startsWith(i.href) && i.href !== "/" && i.href.length > 1,
  ).sort((a, b) => b.href.length - a.href.length)[0];
  if (prefix) return locale === "ar" ? prefix.labelAr : prefix.labelEn;

  if (pathname.startsWith("/login")) {
    return locale === "ar" ? "تسجيل الدخول" : "Sign in";
  }
  if (pathname.startsWith("/reset-password")) {
    return locale === "ar" ? "إعادة تعيين كلمة المرور" : "Reset password";
  }
  if (pathname.startsWith("/dashboard")) {
    return locale === "ar" ? "الرئيسية" : "Home";
  }
  return locale === "ar" ? BRAND.nameAr : BRAND.name;
}

/** Keeps the browser tab title bilingual and route-aware. */
export function DocumentTitle() {
  const pathname = usePathname();
  const locale = useLocaleStore((s) => s.locale);

  useEffect(() => {
    const page = titleFromPath(pathname, locale);
    document.title = `${page} | ${BRAND.name} HR`;
  }, [pathname, locale]);

  return null;
}
