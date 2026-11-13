"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  PageHero,
  type PageHeroLink,
  type PageHeroMetaItem,
  type PageHeroPrimary,
  type PageHeroStat,
} from "@/components/ui/PageHero";

type Props = {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
  icon?: LucideIcon | ReactNode;
  meta?: PageHeroMetaItem[];
  links?: PageHeroLink[];
  primaryAction?: PageHeroPrimary;
  moreActions?: Array<PageHeroLink & { onClick?: () => void }>;
  stats?: PageHeroStat[];
  variant?: "default" | "compact" | "with-stats";
  stickyCondense?: boolean;
  className?: string;
};

/**
 * Page title block — delegates to the luxury PageHero card.
 * Existing call sites keep working; pass eyebrow/icon/links when available.
 */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon,
  meta,
  links,
  primaryAction,
  moreActions,
  stats,
  variant = "default",
  stickyCondense,
  className,
}: Props) {
  const pathname = usePathname() || "";
  const autoCompact =
    /\/new(\/|$)/.test(pathname) ||
    /\/edit(\/|$)/.test(pathname) ||
    /\/review(\/|$)/.test(pathname);
  const resolvedVariant =
    stats?.length && variant === "default"
      ? "with-stats"
      : variant === "default" && autoCompact
        ? "compact"
        : variant;

  return (
    <PageHero
      title={title}
      subtitle={description}
      eyebrow={eyebrow}
      icon={icon}
      meta={meta}
      links={links}
      primaryAction={primaryAction}
      moreActions={moreActions}
      stats={stats}
      actions={actions}
      variant={resolvedVariant}
      stickyCondense={stickyCondense}
      className={className}
    />
  );
}

export { PageHero } from "@/components/ui/PageHero";
