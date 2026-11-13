"use client";

import { useLocaleStore } from "@/stores/locale-store";
import { t, type Locale } from "./messages";

export type TranslateFn = (
  keyPath: string,
  vars?: Record<string, string | number>,
) => string;

/**
 * Client hook: current locale from `useLocaleStore` + `t()`.
 */
export function useT(): TranslateFn {
  const locale = useLocaleStore((s) => s.locale) as Locale;
  return (keyPath: string, vars?: Record<string, string | number>) =>
    t(locale, keyPath, vars);
}
