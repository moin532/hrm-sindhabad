"use client";

import type { LucideIcon } from "lucide-react";

type Props = {
  title: string;
  value: string | number;
  change?: string;
  changeType?: "up" | "down";
  icon?: LucideIcon;
  onClick?: () => void;
};

/** Luxury KPI card — white surface, charcoal type, champagne accent. */
export function MetricCard({
  title,
  value,
  change,
  changeType,
  icon: Icon,
  onClick,
}: Props) {
  return (
    <div
      id="cardColor"
      onClick={onClick}
      className={`group flex w-full items-center justify-between rounded-[1.1rem] border border-[var(--border-subtle)] bg-white px-5 py-4 shadow-[var(--shadow-card)] transition-all duration-200 hover:border-[rgb(var(--gold-rgb)/0.35)] hover:shadow-[var(--shadow-elevated)] ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      <div className="flex flex-1 flex-col justify-center text-start">
        <h3 className="mb-2 text-[11px] font-medium tracking-[0.02em] text-[var(--text-secondary)]">
          {title}
        </h3>
        <div className="flex items-baseline gap-2">
          <p className="text-[1.05rem] font-semibold leading-none tracking-[-0.02em] text-[var(--charcoal)]">
            {value}
          </p>
          {change ? (
            <span
              className={`text-[10px] ${
                changeType === "down" ? "text-[var(--gold)]" : "text-[#84909A]"
              }`}
            >
              {change}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--surface-mist)] transition-colors group-hover:bg-[var(--gold-muted)]">
        {Icon ? (
          <Icon size={17} strokeWidth={1.6} className="text-[var(--charcoal)]" />
        ) : null}
      </div>
    </div>
  );
}
