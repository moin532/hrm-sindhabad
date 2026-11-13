"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { GahwaPour } from "@/components/dashboard/GahwaPour";
import { useLocaleStore } from "@/stores/locale-store";

type Props = {
  displayName: string;
  companyName?: string;
  totalEmployees?: number | string;
  saudizationPct?: number | string;
  variant?: "day" | "night" | "auto";
};

const SAUDI_TZ = "Asia/Riyadh";

function toTitleCase(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** Hour of day in Saudi Arabia (AST, UTC+3 — no DST). */
function getSaudiHour(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SAUDI_TZ,
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  return Number(parts.find((p) => p.type === "hour")?.value ?? "0");
}

function greetingForHour(hour: number, locale: "en" | "ar") {
  if (locale === "ar") {
    if (hour < 12) return "صباح الخير";
    if (hour < 17) return "مساء الخير";
    return "مساء الخير";
  }
  if (hour < 12) return "Good morning,";
  if (hour < 17) return "Good afternoon,";
  return "Good evening,";
}

export function GahwaWelcomeCard({
  displayName,
  variant = "night",
}: Props) {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const reduceMotion = useReducedMotion();
  const hour = useMemo(() => getSaudiHour(), []);
  const resolvedVariant: "day" | "night" =
    variant === "day"
      ? "day"
      : variant === "auto"
        ? hour >= 18 || hour < 5
          ? "night"
          : "day"
        : "night";

  const name = toTitleCase(displayName);
  const greeting = greetingForHour(hour, locale);

  const stagger = reduceMotion
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 10 },
        show: (i: number) => ({
          opacity: 1,
          y: 0,
          transition: {
            delay: 0.12 + i * 0.05,
            duration: 0.4,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        }),
      };

  return (
    <motion.div
      className={`gahwa-card dash-panel dash-panel--hero gahwa-card--${resolvedVariant} h-full w-full`}
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="gahwa-card__pattern" aria-hidden />
      <div className="gahwa-card__glow" aria-hidden />

      <div className="gahwa-card__body">
        <div className="gahwa-card__copy">
          <motion.p
            className="gahwa-card__eyebrow"
            custom={0}
            initial="hidden"
            animate="show"
            variants={stagger}
          >
            <span className="gahwa-card__eyebrow-line" aria-hidden />
            {greeting}
          </motion.p>

          <motion.h2
            className="gahwa-card__name"
            custom={1}
            initial="hidden"
            animate="show"
            variants={stagger}
          >
            {name}
          </motion.h2>

          <motion.p
            className="gahwa-card__dua"
            lang="ar"
            dir="rtl"
            custom={2}
            initial="hidden"
            animate="show"
            variants={stagger}
          >
            حياك الله
          </motion.p>

          <motion.div
            className="gahwa-card__actions"
            custom={3}
            initial="hidden"
            animate="show"
            variants={stagger}
          >
            <button
              type="button"
              onClick={() => router.push("/analytics")}
              className="gahwa-card__cta"
            >
              {locale === "ar" ? "فتح التحليلات" : "Open analytics"}
              <ArrowRight size={14} strokeWidth={1.75} className="gahwa-card__cta-arrow" />
            </button>
          </motion.div>
        </div>

        <div className="gahwa-card__art">
          <GahwaPour size={168} variant={resolvedVariant} />
        </div>
      </div>
    </motion.div>
  );
}
