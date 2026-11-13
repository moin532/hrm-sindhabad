export const BROCHURE_PDF_HREF = "/pdf/DANNI_EX420_Backhoe_Loader_Brochure.png";
export const BROCHURE_DOWNLOAD_NAME = "DANNI_EX420_Backhoe_Loader_Brochure.png";

export const navLinks = [
  { href: "/backhoe-loader", label: "Backhoe Loader" },
  { href: "/mobile-concrete-mixer", label: "Mobile Concrete Mixer" },
  { href: "/parts", label: "Parts" },
  { href: BROCHURE_PDF_HREF, label: "Download Brochure", external: true, download: BROCHURE_DOWNLOAD_NAME },
  { href: "/contact", label: "Contact" },
];

export const homeContent = {
  banner: {
    backgroundImage: "/images/home-temp/home-temp-hero.jpg",
    mobileBackgroundImage: "/images/home-temp/home-temp-hero.jpg",
    slides: [
      {
        src: "/images/home-temp/home-temp-hero.jpg",
        alt: "Dannii EX420 backhoe loader — temporary brand photography",
        heading: { prefix: "Meet ", model: "EX420", product: "SuperBackhoe." },
        cta: { label: "Explore EX420", href: "/backhoe-loader" },
      },
      {
        src: "/images/home-hero-mixer-v2.jpg",
        alt: "Dannii T250 concrete mixer at an industrial plant",
        heading: { prefix: "Meet ", model: "T250", product: "Concrete Mixer." },
        cta: { label: "Explore T250", href: "/mobile-concrete-mixer" },
      },
    ],
    slideIntervalMs: 4000,
    primaryCta: { label: "Explore EX420", href: "/backhoe-loader" },
  },
  chooseHexl: {
    heading: { accent: "Why Choose", base: "Dannii?" },
    description:
      "Because the job demands more than just a machine, Dannii is built around reliability, uptime, and real-world performance. Our equipment is designed to handle demanding conditions, backed by support that keeps you up and running. When you choose Dannii, you choose machines that deliver and a system that keeps your business moving.",
    tabs: [
      {
        logo: "/images/chooseLogo1.svg",
        title: "Built for reliability",
        description: "Machines engineered to perform in the conditions others can't.",
      },
      {
        logo: "/images/chooseLogo2.svg",
        title: "Uptime that counts",
        description: "Designed for maximum availability so your work never stops or suffers",
      },
      {
        logo: "/images/chooseLogo3.svg",
        title: "Support that delivers",
        description: "Real people, real parts, real fast - when you need them most.",
      },
    ],
  },
  hexlVideo: {
    videoSrc: "/video/hexlResizeVideo.mp4",
    thumbnail: "/images/videoThumbnail.webp",
  },
  downtime: {
    animationSrc: "/images/hexlgif.gif",
    heading: { accent: "Spare parts", base: "for all your breakdowns" },
    description:
      "When equipment stops, everything slows down. Dannii is built to prevent downtime. With fast access to parts and responsive support across regions, we ensure your machines stay operational, so your work continues without delays. Dannii specialises in building a global network for your convenience and ease. Before you know it, the parts you need are right in front of you.",
    partsBox: {
      icon: "/images/icon/Lookingforparts.svg",
      title: "Looking for Parts?",
      description: "Find the right part, right away.",
      cta: { label: "Find Parts Now", href: "/parts" },
    },
  },
  demandingTerrains: {
    eyebrow: "Product One",
    heading: { base: "Engineered for", accent: "Demanding Terrains" },
    description:
      "At Dannii, performance isn’t just promised, it’s built into every machine. From design to delivery, everything is engineered for reliability, speed, and real-world conditions.",
    descriptionHighlight: "when the job doesn’t stop, neither should your equipment.",
    cta: { label: "View Product", href: "/backhoe-loader" },
    slides: [
      {
        id: "skies",
        image: "/images/home-back-loader/danni-excavator-digging-under-blue-skies.png",
        alt: "Dannii excavator digging under blue skies",
      },
      {
        id: "quarry",
        image: "/images/home-back-loader/dannii-backhoe-at-the-quarry.png",
        alt: "Dannii backhoe at the quarry",
      },
      {
        id: "fields",
        image: "/images/home-back-loader/dannii-backhoe-loader-in-harvested-fields.png",
        alt: "Dannii backhoe loader in harvested fields",
      },
      {
        id: "work",
        image: "/images/home-back-loader/dannii-ex420-backhoe-at-work.png",
        alt: "Dannii EX420 backhoe at work",
      },
    ],
  },
  concreteMixer: {
    eyebrow: "Product Two",
    heading: { base: "Precision Mix", accent: "for Every Pour" },
    description:
      "Dannii concrete mixers are built for consistent batches, smooth delivery, and dependable performance on active job sites. From foundation work to finishing pours, every machine is designed to keep concrete moving and crews productive.",
    descriptionHighlight: "because the pour can’t wait, and neither should your mixer.",
    cta: { label: "View Product", href: "/mobile-concrete-mixer" },
    slides: [
      {
        id: "plant",
        image: "/images/home-concrete-mixer/mixer-1.jpg",
        alt: "Dannii T250 self-loading concrete mixer at an industrial plant",
      },
      {
        id: "infrastructure",
        image: "/images/home-concrete-mixer/mixer-2.jpg",
        alt: "Dannii T250 concrete mixer on an active bridge construction site",
      },
      {
        id: "residential",
        image: "/images/home-concrete-mixer/mixer-3.jpg",
        alt: "Dannii T250 concrete mixer at a modern residential development",
      },
    ],
  },
  deliverSlider: {
    heading: { accent: "Field Proven.", base: "Trusted on Real Jobsites" },
    subheading: "Reviews from operators, pour crews, and site leaders who run Dannii equipment every day.",
    slides: [
      {
        title: "Cuts Clean Trenches in Hard Fill",
        quote:
          "We put the EX420 on rocky utility work outside Phoenix. It pulls trenches straight, the stabilizers stay planted, and I am not fighting the machine through every cut. My day ends with more pipe in the ground and fewer excuses.",
        name: "Marcus Hale",
        role: "Backhoe Operator",
        company: "Desert Line Utilities",
        rating: 5,
        image: "/images/deliver/review-operator.jpg",
        alt: "Backhoe operator in a yellow hard hat on a construction site",
      },
      {
        title: "Pour Day Finally Stays on Schedule",
        quote:
          "With the T250 on site, batch quality stays consistent from first load to last. The drum cleans out fast between pours, and we are not waiting on ready-mix when the slab window opens. That is real money saved on a commercial pad.",
        name: "Anika Patel",
        role: "Concrete Crew Lead",
        company: "Summit Pour Solutions",
        rating: 5,
        image: "/images/deliver/review-crew-lead.jpg",
        alt: "Concrete crew lead in an orange hard hat on a pour site",
      },
      {
        title: "Crews Get Productive in a Day",
        quote:
          "New operators pick up the controls quickly, and I spend less time babysitting the machine on slopes and tight pads. Service access is simple, and we are not losing weekends to breakdowns during peak roadwork season.",
        name: "Danielle Brooks",
        role: "Site Supervisor",
        company: "Northspan Civil",
        rating: 5,
        image: "/images/deliver/review-supervisor.jpg",
        alt: "Site supervisor in a white hard hat on an infrastructure project",
      },
      {
        title: "Uptime That Protects Our Bid Margin",
        quote:
          "Across our mixed fleet, the Dannii units stay available when the schedule gets tight. Parts support is clear, the machines hold residual value, and I can bid aggressive timelines without padding for downtime.",
        name: "Omar Farouk",
        role: "Fleet Manager",
        company: "Atlas Heavy Rentals",
        rating: 5,
        image: "/images/deliver/review-fleet.jpg",
        alt: "Fleet manager standing near heavy construction machinery",
      },
    ],
  },
};

