"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function EmployeeCheckInRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/employee/attendance?tab=punch");
  }, [router]);
  return null;
}
