export type NavItem = {
  href: string;
  label: string;
  number: string;
  image?: string;
  imageAlt?: string;
};

/** Canonical nine-page primary navigation (client-approved sitemap). */
export const primaryNav: NavItem[] = [
  { href: "/", label: "Home", number: "01", image: "/images/home-temp/home-temp-hero.jpg", imageAlt: "Dannii EX420 backhoe loader" },
  { href: "/about-dannii", label: "About DANNII", number: "02", image: "/images/DANNIIEX420inaLuxuryShowroom.png", imageAlt: "Dannii EX420 in showroom" },
  {
    href: "/backhoe-loader",
    label: "Backhoe Loader",
    number: "03",
    image: "/images/EX420BackhoeModernShowroom.jpg",
    imageAlt: "EX420 SuperBackhoe",
  },
  {
    href: "/mobile-concrete-mixer",
    label: "Mobile Concrete Mixer",
    number: "04",
    image: "/images/T250MixerMinimalistShowroom.jpg",
    imageAlt: "Dannii mobile concrete mixer",
  },
  { href: "/mini-excavator", label: "Mini Excavator", number: "05" },
  {
    href: "/parts",
    label: "Parts",
    number: "06",
    image: "/images/findPartsNewBanner.png",
    imageAlt: "Dannii genuine parts",
  },
  {
    href: "/viewing-locations",
    label: "Viewing Locations",
    number: "07",
    image: "/images/contact-hero.jpg",
    imageAlt: "Dannii viewing location",
  },
  {
    href: "/dealers",
    label: "Dealers",
    number: "08",
    image: "/images/DANNIIBackhoeLoaderinWarehouse.png",
    imageAlt: "Dannii dealer network",
  },
  {
    href: "/contact",
    label: "Contact",
    number: "09",
    image: "/images/contact-hero.jpg",
    imageAlt: "Contact Dannii",
  },
];
