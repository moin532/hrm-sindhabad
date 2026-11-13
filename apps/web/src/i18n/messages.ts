import en from "../../messages/en.json";
import ar from "../../messages/ar.json";

export type Locale = "en" | "ar";

export type MessageTree = typeof en;

const catalogs: Record<Locale, MessageTree> = {
  en,
  ar: ar as MessageTree,
};

export function getMessages(locale: Locale): MessageTree {
  return catalogs[locale] ?? catalogs.en;
}

function resolvePath(
  tree: Record<string, unknown>,
  keyPath: string,
): unknown {
  const parts = keyPath.split(".").filter(Boolean);
  let cur: unknown = tree;
  for (const part of parts) {
    if (cur == null || typeof cur !== "object" || Array.isArray(cur)) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

/**
 * Resolve a dotted key path (e.g. `common.save`, `navigation.dashboard`).
 * Optional `vars` replaces `{name}` placeholders in the string.
 */
export function t(
  locale: Locale,
  keyPath: string,
  vars?: Record<string, string | number>,
): string {
  const messages = getMessages(locale);
  const value = resolvePath(messages as unknown as Record<string, unknown>, keyPath);

  if (typeof value !== "string") {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[i18n] Missing key: ${keyPath} (${locale})`);
    }
    return keyPath;
  }

  if (!vars) return value;

  return value.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) {
      return String(vars[name]);
    }
    return match;
  });
}
