"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

export function useCompanyApi<T>(path: string | null, deps: unknown[] = []) {
  const { accessToken, activeCompany } = useAuthStore();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(() => {
    if (!accessToken || !activeCompany || !path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiGet<T>(path, accessToken, activeCompany.id)
      .then((rows) => {
        setData(rows);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, activeCompany?.id, path, ...deps]);

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    data,
    error,
    loading,
    reload,
    accessToken,
    companyId: activeCompany?.id ?? null,
  };
}
