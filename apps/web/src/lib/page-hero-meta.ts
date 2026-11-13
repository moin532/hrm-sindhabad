import { FileText, type LucideIcon } from "lucide-react";
import { navGroups, type NavGroup, type NavItem } from "@/config/nav";

export type PageHeroMeta = {
  eyebrowEn: string;
  eyebrowAr: string;
  icon: LucideIcon;
};

function hrefPath(href: string) {
  return href.split("?")[0] || href;
}

function scoreHref(pathname: string, href: string): number {
  const path = hrefPath(href);
  if (!path || path === "/") {
    return pathname === "/" || pathname === "/dashboard" ? 1000 : -1;
  }
  if (pathname === path) return path.length + 50;
  if (pathname.startsWith(`${path}/`)) return path.length;
  return -1;
}

function walkItem(
  pathname: string,
  group: NavGroup,
  item: NavItem,
  best: { score: number; group: NavGroup; item: NavItem } | null,
): { score: number; group: NavGroup; item: NavItem } | null {
  let next = best;
  const s = scoreHref(pathname, item.href);
  if (s > (next?.score ?? -1)) next = { score: s, group, item };

  const stack = [...(item.children ?? [])];
  while (stack.length) {
    const child = stack.pop()!;
    const cs = scoreHref(pathname, child.href);
    if (cs > (next?.score ?? -1)) next = { score: cs, group, item };
    if (child.children?.length) stack.push(...child.children);
  }
  return next;
}

/**
 * Resolve eyebrow + icon from the sidebar nav for the current route.
 * Eyebrow prefers the matched module label; falls back to the group title.
 */
export function resolvePageHeroMeta(pathname: string): PageHeroMeta {
  let best: { score: number; group: NavGroup; item: NavItem } | null = null;
  for (const group of navGroups) {
    for (const item of group.items) {
      best = walkItem(pathname, group, item, best);
    }
  }

  if (!best) {
    return {
      eyebrowEn: "Workspace",
      eyebrowAr: "مساحة العمل",
      icon: FileText,
    };
  }

  // Short section-style eyebrow: use group for nested employee/HR hubs,
  // otherwise the item label (Analytics, Organization, …).
  const useGroup =
    best.item.href === "/employee" ||
    best.group.titleEn === "Human Resources" ||
    best.group.titleEn === "Pay & Compliance" ||
    best.group.titleEn === "Admin";

  return {
    eyebrowEn: useGroup ? best.group.titleEn : best.item.labelEn,
    eyebrowAr: useGroup ? best.group.titleAr : best.item.labelAr,
    icon: best.item.icon,
  };
}

export function toEyebrowLabel(label: string): string {
  return label
    .replace(/&/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}
