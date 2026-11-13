"use client";

import { useEffect } from "react";
import {
  markSplashComplete,
  shouldShowSplash,
  SPLASH_EXIT_MS,
  SPLASH_INTRO_MAX_MS,
  SPLASH_MIN_MS,
} from "@/lib/splash";

function reduceMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function removeSplash(el: HTMLElement | null) {
  if (!el) return;
  el.remove();
  document.documentElement.classList.remove("electi-splash-show");
  document.documentElement.classList.add("electi-splash-skip");
  markSplashComplete();
  window.dispatchEvent(new CustomEvent("electi:splash-done"));
}

async function flipToSidebar(splashMark: HTMLElement) {
  const target = document.querySelector<HTMLElement>(
    '[data-brand-mark="sidebar"]',
  );
  if (!target) {
    splashMark.style.transition = `opacity ${SPLASH_EXIT_MS}ms ease, transform ${SPLASH_EXIT_MS}ms ease`;
    splashMark.style.opacity = "0";
    splashMark.style.transform = "scale(0.86)";
    return;
  }

  const from = splashMark.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width) return;

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const sx = to.width / from.width;

  splashMark.style.transformOrigin = "center center";
  splashMark.style.transition = `transform ${SPLASH_EXIT_MS}ms cubic-bezier(0.45, 0.05, 0.25, 1), opacity ${SPLASH_EXIT_MS}ms ease`;
  splashMark.style.transform = `translate(${dx}px, ${dy}px) scale(${sx})`;
  splashMark.style.opacity = "0.35";
}

/**
 * Orchestrates the inline #electi-splash: intro → wait (if needed) → exit.
 * Markup lives in root layout for first paint; this only controls lifecycle.
 */
export function SplashScreen() {
  useEffect(() => {
    const root = document.getElementById("electi-splash");
    if (!root) return;

    const path = window.location.pathname;
    // Auth pages own their own entrance; never layer splash over login.
    if (path.startsWith("/login") || path.startsWith("/reset-password")) {
      removeSplash(root);
      return;
    }

    // Post-login handoff replaces splash
    try {
      if (sessionStorage.getItem("electi.login.handoff")) {
        removeSplash(root);
        return;
      }
    } catch {
      /* ignore */
    }

    if (!shouldShowSplash()) {
      removeSplash(root);
      return;
    }

    document.documentElement.classList.add("electi-splash-show");
    document.documentElement.classList.remove("electi-splash-skip");
    root.classList.add("is-playing");

    const started = performance.now();
    let appReady = false;
    let finished = false;
    let waitTimer: number | undefined;
    let exitTimer: number | undefined;

    function onReady() {
      appReady = true;
      tryExit();
    }

    function tryExit() {
      if (finished) return;
      const elapsed = performance.now() - started;
      const minOk = elapsed >= (reduceMotion() ? 200 : SPLASH_MIN_MS);

      if (!appReady) {
        if (elapsed >= SPLASH_INTRO_MAX_MS && !root!.classList.contains("is-waiting")) {
          root!.classList.add("is-waiting");
        }
        return;
      }

      if (!minOk) {
        window.clearTimeout(exitTimer);
        exitTimer = window.setTimeout(tryExit, SPLASH_MIN_MS - elapsed + 16);
        return;
      }

      finished = true;
      root!.classList.remove("is-waiting");
      root!.classList.add("is-exiting");

      const markWrap = root!.querySelector<HTMLElement>(".electi-splash__mark-wrap");
      if (markWrap && !reduceMotion()) {
        void flipToSidebar(markWrap);
      }

      window.setTimeout(() => removeSplash(root), reduceMotion() ? 200 : SPLASH_EXIT_MS);
    }

    window.addEventListener("electi:app-ready", onReady);

    // Already ready (fast hydrate)
    if (document.documentElement.dataset.appReady === "1") {
      onReady();
    }

    waitTimer = window.setInterval(() => {
      if (!appReady && performance.now() - started >= SPLASH_INTRO_MAX_MS) {
        root.classList.add("is-waiting");
      }
      tryExit();
    }, 120);

    // Safety: never hang forever
    const hardCap = window.setTimeout(() => {
      appReady = true;
      tryExit();
    }, 12000);

    return () => {
      window.removeEventListener("electi:app-ready", onReady);
      window.clearInterval(waitTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(hardCap);
    };
  }, []);

  return null;
}
