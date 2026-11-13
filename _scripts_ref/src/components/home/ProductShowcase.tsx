"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Swiper as SwiperInstance } from "swiper";
import { Autoplay, EffectCreative } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import { render420xText } from "@/components/BrandText";

export type ShowcaseSlide = { id: string; image: string; alt: string };

export type ShowcaseContent = {
  eyebrow: string;
  heading: { base: string; accent: string };
  description: string;
  descriptionHighlight: string;
  cta: { label: string; href: string };
  slides: ShowcaseSlide[];
};

type ProductShowcaseProps = {
  content: ShowcaseContent;
  prevLabel?: string;
  nextLabel?: string;
  progressLabel?: string;
};

const autoplay = { delay: 3500, disableOnInteraction: false, pauseOnMouseEnter: true };
const prevEffect = { translate: ["30%", "2.5%", -60] as (string | number)[], rotate: [0, 5, 0], scale: 0.86, opacity: 1 };

function ArrowLeft() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="7" height="11" viewBox="0 0 7 11" fill="none" aria-hidden="true">
      <path
        d="M0.207007 4.89512C-0.0689926 5.17112 -0.0689926 5.61712 0.207007 5.89312L4.91301 10.5991C5.19101 10.8581 5.62401 10.8501 5.89301 10.5811C6.16201 10.3131 6.16901 9.87912 5.91001 9.60112L1.70401 5.39412L5.91001 1.18712C6.16901 0.90912 6.16201 0.47512 5.89301 0.20712C5.62401 -0.0618799 5.19101 -0.0698801 4.91301 0.18912L0.207007 4.89512Z"
        fill="black"
      />
    </svg>
  );
}

function ArrowRight() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="7" height="11" viewBox="0 0 7 11" fill="none" aria-hidden="true">
      <path
        d="M5.8926 4.89512C6.1686 5.17112 6.1686 5.61712 5.8926 5.89312L1.1866 10.5991C0.908602 10.8581 0.475602 10.8501 0.206602 10.5811C-0.0623981 10.3131 -0.0693974 9.87912 0.189603 9.60112L4.3956 5.39412L0.189603 1.18712C-0.0693974 0.90912 -0.0623981 0.47512 0.206602 0.20712C0.475602 -0.0618799 0.908602 -0.0698801 1.1866 0.18912L5.8926 4.89512Z"
        fill="black"
      />
    </svg>
  );
}

function hideFarSlides(swiper: SwiperInstance) {
  const animating = swiper.animating;
  swiper.slides.forEach((slide) => {
    const progress = (slide as HTMLElement & { progress: number }).progress;
    if ((progress < -0.001 && !animating) || progress > 2.001) {
      slide.style.opacity = "0";
      slide.style.pointerEvents = "none";
      slide.style.zIndex = "0";
    } else {
      slide.style.removeProperty("opacity");
      slide.style.removeProperty("pointer-events");
      slide.style.removeProperty("z-index");
    }
  });
}

function subscribeResize(callback: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const onResize = () => {
    clearTimeout(timer);
    timer = setTimeout(callback, 120);
  };
  window.addEventListener("resize", onResize);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("resize", onResize);
  };
}

const getIsDesktop = () => window.innerWidth > 991;
const getServerIsDesktop = () => true;

