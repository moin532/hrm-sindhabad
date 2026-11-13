import type { Metadata } from "next";
import OperationFirst from "@/components/backhoe/OperationFirst";
import OptionalAttachments from "@/components/backhoe/OptionalAttachments";
import PdpFaq from "@/components/backhoe/PdpFaq";
import { MixerBanner, MixerEverywhere, MixerJobMarquee, MixerKeyNumbers } from "@/components/mixer/MixerSections";
import MixerSystems from "@/components/mixer/MixerSystems";
import { mixerContent } from "@/lib/mixerContent";

const title = "Mobile Concrete Mixer | Dannii";
const description =
  "Meet the Dannii mobile concrete mixer — built for consistent batches, smooth discharge, and dependable pour-day uptime.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/mobile-concrete-mixer" },
  openGraph: {
    title,
    description,
    url: "/mobile-concrete-mixer",
    images: [{ url: "/images/T250MixerMinimalistShowroom.jpg", alt: title }],
  },
};

export default function MobileConcreteMixerPage() {
  return (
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
  );
}
