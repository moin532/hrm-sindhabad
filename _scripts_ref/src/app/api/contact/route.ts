import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const ENQUIRIES_FILE = path.join(DATA_DIR, "enquiries.jsonl");
const ALLOWED_TYPES = new Set(["contact-us", "become-distributor", "find-distributor", "subscription"]);
const MAX_BODY_BYTES = 10_000;
const MAX_FIELD_LENGTH = 2_000;

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ success: false, message: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const entry: Record<string, string> = {};
  for (const [key, value] of Object.entries(body)) {
    if (typeof value !== "string") continue;
    entry[key] = value.trim().slice(0, MAX_FIELD_LENGTH);
  }
  if (!ALLOWED_TYPES.has(entry.type) || !entry.email) {
    return Response.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  await mkdir(DATA_DIR, { recursive: true });
  await appendFile(ENQUIRIES_FILE, `${JSON.stringify({ ...entry, receivedAt: new Date().toISOString() })}\n`, "utf8");

  const message = entry.type === "subscription" ? "Subscribed successfully." : "Your request has been submitted successfully.";
  return Response.json({ success: true, message });
}
