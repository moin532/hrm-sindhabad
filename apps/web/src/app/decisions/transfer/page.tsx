"use client";

import { DecisionTypeList } from "../_components/DecisionTypeList";
import { configBySlug } from "../_lib/decision-config";

export default function TransferListPage() {
  return <DecisionTypeList config={configBySlug("transfer")!} />;
}
