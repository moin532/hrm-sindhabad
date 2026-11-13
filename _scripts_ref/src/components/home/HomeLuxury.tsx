"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { homeContent } from "@/lib/content";

/** Temporary luxury stand-ins until final photography is supplied. */
const TEMP = {
  hero: "/images/home-temp/home-temp-hero.jpg",
  backhoe: "/images/home-temp/home-temp-backhoe.jpg",
  mixer: "/images/home-temp/home-temp-mixer.jpg",
  parts: "/images/home-temp/home-temp-parts.jpg",
};

function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const nodes = root.querySelectorAll<HTMLElement>("[data-reveal]");
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      nodes.forEach((n) => n.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);
  return ref;
}

export default function HomeLuxury() {
  const { chooseHexl, demandingTerrains, concreteMixer, downtime } = homeContent;
  const root = useReveal();

  return (
    <div ref={root} className="hm">
      {/* 1 — Hero */}
      <section className="hm-hero" aria-label="Dannii homepage hero">
        <div className="hm-hero_bg">
          <Image src={TEMP.hero} alt="Dannii EX420 backhoe loader — temporary brand photography" fill priority sizes="100vw" />
        </div>
        <div className="hm-hero_shade" aria-hidden="true" />
        <div className="hm-hero_inner">
          <p className="hm-label hm-label_on-dark" data-reveal>
            Dannii Machine
          </p>
          <h1 className="hm-hero_title" data-reveal>
            Engineered for
            <br />
            real work.
          </h1>
          <p className="hm-hero_sub" data-reveal>
            Precision heavy equipment, presented with clarity.
          </p>
          <Link href="/backhoe-loader" className="hm-link hm-link_on-dark" data-reveal>
            Explore EX420
            <Arrow />
          </Link>
        </div>
      </section>

      {/* 2 — Quiet brand introduction (light) */}
      <section className="hm-band hm-band_light" aria-labelledby="hm-intro-title">
        <div className="hm-narrow" data-reveal>
          <p className="hm-label">The brand</p>
          <h2 id="hm-intro-title" className="hm-title">
            {chooseHexl.heading.accent} {chooseHexl.heading.base}
          </h2>
          <p className="hm-copy">{chooseHexl.description}</p>
          <Link href="/about-dannii" className="hm-link">
            About Dannii
            <Arrow />
          </Link>
        </div>

        <ul className="hm-traits" data-reveal>
          {chooseHexl.tabs.map((tab) => (
            <li key={tab.title}>
              <h3>{tab.title}</h3>
              <p>{tab.description}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 3 — Product: Backhoe (editorial split) */}
      <section className="hm-band hm-band_soft" aria-labelledby="hm-backhoe-title">
        <div className="hm-split">
          <div className="hm-split_media" data-reveal>
            <Image src={TEMP.backhoe} alt="Dannii backhoe loader — temporary photography" fill sizes="(max-width: 991px) 100vw, 50vw" />
          </div>
          <div className="hm-split_copy" data-reveal>
            <p className="hm-label">Machines</p>
            <h2 id="hm-backhoe-title" className="hm-title">
              Backhoe Loader
            </h2>
            <p className="hm-copy">
              {demandingTerrains.description} {demandingTerrains.descriptionHighlight}
            </p>
            <Link href="/backhoe-loader" className="hm-link">
              View EX420
              <Arrow />
            </Link>
          </div>
        </div>
      </section>

      {/* 4 — Product: Mixer */}
      <section className="hm-band hm-band_light" aria-labelledby="hm-mixer-title">
        <div className="hm-split hm-split_reverse">
          <div className="hm-split_copy" data-reveal>
            <p className="hm-label">Machines</p>
            <h2 id="hm-mixer-title" className="hm-title">
              Mobile Concrete Mixer
            </h2>
            <p className="hm-copy">
              {concreteMixer.description} {concreteMixer.descriptionHighlight}
            </p>
            <Link href="/mobile-concrete-mixer" className="hm-link">
              View mixer
              <Arrow />
            </Link>
          </div>
          <div className="hm-split_media" data-reveal>
            <Image src={TEMP.mixer} alt="Dannii mobile concrete mixer — temporary photography" fill sizes="(max-width: 991px) 100vw, 50vw" />
          </div>
        </div>
      </section>

      {/* 5 — Mini excavator reserved (quiet) */}
      <section className="hm-band hm-band_mute" aria-labelledby="hm-mini-title">
        <div className="hm-reserved" data-reveal>
          <p className="hm-label">Machines</p>
          <h2 id="hm-mini-title" className="hm-title hm-title_sm">
            Mini Excavator
          </h2>
          <Link href="/mini-excavator" className="hm-link">
            Open page
            <Arrow />
          </Link>
        </div>
      </section>

      {/* 6 — Parts */}
      <section className="hm-band hm-band_light" aria-labelledby="hm-parts-title">
        <div className="hm-split">
          <div className="hm-split_media hm-split_media_square" data-reveal>
            <Image src={TEMP.parts} alt="Precision parts — temporary photography" fill sizes="(max-width: 991px) 100vw, 45vw" />
          </div>
          <div className="hm-split_copy" data-reveal>
            <p className="hm-label">Support</p>
            <h2 id="hm-parts-title" className="hm-title">
              {downtime.heading.accent} {downtime.heading.base}
            </h2>
            <p className="hm-copy">{downtime.description}</p>
            <Link href="/parts" className="hm-link">
              {downtime.partsBox.cta.label}
              <Arrow />
            </Link>
          </div>
        </div>
      </section>

      {/* 7 — Network */}
      <section className="hm-band hm-band_soft" aria-labelledby="hm-network-title">
        <div className="hm-narrow" data-reveal>
          <p className="hm-label">Network</p>
          <h2 id="hm-network-title" className="hm-title">
            Viewing locations &amp; dealers
          </h2>
          <p className="hm-copy">
            Discover where you can experience Dannii equipment and connect with our authorised network.
          </p>
          <div className="hm-links">
            <Link href="/viewing-locations" className="hm-link">
              Viewing Locations
              <Arrow />
            </Link>
            <Link href="/dealers" className="hm-link">
              Dealers
              <Arrow />
            </Link>
          </div>
        </div>
      </section>

      {/* 8 — Contact */}
      <section className="hm-band hm-band_dark" aria-labelledby="hm-contact-title">
        <div className="hm-finale" data-reveal>
          <p className="hm-label hm-label_on-dark">Contact</p>
          <h2 id="hm-contact-title" className="hm-title hm-title_on-dark">
            Talk to Dannii
          </h2>
          <p className="hm-copy hm-copy_on-dark">
            Share your requirements and our team will respond with the right machine guidance.
          </p>
          <Link href="/contact" className="hm-link hm-link_on-dark">
            Get in touch
            <Arrow />
          </Link>
        </div>
      </section>
    </div>
  );
}
