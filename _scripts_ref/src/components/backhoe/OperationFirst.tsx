"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { EffectFade } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css/effect-fade";
import { backhoeContent } from "@/lib/backhoeContent";

type OperationContent = typeof backhoeContent.operationFirst;

type OperationFirstProps = {
  content?: OperationContent;
};

const iconStroke = { stroke: "#E21B1B", strokeWidth: "1.66667", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const FEATURE_ICONS: Record<string, ReactNode> = {
  "command-display": (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path
        d="M3.33464 2.5H16.668C17.5884 2.5 18.3346 3.24619 18.3346 4.16667V12.5C18.3346 13.4205 17.5884 14.1667 16.668 14.1667H3.33464C2.41416 14.1667 1.66797 13.4205 1.66797 12.5V4.16667C1.66797 3.24619 2.41416 2.5 3.33464 2.5V2.5"
        {...iconStroke}
      />
      <path d="M6.66797 17.5001H13.3346M10.0013 14.1667V17.5001" {...iconStroke} />
    </svg>
  ),
  visibility: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path
        d="M2.5 5.83333V4.16667C2.5 3.24619 3.24619 2.5 4.16667 2.5H5.83333M14.1667 2.5H15.8333C16.7538 2.5 17.5 3.24619 17.5 4.16667V5.83333M17.5 14.1667V15.8333C17.5 16.7538 16.7538 17.5 15.8333 17.5H14.1667M5.83333 17.5H4.16667C3.24619 17.5 2.5 16.7538 2.5 15.8333V14.1667"
        {...iconStroke}
      />
      <path
        d="M9.16797 10.0001C9.16797 10.46 9.54137 10.8334 10.0013 10.8334C10.4612 10.8334 10.8346 10.46 10.8346 10.0001C10.8346 9.54015 10.4612 9.16675 10.0013 9.16675C9.54137 9.16675 9.16797 9.54015 9.16797 10.0001V10.0001"
        {...iconStroke}
      />
      <path
        d="M15.788 10.2749C15.8502 10.0968 15.8502 9.90291 15.788 9.72486C14.8283 7.37336 12.5411 5.83643 10.0013 5.83643C7.46154 5.83643 5.17431 7.37336 4.21465 9.72486C4.15241 9.90291 4.15241 10.0968 4.21465 10.2749C5.17431 12.6264 7.46154 14.1633 10.0013 14.1633C12.5411 14.1633 14.8283 12.6264 15.788 10.2749"
        {...iconStroke}
      />
    </svg>
  ),
  controls: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path
        d="M8.33333 4.16667H2.5M10 15.8333H2.5M11.6667 2.5V5.83333M13.3333 14.1667V17.5M17.5 10H10M17.5 15.8333H13.3333M17.5 4.16667H11.6667M6.66667 8.33333V11.6667M6.66667 10H2.5"
        {...iconStroke}
      />
    </svg>
  ),
};

function ChevronIcon() {
  return (
    <svg width="7" height="11" viewBox="0 0 7 11" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path
        d="M5.8926 4.89512C6.1686 5.17112 6.1686 5.61712 5.8926 5.89312L1.1866 10.5991C0.908602 10.8581 0.475602 10.8501 0.206602 10.5811C-0.0623981 10.3131 -0.0693974 9.87912 0.189603 9.60112L4.3956 5.39412L0.189603 1.18712C-0.0693974 0.90912 -0.0623981 0.47512 0.206602 0.20712C0.475602 -0.0618799 0.908602 -0.0698801 1.1866 0.18912L5.8926 4.89512Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function OperationFirst({ content = backhoeContent.operationFirst }: OperationFirstProps) {
  const swiperRef = useRef<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section className="bl-operation_first" aria-labelledby="operation-first-heading">
      <div className="bl-operation_first_wrapper wrapper">
        <div className="bl-operation_first_grid">
          <div className="bl-operation_first_copy">
            <p className="bl-section_eyebrow">{content.heading.accent}</p>
            <h2 id="operation-first-heading" className="bl-operation_first_heading">
              <span className="bl-operation_first_heading_base">{content.heading.base}</span>
            </h2>
            <span className="bl-section_rule bl-section_rule_left" aria-hidden="true" />
            <p className="bl-operation_first_intro">{content.intro}</p>
            <ul className="bl-operation_first_features">
              {content.features.map((feature, index) => (
                <li key={feature.id} className="bl-operation_first_feature">
                  <span className="bl-operation_first_feature_index" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="bl-operation_first_feature_icon" aria-hidden="true">
                    {FEATURE_ICONS[feature.id]}
                  </span>
                  <div className="bl-operation_first_feature_body">
                    <h3 className="bl-operation_first_feature_title">{feature.title}</h3>
                    <p className="bl-operation_first_feature_text">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="bl-operation_first_media">
            <div className="bl-operation_first_slider_shell">
              <Swiper
                modules={[EffectFade]}
                effect="fade"
                fadeEffect={{ crossFade: true }}
                slidesPerView={1}
                loop
                speed={550}
                className="bl-operation_first_swiper"
                onSwiper={(swiper) => {
                  swiperRef.current = swiper;
                }}
                onSlideChange={(swiper) => setActiveIndex(swiper.realIndex)}
              >
                {content.slides.map((slide) => (
                  <SwiperSlide key={slide.id} className="bl-operation_first_slide">
                    <div className="bl-operation_first_image_wrap">
                      <Image src={slide.src} alt={slide.alt} fill sizes="(max-width: 991px) 100vw, 50vw" className="bl-operation_first_image" />
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>
              <div className="bl-operation_first_controls">
                <button
                  type="button"
                  className="bl-operation_first_nav bl-operation_first_nav_prev"
                  aria-label="Previous cab image"
                  onClick={() => swiperRef.current?.slidePrev()}
                >
                  <ChevronIcon />
                </button>
                <div className="bl-operation_first_pagination" role="tablist" aria-label="Cab image slides">
                  {content.slides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={activeIndex === index}
                      aria-label={`Go to slide ${index + 1}`}
                      className={`bl-operation_first_dot ${activeIndex === index ? "bl-operation_first_dot_active" : ""}`}
                      onClick={() => swiperRef.current?.slideToLoop(index)}
                    />
                  ))}
                </div>
                <button type="button" className="bl-operation_first_nav" aria-label="Next cab image" onClick={() => swiperRef.current?.slideNext()}>
                  <ChevronIcon />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
