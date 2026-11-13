"use client";

import {
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, MoreHorizontal, type LucideIcon } from "lucide-react";
import {
  resolvePageHeroMeta,
  toEyebrowLabel,
} from "@/lib/page-hero-meta";

export type PageHeroLink = {
  label: string;
  href: string;
};

export type PageHeroPrimary = {
  label: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
};

export type PageHeroMetaItem = {
  label: string;
  /** Soft sage pulsing live indicator */
  live?: boolean;
};

export type PageHeroStat = {
  label: string;
  value: string | number;
};

type Props = {
  title: string;
  subtitle?: string;
  /** Section eyebrow — defaults from sidebar nav */
  eyebrow?: string;
  /** Page icon — defaults from sidebar nav item */
  icon?: LucideIcon | ReactNode;
  meta?: PageHeroMetaItem[];
  /** Structured secondary links → outline pills */
  links?: PageHeroLink[];
  /** Single primary charcoal action */
  primaryAction?: PageHeroPrimary;
  /** Extra / legacy actions (rendered after structured ones) */
  actions?: ReactNode;
  /** Overflow menu items when > 3 actions total */
  moreActions?: Array<PageHeroLink & { onClick?: () => void }>;
  stats?: PageHeroStat[];
  variant?: "default" | "compact" | "with-stats";
  /** Sticky condensed bar while scrolling past the hero */
  stickyCondense?: boolean;
  className?: string;
};

function renderHeroIcon(
  icon: LucideIcon | ReactNode | undefined,
  fallback: LucideIcon,
  size: number,
) {
  if (isValidElement(icon)) return icon;
  const Comp = (typeof icon === "function" || (icon && typeof icon === "object")
    ? (icon as LucideIcon)
    : fallback) as LucideIcon;
  return <Comp size={size} strokeWidth={1.55} aria-hidden />;
}

/**
 * Premium page hero card — aligned with the floating header and content panels.
 */
