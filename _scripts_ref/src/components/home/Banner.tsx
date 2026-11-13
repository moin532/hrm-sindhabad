"use client";

import gsap from "gsap";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useState, useRef, type CSSProperties, type MouseEvent } from "react";
import { homeContent } from "@/lib/content";
import { openRegionModal, shouldPromptRegion } from "@/lib/region";

const { banner } = homeContent;
const slides = banner.slides?.length
  ? banner.slides
  : [{ src: banner.backgroundImage, alt: "", cta: banner.primaryCta }];
const INTERVAL_MS = banner.slideIntervalMs ?? 4000;

export default function Banner() {
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeSlide = slides[active] ?? slides[0];
  const activeCta = activeSlide.cta ?? banner.primaryCta;
  const activeHeading = activeSlide.heading ?? {
    prefix: "Meet ",
    model: "EX420",
    product: "SuperBackhoe.",
  };

  useEffect(() => {
    if (slides.length < 2) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % slides.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const content = contentRef.current;
    if (!section || !content) return;
    const title = content.querySelector(".h-top");
    const btns = content.querySelector(".h-btns");
    const scrollCue = content.querySelector(".h-scroll_cue");
    const targets = [title, btns, scrollCue].filter(Boolean);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.set(targets, { opacity: 1, y: 0, clearProps: "transform" });
        return;
      }
      const play = (titleY: number, btnsY: number, titleDuration: number, btnsDuration: number) => {
        if (title) gsap.set(title, { opacity: 0, y: titleY, force3D: true });
        if (btns) gsap.set(btns, { opacity: 0, y: btnsY, force3D: true });
        if (scrollCue) gsap.set(scrollCue, { opacity: 0, y: 16, force3D: true });
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        if (title) tl.to(title, { opacity: 1, y: 0, duration: titleDuration }, 0);
        if (btns) tl.to(btns, { opacity: 1, y: 0, duration: btnsDuration }, title ? 0.12 : 0);
        if (scrollCue) tl.to(scrollCue, { opacity: 1, y: 0, duration: 0.5 }, "-=0.2");
      };
      const mm = gsap.matchMedia();
      mm.add("(min-width: 992px)", () => play(56, 48, 0.65, 0.55));
      mm.add("(max-width: 991px)", () => play(40, 36, 0.6, 0.5));
    }, section);
    return () => ctx.revert();
  }, []);

  const onPrimaryCta = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!shouldPromptRegion()) return;
    e.preventDefault();
    openRegionModal(activeCta.href);
  };

  const onScrollDown = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById("why-choose")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section
      ref={sectionRef}
      className="h-banner_main h-home_banner"
      style={{ "--banner-bg-desktop": "none", "--banner-bg-mobile": "none" } as CSSProperties}
    >
      <div className="h-banner_slides" aria-hidden="true">
        {slides.map((slide, i) => (
          <Image
            key={slide.src}
            src={slide.src}
            alt={slide.alt}
            fill
            priority={i === 0}
            sizes="100vw"
            className={`h-banner_slide ${i === active ? "h-banner_slide_active" : ""}`}
          />
        ))}
      </div>
      <div className="h-banner_veil" aria-hidden="true" />
      <div className="h-bannerWrapper wrapper">
        <div ref={contentRef} className="h-banner_content">
          <div className="h-top">
            <h1>
              <span>{activeHeading.prefix}</span>
              <span className="notranslate" translate="no">
                {activeHeading.model}
              </span>
              <br />
              <span className="superbackhoe-quantify notranslate" translate="no">
                {activeHeading.product}
              </span>
            </h1>
          </div>
          <div className="h-bottom">
            <div className="h-btns">
              <Link href={activeCta.href} className="h-view_details h-banner_cta" onClick={onPrimaryCta}>
                <span>{activeCta.label}</span>
                <svg width="18" height="12" viewBox="0 0 18 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M1 6H16.5M16.5 6L11.5 1M16.5 6L11.5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
            <a href="#why-choose" className="h-scroll_cue" onClick={onScrollDown} aria-label="Scroll to explore">
              <span>Scroll</span>
              <span className="h-scroll_cue_arrow" aria-hidden="true">
                <svg width="14" height="18" viewBox="0 0 14 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7 1V15.5M7 15.5L2 10.5M7 15.5L12 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
