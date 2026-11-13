import type { ReactNode } from "react";

type GlowSectionProps = {
  as?: "section" | "footer";
  className?: string;
  children: ReactNode;
};

/** Plain section wrapper kept for compatibility; mouse glow removed. */
export default function GlowSection({ as: Tag = "section", className = "", children }: GlowSectionProps) {
  return (
    <Tag className={`h-section ${className}`.trim()}>
      <div className="h-contentLayer">{children}</div>
    </Tag>
  );
}
