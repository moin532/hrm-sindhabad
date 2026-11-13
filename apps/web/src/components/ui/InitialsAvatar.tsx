"use client";

type Props = {
  name: string;
  photoUrl?: string | null;
  size?: number;
  className?: string;
};

const TONES = [
  { bg: "var(--avatar-1-bg)", fg: "var(--avatar-1-fg)" },
  { bg: "var(--avatar-2-bg)", fg: "var(--avatar-2-fg)" },
  { bg: "var(--avatar-3-bg)", fg: "var(--avatar-3-fg)" },
  { bg: "var(--avatar-4-bg)", fg: "var(--avatar-4-fg)" },
  { bg: "var(--avatar-5-bg)", fg: "var(--avatar-5-fg)" },
  { bg: "var(--avatar-6-bg)", fg: "var(--avatar-6-fg)" },
] as const;

function hashName(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

/**
 * Theme avatar — champagne/bronze initials when no photo.
 * Tone is deterministic from the name, always within the warm palette.
 */
export function InitialsAvatar({
  name,
  photoUrl,
  size = 32,
  className = "",
}: Props) {
  if (photoUrl) {
    return (
      <div
        className={`avatar-initials has-photo ${className}`.trim()}
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl} alt="" />
      </div>
    );
  }

  const tone = TONES[hashName(name || "?") % TONES.length];
  return (
    <div
      className={`avatar-initials ${className}`.trim()}
      style={{
        width: size,
        height: size,
        background: tone.bg,
        color: tone.fg,
        fontSize: Math.max(10, Math.round(size * 0.34)),
      }}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}
