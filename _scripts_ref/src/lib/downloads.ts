import type { CartItem } from "@/lib/cart";

export type DownloadRecord = {
  id: string;
  fileName: string;
  createdAt: string;
  createdAtLabel: string;
  orderNumber: string;
  items: CartItem[];
};

const DOWNLOADS_KEY = "danni-cart-downloads";

const pad = (n: number) => String(n).padStart(2, "0");

export function getDownloads(): DownloadRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(DOWNLOADS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addDownloadRecord(items: CartItem[]): DownloadRecord {
  const now = new Date();
  const stamp = [now.getFullYear() % 100, now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
    .map(pad)
    .join("");
  const record: DownloadRecord = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName: `danni_cart_list_download_${stamp}.pdf`,
    createdAt: now.toISOString(),
    createdAtLabel: now.toLocaleString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }),
    orderNumber: `DOC-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`,
    items: items.map((i) => ({ ...i })),
  };
  localStorage.setItem(DOWNLOADS_KEY, JSON.stringify([record, ...getDownloads()]));
  return record;
}
