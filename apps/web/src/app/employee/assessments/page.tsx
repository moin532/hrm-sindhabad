"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Merged into Performance & Evaluations */
export default function EmployeeAssessmentsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/employee/evaluations");
  }, [router]);
  return null;
}
