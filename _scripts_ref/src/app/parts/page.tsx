import type { CSSProperties } from "react";
import type { Metadata } from "next";
import PartsResults from "@/components/findparts/PartsResults";
import { parts } from "@/lib/parts";

export const metadata: Metadata = {
  title: "Parts | Dannii",
  description: "Verify your machine and order genuine Dannii parts. Search by serial number, part number, or keyword.",
  alternates: { canonical: "/parts" },
};

const heroStyle = {
  "--parts-hero-bg": "url('/images/findPartsNewBanner.png')",
  "--parts-hero-bg-mobile": "url('/images/findPartsNewBanner.png')",
} as CSSProperties;

export default function PartsPage() {
  return <PartsResults initialParts={parts} totalParts={parts.length} heroStyle={heroStyle} />;
}
