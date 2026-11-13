/** Login success handoff — typewriter welcome, then dashboard. */

export const LOGIN_HANDOFF_KEY = "electi.login.handoff";

export const HANDOFF = {
  /** ms per character while typing */
  typeMs: 78,
  /** pause after full line before closing */
  holdMs: 1100,
  /** overlay fade out */
  exitMs: 480,
  shellStaggerMs: 100,
} as const;

export type LoginPhase = "idle" | "submitting" | "error" | "handoff" | "done";

export type LoginHandoffPayload = {
  /** Display name used in the welcome line */
  name: string;
  locale: "en" | "ar";
  startedAt: number;
};

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Full name for the welcome line (locale-aware). */
export function displayNameFromUser(
  user: { fullNameEn: string; fullNameAr?: string | null },
  locale: "en" | "ar",
): string {
  const full =
    locale === "ar" && user.fullNameAr?.trim()
      ? user.fullNameAr.trim()
      : user.fullNameEn.trim();
  return full || "";
}

export function welcomeLine(name: string, locale: "en" | "ar"): string {
  if (locale === "ar") return `أهلاً بعودتك، ${name}`;
  return `WELCOME BACK, ${name}`.toUpperCase();
}

export function writeHandoff(payload: LoginHandoffPayload) {
  try {
    sessionStorage.setItem(LOGIN_HANDOFF_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

export function readHandoff(): LoginHandoffPayload | null {
  try {
    const raw = sessionStorage.getItem(LOGIN_HANDOFF_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LoginHandoffPayload;
  } catch {
    return null;
  }
}

export function clearHandoff() {
  try {
    sessionStorage.removeItem(LOGIN_HANDOFF_KEY);
  } catch {
    /* ignore */
  }
}
