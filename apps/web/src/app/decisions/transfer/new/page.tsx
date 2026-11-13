"use client";

import { SimpleDecisionCreate } from "../../_components/SimpleDecisionCreate";
import { configBySlug } from "../../_lib/decision-config";

export default function NewTransferPage() {
  return <SimpleDecisionCreate config={configBySlug("transfer")!} />;
}
