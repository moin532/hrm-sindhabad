"use client";

import { useState } from "react";
import { render420xText } from "@/components/BrandText";
import { backhoeContent } from "@/lib/backhoeContent";

type FaqContent = typeof backhoeContent.faq;

type PdpFaqProps = {
  content?: FaqContent;
};

function PlusIcon() {
  return (
    <svg viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path d="M11 4.5v13M4.5 11h13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path d="M4.5 11h13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export default function PdpFaq({ content = backhoeContent.faq }: PdpFaqProps) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="blf-pdp_faq" aria-labelledby="pdp-faq-heading">
      <div className="blf-pdp_faq_wrapper wrapper">
        <header className="blf-pdp_faq_header">
          <p className="bl-section_eyebrow">{content.heading.accent}</p>
          <h2 id="pdp-faq-heading" className="blf-pdp_faq_heading">
            {content.heading.base}
          </h2>
          <span className="bl-section_rule" aria-hidden="true" />
        </header>
        <ul className="blf-pdp_faq_list">
          {content.items.map((item, index) => {
            const open = openIndex === index;
            const panelId = `pdp-faq-panel-${item.id}`;
            const triggerId = `pdp-faq-trigger-${item.id}`;
            return (
              <li key={item.id} className={`blf-pdp_faq_item ${open ? "blf-pdp_faq_item_open" : ""}`}>
                <h3 className="blf-pdp_faq_question_heading">
                  <button
                    type="button"
                    id={triggerId}
                    className="blf-pdp_faq_trigger"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex((current) => (current === index ? -1 : index))}
                  >
                    <span className="blf-pdp_faq_question">{render420xText(item.question)}</span>
                    <span className="blf-pdp_faq_icon" aria-hidden="true">
                      <span className={`blf-pdp_faq_icon_symbol ${!open ? "blf-pdp_faq_icon_symbol_active" : ""}`}>
                        <PlusIcon />
                      </span>
                      <span className={`blf-pdp_faq_icon_symbol ${open ? "blf-pdp_faq_icon_symbol_active" : ""}`}>
                        <MinusIcon />
                      </span>
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  className={`blf-pdp_faq_panel ${open ? "blf-pdp_faq_panel_open" : ""}`}
                  role="region"
                  aria-labelledby={triggerId}
                  aria-hidden={!open}
                >
                  <div className="blf-pdp_faq_panel_inner">
                    <p className="blf-pdp_faq_answer">{render420xText(item.answer)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
