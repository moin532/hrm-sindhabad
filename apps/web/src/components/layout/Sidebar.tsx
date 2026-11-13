"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Home,
  Hourglass,
  Minus,
  PanelLeft,
  Plus,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
  Briefcase,
  type LucideIcon,
} from "lucide-react";
import {
  navGroups,
  matchPath,
  childActive,
  exactHref,
  audiencesForRole,
  type NavAudience,
  type NavBadge,
  type NavChild,
  type NavItem,
} from "@/config/nav";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useCompanyApi } from "@/hooks/useCompanyApi";

const STORAGE_KEY = "electi.sidebar.expanded";
const SECTION_KEY = "electi.sidebar.section";

/** Rail sections — every nav item maps into exactly one section. */
type RailSectionDef = {
  id: string;
  titleEn: string;
  titleAr: string;
  icon: LucideIcon;
  /** Source group titleEn from nav.ts */
  groupTitleEn: string;
  /** If set, only these item hrefs from the group (exact). */
  onlyHrefs?: string[];
  /** If set, exclude these item hrefs from the group. */
  excludeHrefs?: string[];
};

const RAIL_SECTIONS: RailSectionDef[] = [
  {
    id: "overview",
    titleEn: "Home",
    titleAr: "الرئيسية",
    icon: Home,
    groupTitleEn: "Overview",
  },
  {
    id: "employee",
    titleEn: "Employee",
    titleAr: "الموظف",
    icon: Briefcase,
    groupTitleEn: "Employee",
  },
  {
    id: "workforce",
    titleEn: "Workforce",
    titleAr: "القوى العاملة",
    icon: Users,
    groupTitleEn: "Human Resources",
    onlyHrefs: ["/employees"],
  },
  {
    id: "operations",
    titleEn: "Operations",
    titleAr: "العمليات",
    icon: Hourglass,
    groupTitleEn: "Human Resources",
    onlyHrefs: ["/pending-operations"],
  },
  {
    id: "talent",
    titleEn: "Talent & growth",
    titleAr: "المواهب والنمو",
    icon: UserPlus,
    groupTitleEn: "Human Resources",
    onlyHrefs: ["/recruitment"],
  },
  {
    id: "workplace",
    titleEn: "Workplace",
    titleAr: "بيئة العمل",
    icon: Bell,
    groupTitleEn: "Human Resources",
    onlyHrefs: ["/communications"],
  },
  {
    id: "pay",
    titleEn: "Finance",
    titleAr: "المالية",
    icon: Wallet,
    groupTitleEn: "Pay & Compliance",
  },
  {
    id: "admin",
    titleEn: "Settings",
    titleAr: "الإعدادات",
    icon: Settings,
    groupTitleEn: "Admin",
  },
];

function NavBadgePill({
  badge,
  pendingCount,
  locale,
}: {
  badge?: NavBadge;
  pendingCount: number;
  locale: "en" | "ar";
}) {
  if (!badge) return null;
  if (badge.kind === "count") {
    const n = pendingCount;
    if (!n) return null;
    return <span className="lux-nav-badge">{n > 99 ? "99+" : n}</span>;
  }
  return (
    <span className="lux-nav-badge lux-nav-badge--new">
      {locale === "ar" ? badge.labelAr ?? "جديد" : badge.labelEn ?? "New"}
    </span>
  );
}

function itemMatchesPath(item: NavItem, pathname: string) {
  if (matchPath(pathname, item.href)) return true;
  return (item.children ?? []).some((c) => childActive(pathname, c));
}

type Props = {
  forceExpanded?: boolean;
  onNavigate?: () => void;
};

