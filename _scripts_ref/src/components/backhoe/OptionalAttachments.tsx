"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import { render420xText } from "@/components/BrandText";
import { backhoeContent } from "@/lib/backhoeContent";

type AttachmentsContent = typeof backhoeContent.optionalAttachments;

type OptionalAttachmentsProps = {
  content?: AttachmentsContent;
};

const breakpoints = {
  0: { slidesPerView: 1.5, spaceBetween: 16 },
  564: { slidesPerView: 1.45, spaceBetween: 18 },
  768: { slidesPerView: 2.12, spaceBetween: 20 },
  992: { slidesPerView: 4.1, spaceBetween: 22 },
};

const chevronPath =
  "M5.8926 4.89512C6.1686 5.17112 6.1686 5.61712 5.8926 5.89312L1.1866 10.5991C0.908602 10.8581 0.475602 10.8501 0.206602 10.5811C-0.0623981 10.3131 -0.0693974 9.87912 0.189603 9.60112L4.3956 5.39412L0.189603 1.18712C-0.0693974 0.90912 -0.0623981 0.47512 0.206602 0.20712C0.475602 -0.0618799 0.908602 -0.0698801 1.1866 0.18912L5.8926 4.89512Z";

function PrevIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="7" height="11" viewBox="0 0 7 11" fill="none" aria-hidden>
      <path
        d="M0.207007 4.89512C-0.0689926 5.17112 -0.0689926 5.61712 0.207007 5.89312L4.91301 10.5991C5.19101 10.8581 5.62401 10.8501 5.89301 10.5811C6.16201 10.3131 6.16901 9.87912 5.91001 9.60112L1.70401 5.39412L5.91001 1.18712C6.16901 0.90912 6.16201 0.47512 5.89301 0.20712C5.62401 -0.0618799 5.19101 -0.0698801 4.91301 0.18912L0.207007 4.89512Z"
        fill="black"
      />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="7" height="11" viewBox="0 0 7 11" fill="none" aria-hidden>
      <path d={chevronPath} fill="black" />
    </svg>
  );
}

export default function OptionalAttachments({ content = backhoeContent.optionalAttachments }: OptionalAttachmentsProps) {
  const slides = [...content.items, ...content.items];
  const itemCount = content.items.length;
  const realIndexOf = (swiper?: SwiperInstance | null) => (swiper?.realIndex ?? 0) % itemCount;
  const swiperRef = useRef<SwiperInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!ready) return;
    const swiper = swiperRef.current;
    if (!swiper) return;
    const update = () => swiper.update();
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
    };
  }, [ready]);

  return (
    <section className="bl-optional_attachments" aria-labelledby="optional-attachments-heading">
      <div className="bl-optional_attachments_wrapper wrapper">
        <div className="bl-optional_attachments_container">
          <div className="bl-optional_attachments_info">
            <p className="bl-section_eyebrow bl-section_eyebrow_left">{content.heading.accent}</p>
            <h2 id="optional-attachments-heading" className="bl-optional_attachments_heading">
              {content.heading.base}
            </h2>
            <span className="bl-section_rule bl-section_rule_left" aria-hidden="true" />
            <p className="bl-optional_attachments_subheading">{render420xText(content.subheading)}</p>
          </div>
          <div className="bl-optional_attachments_slider">
            <Swiper
              slidesPerView={4.1}
              spaceBetween={22}
              slidesPerGroup={1}
              loop
              loopAdditionalSlides={2}
              speed={850}
              grabCursor
              observer
              observeParents
              breakpoints={breakpoints}
              className="bl-optional_attachments_swiper"
              onSwiper={(swiper) => {
                swiperRef.current = swiper;
                setActiveIndex(realIndexOf(swiper));
                setReady(true);
              }}
              onSlideChange={(swiper) => setActiveIndex(realIndexOf(swiper))}
            >
              {slides.map((item, index) => (
                <SwiperSlide key={`${item.id}-${index}`} className="bl-optional_attachments_slide">
                  <article className="bl-attachment_card">
                    <div className="bl-attachment_card_image_wrapper">
                      <div className="bl-attachment_card_image_inner">
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.alt}
                            fill
                            sizes="(max-width: 767px) 85vw, (max-width: 991px) 45vw, 28vw"
                            className="bl-attachment_card_image"
                          />
                        ) : (
                          <div className="bl-attachment_card_placeholder" aria-hidden="true">
                            Attach image here
                          </div>
                        )}
                      </div>
                    </div>
                    <h3 className="bl-attachment_card_title">{item.title}</h3>
                    <p className="bl-attachment_card_description">{item.description}</p>
                  </article>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
          <div className="bl-optional_attachments_nav">
            <div className="bl-optional_attachments_nav_group">
              <button
                type="button"
                className="bl-optional_attachments_nav_btn bl-optional_attachments_nav_btn_prev"
                aria-label="Previous attachment"
                onClick={() => swiperRef.current?.slidePrev()}
              >
                <PrevIcon />
              </button>
              <button type="button" className="bl-optional_attachments_nav_btn" aria-label="Next attachment" onClick={() => swiperRef.current?.slideNext()}>
                <NextIcon />
              </button>
            </div>
            <div
              className="bl-optional_attachments_progress_track"
              role="progressbar"
              aria-label="Attachment slide progress"
              aria-valuemin={1}
              aria-valuemax={itemCount}
              aria-valuenow={activeIndex + 1}
            >
              <div className="bl-optional_attachments_progress_fill" style={{ width: `${((activeIndex + 1) / itemCount) * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