const OFFICE_ADDRESS = "7862 W Irlo Bronson Memorial Hwy Unit 126 Kissimmee FL 34747, USA";

export const contactOffice = {
  region: "North America Office",
  legalName: "Dannii Machine",
  address: OFFICE_ADDRESS,
  mapHref: `https://www.google.com/maps?q=${encodeURIComponent(OFFICE_ADDRESS)}`,
  mapEmbed: `https://www.google.com/maps?q=${encodeURIComponent(OFFICE_ADDRESS)}&output=embed`,
  emails: [{ label: "Inquiry", address: "enquiry@danniimachine.com" }],
  website: { label: "danniimachine.com", href: "https://www.danniimachine.com/" },
};

export const designations = ["Owner", "Manager", "Sales Representative", "Procurement", "Other"];

export const countries = [
  "Argentina", "Australia", "Bangladesh", "Belgium", "Brazil", "Canada", "China", "Egypt", "France",
  "Germany", "India", "Indonesia", "Ireland", "Italy", "Japan", "Kenya", "Kuwait", "Malaysia", "Mexico",
  "Netherlands", "New Zealand", "Nigeria", "Oman", "Pakistan", "Poland", "Portugal", "Qatar", "Russia",
  "Saudi Arabia", "Singapore", "South Africa", "South Korea", "Spain", "Sweden", "Switzerland", "Thailand",
  "Turkey", "United Arab Emirates", "United Kingdom", "United States",
];

