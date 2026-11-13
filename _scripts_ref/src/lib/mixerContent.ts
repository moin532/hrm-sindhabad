export const mixerContent = {
  banner: {
    backgroundImage: "/images/T250MixerMinimalistShowroom.jpg",
    mobileBackgroundImage: "/images/T250MixerMinimalistShowroom.jpg",
    model: "CMX",
    productName: "Concrete Mixer",
    cta: { label: "Enquire Now", href: "/contact" },
  },
  keyNumbers: {
    heading: { accent: "Key Numbers", base: "At A Glance" },
    items: [
      { category: "Capacity", name: "Drum Capacity", value: "6", unit: "m³" },
      { category: "Mixing", name: "Mixing Speed", value: "14", unit: "rpm" },
      { category: "Power", name: "Engine Power", value: "110", unit: "HP" },
      { category: "Discharge", name: "Discharge Height", value: "1.8", unit: "m" },
      { category: "Water", name: "Water Tank Capacity", value: "450", unit: "L", fullWidth: true },
      { category: "Weight", name: "Operating Weight", value: "8.6", unit: "tons", fullWidth: true },
    ],
  },
  systems: {
    heading: { accent: "Mixer Systems", base: "Built for Consistent Batches" },
    subheading:
      "Every Dannii CMX is engineered around drum control, clean discharge, and dependable site mobility so pours stay on schedule.",
    items: [
      {
        id: "drum",
        index: "01",
        title: "Mixing Drum",
        description: "A balanced drum profile keeps aggregate and cement blended evenly through every rotation cycle.",
      },
      {
        id: "discharge",
        index: "02",
        title: "Discharge Control",
        description: "Smooth chute response helps crews place concrete accurately without wasting material on the slab.",
      },
      {
        id: "mobility",
        index: "03",
        title: "Site Mobility",
        description: "Stable travel and tight-site agility keep the mixer productive between batch plant and pour point.",
      },
      {
        id: "uptime",
        index: "04",
        title: "Uptime Support",
        description: "Service-friendly layout and accessible components help crews keep the machine ready for the next pour.",
      },
    ],
  },
  operationFirst: {
    heading: { accent: "Operator Focus", base: "Control That Keeps the Pour Moving" },
    intro:
      "The Dannii CMX cabin and controls are arranged for long pour days, clear visibility around the drum, and confident handling on busy sites.",
    features: [
      {
        id: "command-display",
        title: "Clear Operating Readouts",
        description: "Essential machine status stays easy to read so operators can manage drum speed and travel without guesswork.",
      },
      {
        id: "visibility",
        title: "Site Sightlines",
        description: "Wide visibility around the mixer helps crews navigate congested pads, ramps, and pour zones safely.",
      },
      {
        id: "controls",
        title: "Responsive Drum Controls",
        description: "Intuitive controls support precise drum rotation and discharge timing when the slab schedule is tight.",
      },
    ],
    slides: [
      {
        id: "cabin",
        src: "/images/mixer-control-cabin.jpg",
        alt: "Dannii T250 mixer cabin with operator seat and control levers",
      },
      {
        id: "machine",
        src: "/images/mixer-control-machine.jpg",
        alt: "Dannii T250 self-loading concrete mixer on site",
      },
      {
        id: "panel",
        src: "/images/mixer-control-panel.jpg",
        alt: "Close-up of Dannii T250 mixer control levers and manual accelerator",
      },
    ],
  },
  jobMarquee: { text: "THE POUR DEMANDS MORE THAN JUST A MIXER.", icon: "/images/WhiteandRedConcreteMixerTruckIcon.png" },
  everywhere: {
    heading: { accent: "Applications", base: "CMX Everywhere. Anywhere." },
    sections: [
      {
        id: "foundations",
        title: "Foundations & Slabs",
        description:
          "From footings to floor slabs, the Dannii CMX keeps batch consistency high so crews can place concrete with fewer interruptions and cleaner finishes.",
        image: "/images/mixer-foundations-slabs.jpg",
        imageAlt: "Dannii T250 concrete mixer on a foundations and slabs worksite",
        theme: "light" as const,
        layout: "default" as const,
      },
      {
        id: "commercial",
        title: "Commercial Builds",
        description:
          "On multi-trade commercial sites, reliable mixing and discharge timing help keep pour windows intact when cranes, pumps, and finishing crews are waiting.",
        image: "/images/mixer-commercial-builds.jpg",
        imageAlt: "Dannii T250 concrete mixer at a commercial industrial plant",
        theme: "dark" as const,
        layout: "reverse" as const,
      },
      {
        id: "infrastructure",
        title: "Roads & Infrastructure",
        description:
          "Whether feeding curb pours or structural elements, the CMX is built to move between staging areas and placement points without slowing the schedule.",
        image: "/images/mixer-roads-infrastructure.jpg",
        imageAlt: "Dannii T250 concrete mixer on a roads and infrastructure construction site",
        theme: "light" as const,
        layout: "default" as const,
      },
      {
        id: "residential",
        title: "Residential Developments",
        description:
          "Compact site access and dependable batch quality make the CMX a strong fit for housing pads, driveways, and repeating pour cycles across a development.",
        image: "/images/mixer-residential-developments.jpg",
        imageAlt: "Dannii T250 concrete mixer at a residential housing development",
        theme: "dark" as const,
        layout: "reverse" as const,
      },
    ],
  },
  optionalAttachments: {
    heading: { accent: "Configured", base: "For the Pour" },
    subheading:
      "Equip the Dannii CMX for the way your crews work — from discharge control to site-ready setups that keep concrete moving.",
    items: [
      {
        id: "standard-drum",
        title: "High-Volume Mixing Drum",
        description: "Built for even blending and dependable cycle times across repeating pours.",
        image: "",
        alt: "",
      },
      {
        id: "discharge-chute",
        title: "Precision Discharge Chute",
        description: "Helps place concrete accurately at the pour point with less waste.",
        image: "",
        alt: "",
      },
      {
        id: "water-system",
        title: "Onboard Water System",
        description: "Supports mix adjustments and drum cleaning between batches on site.",
        image: "",
        alt: "",
      },
      {
        id: "site-ready",
        title: "Site-Ready Mobility Pack",
        description: "Configured for stable travel between staging, batching, and placement zones.",
        image: "",
        alt: "",
      },
      {
        id: "operator-assist",
        title: "Operator Assist Layout",
        description: "Control placement and visibility tuned for long pour days and busy pads.",
        image: "",
        alt: "",
      },
      {
        id: "service-access",
        title: "Service Access Package",
        description: "Faster checks and cleaner maintenance access to protect uptime between pours.",
        image: "",
        alt: "",
      },
    ],
  },
  faq: {
    heading: { accent: "Support", base: "Frequently Asked Questions" },
    items: [
      {
        id: "batch-consistency",
        question: "How does the Dannii CMX keep batch consistency on site?",
        answer:
          "The drum profile and mixing speed are tuned for even blending, helping crews maintain consistent slump and finish quality across repeating pours.",
      },
      {
        id: "drum-capacity",
        question: "What drum capacity does the Dannii CMX offer?",
        answer: "The Dannii CMX is configured around a 6 m³ drum capacity suited to commercial slabs, foundations, and high-cycle pour schedules.",
      },
      {
        id: "tight-sites",
        question: "Is the CMX suitable for tight residential or commercial sites?",
        answer:
          "Yes. Site mobility and discharge control are designed to help operators work efficiently around congested pads, access roads, and staged pour zones.",
      },
      {
        id: "cleaning",
        question: "How is drum cleaning handled between pours?",
        answer:
          "An onboard water system supports washout and mix adjustments so crews can keep the drum clean and ready for the next batch.",
      },
      {
        id: "quote",
        question: "How can I get a concrete mixer price or quotation?",
        answer:
          "Submit an enquiry through the contact form with your project requirements, and the Dannii team will respond with current pricing and availability for your region.",
      },
      {
        id: "parts",
        question: "How quickly can I get parts for the CMX?",
        answer:
          "Dannii’s support network is built for fast turnaround on parts and service guidance so your mixer stays productive when pour schedules are tight.",
      },
    ],
  },
};
