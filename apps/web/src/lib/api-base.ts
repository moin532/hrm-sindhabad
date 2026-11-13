export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export function absoluteApiUrl(pathOrUrl?: string | null) {
  if (!pathOrUrl) return "";
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) return pathOrUrl;
  if (pathOrUrl.startsWith("/api/")) {
    return `${API_BASE.replace(/\/api$/, "")}${pathOrUrl}`;
  }
  if (pathOrUrl.startsWith("/")) return `${API_BASE.replace(/\/api$/, "")}${pathOrUrl}`;
  return `${API_BASE}/${pathOrUrl}`;
}

/** Append ?token= for learn/staff JWT when opening /api/learn/files in iframe or new tab */
export function absoluteApiUrlWithToken(
  pathOrUrl?: string | null,
  token?: string | null,
) {
  const base = absoluteApiUrl(pathOrUrl);
  if (!base || !token) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}token=${encodeURIComponent(token)}`;
}