export type PhoneCountry = { name: string; iso2: string; dial: string; minLen: number; maxLen: number };

export const phoneCountries: PhoneCountry[] = [
  { name: "United States", iso2: "US", dial: "1", minLen: 10, maxLen: 10 },
  { name: "United Kingdom", iso2: "GB", dial: "44", minLen: 10, maxLen: 10 },
  { name: "India", iso2: "IN", dial: "91", minLen: 10, maxLen: 10 },
  { name: "United Arab Emirates", iso2: "AE", dial: "971", minLen: 9, maxLen: 9 },
  { name: "Saudi Arabia", iso2: "SA", dial: "966", minLen: 9, maxLen: 9 },
  { name: "Argentina", iso2: "AR", dial: "54", minLen: 10, maxLen: 10 },
  { name: "Australia", iso2: "AU", dial: "61", minLen: 9, maxLen: 9 },
  { name: "Brazil", iso2: "BR", dial: "55", minLen: 10, maxLen: 11 },
  { name: "Canada", iso2: "CA", dial: "1", minLen: 10, maxLen: 10 },
  { name: "China", iso2: "CN", dial: "86", minLen: 11, maxLen: 11 },
  { name: "France", iso2: "FR", dial: "33", minLen: 9, maxLen: 9 },
  { name: "Germany", iso2: "DE", dial: "49", minLen: 10, maxLen: 11 },
  { name: "Italy", iso2: "IT", dial: "39", minLen: 9, maxLen: 10 },
  { name: "Japan", iso2: "JP", dial: "81", minLen: 10, maxLen: 10 },
  { name: "Mexico", iso2: "MX", dial: "52", minLen: 10, maxLen: 10 },
  { name: "Netherlands", iso2: "NL", dial: "31", minLen: 9, maxLen: 9 },
  { name: "New Zealand", iso2: "NZ", dial: "64", minLen: 8, maxLen: 10 },
  { name: "Nigeria", iso2: "NG", dial: "234", minLen: 10, maxLen: 10 },
  { name: "Pakistan", iso2: "PK", dial: "92", minLen: 10, maxLen: 10 },
  { name: "Russia", iso2: "RU", dial: "7", minLen: 10, maxLen: 10 },
  { name: "Singapore", iso2: "SG", dial: "65", minLen: 8, maxLen: 8 },
  { name: "South Africa", iso2: "ZA", dial: "27", minLen: 9, maxLen: 9 },
  { name: "South Korea", iso2: "KR", dial: "82", minLen: 9, maxLen: 10 },
  { name: "Spain", iso2: "ES", dial: "34", minLen: 9, maxLen: 9 },
  { name: "Sweden", iso2: "SE", dial: "46", minLen: 9, maxLen: 9 },
  { name: "Switzerland", iso2: "CH", dial: "41", minLen: 9, maxLen: 9 },
  { name: "Turkey", iso2: "TR", dial: "90", minLen: 10, maxLen: 10 },
  { name: "Egypt", iso2: "EG", dial: "20", minLen: 10, maxLen: 10 },
  { name: "Indonesia", iso2: "ID", dial: "62", minLen: 9, maxLen: 12 },
  { name: "Malaysia", iso2: "MY", dial: "60", minLen: 9, maxLen: 10 },
  { name: "Bangladesh", iso2: "BD", dial: "880", minLen: 10, maxLen: 10 },
  { name: "Qatar", iso2: "QA", dial: "974", minLen: 8, maxLen: 8 },
  { name: "Kuwait", iso2: "KW", dial: "965", minLen: 8, maxLen: 8 },
  { name: "Oman", iso2: "OM", dial: "968", minLen: 8, maxLen: 8 },
  { name: "Kenya", iso2: "KE", dial: "254", minLen: 9, maxLen: 9 },
  { name: "Portugal", iso2: "PT", dial: "351", minLen: 9, maxLen: 9 },
  { name: "Ireland", iso2: "IE", dial: "353", minLen: 9, maxLen: 9 },
  { name: "Belgium", iso2: "BE", dial: "32", minLen: 9, maxLen: 9 },
  { name: "Poland", iso2: "PL", dial: "48", minLen: 9, maxLen: 9 },
  { name: "Thailand", iso2: "TH", dial: "66", minLen: 9, maxLen: 9 },
];
