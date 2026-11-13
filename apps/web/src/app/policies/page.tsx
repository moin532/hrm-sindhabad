"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Policies merged into Knowledge & Policies */
export default function PoliciesRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/knowledge");
  }, [router]);
  return null;
}
