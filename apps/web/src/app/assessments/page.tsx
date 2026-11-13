"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Assessments merged into Performance & Evaluations */
export default function AssessmentsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/employee/evaluations");
  }, [router]);
  return null;
}
