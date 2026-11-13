export type AnatomyMarker = {
  id: string;
  top: string;
  left: string;
  cardTitle: string;
  cardDescription: string;
  cardImage: string;
  cardImageAlt: string;
};

export type AnatomyTab = { id: string; label: string; markers: AnatomyMarker[] };

export const backhoeContent = {
  banner: {
    backgroundImage: "/images/EX420BackhoeModernShowroom.jpg",
    mobileBackgroundImage: "/images/EX420BackhoeModernShowroom.jpg",
  },
  keyNumbers: {
    heading: { accent: "Key Numbers", base: "At A Glance" },
    items: [
      { category: "Powertrain", name: "Max. Engine Power", value: "102", unit: "HP" },
      { category: "Digging", name: "Max. Dig Depth", value: "4.77", unit: "m" },
      { category: "Loader", name: "Loader Shovel Capacity", value: "1.2", unit: "m³" },
      { category: "Bucket", name: "Bucket Capacity", value: "0.3", unit: "m³" },
      { category: "Lifting", name: "Max. Lifting Capacity", value: "2.5", unit: "tons", fullWidth: true },
      { category: "Weight", name: "Operating Weight", value: "9.25", unit: "tons", fullWidth: true },
    ],
  },
  highestReach: {
    beforeImage: "It ",
    modelAccent: "Uses",
    betweenImage: " a Cummins ",
    image: { src: "/images/Digging.png", alt: "EX420 backhoe loader at work" },
    afterImagePrefix: " engine ",
    afterImageAccent: ", a 6-in-1",
    afterImageSuffix:
      " loader bucket, and a hydraulic system offering 160 L/min main pump flow. It performs digging, loading, and material-handling work efficiently.",
  },
  anatomy: {
    heading: { accent: "Machine Anatomy", base: "The Strength Behind the EX420" },
    subheading:
      "Built for demanding sites that need consistent digging, loading, and material handling. The EX420 pairs a refined drivetrain and hydraulic system with a structure engineered for real-world work.",
    machineImage: { src: "/images/3dHexl2.png", alt: "Backhoe loader side profile showing key machine zones" },
    tabs: [
      {
        id: "command-center",
        label: "COMMAND CENTER",
        markers: [
          {
            id: "command-arm",
            top: "69%",
            left: "8%",
            cardTitle: "BACKHOE PIVOT CONTROL",
            cardDescription: "Rear boom pivot tuning keeps arm response precise during trenching and re-positioning cycles.",
            cardImage: "/images/anatomy/backhoe-pivot-control.png",
            cardImageAlt: "Rear hydraulic controls for pivot precision",
          },
          {
            id: "command-cab",
            top: "60%",
            left: "38%",
            cardTitle: "EXCELLENT HYDRAULIC CONTROL",
            cardDescription: "Ergonomic controls, panoramic sightlines and a layout designed for long shifts with reduced fatigue.",
            cardImage: "/images/anatomy/excellent-hydraulic.webp",
            cardImageAlt: "Steering and command interface inside the cabin",
          },
          {
            id: "command-wheel",
            top: "88%",
            left: "60%",
            cardTitle: "TRACTION FEEDBACK",
            cardDescription: "Wheel-side control visibility helps the operator adapt power delivery and maintain smooth travel.",
            cardImage: "/images/anatomy/traction-feedback.webp",
            cardImageAlt: "Operator view toward wheel and lower controls",
          },
          {
            id: "command-loader",
            top: "53%",
            left: "73%",
            cardTitle: "LOADER RESPONSE",
            cardDescription: "Front linkage commands remain within easy reach for faster bucket movement and tighter handling.",
            cardImage: "/images/anatomy/loader-response.png",
            cardImageAlt: "Front control and loader operation view",
          },
        ],
      },
      {
        id: "boom-reach",
        label: "BOOM REACH",
        markers: [
          {
            id: "boom-top",
            top: "31%",
            left: "25%",
            cardTitle: "TOP ARC BALANCE",
            cardDescription: "Boom geometry keeps balance through the highest lift position for controlled material placement.",
            cardImage: "/images/anatomy/top-arc-balance.png",
            cardImageAlt: "Boom operation highlight",
          },
          {
            id: "boom-mid",
            top: "57%",
            left: "35%",
            cardTitle: "MID-STROKE STABILITY",
            cardDescription: "Hydraulic damping minimizes shake in the mid-zone to keep load movement smooth and predictable.",
            cardImage: "/images/anatomy/mid-stroke-stability.png",
            cardImageAlt: "Mid-range boom behavior detail",
          },
          {
            id: "boom-base",
            top: "70%",
            left: "15%",
            cardTitle: "BASE FORCE DELIVERY",
            cardDescription: "Higher breakout force at the base section supports dense material digging without hesitation.",
            cardImage: "/images/anatomy/base-force-delivery.png",
            cardImageAlt: "Base section hydraulic focus",
          },
          {
            id: "boom-front",
            top: "76%",
            left: "84%",
            cardTitle: "EXTENDED FORWARD REACH",
            cardDescription: "Wide forward working envelope helps complete loading cycles with fewer machine repositions.",
            cardImage: "/images/anatomy/extended-forward-reach.png",
            cardImageAlt: "Forward reach operation view",
          },
        ],
      },
      {
        id: "stabilizer-strength",
        label: "STABILIZER STRENGTH",
        markers: [
          {
            id: "stab-rear",
            top: "54%",
            left: "27%",
            cardTitle: "REAR BASE LOCK",
            cardDescription: "Rear stabilizer structure reduces body sway and supports more accurate digging at depth.",
            cardImage: "/images/anatomy/rear-base-lock.webp",
            cardImageAlt: "Rear stabilizer area",
          },
          {
            id: "stab-center",
            top: "68%",
            left: "37%",
            cardTitle: "TORSION CONTROL",
            cardDescription: "Central frame reinforcement limits twist when alternating between lift and trench operations.",
            cardImage: "/images/anatomy/torsion-control.webp",
            cardImageAlt: "Center frame and stabilizer support",
          },
          {
            id: "stab-loader",
            top: "54%",
            left: "72%",
            cardTitle: "FRONT SUPPORT SYNC",
            cardDescription: "Front-end support coordination keeps the machine planted while loader and backhoe functions overlap.",
            cardImage: "/images/anatomy/front-support-sync.png",
            cardImageAlt: "Front stabilizer relationship with loader",
          },
          {
            id: "stab-pedal",
            top: "83%",
            left: "48%",
            cardTitle: "GROUND CONTACT FEEL",
            cardDescription: "Operator receives faster feedback when outrigger load changes across uneven surfaces.",
            cardImage: "/images/anatomy/ground-contact-feel.webp",
            cardImageAlt: "Ground feedback and stabilizer control",
          },
        ],
      },
      {
        id: "loader-assembly",
        label: "LOADER ASSEMBLY",
        markers: [
          {
            id: "load-arm",
            top: "57%",
            left: "70%",
            cardTitle: "LIFT ARM POWER",
            cardDescription: "High-strength arm profile delivers stronger lift confidence under repeated full-bucket cycles.",
            cardImage: "/images/anatomy/lift-arm-power.png",
            cardImageAlt: "Loader lift arm detail",
          },
          {
            id: "load-link",
            top: "70%",
            left: "78%",
            cardTitle: "LINKAGE EFFICIENCY",
            cardDescription: "Kinematic linkage design translates hydraulic force efficiently through the full curl range.",
            cardImage: "/images/anatomy/linkage-efficiency.webp",
            cardImageAlt: "Loader linkage mechanism",
          },
          {
            id: "load-wheel",
            top: "88%",
            left: "59%",
            cardTitle: "LOAD DISTRIBUTION",
            cardDescription: "Wheelbase and weight placement maintain front-end balance during heavy loading passes.",
            cardImage: "/images/anatomy/load-distribution.webp",
            cardImageAlt: "Wheel and chassis load balancing",
          },
          {
            id: "load-tip",
            top: "80%",
            left: "90%",
            cardTitle: "BUCKET EDGE CONTROL",
            cardDescription: "Clean dumping and controlled edge angles help reduce spill and improve cycle consistency.",
            cardImage: "/images/anatomy/bucket-edge-control.webp",
            cardImageAlt: "Front bucket angle and dump control",
          },
        ],
      },
    ] as AnatomyTab[],
  },
  operationFirst: {
    heading: { accent: "Cabin Experience", base: "Comfort That Keeps You in Control" },
    intro:
      "The EX420 SuperBackhoe cabin is built with ergonomic design, safety certification, and operator comfort features suited for long shifts.",
    features: [
      {
        id: "command-display",
        title: "10-Inch LCD Display",
        description: "Positioned on the side console, the 10-inch LCD delivers clear operational insights throughout the shift. ",
      },
      {
        id: "visibility",
        title: "Wide Operator Visibility",
        description: "A widened visual angle enhances operator visibility around the heavy construction machinery and work area.",
      },
      {
        id: "controls",
        title: "Hydraulic Pilot Joystick Control",
        description:
          "A smooth joystick with hydraulic pilot control supports precise and effortless operation of the loader and backhoe functions.",
      },
    ],
    slides: [
      { id: "cab-command-display", src: "/images/Cabinshoot1.png", alt: "Cab interior view of steering wheel and command display" },
      { id: "cab-visibility", src: "/images/Cabinshoot2.png", alt: "Operator seating and forward visibility in the cab" },
      { id: "cab-controls", src: "/images/Cabinshoot3.png", alt: "Ergonomic control levers within reach of the operator" },
      { id: "cab-pedals", src: "/images/Cabinshoot4.png", alt: "Floor pedals and cab ingress area" },
    ],
  },
  jobMarquee: { text: "THE JOB DEMANDS MORE THAN JUST A MACHINE.", icon: "/images/marqueeNewImg.png" },
  everywhere: {
    heading: { accent: "Applications", base: "EX420 Everywhere. Anywhere." },
    sections: [
      {
        id: "construction",
        title: "Construction & Building Sites",
        description:
          "With 57.9 kN max. arm breakout force and a 1.2 m³ 6-in-1 loader bucket, the Dannii EX420 handles trenching, footings, and material loading on the same site without a machine swap. Its 4WD selection and 50° steering angle keep it agile on tight construction plots across the Middle East.",
        image: "/images/everywhere1.png",
        imageAlt: "EX420 backhoe loader at a construction site with city skyline",
        theme: "light",
        layout: "default",
      },
      {
        id: "infrastructure",
        title: "Infrastructure & Utilities",
        description:
          "Pipeline & cable trenching needs heavy construction machinery with a consistent digging force. The Dannii EX420 delivers 45 kN bucket breakout force on its standard arm, backed by 26 MPa hydraulic pressure for steady cycle performance. A telescopic arm option adds further reach & reduces repositioning on long utility runs.",
        image: "/images/everywhere2.png",
        imageAlt: "EX420 backhoe loader operating in an energy and mining site",
        theme: "dark",
        layout: "reverse",
      },
      {
        id: "quarry",
        title: "Quarry & Material Handling",
        description:
          "A 2,500 kg lifting capacity & 47 kN loader breakout force make the Dannii EX420 capable of moving heavy, dense material without straining the machine. Its multiple front & rear attachment options, including larger buckets and grapplers, let it switch roles across a quarry site.",
        image: "/images/everywhere4.png",
        imageAlt: "EX420 backhoe loader working in a forest clearing",
        theme: "light",
        layout: "default",
      },
      {
        id: "landscaping",
        title: "Landscaping & Land Development",
        description:
          "The 6-in-1 bucket's proportional control handles grading, clearing, and backfilling with one attachment, reducing equipment changes. Combined with the dozing blade and auger attachments, the Dannii EX420 adapts quickly as land development projects evolve.",
        image: "/images/everywhere3.png",
        imageAlt: "EX420 backhoe loader in an open agricultural field",
        theme: "dark",
        layout: "reverse",
      },
    ],
  },
  optionalAttachments: {
    heading: { accent: "Optional", base: "Attachments" },
    subheading:
      "Configure the EX420 for digging, loading, trenching, material handling, and site clearing with a single machine platform.",
    items: [
      {
        id: "multipurpose-bucket",
        title: "6-in-1 Multipurpose Bucket (Standard)",
        description: "A versatile standard bucket designed for loading, grading, dozing, and material handling.",
        image: "/images/multipurpose.webp",
        alt: "6-in-1 multipurpose bucket attachment",
      },
      {
        id: "rear-digging-bucket",
        title: "Rear Digging Bucket (Standard)",
        description: "Precision-built standard rear bucket for efficient trenching and excavation.",
        image: "/images/digging-bucket.webp",
        alt: "Rear digging bucket attachment",
      },
      {
        id: "six-in-one-bucket-auger",
        title: "6-in-1 Bucket with Auger",
        description: "A multi-function bucket with auger capability for greater job-site flexibility.",
        image: "/images/pdp/attachments/six-in-one-bucket-auger-.png",
        alt: "6-in-1 bucket with auger attachment",
      },
      {
        id: "log-grappler",
        title: "Log Grappler",
        description: "A durable grapple attachment for handling logs and irregular loads.",
        image: "/images/Log-Grappler.webp",
        alt: "Log grappler attachment",
      },
      {
        id: "a-type-log-grappler",
        title: "A-Type Log Grappler",
        description: "An A-frame grapple engineered for efficient timber lifting and placement.",
        image: "/images/A-Type-Log-Grappler.webp",
        alt: "A-type log grappler attachment",
      },
      {
        id: "pallet-fork",
        title: "Pallet Fork",
        description: "A fork attachment for pallet movement and material transport.",
        image: "/images/Pallet-Fork.webp",
        alt: "Pallet fork attachment",
      },
      {
        id: "rear-larger-bucket",
        title: "Rear Larger Bucket",
        description: "A larger rear bucket for higher-volume digging and faster cycle times.",
        image: "/images/Rear-Larger-Bucket.webp",
        alt: "Rear larger bucket attachment",
      },
      {
        id: "hammer",
        title: "Hammer",
        description: "A powerful hydraulic hammer for breaking concrete, rock, and hard ground.",
        image: "/images/Hammer.webp",
        alt: "Hydraulic hammer attachment",
      },
      {
        id: "auger",
        title: "Auger",
        description: "A drilling attachment for post holes, foundations, and precise ground boring.",
        image: "/images/Auger.webp",
        alt: "Auger attachment",
      },
      {
        id: "rear-claw-grappler",
        title: "Rear Claw Grappler",
        description: "A versatile rear grapple for gripping, lifting, and clearing loose material.",
        image: "/images/Rear-Claw-Grappler.webp",
        alt: "Rear claw grappler attachment",
      },
      {
        id: "rear-ripper",
        title: "Rear Ripper",
        description: "A heavy-duty ripper for breaking compact soil and hardened surfaces.",
        image: "/images/Rear-Ripper.webp",
        alt: "Rear ripper attachment",
      },
      {
        id: "trench-bucket",
        title: "Trench Bucket",
        description: "A narrow bucket designed for accurate trenching and utility excavation.",
        image: "/images/Trench-Bucket.webp",
        alt: "Trench bucket attachment",
      },
    ],
  },
  faq: {
    heading: { accent: "Support", base: "Frequently Asked Questions" },
    items: [
      {
        id: "fuel-efficiency",
        question: "Is the Dannii EX420 suitable for high-temperature conditions in the Gulf?",
        answer:
          "The cabin includes a high-capacity air conditioning system with 16 air nozzles, a heater, and a Cold Start Kit, supporting reliable operation across varying Gulf climates.",
      },
      {
        id: "custom-attachments",
        question: "What is the operating weight of the Dannii EX420?",
        answer: "The Dannii EX420 has an operating weight of 9,250 kg with standard equipment, in line with ISO 6016 standards.",
      },
      {
        id: "warranty",
        question: "Does the Dannii EX420 offer 4WD for rougher Middle Eastern job sites?",
        answer:
          "It features electrically controlled 2WD/4WD selection, giving operators flexibility across paved sites, unpaved terrain, and infrastructure projects.",
      },
      {
        id: "replacement-parts",
        question: "What safety certifications does the cabin have?",
        answer:
          "The cabin is ROPS (Roll-Over Protective Structure) and FOPS (Falling-Object Protective Structure) certified, and includes an emergency stop function and loader boom lock.",
      },
      {
        id: "loader-bucket-capacity",
        question: "What is the loader bucket capacity of the Dannii EX420?",
        answer: "The loader features a 6-in-1 bucket with 1.2 m³ capacity and 2,500 kg lifting capacity to a maximum height.",
      },
      {
        id: "backhoe-loader-price",
        question: "How can I get a backhoe loader price or request a quotation in the Middle East?",
        answer:
          "You can submit an enquiry through the contact form with your project requirements, and the Dannii team will respond with the current backhoe loader price and availability details for your region.",
      },
      {
        id: "middle-east-parts",
        question: "How quickly can I get parts in the Middle East?",
        answer:
          "Dannii's distributor network across the Middle East is built to support fast turnaround on parts. Spare parts are dispatched within 48 hours, so you get maximum uptime with the EX420 SuperBackhoe.",
      },
    ],
  },
};
