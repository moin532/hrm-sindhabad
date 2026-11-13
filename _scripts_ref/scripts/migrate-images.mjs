import fs from "fs";
import path from "path";
import sharp from "sharp";

const root = path.resolve("c:/Users/91810/Documents/projets/Dannii");
const newRoot = path.join(root, "public", "DANNI NEW IMAGES");
const imagesRoot = path.join(root, "public", "images");
const comingSoonRel = "/images/coming-soon.png";
const comingSoonAbs = path.join(imagesRoot, "coming-soon.png");

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".ico"]);

function walk(dir, base = dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walk(full, base));
    else out.push({ full, rel: path.relative(base, full).split(path.sep).join("/") });
  }
  return out;
}

function stem(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return base.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function rmrf(dir) {
  if (!fs.existsSync(dir)) return;
  fs.rmSync(dir, { recursive: true, force: true });
}

async function makeComingSoon() {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1a1a1a"/>
      <stop offset="100%" stop-color="#2e2e2e"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#g)"/>
  <rect x="60" y="60" width="1480" height="880" fill="none" stroke="#ffffff22" stroke-width="2"/>
  <text x="800" y="470" text-anchor="middle" fill="#f0c24b" font-family="Arial, Helvetica, sans-serif" font-size="28" letter-spacing="10">DANNI</text>
  <text x="800" y="560" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="72" font-weight="600" letter-spacing="8">COMING SOON</text>
  <text x="800" y="630" text-anchor="middle" fill="#ffffff88" font-family="Arial, Helvetica, sans-serif" font-size="22" letter-spacing="4">Image unavailable</text>
</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(comingSoonAbs);
}

async function main() {
  const newFiles = walk(newRoot).filter((f) => IMAGE_EXTS.has(path.extname(f.full).toLowerCase()));
  const byStem = new Map();
  for (const f of newFiles) {
    const s = stem(f.rel);
    if (!byStem.has(s)) byStem.set(s, f);
    const bs = stem(path.basename(f.rel));
    if (!byStem.has(bs)) byStem.set(bs, f);
  }

  const aliases = {
    dannilogo: "danniilogo",
    dannni: "danniilogo",
    marqueemixerimg: "whiteandredconcretemixertruckicon",
  };

  rmrf(imagesRoot);
  ensureDir(imagesRoot);
  await makeComingSoon();

  const copiedByStem = new Map();
  for (const f of newFiles) {
    const parts = f.rel.split("/");
    const file = parts.pop();
    const dir = parts.map((p) => p.replace(/\s+/g, "-")).join("/");
    const ext = path.extname(file);
    const name = path.basename(file, ext).replace(/\s+/g, "").trim() || "image";
    const destRel = (dir ? `${dir}/` : "") + name + ext.toLowerCase();
    const destAbs = path.join(imagesRoot, destRel);
    ensureDir(path.dirname(destAbs));
    fs.copyFileSync(f.full, destAbs);
    const pub = `/images/${destRel}`;
    copiedByStem.set(stem(f.rel), pub);
    copiedByStem.set(stem(path.basename(f.rel)), pub);
    copiedByStem.set(stem(name), pub);
  }

  const logoSrc = byStem.get("danniilogo");
  if (logoSrc) {
    fs.copyFileSync(logoSrc.full, path.join(imagesRoot, "danni_logo.png"));
    copiedByStem.set("dannilogo", "/images/danni_logo.png");
    copiedByStem.set("dannni", "/images/danni_logo.png");
  }

  const favSrc = byStem.get("dannifaviicon");
  if (favSrc) {
    const favBuf = fs.readFileSync(favSrc.full);
    await sharp(favBuf)
      .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(root, "src/app/icon.png"));
    await sharp(favBuf)
      .resize(180, 180, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(root, "src/app/apple-icon.png"));
    await sharp(favBuf)
      .resize(32, 32, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(root, "src/app/favicon.ico"));
  }

  function resolveOldPath(oldPath) {
    const rel = oldPath.replace(/^\/images\//, "");
    const s = stem(path.basename(rel));
    const aliasStem = aliases[s] || s;
    if (copiedByStem.has(aliasStem)) return copiedByStem.get(aliasStem);
    if (copiedByStem.has(s)) return copiedByStem.get(s);
    const relStem = stem(rel);
    if (copiedByStem.has(relStem)) return copiedByStem.get(relStem);
    return comingSoonRel;
  }

  const textExts = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".json", ".md", ".html"]);
  const pathRe = /(?:https?:\/\/www\.danniimachine\.com)?\/images\/[A-Za-z0-9_./%-]+/g;

  const remaps = new Map();
  let filesChanged = 0;
  let refsUpdated = 0;
  let matched = 0;
  let coming = 0;

  function processFile(file) {
    if (!textExts.has(path.extname(file).toLowerCase())) return;
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes("/images/")) return;
    const next = text.replace(pathRe, (full) => {
      const isAbs = full.startsWith("http");
      const local = isAbs ? full.replace("https://www.danniimachine.com", "") : full;
      if (local === comingSoonRel) return full;
      let mapped = remaps.get(local);
      if (!mapped) {
        mapped = resolveOldPath(local);
        remaps.set(local, mapped);
        if (mapped === comingSoonRel) coming += 1;
        else matched += 1;
      }
      refsUpdated += 1;
      return isAbs ? `https://www.danniimachine.com${mapped}` : mapped;
    });
    if (next !== text) {
      fs.writeFileSync(file, next);
      filesChanged += 1;
    }
  }

  function walkFiles(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === "node_modules" || ent.name === ".next") continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkFiles(full);
      else processFile(full);
    }
  }

  walkFiles(path.join(root, "src"));

  const report = {
    newFiles: newFiles.length,
    filesChanged,
    refsUpdated,
    matchedPaths: matched,
    comingSoonPaths: coming,
    remaps: Object.fromEntries([...remaps.entries()].sort()),
  };
  fs.writeFileSync(path.join(root, "image-migration-report.json"), JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        newFiles: report.newFiles,
        filesChanged,
        refsUpdated,
        matchedPaths: matched,
        comingSoonPaths: coming,
        sampleMatched: [...remaps.entries()].filter(([, v]) => v !== comingSoonRel).slice(0, 25),
        sampleComing: [...remaps.entries()].filter(([, v]) => v === comingSoonRel).slice(0, 20),
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