export function Sidebar({ forceExpanded, onNavigate }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ? `?${searchParams.toString()}` : "";
  const locale = useLocaleStore((s) => s.locale);
  const can = useAuthStore((s) => s.can);
  const permissions = useAuthStore((s) => s.permissions);
  const activeCompany = useAuthStore((s) => s.activeCompany);
  const companies = useAuthStore((s) => s.companies);
  const permissionsKey = useMemo(
    () => (permissions ?? []).slice().sort().join("|"),
    [permissions],
  );
  const [expanded, setExpanded] = useState(true);
  const [openKeys, setOpenKeys] = useState<Record<string, boolean>>({});
  const [sectionId, setSectionId] = useState("overview");
  /** When true, rail click owns the panel until the route changes. */
  const manualSectionRef = useRef(false);
  const prevPathRef = useRef(pathname);
  const { data: queueRows } = useCompanyApi<{ id: string }[]>("/services/my-queue");
  const pendingCount = queueRows?.length ?? 0;

  const roleCode =
    companies.find((c) => c.id === activeCompany?.id)?.role ??
    companies.find((c) => c.isDefault)?.role ??
    companies[0]?.role ??
    null;

  const audiencesKey = useMemo(
    () => audiencesForRole(roleCode).slice().sort().join(","),
    [roleCode],
  );
  const audiences = useMemo(
    () => audiencesKey.split(",").filter(Boolean) as NavAudience[],
    [audiencesKey],
  );

  function audienceOk(required?: NavAudience[]) {
    if (!required?.length) return true;
    return required.some((a) => audiences.includes(a));
  }

  function allowed(item: NavItem) {
    if (!audienceOk(item.audience)) return false;
    if (!item.anyOf?.length) return true;
    return can(item.anyOf);
  }

  const groupsByTitle = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const g of navGroups) {
      if (!audienceOk(g.audience)) continue;
      map.set(
        g.titleEn,
        g.items.filter((item) => {
          if (!audienceOk(item.audience)) return false;
          if (!item.anyOf?.length) return true;
          return can(item.anyOf);
        }),
      );
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audiencesKey, roleCode, permissionsKey]);

  const railSections = useMemo(() => {
    return RAIL_SECTIONS.map((def) => {
      const source = groupsByTitle.get(def.groupTitleEn) ?? [];
      let items = source;
      if (def.onlyHrefs?.length) {
        items = source.filter((i) => def.onlyHrefs!.includes(i.href));
      } else if (def.excludeHrefs?.length) {
        items = source.filter((i) => !def.excludeHrefs!.includes(i.href));
      }
      // Single accordion parent → promote children to the panel (cleaner rail sections)
      if (items.length === 1 && items[0].children?.length) {
        const parent = items[0];
        items = parent.children!.map((child) => ({
          labelEn: child.labelEn,
          labelAr: child.labelAr,
          href: child.href,
          icon: parent.icon,
          badge: child.badge,
          children: child.children,
          audience: parent.audience,
          anyOf: parent.anyOf,
        }));
      }
      return { ...def, items };
    }).filter((s) => s.items.length > 0);
  }, [groupsByTitle]);

  useEffect(() => {
    if (forceExpanded) {
      setExpanded(true);
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === "0") setExpanded(false);
      else if (raw === "1") setExpanded(true);
      const sec = localStorage.getItem(SECTION_KEY);
      if (sec) setSectionId(sec);
    } catch {
      /* ignore */
    }
  }, [forceExpanded]);

  useEffect(() => {
    const pathChanged = prevPathRef.current !== pathname;
    prevPathRef.current = pathname;
    if (pathChanged) manualSectionRef.current = false;

    const next: Record<string, boolean> = {};
    let matchedSection: string | null = null;

    for (const section of railSections) {
      for (const item of section.items) {
        if (!itemMatchesPath(item, pathname)) continue;
        matchedSection = section.id;
        if (item.children?.length) next[item.href] = true;
        for (const child of item.children ?? []) {
          if (child.children?.length && childActive(pathname, child)) {
            next[child.href] = true;
          }
        }
      }
    }

    setOpenKeys((prev) => ({ ...prev, ...next }));

    // Only auto-switch the panel from the route — never override a rail click
    if (manualSectionRef.current) return;

    if (matchedSection) {
      setSectionId(matchedSection);
      try {
        localStorage.setItem(SECTION_KEY, matchedSection);
      } catch {
        /* ignore */
      }
    } else if (railSections[0] && !railSections.some((s) => s.id === sectionId)) {
      setSectionId(railSections[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, railSections]);

  function persistExpanded(next: boolean) {
    setExpanded(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("electi:sidebar", { detail: { expanded: next } }),
      );
    }
  }

  function selectSection(id: string) {
    manualSectionRef.current = true;
    setSectionId(id);
    try {
      localStorage.setItem(SECTION_KEY, id);
    } catch {
      /* ignore */
    }
    if (!expanded && !forceExpanded) persistExpanded(true);
  }

  function toggle(key: string) {
    setOpenKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const activeSection =
    railSections.find((s) => s.id === sectionId) ?? railSections[0] ?? null;

  function renderChild(child: NavChild) {
    const exact = exactHref(pathname, search, child.href);
    const hasKids = Boolean(child.children?.length);
    const branch = childActive(pathname, child);
    const open = openKeys[child.href] ?? branch;

    if (hasKids) {
      return (
        <div key={child.href} className="lux-nav-branch">
          <div className="lux-nav-row">
            <Link
              href={child.href}
              prefetch={false}
              onClick={onNavigate}
              className={`lux-nav-item lux-nav-item--sub ${exact ? "is-active" : branch ? "is-branch" : ""}`}
            >
              <span className="lux-nav-item__label">
                {locale === "ar" ? child.labelAr : child.labelEn}
              </span>
            </Link>
            <button
              type="button"
              className="lux-nav-plus"
              aria-expanded={open}
              onClick={() => toggle(child.href)}
            >
              {open ? <Minus size={12} strokeWidth={2} /> : <Plus size={12} strokeWidth={2} />}
            </button>
          </div>
          <div className={`lux-nav-sublist ${open ? "is-open" : ""}`}>
            <div className="lux-nav-sublist__inner">
              {child.children!.map((n) => renderChild(n))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <Link
        key={`${child.href}-${child.labelEn}`}
        href={child.href}
        prefetch={false}
        onClick={onNavigate}
        aria-current={exact ? "page" : undefined}
        className={`lux-nav-item lux-nav-item--sub ${exact ? "is-active" : ""}`}
      >
        <span className="lux-nav-item__label">
          {locale === "ar" ? child.labelAr : child.labelEn}
        </span>
        <NavBadgePill badge={child.badge} pendingCount={pendingCount} locale={locale} />
      </Link>
    );
  }

  function renderItem(item: NavItem) {
    const Icon = item.icon;
    const hasKids = Boolean(item.children?.length);
    const exact = !hasKids && exactHref(pathname, search, item.href);
    const branch =
      matchPath(pathname, item.href) ||
      (item.children ?? []).some((c) => childActive(pathname, c));
    const open = openKeys[item.href] ?? branch;

    if (!hasKids) {
      return (
        <Link
          key={item.href}
          href={item.href}
          prefetch={false}
          onClick={onNavigate}
          aria-current={exact ? "page" : undefined}
          className={`lux-nav-item ${exact ? "is-active" : ""}`}
        >
          <span className="lux-nav-item__icon">
            <Icon size={16} strokeWidth={exact ? 2 : 1.6} />
          </span>
          <span className="lux-nav-item__label">
            {locale === "ar" ? item.labelAr : item.labelEn}
          </span>
          <NavBadgePill badge={item.badge} pendingCount={pendingCount} locale={locale} />
        </Link>
      );
    }

    return (
      <div key={item.href} className="lux-nav-branch">
        <button
          type="button"
          className={`lux-nav-item ${exact ? "is-active" : branch ? "is-branch" : ""}`}
          aria-expanded={open}
          onClick={() => toggle(item.href)}
        >
          <span className="lux-nav-item__icon">
            <Icon size={16} strokeWidth={branch ? 2 : 1.6} />
          </span>
          <span className="lux-nav-item__label">
            {locale === "ar" ? item.labelAr : item.labelEn}
          </span>
          <NavBadgePill badge={item.badge} pendingCount={pendingCount} locale={locale} />
          <span className="lux-nav-item__toggle">
            {open ? <Minus size={13} strokeWidth={2} /> : <Plus size={13} strokeWidth={2} />}
          </span>
        </button>
        <div className={`lux-nav-sublist ${open ? "is-open" : ""}`}>
          <div className="lux-nav-sublist__inner">
            {item.children!.map((child) => renderChild(child))}
          </div>
        </div>
      </div>
    );
  }

  const showPanel = forceExpanded || expanded;
  const CollapseIcon = locale === "ar" ? ChevronRight : ChevronLeft;
  const ExpandIcon = locale === "ar" ? ChevronLeft : ChevronRight;

  return (
    <div className={`lux-shell ${showPanel ? "is-expanded" : "is-collapsed"}`}>
      <div className="lux-rail" aria-label="Sections">
        <div className="lux-rail__brand" title="ELECTI">
          <BrandLogo size={28} markId="sidebar" />
        </div>

        <div className="lux-rail__stack">
          {railSections.map((section, idx) => {
            const Icon = section.icon;
            const isOn = activeSection?.id === section.id;
            const label = locale === "ar" ? section.titleAr : section.titleEn;
            return (
              <div key={section.id}>
                {idx === 2 || idx === 6 ? (
                  <div className="lux-rail__divider" aria-hidden />
                ) : null}
                <button
                  type="button"
                  className={`lux-rail__btn ${isOn ? "is-active" : ""}`}
                  aria-label={label}
                  title={label}
                  onClick={() => selectSection(section.id)}
                >
                  <Icon size={18} strokeWidth={1.6} />
                  {isOn ? <span className="lux-rail__dot" aria-hidden /> : null}
                </button>
              </div>
            );
          })}
        </div>

        {!forceExpanded ? (
          <button
            type="button"
            className="lux-rail__btn lux-rail__toggle"
            aria-label={showPanel ? "Collapse menu" : "Expand menu"}
            title={showPanel ? "Collapse" : "Expand"}
            onClick={() => persistExpanded(!expanded)}
          >
            {showPanel ? (
              <CollapseIcon size={16} strokeWidth={1.7} />
            ) : (
              <ExpandIcon size={16} strokeWidth={1.7} />
            )}
          </button>
        ) : (
          <div className="lux-rail__btn lux-rail__toggle opacity-0" aria-hidden>
            <PanelLeft size={16} />
          </div>
        )}
      </div>

      <div className={`lux-panel ${showPanel ? "is-open" : ""}`} aria-hidden={!showPanel}>
        <div className="lux-panel__inner">
          <div className="lux-panel__head">
            <Sparkles size={15} strokeWidth={1.6} className="text-[var(--gold)]" />
            <span>{locale === "ar" ? "القائمة" : "Menu"}</span>
          </div>

          {activeSection ? (
            <nav className="lux-panel__nav" aria-label={activeSection.titleEn}>
              <p className="lux-panel__section">
                {locale === "ar" ? activeSection.titleAr : activeSection.titleEn}
              </p>
              <div className="lux-panel__items">
                {activeSection.items.map((item) => renderItem(item))}
              </div>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
