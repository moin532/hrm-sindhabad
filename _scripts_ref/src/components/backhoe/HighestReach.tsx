"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { render420xText } from "@/components/BrandText";
import { backhoeContent } from "@/lib/backhoeContent";

const content = backhoeContent.highestReach;

function headerBottom() {
  const header = document.querySelector("header");
  return header ? header.getBoundingClientRect().bottom + 16 : 88;
}

const refreshScrollTrigger = () => ScrollTrigger.refresh();

export default function HighestReach() {
  const sectionRef = useRef<HTMLElement>(null);
  const beforeRef = useRef<HTMLSpanElement>(null);
  const afterRef = useRef<HTMLSpanElement>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const section = sectionRef.current;
    const before = beforeRef.current;
    const after = afterRef.current;
    const anchor = anchorRef.current;
    const wrap = wrapRef.current;
    if (!section || !before || !after || !anchor || !wrap) return;

    const fades = [before, after];
    let start: { width: number; height: number; centerX: number; centerY: number } | null = null;
    let isReset = true;
    const showCopy = () => gsap.set(fades, { opacity: 1 });

    const restore = (force?: boolean) => {
      if (isReset && !force) return;
      isReset = true;
      start = null;
      if (gsap.getProperty(wrap, "position") === "fixed") {
        const rect = anchor.getBoundingClientRect();
        gsap.set(wrap, {
          position: "fixed",
          zIndex: 90,
          opacity: 1,
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          borderRadius: 20,
          margin: 0,
          scale: 1,
          x: 0,
          y: 0,
        });
      }
      gsap.set(wrap, { clearProps: "position,top,left,width,height,zIndex,borderRadius,scale,x,y,transform,margin,opacity" });
      showCopy();
    };

    const activate = () => {
      isReset = false;
      start = null;
      showCopy();
    };

    const expand = (progress: number) => {
      if (progress <= 0) return restore(true);
      isReset = false;
      if (!start) {
        const rect = anchor.getBoundingClientRect();
        start = { width: rect.width, height: rect.height, centerX: rect.left + rect.width / 2, centerY: rect.top + rect.height / 2 };
      }
      const viewportWidth = document.documentElement.clientWidth;
      const targetHeight = 0.42 * viewportWidth;
      const target = {
        width: viewportWidth,
        height: targetHeight,
        centerX: viewportWidth / 2,
        centerY: Math.max(headerBottom() + targetHeight / 2, window.innerHeight / 2),
      };
      const lerp = gsap.utils.interpolate;
      let width = lerp(start.width, target.width, progress);
      const height = lerp(start.height, target.height, progress);
      const centerX = lerp(start.centerX, target.centerX, progress);
      let centerY = lerp(start.centerY, target.centerY, progress);
      if (progress > 0.04) centerY = Math.max(centerY, headerBottom() + height / 2);
      width = Math.min(width, viewportWidth);
      gsap.set(wrap, {
        position: "fixed",
        zIndex: 90,
        opacity: 1,
        width,
        height,
        left: Math.max(0, Math.min(centerX - width / 2, viewportWidth - width)),
        top: centerY - height / 2,
        borderRadius: lerp(20, 0, progress),
        margin: 0,
        scale: 1,
        x: 0,
        y: 0,
      });
    };

    const fadeCopy = (progress: number) => {
      if (progress <= 0) return showCopy();
      gsap.set(fades, { opacity: gsap.utils.interpolate(1, 0.14, Math.min(progress / 0.75, 1)) });
    };

    const mm = gsap.matchMedia();
    mm.add("(max-width: 991px)", () => {
      restore(true);
      section.classList.add("bl-highest_reach_mobile");
      return () => {
        section.classList.remove("bl-highest_reach_mobile");
        restore(true);
      };
    });
    mm.add("(min-width: 992px)", () => {
      const root = document.documentElement;
      const previousOverflowX = root.style.overflowX;
      root.style.overflowX = "hidden";
      restore(true);
      const progress = { value: 0 };
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=280%",
          scrub: 0.35,
          pin: section,
          anticipatePin: 0,
          invalidateOnRefresh: true,
          fastScrollEnd: true,
          onEnter: activate,
          onEnterBack: activate,
          onLeave: () => restore(true),
          onLeaveBack: () => restore(true),
          onUpdate: (self) => {
            if (self.direction === -1 && self.progress <= 0.04) restore(true);
          },
          onRefresh: () => {
            if (progress.value <= 0) restore(true);
            else {
              activate();
              expand(progress.value);
            }
          },
        },
      });
      tl.to(progress, {
        value: 1,
        ease: "none",
        duration: 1,
        onUpdate: () => {
          fadeCopy(progress.value);
          expand(progress.value);
        },
      });
      window.addEventListener("resize", refreshScrollTrigger);
      return () => {
        window.removeEventListener("resize", refreshScrollTrigger);
        tl.scrollTrigger?.kill();
        tl.kill();
        restore(true);
        root.style.overflowX = previousOverflowX;
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <section className="bl-highest_reach" ref={sectionRef} aria-label="Highest reach">
      <div className="bl-highest_reach_stage">
        <div className="bl-highest_reach_text">
          <p>
            <span ref={beforeRef} className="bl-highest_reach_copy_fade">
              {content.beforeImage}
              <span className="bl-highest_reach_accent">{render420xText(content.modelAccent, "bl-highest_reach_model_x")}</span>
              {content.betweenImage}
            </span>
            <span className="bl-highest_reach_anchor" ref={anchorRef}>
              <span className="bl-highest_reach_image_wrap" ref={wrapRef}>
                <Image src={content.image.src} alt={content.image.alt} fill sizes="100vw" className="bl-highest_reach_image" draggable={false} />
              </span>
            </span>
            <span ref={afterRef} className="bl-highest_reach_copy_fade">
              {content.afterImagePrefix}
              <span className="bl-highest_reach_accent">{render420xText(content.afterImageAccent, "bl-highest_reach_model_x")}</span>
              {content.afterImageSuffix}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
