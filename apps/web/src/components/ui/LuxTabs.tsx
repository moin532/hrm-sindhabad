"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type LuxTabItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
};

type Props = {
  items: LuxTabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  /** "rail" = charcoal track with floating pill (reference style) */
  variant?: "pill" | "rail";
};

/**
 * Premium animated internal tabs — sliding charcoal pill + champagne accent.
 */
export function LuxTabs({
  items,
  value,
  onChange,
  className = "",
  variant = "pill",
}: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  const measure = useCallback(() => {
    const btn = btnRefs.current.get(value);
    const track = trackRef.current;
    if (!btn || !track) return;
    const t = track.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    setIndicator({
      left: b.left - t.left + track.scrollLeft,
      width: b.width,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, items]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    const scroller = scrollerRef.current;
    scroller?.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      scroller?.removeEventListener("scroll", measure);
    };
  }, [measure]);

  useEffect(() => {
    const btn = btnRefs.current.get(value);
    btn?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [value]);

  return (
    <div
      ref={scrollerRef}
      className={`lux-tabs lux-tabs--${variant} ${className}`.trim()}
      role="tablist"
    >
      <div ref={trackRef} className="lux-tabs__track">
        <span
          className={`lux-tabs__indicator ${indicator.ready ? "is-ready" : ""}`}
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: indicator.width,
          }}
          aria-hidden
        />
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              ref={(el) => {
                if (el) btnRefs.current.set(item.id, el);
                else btnRefs.current.delete(item.id);
              }}
              className={`lux-tabs__btn ${active ? "is-active" : ""}`}
              onClick={() => onChange(item.id)}
            >
              {item.icon ? <span className="lux-tabs__icon">{item.icon}</span> : null}
              <span className="lux-tabs__label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
