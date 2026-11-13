"use client";

import { useEffect, useState } from "react";

const PLAY_MS = 1500;
const EXIT_MS = 350;

export default function SplashScreen() {
  const [phase, setPhase] = useState<"play" | "exit" | "done">("play");

  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }

    root.classList.add("splash-open");
    const exitTimer = window.setTimeout(() => setPhase("exit"), PLAY_MS);
    const doneTimer = window.setTimeout(() => {
      root.classList.remove("splash-open");
      setPhase("done");
    }, PLAY_MS + EXIT_MS);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      root.classList.remove("splash-open");
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div className={`splash${phase === "exit" ? " splash--exit" : ""}`} role="presentation">
      <img className="splash__logo" src="/images/danni_logo.png" alt="Dannii" width={409} height={129} />
    </div>
  );
}
