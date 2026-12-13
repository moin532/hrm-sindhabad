/**
 * Company theme engine.
 * An admin picks an accent (and optionally advanced colors); we derive the full
 * palette and write it as CSS custom properties on <html>, so every screen,
 * chart, glow and gradient follows automatically.
 */

export type ThemeConfig = {
  preset: string;
  /** Main brand accent (was gold) */
  accent: string;
  /** Lighter accent used for highlights / hover (optional override) */
  accentSoft?: string;
  /** Deeper accent used for bronze text / pressed states (optional override) */
  accentDeep?: string;
  /** Pale accent used for badges / chips backgrounds (optional override) */
  accentMuted?: string;
  /** Primary dark color: sidebar, headings, charts (optional override) */
  primary?: string;
  /** Page background (optional override) */
  background?: string;
  success?: string;
  warning?: string;
  danger?: string;
};

export type ThemeColorKey = Exclude<keyof ThemeConfig, "preset">;

export const DEFAULT_THEME: ThemeConfig = { preset: "gold", accent: "#C6A15B" };

export type ThemePreset = {
  id: string;
  nameEn: string;
  nameAr: string;
  theme: ThemeConfig;
};

export const THEME_PRESETS: ThemePreset[] = [
  { id: "gold", nameEn: "Classic Gold", nameAr: "الذهبي الكلاسيكي", theme: DEFAULT_THEME },
  {
    id: "emerald",
    nameEn: "Emerald Green",
    nameAr: "الأخضر الزمردي",
    theme: { preset: "emerald", accent: "#2E9E73" },
  },
  {
    id: "forest",
    nameEn: "Forest Green",
    nameAr: "الأخضر الداكن",
    theme: { preset: "forest", accent: "#3D7A55", primary: "#12281D" },
  },
  {
    id: "ocean",
    nameEn: "Ocean Blue",
    nameAr: "الأزرق المحيطي",
    theme: { preset: "ocean", accent: "#3B82C4" },
  },
  {
    id: "teal",
    nameEn: "Teal",
    nameAr: "الفيروزي",
    theme: { preset: "teal", accent: "#1F9AA0" },
  },
  {
    id: "royal",
    nameEn: "Royal Purple",
    nameAr: "البنفسجي الملكي",
    theme: { preset: "royal", accent: "#7C5CC4" },
  },
  {
    id: "burgundy",
    nameEn: "Burgundy",
    nameAr: "العنابي",
    theme: { preset: "burgundy", accent: "#A8435A" },
  },
  {
    id: "amber",
    nameEn: "Sunset Orange",
    nameAr: "البرتقالي",
    theme: { preset: "amber", accent: "#D9822B" },
  },
];

/* ── color math ─────────────────────────────────────────────────────── */

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (v: unknown): v is string => typeof v === "string" && HEX_RE.test(v);

type RGB = [number, number, number];

function toRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: RGB): string {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = toRgb(a);
  const [br, bg, bb] = toRgb(b);
  return toHex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t]);
}

const lighten = (hex: string, t: number) => mix(hex, "#ffffff", t);
const darken = (hex: string, t: number) => mix(hex, "#000000", t);
const channels = (hex: string) => toRgb(hex).join(" ");

