"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function EngagementRedirect({ tab }: { tab?: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(tab ? `/engagement?tab=${tab}` : "/engagement");
  }, [router, tab]);
  return (
    <div className="p-6 text-sm text-[var(--text-taupe)]">Opening engagement…</div>
  );
}
