"use client";

import { AIChatPanel } from "@/components/ai/AIChatPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { brandAiAssistant } from "@/config/branding";

/**
 * Full-page AI assistant. Uses the same engine as the "Ask AI" slide-over
 * (live data tools, confirm-before-write cards, provider health banner).
 */
export default function AiPage() {
  const locale = useLocaleStore((s) => s.locale);
  const can = useAuthStore((s) => s.can);
  const ar = locale === "ar";

  return (
    <div>
      <PageHeader
        title={brandAiAssistant(locale)}
        description={
          ar
            ? "مساعد ذكي يعمل بصلاحياتك فقط — لا يتجاوز عزل الشركات. يقرأ البيانات الحية ويجهّز الإجراءات لتأكيدك."
            : "Permission-aware assistant — never bypasses company isolation. It reads live data and prepares actions for your confirmation."
        }
      />
      {can("ai.use") ? (
        <AIChatPanel open embedded onClose={() => undefined} />
      ) : (
        <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">
          {ar
            ? "ليس لديك صلاحية استخدام المساعد الذكي (ai.use). تواصل مع مدير النظام."
            : "You do not have permission to use the AI assistant (ai.use). Ask your administrator."}
        </div>
      )}
    </div>
  );
}
