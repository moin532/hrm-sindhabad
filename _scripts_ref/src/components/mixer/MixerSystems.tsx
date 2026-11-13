import type { ReactNode } from "react";
import { mixerContent } from "@/lib/mixerContent";

const { systems } = mixerContent;

const stroke = {
  stroke: "currentColor",
  strokeWidth: "1.5",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

const SYSTEM_ICONS: Record<string, ReactNode> = {
  drum: (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
      <ellipse cx="20" cy="12" rx="12" ry="5" {...stroke} />
      <path d="M8 12v16c0 2.8 5.4 5 12 5s12-2.2 12-5V12" {...stroke} />
      <path d="M8 20c0 2.8 5.4 5 12 5s12-2.2 12-5" {...stroke} />
      <path d="M20 7v3" {...stroke} />
    </svg>
  ),
  discharge: (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
      <path d="M10 8h12l6 10H16L10 8z" {...stroke} />
      <path d="M16 18l-4 12h8l4-12" {...stroke} />
      <path d="M18 30c0 2 1.3 3.5 2 3.5s2-1.5 2-3.5" {...stroke} />
      <path d="M22 22h6" {...stroke} />
    </svg>
  ),
  mobility: (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
      <circle cx="12" cy="28" r="4" {...stroke} />
      <circle cx="28" cy="28" r="4" {...stroke} />
      <path d="M6 28h2m8 0h8m8 0h2" {...stroke} />
      <path d="M8 28V16l6-6h12l6 8v10" {...stroke} />
      <path d="M14 10v8h10" {...stroke} />
    </svg>
  ),
  uptime: (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="12" {...stroke} />
      <path d="M20 12v8l5 3" {...stroke} />
      <path d="M28.5 11.5l2-2M9.5 30.5l-2 2" {...stroke} />
      <path d="M30 20h3M7 20H4" {...stroke} />
    </svg>
  ),
};

export default function MixerSystems() {
  return (
    <section className="mx-systems" aria-labelledby="mixer-systems-heading">
      <div className="mx-systems_wrapper wrapper">
        <header className="mx-systems_header">
          <p className="bl-section_eyebrow">{systems.heading.accent}</p>
          <h2 id="mixer-systems-heading" className="mx-systems_title">
            {systems.heading.base}
          </h2>
          <span className="bl-section_rule" aria-hidden="true" />
          <p className="mx-systems_subheading">{systems.subheading}</p>
        </header>
        <ul className="mx-systems_grid">
          {systems.items.map((item) => (
            <li key={item.id} className="mx-systems_card">
              <div className="mx-systems_media" aria-hidden="true">
                <span className="mx-systems_icon">{SYSTEM_ICONS[item.id]}</span>
              </div>
              <div className="mx-systems_body">
                <div className="mx-systems_card_top">
                  <span className="mx-systems_index" aria-hidden="true">
                    {item.index}
                  </span>
                </div>
                <h3 className="mx-systems_card_title">{item.title}</h3>
                <p className="mx-systems_card_text">{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
