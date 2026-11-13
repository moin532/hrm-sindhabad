"use client";

import { useSyncExternalStore } from "react";

export type RegionId = "mena" | "ewa" | "za" | "latam" | "eu-cis";
export type LanguageId = "en" | "ar" | "fr" | "es" | "pt";

export const LANGUAGES: { value: LanguageId; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ar", label: "Arabic" },
  { value: "fr", label: "French" },
  { value: "es", label: "Spanish" },
  { value: "pt", label: "Portuguese" },
];

export const REGIONS: { value: RegionId; label: string; languages: LanguageId[] }[] = [
  { value: "mena", label: "MENA", languages: ["en", "ar"] },
  { value: "ewa", label: "East & West Africa", languages: ["en", "fr"] },
  { value: "za", label: "Southern Africa", languages: ["en"] },
  { value: "latam", label: "LATAM", languages: ["en", "es", "pt"] },
  { value: "eu-cis", label: "EU & CIS", languages: ["en"] },
];

const REGION_COUNTRIES: Record<RegionId, string> = {
  mena: "AE SA QA KW OM BH JO LB IQ EG MA DZ TN LY YE SY PS",
  za: "ZA BW NA ZW ZM MZ MW LS SZ AO",
  ewa: "NG GH KE TZ UG ET RW SN CI CM ML BF NE TG BJ GN SL LR GM CD CG GA MG",
  latam: "MX BR AR CL CO PE VE EC BO PY UY CR PA GT HN SV NI DO CU",
  "eu-cis": "GB IE DE FR IT ES PT NL BE LU CH AT SE NO DK FI PL CZ SK HU RO BG GR HR SI RS RU UA BY KZ UZ AZ AM GE TR",
};

const PREFERENCE_KEY = "danni-region-language-preference";
const DISMISSED_KEY = "danni-region-modal-dismissed";
const TRANSLATE_COOKIE = "googtrans";

type Preference = { region: RegionId; language: LanguageId };
type RegionState = {
  open: boolean;
  openId: number;
  pendingHref: string | null;
  detectedRegion: RegionId | null;
  detectedLanguage: LanguageId | null;
};

let state: RegionState = { open: false, openId: 0, pendingHref: null, detectedRegion: null, detectedLanguage: null };
const listeners = new Set<() => void>();

function setState(patch: Partial<RegionState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function languagesForRegion(region: RegionId) {
  const allowed = REGIONS.find((r) => r.value === region)?.languages ?? ["en"];
  return LANGUAGES.filter((l) => allowed.includes(l.value));
}

export function defaultLanguageFor(region: RegionId, browserLanguage = ""): LanguageId {
  const options = languagesForRegion(region);
  const preferred = browserLanguage.slice(0, 2).toLowerCase();
  return options.find((l) => l.value === preferred)?.value ?? options.find((l) => l.value === "en")?.value ?? options[0].value;
}

export function getPreference(): Preference | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFERENCE_KEY) || "null");
    if (parsed && REGIONS.some((r) => r.value === parsed.region) && LANGUAGES.some((l) => l.value === parsed.language)) return parsed;
  } catch {}
  return null;
}

function isDismissed() {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** True while the visitor has neither confirmed a region nor dismissed the popup this session. */
export function shouldPromptRegion() {
  return !getPreference() && !isDismissed();
}

export function openRegionModal(pendingHref: string | null = null) {
  setState({ open: true, openId: state.openId + 1, pendingHref });
}

export function dismissRegionModal() {
  try {
    sessionStorage.setItem(DISMISSED_KEY, "1");
  } catch {}
  setState({ open: false, pendingHref: null });
}

export async function detectRegion() {
  if (state.detectedRegion) return;
  try {
    const res = await fetch("https://api.country.is", { cache: "no-store" });
    const { country } = (await res.json()) as { country?: string };
    const region = (Object.keys(REGION_COUNTRIES) as RegionId[]).find((r) => country && REGION_COUNTRIES[r].split(" ").includes(country));
    if (region) setState({ detectedRegion: region, detectedLanguage: defaultLanguageFor(region, navigator.language) });
  } catch {}
}

function clearTranslateCookie() {
  const expired = "expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
  const host = window.location.hostname;
  document.cookie = `${TRANSLATE_COOKIE}=; ${expired}`;
  document.cookie = `${TRANSLATE_COOKIE}=; ${expired} domain=${host};`;
  document.cookie = `${TRANSLATE_COOKIE}=; ${expired} domain=.${host};`;
}

export function getTranslatedLanguage(): LanguageId {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([a-z]{2})/);
  const lang = match?.[1] as LanguageId | undefined;
  return lang && LANGUAGES.some((l) => l.value === lang) ? lang : "en";
}

export function confirmRegion(region: RegionId, language: LanguageId) {
  const lang = languagesForRegion(region).some((l) => l.value === language) ? language : defaultLanguageFor(region);
  localStorage.setItem(PREFERENCE_KEY, JSON.stringify({ region, language: lang }));
  const target = state.pendingHref;
  setState({ open: false, pendingHref: null });

  const languageChanged = lang !== getTranslatedLanguage();
  clearTranslateCookie();
  if (lang !== "en") document.cookie = `${TRANSLATE_COOKIE}=/en/${lang}; path=/;`;
  document.documentElement.lang = lang;

  if (languageChanged) {
    window.location.assign(target || window.location.href);
    return null;
  }
  return target;
}

export function useRegionModal() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}
