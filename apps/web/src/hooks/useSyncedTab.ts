"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Tab state synced to a URL query param so refresh / back / forward keep the tab
 * and trigger the same client transitions as a click.
 */
export function useSyncedTab<T extends string>(
  param: string,
  defaultValue: T,
  allowed: readonly T[],
) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const read = useCallback((): T => {
    const q = searchParams.get(param);
    if (q && (allowed as readonly string[]).includes(q)) return q as T;
    return defaultValue;
  }, [allowed, defaultValue, param, searchParams]);

  const [value, setValue] = useState<T>(read);

  useEffect(() => {
    const next = read();
    setValue((prev) => (prev === next ? prev : next));
  }, [read]);

  const onChange = useCallback(
    (id: T) => {
      setValue(id);
      const sp = new URLSearchParams(searchParams.toString());
      if (id === defaultValue) sp.delete(param);
      else sp.set(param, id);
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [defaultValue, param, pathname, router, searchParams],
  );

  return [value, onChange] as const;
}
