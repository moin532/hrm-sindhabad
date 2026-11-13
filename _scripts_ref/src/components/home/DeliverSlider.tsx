"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { Swiper as SwiperInstance } from "swiper";
import { Swiper, SwiperSlide } from "swiper/react";
import { render420xText } from "@/components/BrandText";
import { homeContent } from "@/lib/content";

const { deliverSlider } = homeContent;

const DESKTOP_LEFT =
  "M0.207007 4.89512C-0.0689926 5.17112 -0.0689926 5.61712 0.207007 5.89312L4.91301 10.5991C5.19101 10.8581 5.62401 10.8501 5.89301 10.5811C6.16201 10.3131 6.16901 9.87912 5.91001 9.60112L1.70401 5.39412L5.91001 1.18712C6.16901 0.90912 6.16201 0.47512 5.89301 0.20712C5.62401 -0.0618799 5.19101 -0.0698801 4.91301 0.18912L0.207007 4.89512Z";
const DESKTOP_RIGHT =
  "M5.8926 4.89512C6.1686 5.17112 6.1686 5.61712 5.8926 5.89312L1.1866 10.5991C0.908602 10.8581 0.475602 10.8501 0.206602 10.5811C-0.0623981 10.3131 -0.0693974 9.87912 0.189603 9.60112L4.3956 5.39412L0.189603 1.18712C-0.0693974 0.90912 -0.0623981 0.47512 0.206602 0.20712C0.475602 -0.0618799 0.908602 -0.0698801 1.1866 0.18912L5.8926 4.89512Z";
const MOBILE_LEFT =
  "M.207 4.895a.704.704 0 0 0 0 .998l4.706 4.706a.704.704 0 0 0 1.013-.018.704.704 0 0 0-.016-1.012L1.704 5.394 5.91 1.187A.704.704 0 0 0 5.893.207.704.704 0 0 0 4.913.19L.207 4.895Z";
const MOBILE_RIGHT =
  "M5.893 4.895a.704.704 0 0 1 0 .998L1.187 10.6a.704.704 0 0 1-1.014-.018.704.704 0 0 1 .017-1.012L4.396 5.394.19 1.187A.704.704 0 0 1 .207.207.704.704 0 0 1 1.187.19l4.706 4.705Z";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="h-deliverStars" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} width="16" height="16" viewBox="0 0 16 16" aria-hidden>
          <path
            d="M8 1.4l1.9 3.85 4.25.62-3.08 3 0.73 4.23L8 11.1l-3.8 2 0.73-4.23-3.08-3 4.25-.62L8 1.4z"
            fill={i < rating ? "#d12017" : "#d8d8d8"}
          />
        </svg>
      ))}
    </div>
  );
}

export default function DeliverSlider() {
  const swiperRef = useRef<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section className="h-deliverSlider">
      <div className="wrapper">
        <div className="h-sectionHeader">
          <h2 className="h-deliverTitle">
            <span className="h-deliverTitleLine">
              <span>{deliverSlider.heading.accent}</span> {deliverSlider.heading.base}
            </span>
            {deliverSlider.subheading ? <span className="h-deliverSubheading">{deliverSlider.subheading}</span> : null}
          </h2>
        </div>
        <div className="h-sliderShell">
          <button type="button" className="h-navButton h-prevButton" aria-label="Previous testimonial" onClick={() => swiperRef.current?.slidePrev()}>
            <span aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="7" height="11" viewBox="0 0 7 11" fill="none">
                <path d={DESKTOP_LEFT} fill="#737475" />
              </svg>
            </span>
          </button>

          <Swiper
            slidesPerView={1}
            spaceBetween={0}
            loop
            className="slider"
            onSwiper={(swiper) => {
              swiperRef.current = swiper;
              setActiveIndex(swiper.realIndex);
            }}
            onSlideChange={(swiper) => setActiveIndex(swiper.realIndex)}
          >
            {deliverSlider.slides.map((slide) => (
              <SwiperSlide key={slide.name}>
                <article className="h-slideCard">
                  <div className="h-imagePanel">
                    <Image src={slide.image} alt={slide.alt} fill sizes="(max-width: 991px) 56px, 50vw" className="h-slideImage" style={{ objectFit: "cover" }} />
                    <div className="h-imagePanelBadge">
                      <span>{slide.company}</span>
                    </div>
                  </div>
                  <div className="h-contentPanel">
                    <div className="h-mobileAuthor">
                      <div className="h-avatar">
                        <Image src={slide.image} alt={slide.alt} fill sizes="56px" className="h-avatarImage" style={{ objectFit: "cover" }} />
                      </div>
                      <div className="h-mobileAuthorMeta">
                        <strong>{slide.name}</strong>
                        <span>
                          {slide.role} · {slide.company}
                        </span>
                      </div>
                    </div>
                    <Stars rating={slide.rating} />
                    <h3>{render420xText(slide.title)}</h3>
                    <p className="h-quoteText">{render420xText(slide.quote)}</p>
                    <div className="h-authorMeta">
                      <strong>{slide.name}</strong>
                      <span>
                        {slide.role} · {slide.company}
                      </span>
                    </div>
                  </div>
                </article>
              </SwiperSlide>
            ))}
          </Swiper>

          <button type="button" className="h-navButton h-nextButton" aria-label="Next testimonial" onClick={() => swiperRef.current?.slideNext()}>
            <span aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="7" height="11" viewBox="0 0 7 11" fill="none">
                <path d={DESKTOP_RIGHT} fill="#737475" />
              </svg>
            </span>
          </button>

          <div className="h-deliverControls">
            <button type="button" className="h-deliverMobileNav h-deliverMobileNavPrev" aria-label="Previous testimonial" onClick={() => swiperRef.current?.slidePrev()}>
              <svg width="8" height="12" viewBox="0 0 7 11" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                <path d={MOBILE_LEFT} fill="currentColor" />
              </svg>
            </button>
            <div className="h-deliverProgressDots" role="tablist" aria-label="Testimonial slides">
              {deliverSlider.slides.map((slide, i) => (
                <button
                  key={slide.name}
                  type="button"
                  role="tab"
                  aria-selected={activeIndex === i}
                  aria-label={`Go to testimonial ${i + 1}`}
                  className={`h-deliverProgressBox ${i <= activeIndex ? "h-deliverProgressBoxFilled" : ""}`}
                  onClick={() => swiperRef.current?.slideToLoop(i)}
                />
              ))}
            </div>
            <button type="button" className="h-deliverMobileNav h-deliverMobileNavNext" aria-label="Next testimonial" onClick={() => swiperRef.current?.slideNext()}>
              <svg width="8" height="12" viewBox="0 0 7 11" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                <path d={MOBILE_RIGHT} fill="currentColor" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
