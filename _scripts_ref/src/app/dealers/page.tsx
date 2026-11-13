import type { Metadata } from "next";
import Link from "next/link";
import { contactOffice } from "@/lib/content";

export const metadata: Metadata = {
  title: "Dealers | Dannii",
  description: "Connect with Dannii for authorised dealer and distributor enquiries.",
  alternates: { canonical: "/dealers" },
};

export default function DealersPage() {
  return (
    <section className="lux-page_shell" aria-labelledby="dealers-heading">
      <div className="lux-page_shell_inner">
        <p className="lux-eyebrow">Network</p>
        <h1 id="dealers-heading" className="lux-display lux-display_xl">
          Dealers
        </h1>
        <p className="lux-body" style={{ marginTop: 24 }}>
          Dannii works with authorised partners to support equipment, parts, and local service. A public dealer directory
          is not published in the current project data. For dealer or distributor enquiries, contact our team directly.
        </p>

        <ul className="lux-dir_list">
          <li className="lux-dir_item">
            <div>
              <h3>{contactOffice.legalName}</h3>
              <p>{contactOffice.region}</p>
            </div>
            <div>
              <p>{contactOffice.address}</p>
              <p style={{ marginTop: 8 }}>
                <a href={`mailto:${contactOffice.emails[0].address}`}>{contactOffice.emails[0].address}</a>
              </p>
            </div>
            <div>
              <Link href="/contact?tab=distributor">Become a Distributor</Link>
            </div>
          </li>
        </ul>

        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", marginTop: 8 }}>
          <Link href="/contact?tab=distributor" className="lux-cta">
            Become a Distributor
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="14" height="14">
              <path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <Link href="/contact" className="lux-cta">
            Contact
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="14" height="14">
              <path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}
