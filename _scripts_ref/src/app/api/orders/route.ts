import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.jsonl");
const MAX_BODY_BYTES = 50_000;
const MAX_ITEMS = 200;
const MAX_FIELD = 2_000;

const str = (value: unknown, max = MAX_FIELD) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ success: false, message: "Request is too large." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || !Array.isArray(body.items)) {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }
  if (body.items.length === 0 || body.items.length > MAX_ITEMS) {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const items = body.items
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      partNumber: str(item.partNumber),
      partName: str(item.partName),
      categoryName: str(item.categoryName),
      qty: Math.max(1, Math.min(999, Math.floor(Number(item.qty) || 1))),
    }))
    .filter((item) => item.partNumber || item.partName);
  if (items.length === 0) {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const email = str(body.email, 320);
  const name = str(body.name, 200);
  if (!email || !name) {
    return Response.json({ success: false, message: "Customer details are required." }, { status: 400 });
  }

  const order = {
    type: str(body.type, 40) || "parts-enquiry",
    orderNumber: str(body.orderNumber, 40),
    fileName: str(body.fileName, 120),
    name,
    email,
    phone: str(body.phone, 40),
    dialCode: str(body.dialCode, 10),
    company: str(body.company, 200),
    role: str(body.role, 200),
    message: str(body.message, MAX_FIELD),
    items,
    receivedAt: new Date().toISOString(),
  };

  await mkdir(DATA_DIR, { recursive: true });
  await appendFile(ORDERS_FILE, `${JSON.stringify(order)}\n`, "utf8");
  return Response.json({ success: true, message: "Your request has been submitted successfully." });
}
