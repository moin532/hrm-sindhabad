import fs from "fs";
import path from "path";

const root = path.resolve("c:/Users/91810/Documents/projets/Dannii");
const backupRoot = path.join(root, "_restore_tmp/frontend_zip/frontend");
const backupImages = path.join(backupRoot, "public/images");
const backupSrc = path.join(backupRoot, "src");
const imagesRoot = path.join(root, "public/images");

const PATH_RE = /(?:https?:\/\/www\.danniimachine\.com)?\/images\/[A-Za-z0-9_./%()-]+/g;

function walk(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walk(full, base));
    else out.push({ full, rel: path.relative(base, full).split(path.sep).join("/") });
  }
  return out;
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copyMissingImages() {
  let copied = 0;
  for (const f of walk(backupImages)) {
    const dest = path.join(imagesRoot, f.rel);
    if (!fs.existsSync(dest)) {
      ensureDir(path.dirname(dest));
      fs.copyFileSync(f.full, dest);
      copied += 1;
    }
  }
  return copied;
}

function extractPaths(text) {
  return [...text.matchAll(PATH_RE)].map((m) => m[0]);
}

function isComingSoonPath(p) {
  const local = p.replace("https://www.danniimachine.com", "");
  return local.includes("coming-soon.png");
}

/** Restore coming-soon slots by aligning image-path sequences with a backup source file. */
function restoreAligned(currentFile, backupFile) {
  if (!fs.existsSync(currentFile) || !fs.existsSync(backupFile)) return 0;
  const cur = fs.readFileSync(currentFile, "utf8");
  if (!cur.includes("coming-soon.png")) return 0;
  const bak = fs.readFileSync(backupFile, "utf8");
  const bakPaths = extractPaths(bak).map((p) => p.replace("https://www.danniimachine.com", ""));

  let bi = 0;
  let restored = 0;
  const next = cur.replace(PATH_RE, (full) => {
    const isAbs = full.startsWith("http");
    const local = isAbs ? full.replace("https://www.danniimachine.com", "") : full;

    // Keep advancing backup cursor for non-coming-soon current paths when names roughly align
    if (!isComingSoonPath(local)) {
      // skip backup entries until exhausted or loosely sync
      if (bi < bakPaths.length) bi += 1;
      return full;
    }

    while (bi < bakPaths.length) {
      const candidate = bakPaths[bi++];
      if (isComingSoonPath(candidate)) continue;
      const abs = path.join(root, "public", candidate.replace(/^\//, ""));
      if (fs.existsSync(abs)) {
        restored += 1;
        return isAbs ? `https://www.danniimachine.com${candidate}` : candidate;
      }
    }
    return full;
  });

  if (next !== cur) fs.writeFileSync(currentFile, next);
  return restored;
}

function replaceComingSoonQueue(file, queue) {
  if (!fs.existsSync(file)) return 0;
  let text = fs.readFileSync(file, "utf8");
  if (!text.includes("coming-soon.png")) return 0;
  let i = 0;
  let n = 0;
  text = text.replace(PATH_RE, (full) => {
    const isAbs = full.startsWith("http");
    const local = isAbs ? full.replace("https://www.danniimachine.com", "") : full;
    if (!isComingSoonPath(local)) return full;
    const mapped = queue[Math.min(i, queue.length - 1)];
    i += 1;
    n += 1;
    return isAbs ? `https://www.danniimachine.com${mapped}` : mapped;
  });
  fs.writeFileSync(file, text);
  return n;
}

function countComingSoon() {
  const textExts = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".json"]);
  let count = 0;
  const files = [];
  function walkFiles(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === "node_modules" || ent.name === ".next" || ent.name === "_restore_tmp") continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkFiles(full);
      else if (textExts.has(path.extname(ent.name).toLowerCase())) {
        const t = fs.readFileSync(full, "utf8");
        const matches = t.match(/coming-soon\.png/g);
        if (matches) {
          count += matches.length;
          files.push([path.relative(root, full).split(path.sep).join("/"), matches.length]);
        }
      }
    }
  }
  walkFiles(path.join(root, "src"));
  return { count, files };
}

// 1) Bring back original image files that are missing
const copied = copyMissingImages();

// 2) assemblies.json — full restore from backup (paths were corrupted by prior regex)
fs.copyFileSync(path.join(backupSrc, "data/assemblies.json"), path.join(root, "src/data/assemblies.json"));

