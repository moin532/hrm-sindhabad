import type { Metadata } from "next";
import Image from "next/image";
import ContactForms from "@/components/contact/ContactForms";
import { contactOffice } from "@/lib/content";

export const metadata: Metadata = {
  title: "Contact | Dannii",
  description: "Get in touch with the Dannii team. Send your questions and our team will get back to you.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <section className="lux-hero" style={{ minHeight: "64svh" }} aria-labelledby="contact-heading">
        <div className="lux-hero_media">
          <Image src="/images/contact-hero.jpg" alt="" fill priority sizes="100vw" />
        </div>
        <div className="lux-hero_veil" aria-hidden="true" />
        <div className="lux-hero_content">
          <p className="lux-eyebrow">Enquiry</p>
          <h1 id="contact-heading" className="lux-display lux-display_xl">
            Contact
          </h1>
          <p className="lux-body" style={{ color: "rgba(245,243,239,0.78)", marginTop: 16 }}>
            Share your requirements and our team will respond shortly.
          </p>
        </div>
      </section>

      <section className="lux-section" style={{ background: "var(--lux-black)" }}>
        <div className="lux-wrap lux-split" style={{ alignItems: "start", marginBottom: 72 }}>
          <div>
            <p className="lux-eyebrow">Details</p>
            <h2 className="lux-display lux-display_md">{contactOffice.region}</h2>
            <p className="lux-body" style={{ marginTop: 18 }}>
              {contactOffice.legalName}
              <br />
              {contactOffice.address}
            </p>
            <p className="lux-body" style={{ marginTop: 18 }}>
              <a href={`mailto:${contactOffice.emails[0].address}`} style={{ color: "var(--lux-warm)" }}>
                {contactOffice.emails[0].address}
              </a>
            </p>
          </div>
          <div className="lux-map" style={{ marginTop: 0, width: "100%" }}>
            <iframe title="Dannii office map" src={contactOffice.mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
        <div className="lux-wrap lux-contact_form_shell">
          <ContactForms />
        </div>
      </section>
    </>
  );
}
