"use client";

import ProductShowcase from "@/components/home/ProductShowcase";
import { homeContent } from "@/lib/content";

export default function Terrains() {
  return (
    <ProductShowcase
      content={homeContent.demandingTerrains}
      prevLabel="Previous terrain"
      nextLabel="Next terrain"
      progressLabel="Terrain slide progress"
    />
  );
}
