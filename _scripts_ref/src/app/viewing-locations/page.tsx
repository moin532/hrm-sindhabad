import type { Metadata } from "next";
import Link from "next/link";
import { contactOffice } from "@/lib/content";

export const metadata: Metadata = {
  title: "Viewing Locations | Dannii",
  description: "Find where you can view Dannii equipment in person.",
  alternates: { canonical: "/viewing-locations" },
};

export default function ViewingLocationsPage() {
  return (
    <section className="lux-page_shell" aria-labelledby="viewing-heading">
      <div className="lux-page_shell_inner">
        <p className="lux-eyebrow">Experience</p>
        <h1 id="viewing-heading" className="lux-display lux-display_xl">
          Viewing Locations
        </h1>
        <p className="lux-body" style={{ marginTop: 24 }}>
          Visit an approved Dannii location to experience our equipment. The following office details are from our
          verified company information.
        </p>

        <ul className="lux-dir_list">
          <li className="lux-dir_item">
            <div>
              <h3>{contactOffice.region}</h3>
              <p>{contactOffice.legalName}</p>
            </div>
            <div>
              <p>{contactOffice.address}</p>
              <p style={{ marginTop: 8 }}>
                <a href={`mailto:${contactOffice.emails[0].address}`}>{contactOffice.emails[0].address}</a>
              </p>
            </div>
            <div>
              <a href={contactOffice.mapHref} target="_blank" rel="noopener noreferrer">
                Directions
              </a>
            </div>
          </li>
        </ul>

        <div className="lux-map">
          <iframe title="Dannii North America Office map" src={contactOffice.mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </div>

        <Link href="/contact" className="lux-cta">
          Enquire about a viewing
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="14" height="14">
            <path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </section>
  );
}
