import type { Locale } from "./messages";

const BCP47: Record<Locale, string> = {
  en: "en-SA",
  ar: "ar-SA",
};

/** Format a Gregorian date for Saudi UI without mutating the underlying instant. */
export function formatDate(
  value: string | Date | null | undefined,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(BCP47[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...options,
  }).format(d);
}

/** Format SAR amounts — value stays the same; only presentation changes. */
export function formatCurrencySar(
  amount: number | string | null | undefined,
  locale: Locale,
): string {
  if (amount == null || amount === "") return "—";
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat(BCP47[locale], {
    style: "currency",
    currency: "SAR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatNumber(
  value: number | string | null | undefined,
  locale: Locale,
  options?: Intl.NumberFormatOptions,
): string {
  if (value == null || value === "") return "—";
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat(BCP47[locale], options).format(n);
}
