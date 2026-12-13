"use client";

import { useEffect } from "react";
import { apiGet } from "@/lib/api";
import { applyTheme, normalizeTheme } from "@/lib/theme";
import { useAuthStore } from "@/stores/auth-store";

/** Loads the company's admin-defined theme and applies it app-wide. */
export function ThemeSync() {
  const token = useAuthStore((s) => s.accessToken);
  const companyId = useAuthStore((s) => s.activeCompany?.id);
  const hydrated = useAuthStore((s) => s._hasHydrated);

  useEffect(() => {
    if (!hydrated || !token || !companyId) return;
    let cancelled = false;
    apiGet<{ configured: boolean; theme: unknown }>("/settings/theme", token, companyId)
      .then((res) => {
        if (cancelled) return;
        applyTheme(res.configured ? normalizeTheme(res.theme) : null);
      })
      .catch(() => {
        /* keep cached theme on failure */
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, token, companyId]);

  return null;
}
