"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { render420xText } from "@/components/BrandText";
import { homeContent } from "@/lib/content";

const { chooseHexl, hexlVideo } = homeContent;

function refreshScrollTrigger() {
  ScrollTrigger.refresh();
}

function HexlVideo() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoWrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const section = sectionRef.current;
    const wrap = videoWrapRef.current;
    const video = videoRef.current;
    if (!section || !wrap) return;

    const sizes = () => {
      const parent = wrap.parentElement;
      const viewport = document.documentElement.clientWidth;
      const start = parent?.offsetWidth ?? viewport;
      return { startWidth: start, endWidth: viewport, endMarginLeft: (start - viewport) / 2 };
    };
    const play = () => {
      if (!video) return;
      if (!video.paused) {
        video.removeAttribute("poster");
        return;
      }
      video
        .play()
        ?.then(() => video.removeAttribute("poster"))
        .catch(() => {});
    };
    const pause = () => video?.pause();

    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? play() : pause()), {
      threshold: 0.2,
      rootMargin: "0px 0px -5% 0px",
    });
    observer.observe(section);

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(max-width: 991px)", () => {
        gsap.set(wrap, { clearProps: "width,marginLeft" });
        ScrollTrigger.create({
          trigger: section,
          start: "top 85%",
          onEnter: play,
          onEnterBack: play,
          onLeave: pause,
          onLeaveBack: pause,
        });
      });
      mm.add("(min-width: 992px)", () => {
        const body = document.body;
        const prevOverflowX = body.style.overflowX;
        body.style.overflowX = CSS.supports("overflow-x", "clip") ? "clip" : "hidden";
        gsap.set(wrap, { width: sizes().startWidth, marginLeft: 0 });
        gsap
          .timeline({
            scrollTrigger: {
              trigger: section,
              start: "top bottom",
              end: "bottom top",
              scrub: 1.1,
              invalidateOnRefresh: true,
              fastScrollEnd: true,
              onUpdate: ({ progress }) => {
                if (progress > 0.12 && progress < 0.88) play();
              },
            },
          })
          .fromTo(
            wrap,
            { width: () => sizes().startWidth, marginLeft: 0 },
            { width: () => sizes().endWidth, marginLeft: () => sizes().endMarginLeft, ease: "none", duration: 0.38 },
          )
          .to(wrap, { width: () => sizes().startWidth, marginLeft: 0, ease: "none", duration: 0.38 }, 0.62);
        window.addEventListener("resize", refreshScrollTrigger);
        return () => {
          window.removeEventListener("resize", refreshScrollTrigger);
          gsap.set(wrap, { clearProps: "width,marginLeft" });
          body.style.overflowX = prevOverflowX;
        };
      });
    }, section);

    return () => {
      observer.disconnect();
      ctx.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className="h-hexl_video h-hexl_video_embedded">
      <div className="h-videoEmbedInner">
        <div ref={videoWrapRef} className="h-videoSection">
          <video
            ref={videoRef}
            className="h-videoBackground"
            src={hexlVideo.videoSrc}
            poster={hexlVideo.thumbnail}
            muted
            loop
            playsInline
            autoPlay
            preload="auto"
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  );
}

export default function ChooseHexl() {
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const section = sectionRef.current;
    const content = contentRef.current;
    const tabsWrap = tabsRef.current;
    if (!section || !content || !tabsWrap) return;
    const tabs = gsap.utils.toArray<HTMLElement>(tabsWrap.querySelectorAll(".h-choose_tabs"));

    const ctx = gsap.context(() => {
      const reveal = (offset: number, start: string, contentDuration: number, tabDuration: number, stagger: number, tabsAt: number) => {
        gsap.set(content, { y: offset, opacity: 0, force3D: true });
        gsap.set(tabs, { y: offset, opacity: 0, force3D: true });
        gsap
          .timeline({
            scrollTrigger: { trigger: section, start, once: true, invalidateOnRefresh: true },
            defaults: { ease: "power3.out" },
          })
          .to(content, { y: 0, opacity: 1, duration: contentDuration }, 0)
          .to(tabs, { y: 0, opacity: 1, duration: tabDuration, stagger }, tabsAt);
      };
      const mm = gsap.matchMedia();
      mm.add("(min-width: 992px)", () => reveal(40, "top 78%", 0.9, 0.8, 0.12, 0.16));
      mm.add("(max-width: 991px)", () => reveal(28, "top 82%", 0.8, 0.7, 0.1, 0.12));
    }, section);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} id="why-choose" className="h-choose_hexl">
      <div className="h-choose_hexl_grid">
        <div className="h-choose_hexl_content_area">
          <div ref={contentRef} className="h-choose_hexl_content">
            <p className="h-choose_eyebrow">{chooseHexl.heading.accent}</p>
            <h2>{chooseHexl.heading.base}</h2>
            <span className="h-choose_rule" aria-hidden="true" />
            <p className="h-choose_copy">{render420xText(chooseHexl.description)}</p>
          </div>
        </div>
        <div className="h-choose_hexl_tabs_area">
          <div ref={tabsRef} className="h-choose_Tab_hexl_content">
            {chooseHexl.tabs.map((tab, index) => (
              <div key={tab.title} className="h-choose_tabs">
                <span className="h-choose_index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="h-choose_tab_item">
                  <Image src={tab.logo} className="h-choose_tab_logo" alt="" width={24} height={24} />
                </div>
                <div className="h-choose_tab_content">
                  <h3>{tab.title}</h3>
                  <p>{tab.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="h-choose_hexl_video_area">
          <HexlVideo />
        </div>
      </div>
    </section>
  );
}
