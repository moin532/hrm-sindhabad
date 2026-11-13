"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function EmployeeScheduleRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/employee/attendance?tab=schedule");
  }, [router]);
  return null;
}
