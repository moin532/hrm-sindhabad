/**
 * Compare en.json vs ar.json key trees.
 * Reports: missing keys, extra keys, Arabic values still in English (ASCII-heavy).
 * Usage: node scripts/check-i18n-keys.mjs
 * Exit 1 on missing/extra keys. English-as-Arabic values warn (exit 1 with --strict).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const messagesDir = path.resolve(__dirname, "../messages");
const strict = process.argv.includes("--strict");

function loadJson(file) {
  const full = path.join(messagesDir, file);
  if (!fs.existsSync(full)) {
    console.error(`Missing file: ${full}`);
    process.exit(1);
  }
  try {
    return JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    console.error(`Invalid JSON: ${full}`);
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

/** @returns {Record<string, string>} */
function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const pathKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      flatten(v, pathKey, out);
    } else if (typeof v === "string") {
      out[pathKey] = v;
    } else {
      out[pathKey] = String(v);
    }
  }
  return out;
}

/** Heuristic: Arabic string that still looks like English copy */
function looksEnglish(value) {
  if (!value || !value.trim()) return true;
  const trimmed = value.trim();
  // Allow short acronyms kept Latin intentionally (GOSI, WPS, IBAN…)
  if (/^[A-Z0-9][A-Z0-9.&/\-]{0,11}$/.test(trimmed)) return false;
  // Allow brand names, codes, placeholders like {count}
  const stripped = trimmed
    .replace(/\{[^}]+\}/g, "")
    .replace(/ELECTI|SAR|HR|AI|API|URL|ID|GOSI|WPS|IBAN|OTP/gi, "");
  const arabicChars = (stripped.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (stripped.match(/[A-Za-z]/g) || []).length;
  if (latinChars === 0) return false;
  if (arabicChars === 0 && latinChars >= 3) return true;
  return latinChars > arabicChars * 2 && latinChars >= 6;
}

const en = loadJson("en.json");
const ar = loadJson("ar.json");
const enFlat = flatten(en);
const arFlat = flatten(ar);
const enKeys = new Set(Object.keys(enFlat));
const arKeys = new Set(Object.keys(arFlat));

const missingInAr = [...enKeys].filter((k) => !arKeys.has(k)).sort();
const missingInEn = [...arKeys].filter((k) => !enKeys.has(k)).sort();
const englishAsArabic = [...enKeys]
  .filter((k) => arKeys.has(k) && looksEnglish(arFlat[k]))
  .map((k) => ({ key: k, en: enFlat[k], ar: arFlat[k] }))
  .sort((a, b) => a.key.localeCompare(b.key));

let failed = false;

if (missingInAr.length || missingInEn.length) {
  failed = true;
  console.error("i18n key tree mismatch between en.json and ar.json\n");
  if (missingInAr.length) {
    console.error(`Missing in ar.json (${missingInAr.length}):`);
    for (const k of missingInAr) console.error(`  - ${k}`);
  }
  if (missingInEn.length) {
    console.error(`Missing in en.json (${missingInEn.length}):`);
    for (const k of missingInEn) console.error(`  - ${k}`);
  }
  console.error("");
}

if (englishAsArabic.length) {
  const msg = `Arabic values that still look English (${englishAsArabic.length}):`;
  if (strict) {
    failed = true;
    console.error(msg);
  } else {
    console.warn(msg);
  }
  for (const row of englishAsArabic.slice(0, 80)) {
    const line = `  - ${row.key}\n      EN: ${row.en}\n      AR: ${row.ar}`;
    if (strict) console.error(line);
    else console.warn(line);
  }
  if (englishAsArabic.length > 80) {
    console.warn(`  … and ${englishAsArabic.length - 80} more`);
  }
  console.log("");
}

if (failed) process.exit(1);

console.log(
  `i18n:check OK — ${enKeys.size} leaf keys match; ${englishAsArabic.length} English-looking AR values (non-strict)`,
);
