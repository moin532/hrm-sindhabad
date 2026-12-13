"use client";

/**
 * Previously mutated React-owned DOM text nodes for Arabic fallback.
 * That caused client-side exceptions ("Application error…") when React
 * re-rendered those nodes. Keep this no-op so existing imports stay valid.
 * Use `tr()` + `phrases-ar.ts` for localization instead.
 */
export function AutoTranslate() {
  return null;
}