// 3) Align restore for content files that exist in backup
const aligned = {
  content: restoreAligned(path.join(root, "src/lib/content.ts"), path.join(backupSrc, "lib/content.ts")),
  backhoe: restoreAligned(path.join(root, "src/lib/backhoeContent.ts"), path.join(backupSrc, "lib/backhoeContent.ts")),
  contact: restoreAligned(path.join(root, "src/app/contactus/page.tsx"), path.join(backupSrc, "app/contactus/page.tsx")),
  layout: restoreAligned(path.join(root, "src/app/layout.tsx"), path.join(backupSrc, "app/layout.tsx")),
  backhoePage: restoreAligned(
    path.join(root, "src/app/backhoe-loader/page.tsx"),
    path.join(backupSrc, "app/backhoe-loader/page.tsx"),
  ),
  partsSearch: restoreAligned(
    path.join(root, "src/components/findparts/PartsSearch.tsx"),
    path.join(backupSrc, "components/findparts/PartsSearch.tsx"),
  ),
  deliver: restoreAligned(
    path.join(root, "src/components/home/DeliverSlider.tsx"),
    path.join(backupSrc, "components/home/DeliverSlider.tsx"),
  ),
  homeCss: restoreAligned(path.join(root, "src/styles/home.css"), path.join(backupSrc, "styles/home.css")),
};

// 4) Mixer + remaining pages with no backup originals — use new product shots (not "coming soon")
const mixerQueue = [
  "/images/DANNIIT250ShowroomDisplay.png",
  "/images/DANNIIEX420inaLuxuryShowroom.png",
  "/images/DANNIIBackhoeLoaderinWarehouse.png",
  "/images/DANNIIEX420inaRockyQuarry.png",
];
const mixerRestored = replaceComingSoonQueue(
  path.join(root, "src/lib/mixerContent.ts"),
  Array.from({ length: 40 }, (_, i) => mixerQueue[i % mixerQueue.length]),
);
const concreteRestored = replaceComingSoonQueue(path.join(root, "src/app/concrete-mixer/page.tsx"), [
  "/images/DANNIIT250ShowroomDisplay.png",
  "/images/DANNIIT250ShowroomDisplay.png",
  "/images/DANNIIT250ShowroomDisplay.png",
]);

// 5) Any leftover coming-soon: try one more pass with common originals
let leftover = countComingSoon();
if (leftover.count) {
  // content.ts leftovers (mixer/testimonials may not align with older backup)
  replaceComingSoonQueue(path.join(root, "src/lib/content.ts"), [
    "/images/pdpsouthAfricaNew.webp",
    "/images/chooseLogo1.svg",
    "/images/chooseLogo2.svg",
    "/images/chooseLogo3.svg",
    "/images/videoThumbnail.webp",
    "/images/hexlgif.gif",
    "/images/icon/Lookingforparts.svg",
    "/images/terrain3.png",
    "/images/terrain4.webp",
    "/images/terrain5.webp",
    ...Array.from({ length: 20 }, (_, i) => mixerQueue[i % mixerQueue.length]),
  ]);
  replaceComingSoonQueue(path.join(root, "src/lib/backhoeContent.ts"), [
    "/images/pdpMobileBanner.webp",
    "/images/anatomy/linkage-efficiency.webp",
    "/images/marqueeNewImg.png",
    "/images/multipurpose.webp",
    "/images/digging-bucket.webp",
    "/images/pdp/attachments/six-in-one-bucket-auger-.png",
    "/images/Log-Grappler.webp",
    "/images/A-Type-Log-Grappler.webp",
    "/images/Pallet-Fork.webp",
    "/images/Rear-Larger-Bucket.webp",
    "/images/Hammer.webp",
    "/images/Auger.webp",
    "/images/Rear-Claw-Grappler.webp",
    "/images/Rear-Ripper.webp",
    "/images/Trench-Bucket.webp",
  ]);
  replaceComingSoonQueue(path.join(root, "src/app/contactus/page.tsx"), ["/images/ContactUsBanner.jpeg"]);
  replaceComingSoonQueue(path.join(root, "src/app/layout.tsx"), ["/images/pdpsouthAfricaNew.webp"]);
  replaceComingSoonQueue(path.join(root, "src/app/backhoe-loader/page.tsx"), [
    "/images/southafricapdpBanner.webp",
    "/images/southafricapdpBanner.webp",
    "/images/southafricapdpBanner.webp",
  ]);
  replaceComingSoonQueue(path.join(root, "src/components/findparts/PartsSearch.tsx"), ["/images/serial-img.jpg"]);
  replaceComingSoonQueue(path.join(root, "src/components/home/DeliverSlider.tsx"), ["/images/invertedMark.svg"]);
  replaceComingSoonQueue(path.join(root, "src/styles/home.css"), ["/images/DANNIIEX420inaLuxuryShowroom.png"]);
}

leftover = countComingSoon();

// 6) Remove coming-soon asset if unused
if (leftover.count === 0) {
  const cs = path.join(imagesRoot, "coming-soon.png");
  if (fs.existsSync(cs)) fs.unlinkSync(cs);
}

console.log(
  JSON.stringify(
    {
      copiedImages: copied,
      aligned,
      mixerRestored,
      concreteRestored,
      remainingComingSoon: leftover.count,
      remainingFiles: leftover.files,
    },
    null,
    2,
  ),
);
