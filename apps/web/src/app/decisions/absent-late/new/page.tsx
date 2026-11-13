"use client";

import { SimpleDecisionCreate } from "../../_components/SimpleDecisionCreate";
import { configBySlug } from "../../_lib/decision-config";

export default function NewAbsentLatePage() {
  return <SimpleDecisionCreate config={configBySlug("absent-late")!} />;
}
