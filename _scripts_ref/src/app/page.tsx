import type { Metadata } from "next";
import HomeLuxury from "@/components/home/HomeLuxury";

export const metadata: Metadata = {
  title: "DANNII | Precision Engineered Heavy Equipment",
  description:
    "Dannii builds reliable heavy equipment for demanding jobs. Explore the EX420 SuperBackhoe, mobile concrete mixers, genuine parts, and global support.",
};

export default function Home() {
  return <HomeLuxury />;
}
