import type { jsPDF as JsPDF } from "jspdf";
import type { DownloadRecord } from "@/lib/downloads";

type RGB = [number, number, number];

const RED: RGB = [209, 32, 23];
const BLACK: RGB = [35, 35, 35];
const GREY: RGB = [140, 129, 125];
const DARK_GREY: RGB = [85, 85, 85];
const PANEL: RGB = [249, 249, 249];
const CHIP: RGB = [238, 238, 238];
const RULE: RGB = [220, 218, 218];
const WHITE: RGB = [255, 255, 255];
const HEADING: RGB = [90, 90, 90];

const FONT = "Montserrat";
const FONT_FILES = [
  { path: "/fonts/Montserrat-Regular.ttf", vfs: "Montserrat-Regular.ttf", style: "normal" },
  { path: "/fonts/Montserrat-Bold.ttf", vfs: "Montserrat-Bold.ttf", style: "bold" },
];

const COLUMNS = { image: 22, partName: 46, categoryCenter: 123, partNumber: 150, qty: 184 };

let fontsPromise: Promise<{ vfs: string; style: string; base64: string }[]> | null = null;

function loadFonts() {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async (font) => {
      const res = await fetch(font.path);
      if (!res.ok) throw new Error(`Font missing: ${font.path}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { ...font, base64: btoa(binary) };
    }),
  ).catch((err) => {
    fontsPromise = null;
    throw err;
  });
  return fontsPromise;
}

function setFont(doc: JsPDF, weight: "normal" | "bold" | "semibold" = "normal", size?: number) {
  const style = weight === "semibold" ? "bold" : weight;
  try {
    doc.setFont(FONT, style);
  } catch {
    doc.setFont("helvetica", style);
  }
  if (size) doc.setFontSize(size);
}

const text = (doc: JsPDF, c: RGB) => doc.setTextColor(...c);
const fill = (doc: JsPDF, c: RGB) => doc.setFillColor(...c);
const draw = (doc: JsPDF, c: RGB) => doc.setDrawColor(...c);

function formatDate(date = new Date()) {
  return `${String(date.getDate()).padStart(2, "0")} / ${String(date.getMonth() + 1).padStart(2, "0")} / ${date.getFullYear()}`;
}

function imageFormat(dataUrl: string) {
  if (dataUrl.startsWith("data:image/png")) return "PNG";
  if (dataUrl.startsWith("data:image/webp")) return "WEBP";
  return "JPEG";
}

function loadImage(src: string | null, maxSize = 120): Promise<{ dataUrl: string; ratio: number } | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth || maxSize;
        const h = img.naturalHeight || maxSize;
        const scale = Math.min(1, maxSize / Math.max(w, h));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext("2d")!;
        const png = /\.png($|\?)/i.test(src);
        if (!png) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ dataUrl: canvas.toDataURL(png ? "image/png" : "image/jpeg", 0.72), ratio: w / h });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function tableHeader(doc: JsPDF, y: number) {
  fill(doc, BLACK);
  doc.rect(18, y, 174, 9, "F");
  setFont(doc, "semibold", 8);
  text(doc, WHITE);
  const headers: { label: string; x: number; align?: "center" | "right" }[] = [
    { label: "Image", x: COLUMNS.image },
    { label: "Part Name", x: COLUMNS.partName },
    { label: "Part Category", x: COLUMNS.categoryCenter, align: "center" },
    { label: "Part Number", x: COLUMNS.partNumber },
    { label: "Qty", x: COLUMNS.qty, align: "right" },
  ];
  headers.forEach((h) => doc.text(h.label, h.x, y + 6, h.align ? { align: h.align } : undefined));
  return y + 9;
}

export async function buildCartPdf(record: DownloadRecord) {
  const { jsPDF } = await import("jspdf");
  const created = new Date(record.createdAt);
  const dateLabel = formatDate(created);
  const [logo, thumbs] = await Promise.all([
    loadImage("/images/danni_logo.png", 360),
    Promise.all(record.items.map(async (item) => [item.key, await loadImage(item.image, 96)] as const)),
  ]);
  const thumbByKey = new Map(thumbs);

  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  try {
    (await loadFonts()).forEach((f) => {
      doc.addFileToVFS(f.vfs, f.base64);
      doc.addFont(f.vfs, FONT, f.style);
    });
  } catch (err) {
    console.warn("Montserrat PDF fonts unavailable, falling back to Helvetica:", err);
  }

  if (logo) {
    const logoWidth = 34;
    doc.addImage(logo.dataUrl, imageFormat(logo.dataUrl), 18, 14, logoWidth, logoWidth / logo.ratio);
  } else {
    setFont(doc, "bold", 22);
    text(doc, BLACK);
    doc.text("DANNII", 18, 24);
  }
  setFont(doc, "semibold", 13);
  text(doc, HEADING);
  const heading = "PARTS ORDER DOCUMENT";
  doc.text(heading, 192, 18, { align: "right" });
  const metaX = 192 - doc.getTextWidth(heading);
  setFont(doc, "normal", 9);
  text(doc, GREY);
  doc.text(`Order #${record.orderNumber}`, metaX, 25);
  doc.text(`Date: ${dateLabel}`, metaX, 30);

  setFont(doc, "bold", 11);
  text(doc, BLACK);
  doc.text("PARTS LIST", 18, 44);
  draw(doc, RED);
  doc.setLineWidth(0.35);
  doc.line(18, 46.5, 36, 46.5);

  let y = tableHeader(doc, 52);
  record.items.forEach((item) => {
    if (y > 250) {
      doc.addPage();
      y = tableHeader(doc, 20);
    }
    const thumb = thumbByKey.get(item.key);
    if (thumb) doc.addImage(thumb.dataUrl, imageFormat(thumb.dataUrl), COLUMNS.image, y + 3.5, 11, 11);
    else {
      fill(doc, CHIP);
      doc.rect(COLUMNS.image, y + 3.5, 11, 11, "F");
    }
    const baseline = y + 10.2;
    setFont(doc, "bold", 8.5);
    text(doc, BLACK);
    doc.text(String(item.partName || "—").slice(0, 36), COLUMNS.partName, baseline);

    const category = String(item.categoryName || "Parts").slice(0, 18);
    setFont(doc, "normal", 8.5);
    const chipWidth = Math.min(doc.getTextWidth(category) + 11, 34);
    fill(doc, CHIP);
    doc.roundedRect(COLUMNS.categoryCenter - chipWidth / 2, y + 6, chipWidth, 6, 0.8, 0.8, "F");
    text(doc, BLACK);
    doc.text(category, COLUMNS.categoryCenter, baseline, { align: "center" });
    doc.text(String(item.partNumber || "—"), COLUMNS.partNumber, baseline);
    setFont(doc, "bold", 9);
    doc.text(String(item.qty || 1), COLUMNS.qty, baseline, { align: "right" });

    draw(doc, RULE);
    doc.setLineWidth(0.25);
    doc.line(18, y + 18, 192, y + 18);
    y += 18;
  });

  y += 12;
  if (y > 232) {
    doc.addPage();
    y = 20;
  }
  fill(doc, PANEL);
  doc.rect(18, y, 174, 48, "F");
  fill(doc, RED);
  doc.rect(18, y, 1.2, 48, "F");
  setFont(doc, "bold", 9);
  text(doc, BLACK);
  doc.text("CUSTOMER DETAILS", 26, y + 8);

  const left: [string, string][] = [
    ["Full Name", ""],
    ["Phone Number", ""],
    ["Date of Purchase", dateLabel],
    ["Work Description", ""],
  ];
  const right: [string, string][] = [
    ["Email Address", ""],
    ["Dealer ID", ""],
    ["Selling Dealer", ""],
  ];
  const row = (label: string, value: string, x: number, rowY: number) => {
    setFont(doc, "normal", 8);
    text(doc, DARK_GREY);
    const prefix = `${label}  –  `;
    doc.text(prefix, x, rowY);
    text(doc, BLACK);
    doc.text(value, x + doc.getTextWidth(prefix), rowY);
  };
  left.forEach(([l, v], i) => row(l, v, 26, y + 16 + 7.5 * i));
  right.forEach(([l, v], i) => row(l, v, 107, y + 16 + 7.5 * i));

  return doc;
}

export async function downloadCartPdf(record: DownloadRecord) {
  const doc = await buildCartPdf(record);
  doc.save(record.fileName);
}
