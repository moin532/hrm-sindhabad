"use client";

import { SimpleDecisionCreate } from "../../_components/SimpleDecisionCreate";
import { configBySlug } from "../../_lib/decision-config";

export default function NewSuspendSalaryPage() {
  return <SimpleDecisionCreate config={configBySlug("suspend-salary")!} />;
}
