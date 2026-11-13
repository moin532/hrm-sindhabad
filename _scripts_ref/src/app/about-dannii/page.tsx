import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { homeContent } from "@/lib/content";

export const metadata: Metadata = {
  title: "About DANNII | Dannii",
  description: "Learn why operators and fleets choose Dannii for reliability, uptime, and real-world performance.",
  alternates: { canonical: "/about-dannii" },
};

export default function AboutDanniiPage() {
  const { chooseHexl } = homeContent;

  return (
    <>
      <section className="lux-hero" style={{ minHeight: "72svh" }}>
        <div className="lux-hero_media">
          <Image src="/images/DANNIIEX420inaLuxuryShowroom.png" alt="Dannii EX420 in a luxury showroom" fill priority sizes="100vw" />
        </div>
        <div className="lux-hero_veil" aria-hidden="true" />
        <div className="lux-hero_content">
          <p className="lux-eyebrow">Company</p>
          <h1 className="lux-display lux-display_xl">About DANNII</h1>
        </div>
      </section>

      <section className="lux-section">
        <div className="lux-wrap">
          <p className="lux-eyebrow">Introduction</p>
          <h2 className="lux-display lux-display_lg" style={{ maxWidth: "18ch" }}>
            {chooseHexl.heading.accent} {chooseHexl.heading.base}
          </h2>
          <p className="lux-body" style={{ marginTop: 28 }}>
            {chooseHexl.description}
          </p>
        </div>
      </section>

      <section className="lux-section" style={{ background: "var(--lux-charcoal)" }}>
        <div className="lux-wrap">
          <p className="lux-eyebrow">Philosophy</p>
          <div className="lux-split" style={{ alignItems: "start" }}>
            {chooseHexl.tabs.map((tab) => (
              <article key={tab.title}>
                <h2 className="lux-display lux-display_md" style={{ fontSize: 30 }}>
                  {tab.title}
                </h2>
                <p className="lux-body" style={{ marginTop: 16 }}>
                  {tab.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lux-section">
        <div className="lux-wrap lux-split">
          <div className="lux-media">
            <Image src="/images/home-back-loader/dannii-ex420-backhoe-at-work.png" alt="Dannii EX420 backhoe at work" fill sizes="50vw" />
          </div>
          <div>
            <p className="lux-eyebrow">Capabilities</p>
            <h2 className="lux-display lux-display_md">Machines that keep work moving</h2>
            <p className="lux-body" style={{ marginTop: 24 }}>
              From design to delivery, Dannii equipment is engineered for reliability, speed, and real-world conditions —
              backed by support that keeps fleets operational.
            </p>
            <Link href="/contact" className="lux-cta">
              Contact
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="14" height="14">
                <path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
