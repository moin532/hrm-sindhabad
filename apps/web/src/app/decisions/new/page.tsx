"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { configByCode } from "../_lib/decision-config";

function RedirectByType() {
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const type = (params.get("type") ?? "CHANGE_SALARY").toUpperCase();
    const cfg = configByCode(type);
    router.replace(cfg ? `/decisions/${cfg.slug}/new` : "/decisions");
  }, [params, router]);
  return (
    <div className="p-6 text-sm opacity-60">Opening decision form…</div>
  );
}

/** Legacy `/decisions/new?type=` → type-specific `/decisions/{slug}/new`. */
export default function LegacyNewDecisionRedirect() {
  return (
    <Suspense fallback={<div className="p-6 text-sm opacity-60">Loading…</div>}>
      <RedirectByType />
    </Suspense>
  );
}
