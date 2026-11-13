"use client";

import { Suspense } from "react";
import { ClipboardList, Trophy } from "lucide-react";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useSyncedTab } from "@/hooks/useSyncedTab";
import { useLocaleStore } from "@/stores/locale-store";
import { EmployeeServiceFrame } from "../_components/EmployeeServiceFrame";

type Tab = "goals" | "results";
const EVAL_TABS = ["goals", "results"] as const;

function EmployeeEvaluationsInner() {
  const [tab, setTab] = useSyncedTab<Tab>("tab", "goals", EVAL_TABS);
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";

  return (
    <EmployeeServiceFrame
      titleEn="Performance & Evaluations"
      titleAr="الأداء والتقييم"
      descriptionEn="Your active evaluation goals and completed assessment results in one place."
      descriptionAr="أهداف التقييم النشطة ونتائج التقييم المكتملة في مكان واحد."
      links={[
        {
          label: ar ? "أداء الموارد البشرية" : "HR Performance",
          href: "/performance",
        },
      ]}
    >
      {({ data, loading, ar }) => {
        const goals = data?.goals ?? [];
        const results = goals.filter((g) => /DONE|COMPLETE|CLOSED|SCORED/i.test(g.status));
        const active = goals.filter((g) => !/DONE|COMPLETE|CLOSED|SCORED/i.test(g.status));
        return (
          <FolderTabs
            layoutGroup="employee-evaluations"
            value={tab}
            onChange={(id) => setTab(id as Tab)}
            tabs={[
              {
                id: "goals",
                label: ar ? "أهداف التقييم" : "Evaluation Goals",
                icon: <ClipboardList size={15} strokeWidth={1.7} />,
              },
              {
                id: "results",
                label: ar ? "نتائج تقييمي" : "My Evaluation Results",
                icon: <Trophy size={15} strokeWidth={1.7} />,
              },
            ]}
          >
            {tab === "goals" ? (
              <EntityDataTable
                loading={loading}
                rows={active.length ? active : goals}
                rowKey={(r) => r.id}
                emptyTitle={ar ? "لا تقييمات" : "No evaluations"}
                columns={[
                  { key: "t", header: ar ? "الهدف" : "Goal", render: (r) => r.title },
                  { key: "c", header: ar ? "الدورة" : "Cycle", render: (r) => r.cycle },
                  {
                    key: "p",
                    header: ar ? "التقدم" : "Progress",
                    render: (r) => `${r.progress}%`,
                  },
                  {
                    key: "st",
                    header: ar ? "الحالة" : "Status",
                    render: (r) => <StatusBadge status={r.status} />,
                  },
                ]}
              />
            ) : (
              <EntityDataTable
                loading={loading}
                rows={results.length ? results : goals}
                rowKey={(r) => r.id}
                emptyTitle={ar ? "لا نتائج بعد" : "No results yet"}
                columns={[
                  { key: "t", header: ar ? "البند" : "Item", render: (r) => r.title },
                  { key: "c", header: ar ? "الدورة" : "Cycle", render: (r) => r.cycle },
                  {
                    key: "p",
                    header: ar ? "النتيجة" : "Score",
                    render: (r) => `${r.progress}%`,
                  },
                  {
                    key: "st",
                    header: ar ? "الحالة" : "Status",
                    render: (r) => <StatusBadge status={r.status} />,
                  },
                ]}
              />
            )}
          </FolderTabs>
        );
      }}
    </EmployeeServiceFrame>
  );
}

export default function EmployeeEvaluationsPage() {
  return (
    <Suspense fallback={<div className="hr-card p-4 text-sm opacity-70">Loading…</div>}>
      <EmployeeEvaluationsInner />
    </Suspense>
  );
}
