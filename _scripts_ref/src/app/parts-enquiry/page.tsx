import type { Metadata } from "next";
import PartsEnquiry from "@/components/cart/PartsEnquiry";

export const metadata: Metadata = {
  title: "Parts Enquiry | Dannii",
  description: "Confirm your selected Dannii parts and send an enquiry for a quote.",
  alternates: { canonical: "/parts-enquiry" },
};

export default function PartsEnquiryPage() {
  return <PartsEnquiry />;
}
