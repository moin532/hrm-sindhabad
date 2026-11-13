"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Violations are surfaced under Notices & Warnings / Employee Relations */
export default function ViolationsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/employee/notices");
  }, [router]);
  return null;
}
