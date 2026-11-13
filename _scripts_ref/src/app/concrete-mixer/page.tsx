import type { Metadata } from "next";
import OperationFirst from "@/components/backhoe/OperationFirst";
import OptionalAttachments from "@/components/backhoe/OptionalAttachments";
import PdpFaq from "@/components/backhoe/PdpFaq";
import { MixerBanner, MixerEverywhere, MixerJobMarquee, MixerKeyNumbers } from "@/components/mixer/MixerSections";
import MixerSystems from "@/components/mixer/MixerSystems";
import { mixerContent } from "@/lib/mixerContent";

const title = "CMX Concrete Mixer | Dannii";
const description =
  "Meet the Dannii CMX Concrete Mixer — built for consistent batches, smooth discharge, and dependable pour-day uptime.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/concrete-mixer" },
  openGraph: {
    title,
    description,
    url: "/concrete-mixer",
    images: [{ url: "/images/T250MixerMinimalistShowroom.jpg", alt: title }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/images/T250MixerMinimalistShowroom.jpg"] },
};

const productJsonLd = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Dannii CMX Concrete Mixer",
  description: "The Dannii CMX Concrete Mixer is engineered for consistent batches, controlled discharge, and productive pour schedules.",
  brand: { "@type": "Brand", name: "Dannii" },
  image: ["https://www.danniimachine.com/images/T250MixerMinimalistShowroom.jpg"],
  url: "https://www.danniimachine.com/concrete-mixer",
  sku: "CMX",
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.danniimachine.com/" },
    { "@type": "ListItem", position: 2, name: "CMX Concrete Mixer", item: "https://www.danniimachine.com/concrete-mixer" },
  ],
};

export default function ConcreteMixerPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <div>
        <MixerBanner />
        <MixerKeyNumbers />
        <MixerSystems />
        <OperationFirst content={mixerContent.operationFirst} />
        <MixerJobMarquee />
        <MixerEverywhere />
        <OptionalAttachments content={mixerContent.optionalAttachments} />
        <PdpFaq content={mixerContent.faq} />
      </div>
    </>
  );
}
