"use client";

import { BRAND } from "@/config/branding";

export type BrandMarkMotion = "static" | "intro" | "breathe" | "reveal";

type Props = {
  /** Render width in px (height scales from viewBox). */
  width?: number;
  className?: string;
  /** Play the gate-open intro once (no splash exit). */
  animated?: boolean;
  /** Motion mode — overrides `animated` when set. */
  motion?: BrandMarkMotion;
  /** Remount key to replay intro. */
  playKey?: string | number;
  /** charcoal bars (default) or ivory for dark surfaces */
  tone?: "charcoal" | "ivory";
  /** Hook for FLIP / splash targeting */
  markId?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

/**
 * ELECTI geometric mark — four stacked bars, center gate.
 * viewBox 410 × 147 · bar 18 · gap 25 · splits 39% / gap 22%.
 */
export function BrandMark({
  width = 140,
  className = "",
  animated = false,
  motion,
  playKey,
  tone = "charcoal",
  markId,
  "aria-hidden": ariaHidden = true,
}: Props) {
  const height = Math.round((width * 147) / 410);
  const fill = tone === "ivory" ? "#faf9f6" : "currentColor";
  const uid = `${(markId ?? "bm").replace(/[^a-zA-Z0-9_-]/g, "")}${playKey != null ? `-${playKey}` : ""}`;

  const mode: BrandMarkMotion =
    motion ?? (animated ? "intro" : "static");

  const modeClass =
    mode === "intro"
      ? "brand-mark--animated"
      : mode === "breathe"
        ? "brand-mark--breathe"
        : mode === "reveal"
          ? "brand-mark--reveal"
          : "brand-mark--static";

  return (
    <svg
      key={playKey != null ? String(playKey) : undefined}
      id={markId}
      data-brand-mark={markId ?? "mark"}
      className={`brand-mark ${modeClass} brand-mark--${tone} ${className}`.trim()}
      width={width}
      height={height}
      viewBox="0 0 410 147"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={ariaHidden}
      focusable="false"
      style={{ color: tone === "ivory" ? "#faf9f6" : "var(--charcoal, #17232b)" }}
    >
      <title>{BRAND.name}</title>
      <defs>
        <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--gold, #c6a15b)" stopOpacity="0" />
          <stop offset="45%" stopColor="var(--gold-soft, #d8bd86)" stopOpacity="0.85" />
          <stop offset="55%" stopColor="var(--gold, #c6a15b)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="var(--gold, #c6a15b)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--gold-soft, #d8bd86)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--gold, #c6a15b)" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${uid}-bars-clip`}>
          <rect x="0" y="0" width="410" height="18" />
          <rect x="0" y="43" width="159.9" height="18" />
          <rect x="250.1" y="43" width="159.9" height="18" />
          <rect x="0" y="86" width="159.9" height="18" />
          <rect x="250.1" y="86" width="159.9" height="18" />
          <rect x="0" y="129" width="410" height="18" />
        </clipPath>
      </defs>

      <ellipse
        className="brand-mark__gate-glow"
        cx="205"
        cy="73.5"
        rx="48"
        ry="42"
        fill={`url(#${uid}-glow)`}
        opacity="0"
      />

      <g className="brand-mark__bars" fill={fill}>
        <rect
          className="brand-mark__bar brand-mark__bar--top"
          x="0"
          y="0"
          width="410"
          height="18"
        />
        <rect
          className="brand-mark__bar brand-mark__bar--2l"
          x="0"
          y="43"
          width="159.9"
          height="18"
        />
        <rect
          className="brand-mark__bar brand-mark__bar--2r"
          x="250.1"
          y="43"
          width="159.9"
          height="18"
        />
        <rect
          className="brand-mark__bar brand-mark__bar--3l"
          x="0"
          y="86"
          width="159.9"
          height="18"
        />
        <rect
          className="brand-mark__bar brand-mark__bar--3r"
          x="250.1"
          y="86"
          width="159.9"
          height="18"
        />
        <rect
          className="brand-mark__bar brand-mark__bar--bottom"
          x="0"
          y="129"
          width="410"
          height="18"
        />
      </g>

      <g clipPath={`url(#${uid}-bars-clip)`} className="brand-mark__sheen-layer">
        <rect
          className="brand-mark__sheen-sweep"
          x="-100"
          y="0"
          width="100"
          height="147"
          fill={`url(#${uid}-sheen)`}
          opacity="0"
        />
      </g>
    </svg>
  );
}
