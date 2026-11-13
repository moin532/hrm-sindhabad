"use client";

import { SimpleDecisionCreate } from "../../_components/SimpleDecisionCreate";
import { configBySlug } from "../../_lib/decision-config";

export default function NewPromotionPage() {
  return <SimpleDecisionCreate config={configBySlug("promotion")!} />;
}
