"use client";

import { SimpleDecisionCreate } from "../../_components/SimpleDecisionCreate";
import { configBySlug } from "../../_lib/decision-config";

export default function NewTerminatePage() {
  return <SimpleDecisionCreate config={configBySlug("terminate")!} />;
}
