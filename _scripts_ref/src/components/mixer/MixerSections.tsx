import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { mixerContent } from "@/lib/mixerContent";

const { banner, keyNumbers, jobMarquee, everywhere } = mixerContent;

export function MixerBanner() {
  const style = {
    "--banner-bg-desktop": `url('${banner.backgroundImage}')`,
    "--banner-bg-mobile": `url('${banner.mobileBackgroundImage}')`,
  } as CSSProperties;

  return (
    <section className="h-banner_main h-banner_main_pdp h-banner_main_mixer" style={style}>
      <div className="h-bannerWrapper h-bannerWrapper_pdp wrapper">
        <div className="h-banner_content h-banner_content_pdp">
          <div className="h-pdp_hero">
            <h1 className="h-pdp_title h-pdp_title_hidden">Concrete Mixer</h1>
            <div className="h-btns">
              <Link href={banner.cta.href} className="h-view_details">
                {banner.cta.label}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function MixerKeyNumbers() {
  return (
    <section className="bl-key_numbers" aria-labelledby="mixer-key-numbers-heading">
      <div className="bl-key_numbers_wrapper wrapper">
        <header className="bl-key_numbers_header">
          <p className="bl-key_numbers_eyebrow">{keyNumbers.heading.accent}</p>
          <h2 id="mixer-key-numbers-heading" className="bl-key_numbers_title">
            {keyNumbers.heading.base}
          </h2>
          <span className="bl-key_numbers_rule" aria-hidden="true" />
        </header>
        <ul className="bl-key_numbers_grid">
          {keyNumbers.items.map((item, index) => (
            <li
              key={item.category}
              className={`bl-key_numbers_card ${item.fullWidth ? "bl-key_numbers_card_full" : ""}`}
              style={{ order: index }}
              data-order={index}
            >
              <div className="bl-key_numbers_card_top">
                <span className="bl-key_numbers_index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="bl-key_numbers_category">{item.category}</span>
              </div>
              <p className="bl-key_numbers_value">
                <span className="bl-key_numbers_figure">{item.value}</span>
                {item.unit ? <span className="bl-key_numbers_unit">{item.unit}</span> : null}
              </p>
              <p className="bl-key_numbers_name">{item.name}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function MarqueeGroup({ hidden }: { hidden?: boolean }) {
  return (
    <div className="bl-job_marquee_group" aria-hidden={hidden || undefined}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="bl-job_marquee_item">
          <Image src={jobMarquee.icon} alt="" width={40} height={28} className="bl-job_marquee_icon" aria-hidden />
          <span className="bl-job_marquee_text">{jobMarquee.text}</span>
        </span>
      ))}
    </div>
  );
}

export function MixerJobMarquee() {
  return (
    <section className="bl-job_marquee" aria-label={jobMarquee.text}>
      <div className="bl-job_marquee_viewport">
        <div className="bl-job_marquee_track">
          <MarqueeGroup />
          <MarqueeGroup hidden />
        </div>
      </div>
    </section>
  );
}

export function MixerEverywhere() {
  return (
    <section className="bl-everywhere" aria-labelledby="mixer-everywhere-heading">
      <div className="bl-everywhere_header">
        <p className="bl-section_eyebrow">{everywhere.heading.accent}</p>
        <h2 id="mixer-everywhere-heading" className="bl-everywhere_heading">
          {everywhere.heading.base}
        </h2>
        <span className="bl-section_rule" aria-hidden="true" />
      </div>
      <div className="bl-everywhere_stack">
        {everywhere.sections.map((section, index) => (
          <article
            key={section.id}
            className={`bl-everywhere_panel ${section.theme === "dark" ? "bl-everywhere_panel_dark" : "bl-everywhere_panel_light"}`}
            style={{ zIndex: index + 1 }}
            aria-label={section.title}
          >
            <div className={`bl-everywhere_panel_inner wrapper ${section.layout === "reverse" ? "bl-everywhere_panel_reverse" : ""}`}>
              <div className="bl-everywhere_panel_body">
                <div className="bl-everywhere_copy">
                  <h3 className="bl-everywhere_title">{section.title}</h3>
                  <p className="bl-everywhere_text">{section.description}</p>
                </div>
                <div className="bl-everywhere_media">
                  <div className="bl-everywhere_image_wrap">
                    <Image
                      src={section.image}
                      alt={section.imageAlt}
                      fill
                      sizes="(max-width: 991px) 100vw, 50vw"
                      className="bl-everywhere_image"
                      priority={index === 0}
                    />
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
