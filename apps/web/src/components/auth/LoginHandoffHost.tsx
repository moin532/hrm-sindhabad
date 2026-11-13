"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  clearHandoff,
  HANDOFF,
  prefersReducedMotion,
  readHandoff,
  welcomeLine,
  type LoginHandoffPayload,
} from "@/lib/login-choreography";
import { markSplashComplete } from "@/lib/splash";

/**
 * After login: dotted paper + typewriter “Welcome back, [name]”,
 * then fade closed and reveal the dashboard. No logo.
 */
export function LoginHandoffHost() {
  const [active, setActive] = useState<LoginHandoffPayload | null>(null);
  const [typed, setTyped] = useState("");
  const [typingDone, setTypingDone] = useState(false);
  const [exiting, setExiting] = useState(false);
  const finished = useRef(false);
  const typedFull = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    clearHandoff();
    markSplashComplete();
    document.documentElement.classList.add("is-shell-in");
    setExiting(true);
    window.setTimeout(() => {
      document.documentElement.classList.remove(
        "electi-login-handoff",
        "is-shell-in",
      );
      setActive(null);
      setTyped("");
      setTypingDone(false);
      setExiting(false);
      finished.current = false;
      typedFull.current = false;
      window.dispatchEvent(new CustomEvent("electi:login-handoff-done"));
    }, prefersReducedMotion() ? 200 : HANDOFF.exitMs);
  }, []);

  const begin = useCallback((payload: LoginHandoffPayload) => {
    finished.current = false;
    typedFull.current = false;
    markSplashComplete();
    delete document.documentElement.dataset.appReady;
    document.documentElement.classList.add("electi-login-handoff");
    document.documentElement.classList.remove("is-shell-in");
    setExiting(false);
    setTyped("");
    setTypingDone(false);
    setActive(payload);
  }, []);

  useEffect(() => {
    function onStart(e: Event) {
      const detail = (e as CustomEvent<LoginHandoffPayload>).detail;
      if (!detail?.name) return;
      begin(detail);
    }

    const existing = readHandoff();
    if (existing?.name && Date.now() - (existing.startedAt || 0) < 30_000) {
      begin(existing);
    } else if (existing) {
      clearHandoff();
    }

    window.addEventListener("electi:login-handoff", onStart);
    return () => window.removeEventListener("electi:login-handoff", onStart);
  }, [begin]);

  // Typewriter
  useEffect(() => {
    if (!active) return;

    const full = welcomeLine(active.name, active.locale);
    if (prefersReducedMotion()) {
      setTyped(full);
      setTypingDone(true);
      typedFull.current = true;
      return;
    }

    let i = 0;
    setTyped("");
    setTypingDone(false);
    typedFull.current = false;

    const id = window.setInterval(() => {
      i += 1;
      setTyped(full.slice(0, i));
      if (i >= full.length) {
        window.clearInterval(id);
        setTypingDone(true);
        typedFull.current = true;
      }
    }, HANDOFF.typeMs);

    return () => window.clearInterval(id);
  }, [active]);

  // After typing: wait for dashboard ready, then close
  useEffect(() => {
    if (!active || !typingDone) return;

    let holdDone = false;
    let appReady =
      document.documentElement.dataset.appReady === "1" &&
      !window.location.pathname.startsWith("/login");

    const holdTimer = window.setTimeout(() => {
      holdDone = true;
      tryClose();
    }, prefersReducedMotion() ? 180 : HANDOFF.holdMs);

    function onReady() {
      appReady = true;
      tryClose();
    }

    function tryClose() {
      if (!holdDone || !appReady) return;
      if (window.location.pathname.startsWith("/login")) return;
      window.removeEventListener("electi:app-ready", onReady);
      finish();
    }

    window.addEventListener("electi:app-ready", onReady);
    if (document.documentElement.dataset.appReady === "1") onReady();

    const poll = window.setInterval(() => {
      if (
        document.documentElement.dataset.appReady === "1" &&
        !window.location.pathname.startsWith("/login")
      ) {
        onReady();
      }
    }, 80);

    const hardCap = window.setTimeout(() => {
      appReady = true;
      holdDone = true;
      tryClose();
    }, 10000);

    return () => {
      window.removeEventListener("electi:app-ready", onReady);
      window.clearInterval(poll);
      window.clearTimeout(holdTimer);
      window.clearTimeout(hardCap);
    };
  }, [active, typingDone, finish]);

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`login-handoff ${exiting ? "is-exiting" : ""}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="login-handoff__dots" aria-hidden />
      <p className="login-handoff__type" dir={active.locale === "ar" ? "rtl" : "ltr"}>
        {typed}
        <span
          className={`login-handoff__cursor ${typingDone ? "is-done" : ""}`}
          aria-hidden
        />
      </p>
    </div>,
    document.body,
  );
}
