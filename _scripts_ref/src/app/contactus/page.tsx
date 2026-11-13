import type { CSSProperties } from "react";
import type { Metadata } from "next";
import ContactForms from "@/components/contact/ContactForms";
import { contactOffice } from "@/lib/content";

export const metadata: Metadata = {
  title: "Contact Us | Dannii",
  description: "Get in touch with the Dannii team. Send us your questions and our team will get back to you.",
  alternates: { canonical: "/contactus" },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.danniimachine.com/" },
    { "@type": "ListItem", position: 2, name: "Contact Us", item: "https://www.danniimachine.com/contactus" },
  ],
};

const iconProps = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true } as const;

function PinIcon() {
  return (
    <svg {...iconProps}>
      <path
        d="M12 21s-6.5-5.2-6.5-10.5A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.5C18.5 15.8 12 21 12 21z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10.5" r="2.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 8l7.3 5.2a1.2 1.2 0 0 0 1.4 0L20 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9s-1.3 6.2-3.8 9c-2.5-2.8-3.8-5.8-3.8-9s1.3-6.2 3.8-9z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function ContactUsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <section
        className="c-contact_hero"
        style={{ "--contact-hero-bg": "url('/images/contact-hero.jpg')" } as CSSProperties}
        aria-labelledby="contact-hero-heading"
      >
        <div className="c-contact_hero_wrapper wrapper">
          <h1 id="contact-hero-heading" className="c-contact_hero_title">
            Contact Us
          </h1>
        </div>
      </section>
      <section className="c-contact_main">
        <div className="wrapper">
          <div className="c-contact_layout">
            <ContactForms />
            <aside className="c-inquiries_section" aria-labelledby="inquiries-heading">
              <div className="c-inquiries_panel">
                <span id="inquiries-heading" className="c-inquiries_region">
                  {contactOffice.region}
                </span>
                <p className="c-inquiries_company">{contactOffice.legalName}</p>
                <div className="c-inquiries_details">
                  <a className="c-inquiries_row" href={contactOffice.mapHref} target="_blank" rel="noopener noreferrer">
                    <span className="c-inquiries_icon">
                      <PinIcon />
                    </span>
                    <span className="c-inquiries_text">{contactOffice.address}</span>
                  </a>
                  {contactOffice.emails.map((email) => (
                    <div key={email.address} className="c-inquiries_row">
                      <span className="c-inquiries_icon">
                        <MailIcon />
                      </span>
                      <span className="c-inquiries_text_stack">
                        <span className="c-inquiries_email_label">{email.label}</span>
                        <span />
                        <a className="c-inquiries_link" href={`mailto:${email.address}`}>
                          {email.address}
                        </a>
                        <span />
                      </span>
                    </div>
                  ))}
                  <a className="c-inquiries_row" href={contactOffice.website.href} target="_blank" rel="noopener noreferrer">
                    <span className="c-inquiries_icon">
                      <GlobeIcon />
                    </span>
                    <span className="c-inquiries_text c-inquiries_link">{contactOffice.website.label}</span>
                  </a>
                </div>
                <a
                  className="c-inquiries_map"
                  href={contactOffice.mapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Dannii location in Google Maps"
                >
                  <iframe
                    className="c-inquiries_map_frame"
                    src={contactOffice.mapEmbed}
                    title="Dannii location map"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </a>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