export default function ProductShowcase({
  content,
  prevLabel = "Previous slide",
  nextLabel = "Next slide",
  progressLabel = "Slide progress",
}: ProductShowcaseProps) {
  const slides = content.slides;
  const slideCount = slides.length;
  const loopedSlides = [...slides, ...slides, ...slides];
  const swiperRef = useRef<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isDesktop = useSyncExternalStore(subscribeResize, getIsDesktop, getServerIsDesktop);

  useEffect(() => subscribeResize(() => swiperRef.current?.update()), []);

  const onSlideChange = (swiper: SwiperInstance) => {
    setActiveIndex(swiper.params.loop ? swiper.realIndex : ((swiper.activeIndex % slideCount) + slideCount) % slideCount);
  };

  const recenterLoop = (swiper: SwiperInstance) => {
    const index = swiper.activeIndex;
    if (index < slideCount) swiper.slideTo(index + slideCount, 0, false);
    else if (index >= 2 * slideCount) swiper.slideTo(index - slideCount, 0, false);
  };

  return (
    <section className="h-terrains">
      <div className="wrapper h-terrainsWrapper">
        <div className="h-copy">
          <p className="h-terrainsEyebrow">{content.eyebrow}</p>
          <h2 className="h-heading">
            {content.heading.base}
            <span className="h-terrainsAccent">{content.heading.accent}</span>
          </h2>
          <span className="h-terrainsRule" aria-hidden="true" />
          <p className="h-description">
            {render420xText(content.description)}
            <strong> {render420xText(content.descriptionHighlight)}</strong>
          </p>
          <Link href={content.cta.href} className="h-cta">
            {render420xText(content.cta.label)}
          </Link>
        </div>

        <div className={`h-carousel ${isDesktop ? "h-carouselCreative" : "h-carouselSimple"}`}>
          {isDesktop ? (
            <Swiper
              key={`creative-${content.heading.accent}`}
              modules={[Autoplay, EffectCreative]}
              autoplay={autoplay}
              effect="creative"
              allowTouchMove={false}
              watchSlidesProgress
              observer
              observeParents
              speed={750}
              slidesPerView={1}
              initialSlide={slideCount}
              creativeEffect={{
                limitProgress: 2,
                perspective: true,
                prev: prevEffect,
                next: { translate: ["-100%", 0, 0], opacity: 0, scale: 1 },
              }}
              onSwiper={(swiper) => {
                swiperRef.current = swiper;
                const sync = () => hideFarSlides(swiper);
                swiper.on("setTranslate", sync);
                swiper.on("slideChangeTransitionStart", sync);
                swiper.on("slideChangeTransitionEnd", sync);
                sync();
              }}
              onSlideChange={onSlideChange}
              onSlideChangeTransitionEnd={recenterLoop}
              className="h-terrainsStage"
            >
              {loopedSlides.map((slide, i) => (
                <SwiperSlide key={`${slide.id}-${i}`} className="h-card">
                  <div className="h-cardImage">
                    <Image src={slide.image} alt={slide.alt} fill sizes="(max-width: 991px) 92vw, 38vw" />
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          ) : (
            <Swiper
              key={`simple-${content.heading.accent}`}
              modules={[Autoplay]}
              autoplay={autoplay}
              allowTouchMove={false}
              loop
              observer
              observeParents
              speed={450}
              slidesPerView={1.1}
              spaceBetween={12}
              breakpoints={{ 768: { slidesPerView: 1.14, spaceBetween: 16 } }}
              onSwiper={(swiper) => {
                swiperRef.current = swiper;
              }}
              onSlideChange={onSlideChange}
              className="h-terrainsStage h-terrainsStageSimple"
            >
              {slides.map((slide) => (
                <SwiperSlide key={slide.id} className="h-card">
                  <div className="h-cardImage">
                    <Image src={slide.image} alt={slide.alt} fill sizes="(max-width: 767px) 92vw, (max-width: 991px) 480px, 92vw" />
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          )}

          <div className="h-controls">
            <div className="h-navGroup">
              <button type="button" className="h-navBtn h-prevBtn" onClick={() => swiperRef.current?.slidePrev()} aria-label={prevLabel}>
                <ArrowLeft />
              </button>
              <button type="button" className="h-navBtn h-nextBtn" onClick={() => swiperRef.current?.slideNext()} aria-label={nextLabel}>
                <ArrowRight />
              </button>
            </div>
            <div
              className="h-progressTrack"
              role="progressbar"
              aria-label={progressLabel}
              aria-valuemin={1}
              aria-valuemax={slideCount}
              aria-valuenow={activeIndex + 1}
            >
              <div className="h-progressFill" style={{ width: `${((activeIndex + 1) / slideCount) * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