export function PageHero({
  title,
  subtitle,
  eyebrow: eyebrowProp,
  icon: iconProp,
  meta,
  links,
  primaryAction,
  actions,
  moreActions,
  stats,
  variant = "default",
  stickyCondense = true,
  className = "",
}: Props) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const resolved = resolvePageHeroMeta(pathname || "/");
  // Only show eyebrow when explicitly passed (no auto nav label like ANALYTICS)
  const eyebrow = eyebrowProp?.trim() ? toEyebrowLabel(eyebrowProp) : "";
  const showEyebrow = Boolean(eyebrow);

  const showSubtitle = variant !== "compact" && Boolean(subtitle);
  const showMeta = variant !== "compact" && Boolean(meta?.length);
  const showStats = (variant === "with-stats" || Boolean(stats?.length)) && Boolean(stats?.length);

  const heroRef = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!stickyCondense || variant === "compact") return;
    const el = heroRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { rootMargin: "-72px 0px 0px 0px", threshold: 0 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      document.documentElement.classList.remove("is-page-hero-stuck");
    };
  }, [stickyCondense, variant]);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "is-page-hero-stuck",
      Boolean(stickyCondense && stuck && variant !== "compact"),
    );
    return () => document.documentElement.classList.remove("is-page-hero-stuck");
  }, [stickyCondense, stuck, variant]);

  useEffect(() => {
    if (!moreOpen) return;
    const close = () => setMoreOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [moreOpen]);

  const enter = reduce
    ? undefined
    : { opacity: 0, y: 8 };
  const settle = { opacity: 1, y: 0 };
  const stagger = (i: number) =>
    reduce
      ? { duration: 0 }
      : { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const, delay: 0.04 + i * 0.05 };

  const rightSlot = showStats ? (
    <div className="page-hero__stats">
      {stats!.slice(0, 3).map((s) => (
        <div key={s.label} className="page-hero__stat">
          <p className="page-hero__stat-value">{s.value}</p>
          <p className="page-hero__stat-label">{s.label}</p>
        </div>
      ))}
    </div>
  ) : (
    <div className="page-hero__actions">
      {links?.map((l) => (
        <Link key={l.href + l.label} href={l.href} className="page-hero__link-pill">
          {l.label}
          <ArrowRight size={13} strokeWidth={1.7} aria-hidden />
        </Link>
      ))}
      {primaryAction ? (
        primaryAction.href ? (
          <Link
            href={primaryAction.href}
            className={`page-hero__primary ${primaryAction.disabled ? "is-disabled" : ""}`}
            aria-disabled={primaryAction.disabled}
          >
            {primaryAction.label}
          </Link>
        ) : (
          <button
            type="button"
            className="page-hero__primary"
            disabled={primaryAction.disabled}
            onClick={primaryAction.onClick}
          >
            {primaryAction.label}
          </button>
        )
      ) : null}
      {actions}
      {moreActions?.length ? (
        <div className="page-hero__more">
          <button
            type="button"
            className="page-hero__more-btn"
            aria-label="More actions"
            aria-expanded={moreOpen}
            onClick={(e) => {
              e.stopPropagation();
              setMoreOpen((v) => !v);
            }}
          >
            <MoreHorizontal size={16} strokeWidth={1.7} />
          </button>
          {moreOpen ? (
            <div className="page-hero__more-menu" role="menu">
              {moreActions.map((m) =>
                m.href ? (
                  <Link key={m.label} href={m.href} className="page-hero__more-item" role="menuitem">
                    {m.label}
                  </Link>
                ) : (
                  <button
                    key={m.label}
                    type="button"
                    className="page-hero__more-item"
                    role="menuitem"
                    onClick={m.onClick}
                  >
                    {m.label}
                  </button>
                ),
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const body = (
    <>
      <div className="page-hero__glow" aria-hidden />
      <div className="page-hero__pattern" aria-hidden />
      <div className="page-hero__hairline" aria-hidden />

      <div className="page-hero__main">
        <div className="page-hero__copy">
          {showEyebrow ? (
            <motion.p
              className="page-hero__eyebrow"
              initial={enter}
              animate={settle}
              transition={stagger(0)}
            >
              <span className="page-hero__eyebrow-rule" aria-hidden />
              {eyebrow}
            </motion.p>
          ) : null}
          <motion.h1
            className={`page-hero__title ${showEyebrow ? "" : "is-flush"}`.trim()}
            initial={enter}
            animate={settle}
            transition={stagger(showEyebrow ? 1 : 0)}
          >
            {title}
          </motion.h1>
          {showSubtitle ? (
            <motion.p
              className="page-hero__subtitle"
              initial={enter}
              animate={settle}
              transition={stagger(showEyebrow ? 2 : 1)}
            >
              {subtitle}
            </motion.p>
          ) : null}
          {showMeta ? (
            <motion.ul
              className="page-hero__meta"
              initial={enter}
              animate={settle}
              transition={stagger(showEyebrow ? 3 : 2)}
            >
              {meta!.map((m) => (
                <li key={m.label} className="page-hero__meta-item">
                  {m.live ? <span className="page-hero__live" aria-hidden /> : null}
                  {m.label}
                </li>
              ))}
            </motion.ul>
          ) : null}
        </div>
      </div>

      <motion.div
        className="page-hero__aside"
        initial={enter}
        animate={settle}
        transition={stagger(3)}
      >
        {rightSlot}
      </motion.div>

      <motion.div
        className="page-hero__icon"
        initial={enter}
        animate={settle}
        transition={stagger(4)}
        aria-hidden
      >
        {renderHeroIcon(iconProp, resolved.icon, 22)}
      </motion.div>
    </>
  );

  return (
    <>
      <motion.header
        ref={heroRef}
        className={`page-hero page-hero--${variant} ${className}`.trim()}
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduce ? { duration: 0 } : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
        }
      >
        {body}
      </motion.header>

      <AnimatePresence>
        {stickyCondense && stuck && variant !== "compact" ? (
          <motion.div
            className="page-hero-sticky"
            initial={reduce ? false : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="page-hero-sticky__inner">
              <span className="page-hero-sticky__icon" aria-hidden>
                {renderHeroIcon(iconProp, resolved.icon, 16)}
              </span>
              <p className="page-hero-sticky__title">{title}</p>
              <div className="page-hero-sticky__actions">
                {primaryAction ? (
                  primaryAction.href ? (
                    <Link href={primaryAction.href} className="page-hero__primary is-compact">
                      {primaryAction.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="page-hero__primary is-compact"
                      onClick={primaryAction.onClick}
                      disabled={primaryAction.disabled}
                    >
                      {primaryAction.label}
                    </button>
                  )
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
