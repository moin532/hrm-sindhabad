"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type SegmentItem = {
  id: string;
  label: string;
  disabled?: boolean;
};

type Props = {
  items: SegmentItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  ariaLabel?: string;
};

/**
 * Compact second-level control — quiet sliding highlight inside the folder panel.
 */
export function SegmentedControl({
  items,
  value,
  onChange,
  className = "",
  ariaLabel = "Options",
}: Props) {
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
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
  }, [value, items]);

  return (
    <div
      ref={trackRef}
      className={`folder-seg ${className}`.trim()}
      role="tablist"
      aria-label={ariaLabel}
    >
      <motion.span
        className={`folder-seg__indicator ${indicator.ready ? "is-ready" : ""}`}
        aria-hidden
        initial={false}
        animate={{
          x: indicator.left,
          width: indicator.width,
        }}
        transition={
          reduce
            ? { duration: 0 }
            : { type: "spring", stiffness: 420, damping: 34, mass: 0.7 }
        }
      />
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            ref={(el) => {
              if (el) btnRefs.current.set(item.id, el);
              else btnRefs.current.delete(item.id);
            }}
            className={`folder-seg__btn ${active ? "is-active" : ""}`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
