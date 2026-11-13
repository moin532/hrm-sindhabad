import type { Metadata } from "next";
import Anatomy from "@/components/backhoe/Anatomy";
import { BackhoeBanner, Everywhere, JobMarquee, KeyNumbers } from "@/components/backhoe/BackhoeSections";
import OperationFirst from "@/components/backhoe/OperationFirst";
import OptionalAttachments from "@/components/backhoe/OptionalAttachments";
import PdpFaq from "@/components/backhoe/PdpFaq";

const title = "EX420 SuperBackhoe | Dannii";
const description =
  "Meet the Dannii EX420 SuperBackhoe — engineered for digging depth, loader capacity, and real-world uptime. View specs, features, and key numbers.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/backhoe-loader" },
  openGraph: {
    title,
    description,
    url: "/backhoe-loader",
    images: [{ url: "/images/EX420BackhoeModernShowroom.jpg", alt: title }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/images/EX420BackhoeModernShowroom.jpg"] },
};

const productJsonLd = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Dannii EX420 SuperBackhoe",
  description: "The Dannii EX420 SuperBackhoe offers class-leading reach, digging depth, and loader capacity for demanding job sites.",
  brand: { "@type": "Brand", name: "Dannii" },
  image: ["https://www.danniimachine.com/images/EX420BackhoeModernShowroom.jpg"],
  url: "https://www.danniimachine.com/backhoe-loader",
  sku: "EX420",
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.danniimachine.com/" },
    { "@type": "ListItem", position: 2, name: "EX420 SuperBackhoe", item: "https://www.danniimachine.com/backhoe-loader" },
  ],
};

export default function BackhoeLoaderPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <div>
        <BackhoeBanner />
        <KeyNumbers />
        <Anatomy />
        <OperationFirst />
        <JobMarquee />
        <Everywhere />
        <OptionalAttachments />
        <PdpFaq />
      </div>
    </>
  );
}
