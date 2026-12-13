import { useLocaleStore } from "@/stores/locale-store";
import { AR_PHRASES } from "./phrases-ar";

function norm(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

function key(s: string) {
  return norm(s.replace(/_/g, " ")).toLowerCase();
}

const INDEX: Map<string, string> = new Map(
  Object.entries(AR_PHRASES).map(([k, v]) => [key(k), v]),
);

function lookup(en: string): string | undefined {
  return INDEX.get(key(en));
}

/** Look up the Arabic phrase for an English UI string (case/underscore-insensitive). */
export function arabicFor(en: string): string | undefined {
  if (!en) return undefined;
  const direct = AR_PHRASES[en] ?? lookup(en);
  if (direct) return direct;

  const t = norm(en);
  // Trailing punctuation: "Email:", "Full name *", "Notes (optional)"
  const suffix = /^(.*?)\s*([*:]+)$/.exec(t);
  if (suffix) {
    const inner = lookup(suffix[1]);
    if (inner) return suffix[2].includes(":") ? `${inner}:` : `${inner} ${suffix[2]}`;
  }
  // "Loading X…"
  const loading = /^Loading (.+?)(…|\.\.\.)$/.exec(t);
  if (loading) {
    const what = lookup(loading[1]);
    if (what) return `جارٍ تحميل ${what}…`;
  }
  // "3 employees", "12 courses" → keep number, translate noun
  const counted = /^(\d[\d,.]*)\s+(.+)$/.exec(t);
  if (counted) {
    const noun = lookup(counted[2]);
    if (noun) return `${counted[1]} ${noun}`;
  }
  // "SCREENED · 1", "Used 0 · Pending 0" → translate each part
  if (t.includes(" · ")) {
    let any = false;
    const parts = t.split(" · ").map((part) => {
      const hit = arabicFor(part);
      if (hit) any = true;
      return hit ?? part;
    });
    if (any) return parts.join(" · ");
  }
  // "→ SCREENED"
  const arrow = /^(→|←)\s*(.+)$/.exec(t);
  if (arrow) {
    const hit = lookup(arrow[2]);
    if (hit) return `← ${hit}`;
  }
  // "Used 3" → word + number
  const wordNum = /^([A-Za-z][A-Za-z ]{1,30}?)\s+(\d[\d,.]*)$/.exec(t);
  if (wordNum) {
    const w = lookup(wordNum[1]);
    if (w) return `${w} ${wordNum[2]}`;
  }
  // "Label: value" where only the label is a known phrase
  const labelled = /^([^:]{2,40}):\s+(.+)$/.exec(t);
  if (labelled) {
    const l = lookup(labelled[1]);
    if (l) {
      const v = lookup(labelled[2]);
      return `${l}: ${v ?? labelled[2]}`;
    }
  }
  return undefined;
}

/**
 * Translate a UI string to the active language.
 *
 * - English UI → returns `en` unchanged.
 * - Arabic UI → explicit `ar` if given, else the phrase catalog (`phrases-ar.ts`), else `en`.
 *
 * Reads the locale from the store at call time, so it works in render code and event
 * handlers alike. `AppShell` re-mounts the page when the language is switched, so pages
 * always render with the right language.
 */
export function tr(en: string, ar?: string): string {
  if (useLocaleStore.getState().locale !== "ar") return en;
  return ar ?? arabicFor(en) ?? en;
}

/** Same as `tr` for an explicit locale (use when you already have `locale` in scope). */
export function trFor(locale: "en" | "ar", en: string, ar?: string): string {
  if (locale !== "ar") return en;
  return ar ?? arabicFor(en) ?? en;
}

/** Translate dynamic codes such as OPEN, PENDING_APPROVAL, HIGH → readable (Arabic) label. */
export function trCode(code: string | null | undefined): string {
  if (!code) return "";
  const pretty = String(code)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return tr(pretty);
}
