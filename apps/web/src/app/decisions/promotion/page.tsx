"use client";

import { DecisionTypeList } from "../_components/DecisionTypeList";
import { configBySlug } from "../_lib/decision-config";

export default function PromotionListPage() {
  return <DecisionTypeList config={configBySlug("promotion")!} />;
}
