"use client";

import { DecisionTypeList } from "../_components/DecisionTypeList";
import { configBySlug } from "../_lib/decision-config";

export default function SuspendSalaryListPage() {
  return <DecisionTypeList config={configBySlug("suspend-salary")!} />;
}
