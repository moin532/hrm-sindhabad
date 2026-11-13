import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mini Excavator | Dannii",
  description: "Dannii Mini Excavator.",
  alternates: { canonical: "/mini-excavator" },
  robots: { index: false, follow: true },
};

export default function MiniExcavatorPage() {
  return (
    <section className="lux-page_shell" aria-labelledby="mini-excavator-heading">
      <div className="lux-page_shell_inner">
        <p className="lux-eyebrow">Product</p>
        <h1 id="mini-excavator-heading" className="lux-display lux-display_xl">
          Mini Excavator
        </h1>
      </div>
    </section>
  );
}
