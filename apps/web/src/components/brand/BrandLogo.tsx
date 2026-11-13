"use client";

import { BrandMark } from "@/components/brand/BrandMark";
import { BRAND } from "@/config/branding";

type Props = {
  size?: number;
  className?: string;
  priority?: boolean;
  /** charcoal (default) | gold — gold maps to charcoal mark (accent reserved) */
  tone?: "charcoal" | "gold";
  /** Play gate-open intro (login card). */
  animated?: boolean;
  markId?: string;
};

/**
 * ELECTI brand mark — SVG gate logo (animated or static).
 */
export function BrandLogo({
  size = 48,
  className = "",
  animated = false,
  markId,
}: Props) {
  const width = Math.round(size * (markId === "sidebar" ? 1.35 : 1.55));
  return (
    <div
      className={`brand-logo relative flex items-center justify-center overflow-visible ${className}`}
      style={{ width: size, height: size }}
      title={BRAND.name}
      data-brand-slot={markId}
    >
      <BrandMark
        width={width}
        animated={animated}
        markId={markId}
        className="max-h-full max-w-full"
      />
    </div>
  );
}
