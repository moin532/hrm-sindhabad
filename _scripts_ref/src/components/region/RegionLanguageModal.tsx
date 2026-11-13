"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  REGIONS,
  confirmRegion,
  defaultLanguageFor,
  detectRegion,
  dismissRegionModal,
  getPreference,
  getTranslatedLanguage,
  languagesForRegion,
  openRegionModal,
  shouldPromptRegion,
  useRegionModal,
  type LanguageId,
  type RegionId,
} from "@/lib/region";

const AUTO_OPEN_DELAY = 2000;
const BOT_PATTERN = /bot|crawl|spider|slurp|lighthouse/i;
const TRANSLATE_SCRIPT_ID = "google-translate-script";

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: { translate?: { TranslateElement?: new (options: object, elementId: string) => unknown } };
  }
}

function loadGoogleTranslate() {
  window.googleTranslateElementInit = () => {
    const TranslateElement = window.google?.translate?.TranslateElement;
    if (!TranslateElement || document.querySelector(".goog-te-combo")) return;
    new TranslateElement({ pageLanguage: "en", includedLanguages: "en,ar,fr,es,pt", autoDisplay: false }, "google_translate_element");
  };
  if (document.getElementById(TRANSLATE_SCRIPT_ID)) {
    window.googleTranslateElementInit();
    return;
  }
  const script = document.createElement("script");
  script.id = TRANSLATE_SCRIPT_ID;
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  script.async = true;
  document.head.appendChild(script);
}

type DialogProps = { initialRegion: RegionId; initialLanguage: LanguageId; onConfirm: (r: RegionId, l: LanguageId) => void };
type MenuId = "region" | "language";
type Option<T extends string> = { value: T; label: string };

function ChoiceMenu<T extends string>({
  label,
  value,
  options,
  open,
  onToggle,
  onSelect,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  open: boolean;
  onToggle: () => void;
  onSelect: (value: T) => void;
}) {
  const selected = options.find((option) => option.value === value);

  return (
    <div className={`rl-choice${open ? " rl-choice_open" : ""}`}>
      <button type="button" className="rl-choice_trigger" aria-expanded={open} aria-haspopup="listbox" onClick={onToggle}>
        <span className="rl-choice_copy">
          <span className="rl-label">{label}</span>
          <span className="rl-choice_value">{selected?.label}</span>
        </span>
        <svg className="rl-chevron" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M4.5 7.25 9 11.75 13.5 7.25" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <ul className="rl-menu" role="listbox" aria-label={label}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value}>
                <button type="button" role="option" aria-selected={isSelected} className="rl-menu_item" onClick={() => onSelect(option.value)}>
                  <span>{option.label}</span>
                  {isSelected ? (
                    <svg className="rl-check" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M3.2 8.2 6.4 11.3 12.8 4.7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function RegionDialog({ initialRegion, initialLanguage, onConfirm }: DialogProps) {
  const [region, setRegion] = useState(initialRegion);
  const [language, setLanguage] = useState(initialLanguage);
  const [menu, setMenu] = useState<MenuId | null>(null);
  const fieldsRef = useRef<HTMLDivElement>(null);
  const languages = languagesForRegion(region);

  const changeRegion = (next: RegionId) => {
    setRegion(next);
    if (!languagesForRegion(next).some((item) => item.value === language)) setLanguage(defaultLanguageFor(next));
    setMenu(null);
  };

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setMenu(null);
    };
    const onPointer = (event: PointerEvent) => {
      if (!fieldsRef.current?.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [menu]);

  return (
    <div className="rl-backdrop notranslate" role="presentation">
      <div className="rl-modal" role="dialog" aria-modal="true" aria-labelledby="region-language-title">
        <button type="button" className="rl-close_btn" onClick={dismissRegionModal} aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
        <div className="rl-body">
          <h2 id="region-language-title" className="rl-title">
            Please confirm your Region and Language
          </h2>
          <div className="rl-fields" ref={fieldsRef}>
            <ChoiceMenu
              label="Select Region"
              value={region}
              options={REGIONS}
              open={menu === "region"}
              onToggle={() => setMenu((current) => (current === "region" ? null : "region"))}
              onSelect={changeRegion}
            />
            <ChoiceMenu
              label="Select Language"
              value={language}
              options={languages}
              open={menu === "language"}
              onToggle={() => setMenu((current) => (current === "language" ? null : "language"))}
              onSelect={(next) => {
                setLanguage(next);
                setMenu(null);
              }}
            />
          </div>
          <div className="rl-actions">
            <button type="button" className="rl-confirm_btn" onClick={() => onConfirm(region, language)}>
              Confirm
            </button>
            <button type="button" className="rl-cancel_btn" onClick={dismissRegionModal}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegionLanguageModal() {
  const pathname = usePathname();
  const router = useRouter();
  const { open, openId, detectedRegion, detectedLanguage } = useRegionModal();

  useEffect(() => {
    if (getTranslatedLanguage() !== "en") loadGoogleTranslate();
  }, []);

  useEffect(() => {
    if (pathname !== "/" || !shouldPromptRegion() || BOT_PATTERN.test(navigator.userAgent)) return;
    detectRegion();
    const timer = window.setTimeout(() => {
      if (shouldPromptRegion()) openRegionModal();
    }, AUTO_OPEN_DELAY);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismissRegionModal();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (getTranslatedLanguage() === "en") return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("download") || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.href === window.location.href) return;
      e.preventDefault();
      window.location.assign(url.href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const handleConfirm = (region: RegionId, language: LanguageId) => {
    const target = confirmRegion(region, language);
    if (target) router.push(target);
  };

  const saved = open ? getPreference() : null;
  const initialRegion = saved?.region ?? detectedRegion ?? "mena";
  const initialLanguage = saved?.language ?? (initialRegion === detectedRegion && detectedLanguage ? detectedLanguage : defaultLanguageFor(initialRegion));

  return (
    <>
      <div id="google_translate_element" aria-hidden="true" />
      {open && <RegionDialog key={openId} initialRegion={initialRegion} initialLanguage={initialLanguage} onConfirm={handleConfirm} />}
    </>
  );
}
