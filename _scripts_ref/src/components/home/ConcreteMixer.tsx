"use client";

import ProductShowcase from "@/components/home/ProductShowcase";
import { homeContent } from "@/lib/content";

export default function ConcreteMixer() {
  return (
    <div id="concrete-mixer">
      <ProductShowcase
        content={homeContent.concreteMixer}
        prevLabel="Previous mixer slide"
        nextLabel="Next mixer slide"
        progressLabel="Mixer slide progress"
      />
    </div>
  );
}
