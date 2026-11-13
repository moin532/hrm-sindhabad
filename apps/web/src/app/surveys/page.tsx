"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Surveys live under Employee portal — avoid confusion with Requests */
export default function SurveysRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/employee/surveys");
  }, [router]);
  return null;
}
