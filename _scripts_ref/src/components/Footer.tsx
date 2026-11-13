"use client";

import Image from "next/image";
import Link from "next/link";
import { contactOffice } from "@/lib/content";
import { primaryNav } from "@/lib/navigation";

const ENQUIRY_EMAIL = "enquiry@danniimachine.com";
const year = new Date().getFullYear();

const productLinks = primaryNav.filter((item) =>
  ["/backhoe-loader", "/mobile-concrete-mixer", "/mini-excavator", "/parts"].includes(item.href),
);
const companyLinks = primaryNav.filter((item) =>
  ["/", "/about-dannii", "/viewing-locations", "/dealers", "/contact"].includes(item.href),
);

export default function Footer() {
  return (
    <footer className="lux-footer">
      <div className="lux-footer_grid">
        <div className="lux-footer_brand">
          <Link href="/" className="lux-logo" aria-label="DANNII home">
            <Image src="/images/danni_logo.png" alt="DANNII" width={160} height={42} />
          </Link>
          <p>
            Dannii builds dependable heavy equipment for real work. Machines engineered for reliability, uptime, and
            demanding conditions.
          </p>
        </div>

        <div className="lux-footer_col">
          <h4>Explore</h4>
          <ul>
            {companyLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="lux-footer_col">
          <h4>Products</h4>
          <ul>
            {productLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="lux-footer_col">
          <h4>Contact</h4>
          <ul>
            <li>
              <a href={`mailto:${ENQUIRY_EMAIL}`}>{ENQUIRY_EMAIL}</a>
            </li>
            <li>
              <a href={contactOffice.mapHref} target="_blank" rel="noopener noreferrer">
                {contactOffice.address}
              </a>
            </li>
            <li>
              <a href={contactOffice.website.href} target="_blank" rel="noopener noreferrer">
                {contactOffice.website.label}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="lux-footer_bottom">
        <p>© {year} Dannii · At the service of your projects</p>
        <p>
          Powered by{" "}
          <a href="https://x-360.ai/" target="_blank" rel="noopener noreferrer">
            X360
          </a>
        </p>
      </div>
    </footer>
  );
}
