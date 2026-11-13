"use client";

import { DecisionTypeList } from "../_components/DecisionTypeList";
import { configBySlug } from "../_lib/decision-config";

export default function AbsentLateListPage() {
  return <DecisionTypeList config={configBySlug("absent-late")!} />;
}
