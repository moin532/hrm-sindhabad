/** Session splash — once per browser session, again after login. */

export const SPLASH_SEEN_KEY = "electi.splash.seen";
export const SPLASH_PENDING_KEY = "electi.splash.pending";

export const SPLASH_MIN_MS = 1600;
export const SPLASH_INTRO_MAX_MS = 2600;
export const SPLASH_EXIT_MS = 450;

export function shouldShowSplash(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const pending = sessionStorage.getItem(SPLASH_PENDING_KEY) === "1";
    const seen = sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";
    return pending || !seen;
  } catch {
    return true;
  }
}

export function markSplashPending() {
  try {
    sessionStorage.setItem(SPLASH_PENDING_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function markSplashComplete() {
  try {
    sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    sessionStorage.removeItem(SPLASH_PENDING_KEY);
  } catch {
    /* ignore */
  }
}

export function readSplashLocale(): "en" | "ar" {
  if (typeof document !== "undefined" && document.documentElement.lang === "ar") {
    return "ar";
  }
  try {
    const raw = localStorage.getItem("electi.locale");
    if (!raw) return "en";
    const j = JSON.parse(raw);
    const l = j?.state?.locale ?? j?.locale;
    return l === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}
