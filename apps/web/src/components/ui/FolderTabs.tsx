"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from "react";
import Link from "next/link";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocaleStore } from "@/stores/locale-store";

export type FolderTabItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
};

type RightLink = {
  label: string;
  href?: string;
  onClick?: () => void;
};

type Props = {
  tabs: FolderTabItem[];
  value: string;
  onChange: (id: string) => void;
  children: ReactNode;
  /** Stable id for Framer layoutId across multiple FolderTabs on a page */
  layoutGroup?: string;
  rightLink?: RightLink;
  className?: string;
  /** Optional content above the main panel body (e.g. SegmentedControl) */
  toolbar?: ReactNode;
  /** Sticky tab row under the floating header */
  sticky?: boolean;
};

/**
 * Folder-card tabs — active tab physically joins the content panel
 * with concave connectors and a sliding spring highlight.
 */
export function FolderTabs({
  tabs,
  value,
  onChange,
  children,
  layoutGroup = "folder-tabs",
  rightLink,
  className = "",
  toolbar,
  sticky = true,
}: Props) {
  const locale = useLocaleStore((s) => s.locale);
  const rtl = locale === "ar";
  const reduce = useReducedMotion();
  const railRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [dir, setDir] = useState(1);
  const prevIndex = useRef(0);

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === value),
  );

  useEffect(() => {
    const prev = prevIndex.current;
    if (activeIndex !== prev) {
      setDir(activeIndex > prev ? 1 : -1);
      prevIndex.current = activeIndex;
    }
  }, [activeIndex]);

  function syncScroll() {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < max - 4);
  }

  useLayoutEffect(() => {
    syncScroll();
    const btn = btnRefs.current.get(value);
    btn?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [value, tabs]);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    syncScroll();
    el.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", syncScroll);
    return () => {
      el.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", syncScroll);
    };
  }, []);

  function selectByStep(step: number) {
    let i = activeIndex;
    for (let n = 0; n < tabs.length; n++) {
      i = (i + step + tabs.length) % tabs.length;
      if (!tabs[i]?.disabled) {
        onChange(tabs[i].id);
        break;
      }
    }
  }

  function onKeyNav(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step =
      (e.key === "ArrowRight" && !rtl) || (e.key === "ArrowLeft" && rtl) ? 1 : -1;
    selectByStep(step);
  }

  function onTouchStart(e: TouchEvent) {
    const t = e.changedTouches[0];
    if (!t) return;
    touchRef.current = { x: t.clientX, y: t.clientY };
  }

  function onTouchEnd(e: TouchEvent) {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    const forward = dx < 0;
    const step = (forward && !rtl) || (!forward && rtl) ? 1 : -1;
    selectByStep(step);
  }

  const slide = useMemo(() => {
    const sign = rtl ? -dir : dir;
    return {
      enter: { opacity: 0, x: sign * 32 },
      center: { opacity: 1, x: 0 },
      exit: { opacity: 0, x: sign * -28 },
    };
  }, [dir, rtl]);

  const spring = reduce
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 380, damping: 32, mass: 0.78 };

  const showScroll = canPrev || canNext;

  return (
    <LayoutGroup id={layoutGroup}>
      <div className={`folder-tabs ${className}`.trim()}>
        <div
          className={`folder-tabs__bar ${sticky ? "is-sticky" : ""}`}
        >
          {showScroll ? (
            <>
              <button
                type="button"
                className={`folder-tabs__scroll-btn is-prev ${canPrev ? "" : "is-hidden"}`}
                aria-label="Scroll tabs left"
                onClick={() =>
                  railRef.current?.scrollBy({
                    left: rtl ? 160 : -160,
                    behavior: "smooth",
                  })
                }
              >
                <ChevronLeft size={16} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className={`folder-tabs__scroll-btn is-next ${canNext ? "" : "is-hidden"}`}
                aria-label="Scroll tabs right"
                onClick={() =>
                  railRef.current?.scrollBy({
                    left: rtl ? -160 : 160,
                    behavior: "smooth",
                  })
                }
              >
                <ChevronRight size={16} strokeWidth={1.7} />
              </button>
            </>
          ) : null}

          <div
            ref={railRef}
            className="folder-tabs__rail"
            role="tablist"
            aria-orientation="horizontal"
            onKeyDown={onKeyNav}
          >
            {tabs.map((tab) => {
              const active = tab.id === value;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`folder-panel-${layoutGroup}`}
                  id={`folder-tab-${layoutGroup}-${tab.id}`}
                  disabled={tab.disabled}
                  tabIndex={active ? 0 : -1}
                  ref={(el) => {
                    if (el) btnRefs.current.set(tab.id, el);
                    else btnRefs.current.delete(tab.id);
                  }}
                  className={`folder-tabs__tab ${active ? "is-active" : ""}`}
                  onClick={() => onChange(tab.id)}
                >
                  {active ? (
                    <motion.span
                      layoutId={`${layoutGroup}-active`}
                      className="folder-tabs__active-shape"
                      transition={spring}
                      aria-hidden
                    />
                  ) : null}
                  <span className="folder-tabs__tab-inner">
                    {tab.icon ? (
                      <span className="folder-tabs__tab-icon">{tab.icon}</span>
                    ) : null}
                    <span className="folder-tabs__tab-label">{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {rightLink ? (
            rightLink.href ? (
              <Link href={rightLink.href} className="folder-tabs__link">
                {rightLink.label}
                <ArrowRight size={13} strokeWidth={1.7} />
              </Link>
            ) : (
              <button
                type="button"
                className="folder-tabs__link"
                onClick={rightLink.onClick}
              >
                {rightLink.label}
                <ArrowRight size={13} strokeWidth={1.7} />
              </button>
            )
          ) : null}
        </div>

        <motion.div
          className="folder-tabs__panel"
          role="tabpanel"
          id={`folder-panel-${layoutGroup}`}
          aria-labelledby={`folder-tab-${layoutGroup}-${value}`}
          layout={!reduce}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", stiffness: 320, damping: 34, mass: 0.85 }
          }
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {toolbar ? <div className="folder-tabs__toolbar">{toolbar}</div> : null}
          <div className="folder-tabs__body">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={value}
                className="folder-tabs__content"
                initial={reduce ? false : slide.enter}
                animate={slide.center}
                exit={reduce ? undefined : slide.exit}
                transition={
                  reduce
                    ? { duration: 0.12 }
                    : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
                }
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </LayoutGroup>
  );
}
