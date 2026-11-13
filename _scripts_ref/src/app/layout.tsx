import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "swiper/css";
import "swiper/css/effect-creative";
import "./globals.css";
import "../styles/base.css";
import "../styles/layout.css";
import "../styles/home.css";
import "../styles/forms.css";
import "../styles/findparts.css";
import "../styles/findparts-lux.css";
import "../styles/contact.css";
import "../styles/account.css";
import "../styles/partdetail.css";
import "../styles/backhoe.css";
import "../styles/region.css";
import "../styles/splash.css";
import "../styles/lux.css";
import CartDrawer from "@/components/cart/CartDrawer";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SplashScreen from "@/components/SplashScreen";
import RegionLanguageModal from "@/components/region/RegionLanguageModal";

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});

const title = "DANNII | Precision Engineered Heavy Equipment";
const description =
  "Dannii builds reliable heavy equipment for demanding jobs. Explore the EX420 SuperBackhoe, mobile concrete mixers, genuine parts, and global support.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.danniimachine.com"),
  title,
  description,
  keywords: ["Dannii", "Dannii Machine", "backhoe loader", "EX420 SuperBackhoe", "heavy equipment", "construction machinery", "genuine parts"],
  openGraph: {
    type: "website",
    url: "/",
    locale: "en_US",
    title,
    description,
    images: ["/images/home-temp/home-temp-hero.jpg"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className={`lux-theme ${manrope.className}`}>
        <SplashScreen />
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
        <CartDrawer />
        <RegionLanguageModal />
      </body>
    </html>
  );
}
