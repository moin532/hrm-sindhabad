"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type LocaleState = {
  locale: "en" | "ar";
  setLocale: (locale: "en" | "ar") => void;
  toggle: () => void;
};

/** Reflect the language on <html> (lang + dir) without touching the stored value. */
export function applyLocaleToDocument(locale: "en" | "ar") {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set, get) => ({
      locale: "en",
      setLocale: (locale) => {
        if (typeof document !== "undefined") {
          document.documentElement.lang = locale;
          document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
        }
        set({ locale });
      },
      toggle: () => {
        const next = get().locale === "en" ? "ar" : "en";
        get().setLocale(next);
      },
    }),
    {
      name: "electi.locale",
      onRehydrateStorage: () => (state) => {
        if (state) applyLocaleToDocument(state.locale);
      },
    },
  ),
);