/** WCAG relative luminance (0..1) */
export function luminance(hex: string): number {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = toRgb(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/* ── palette derivation ─────────────────────────────────────────────── */

export function themeToCssVars(t: ThemeConfig): Record<string, string> {
  const v: Record<string, string> = {};
  const accent = t.accent;

  // Accent scale — same lightness ladder as the original gold palette
  const g50 = lighten(accent, 0.93);
  const g100 = lighten(accent, 0.82);
  const g200 = t.accentMuted ?? lighten(accent, 0.6);
  const g300 = t.accentSoft ?? lighten(accent, 0.32);
  const g500 = darken(accent, 0.07);
  const g600 = t.accentDeep ?? darken(accent, 0.22);
  const g700 = darken(accent, 0.38);
  const g800 = darken(accent, 0.54);
  const g900 = darken(accent, 0.68);

  Object.assign(v, {
    "--gold-50": g50,
    "--gold-100": g100,
    "--gold-200": g200,
    "--gold-300": g300,
    "--gold-400": accent,
    "--gold-500": g500,
    "--gold-600": g600,
    "--gold-700": g700,
    "--gold-800": g800,
    "--gold-900": g900,
    "--gold": accent,
    "--gold-soft": g300,
    "--gold-muted": g200,
    "--gold-bronze": g600,
    "--gold-rgb": channels(accent),
    "--gold-soft-rgb": channels(g300),
    "--gold-tint-rgb": channels(g100),
    "--champagne-glow": `rgb(${channels(accent)} / 0.14)`,
    "--accent-secondary": accent,
    "--avatar-1-bg": g100,
    "--avatar-1-fg": g600,
    "--avatar-4-fg": g700,
    "--chart-3": g300,
    "--chart-4": accent,
    "--chart-7": g600,
    "--chart-leave": accent,
  });

  if (!t.warning) v["--chart-late"] = g500;

  // Primary dark (sidebar, headings, hero panels)
  if (t.primary) {
    const p = t.primary;
    Object.assign(v, {
      "--charcoal": p,
      "--charcoal-50": lighten(p, 0.96),
      "--charcoal-100": lighten(p, 0.92),
      "--charcoal-200": lighten(p, 0.8),
      "--charcoal-300": lighten(p, 0.6),
      "--charcoal-400": lighten(p, 0.42),
      "--charcoal-500": lighten(p, 0.24),
      "--charcoal-600": lighten(p, 0.12),
      "--charcoal-700": p,
      "--charcoal-800": darken(p, 0.22),
      "--charcoal-900": darken(p, 0.3),
      "--charcoal-deep": darken(p, 0.3),
      "--foreground": p,
      "--text-primary": p,
      "--text-color": p,
      "--night": p,
      "--accent-primary": p,
      "--accent-primary-hover": darken(p, 0.3),
      "--chart-1": p,
    });
  }

  // Page background
  if (t.background) {
    const b = t.background;
    Object.assign(v, {
      "--background": b,
      "--surface-secondary": b,
      "--surface-sidebar": b,
      "--cream-100": b,
      "--grey": b,
      "--cream-50": lighten(b, 0.55),
      "--surface-mist": darken(b, 0.03),
      "--surface-ivory": darken(b, 0.03),
      "--cream-200": darken(b, 0.03),
      "--mist": darken(b, 0.03),
      "--surface-tint": darken(b, 0.012),
    });
  }

  if (t.success) {
    const s = t.success;
    Object.assign(v, {
      "--olive-50": lighten(s, 0.92),
      "--olive-100": lighten(s, 0.85),
      "--olive-300": lighten(s, 0.5),
      "--olive-500": s,
      "--olive-700": darken(s, 0.3),
    });
  }

  if (t.warning) {
    const w = t.warning;
    Object.assign(v, {
      "--semantic-warning": w,
      "--semantic-warning-bg": lighten(w, 0.88),
      "--semantic-warning-fg": darken(w, 0.4),
      "--chart-late": w,
    });
  }

  if (t.danger) {
    const d = t.danger;
    Object.assign(v, {
      "--semantic-danger": d,
      "--semantic-danger-bg": lighten(d, 0.9),
      "--semantic-danger-fg": darken(d, 0.32),
      "--chart-absent": d,
      "--chart-8": d,
    });
  }

  return v;
}

/** Every variable the engine may ever write — used to clear stale values. */
const ALL_THEME_VARS: string[] = Object.keys(
  themeToCssVars({
    preset: "all",
    accent: "#000000",
    accentSoft: "#000000",
    accentDeep: "#000000",
    accentMuted: "#000000",
    primary: "#000000",
    background: "#000000",
    success: "#000000",
    warning: "#000000",
    danger: "#000000",
  }),
);

export const THEME_CACHE_KEY = "electi-theme-vars";

/** Early-boot script: applies the cached theme before first paint (no gold flash). */
export const THEME_BOOTSTRAP = `try{var c=localStorage.getItem("${THEME_CACHE_KEY}");if(c){var m=JSON.parse(c),s=document.documentElement.style;for(var k in m)s.setProperty(k,m[k]);}}catch(e){}`;

function sameAsDefault(t: ThemeConfig): boolean {
  return (
    t.accent.toUpperCase() === DEFAULT_THEME.accent &&
    !t.accentSoft &&
    !t.accentDeep &&
    !t.accentMuted &&
    !t.primary &&
    !t.background &&
    !t.success &&
    !t.warning &&
    !t.danger
  );
}

/** Apply a theme to the whole document and cache it for the next load. */
export function applyTheme(theme: ThemeConfig | null | undefined, opts: { cache?: boolean } = {}) {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  for (const k of ALL_THEME_VARS) style.removeProperty(k);

  const t = theme && isHexColor(theme.accent) ? theme : DEFAULT_THEME;
  const vars = sameAsDefault(t) ? {} : themeToCssVars(t);
  for (const [k, val] of Object.entries(vars)) style.setProperty(k, val);

  // Browser UI chrome (mobile address bar)
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", vars["--background"] ?? "#faf9f6");

  if (opts.cache !== false) {
    try {
      if (Object.keys(vars).length) localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(vars));
      else localStorage.removeItem(THEME_CACHE_KEY);
    } catch {
      /* storage unavailable */
    }
  }
}

/** Keep only valid hex fields from an API payload. */
export function normalizeTheme(raw: unknown): ThemeConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isHexColor(r.accent)) return null;
  const out: ThemeConfig = {
    preset: typeof r.preset === "string" ? r.preset : "custom",
    accent: r.accent.toUpperCase(),
  };
  for (const k of [
    "accentSoft",
    "accentDeep",
    "accentMuted",
    "primary",
    "background",
    "success",
    "warning",
    "danger",
  ] as const) {
    if (isHexColor(r[k])) out[k] = (r[k] as string).toUpperCase();
  }
  return out;
}
