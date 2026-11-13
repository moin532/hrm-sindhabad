"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Page() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/analytics?tab=report-builder");
  }, [router]);
  return <div className="p-6 text-sm opacity-70">Opening analytics…</div>;
}
