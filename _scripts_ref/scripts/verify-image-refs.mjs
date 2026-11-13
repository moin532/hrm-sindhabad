import fs from "fs";
import path from "path";

const root = path.resolve("c:/Users/91810/Documents/projets/Dannii");
const re = /(?:https?:\/\/www\.danniimachine\.com)?\/images\/[A-Za-z0-9_./%-]+/g;
const textExts = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".json"]);

function walk(dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".next") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walk(full));
    else if (textExts.has(path.extname(ent.name).toLowerCase())) out.push(full);
  }
  return out;
}

const missing = new Set();
const ok = new Set();
for (const file of walk(path.join(root, "src"))) {
  const text = fs.readFileSync(file, "utf8");
  let m;
  while ((m = re.exec(text))) {
    const local = m[0].replace("https://www.danniimachine.com", "");
    const abs = path.join(root, "public", local.replace(/^\//, ""));
    if (fs.existsSync(abs)) ok.add(local);
    else missing.add(`${local} <- ${path.relative(root, file)}`);
  }
}
console.log(JSON.stringify({ ok: ok.size, missing: missing.size, missingList: [...missing] }, null, 2));
