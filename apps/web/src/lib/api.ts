const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export type LoginResponse = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; fullNameEn: string; fullNameAr?: string | null };
  activeCompany: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    logoUrl?: string | null;
  };
  companies: Array<{
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    role: string;
    isDefault: boolean;
  }>;
  permissions: string[];
};

function authHeaders(token?: string | null, companyId?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (companyId) headers["X-Company-Id"] = companyId;
  return headers;
}

async function parseError(res: Response, path: string) {
  const body = await res.json().catch(() => ({}));
  throw new Error(body.message ?? `Request failed: ${path}`);
}

let refreshInFlight: Promise<LoginResponse | null> | null = null;

async function tryRefreshSession(): Promise<LoginResponse | null> {
  if (typeof window === "undefined") return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const raw = localStorage.getItem("electi.auth");
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { state?: { refreshToken?: string | null } };
      const refreshToken = parsed.state?.refreshToken;
      if (!refreshToken) return null;

      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return null;
      const session = (await res.json()) as LoginResponse;

      // Keep zustand persist shape in sync even before React re-renders
      const next = {
        state: {
          ...(parsed.state ?? {}),
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          user: session.user,
          activeCompany: session.activeCompany,
          companies: session.companies,
          permissions: session.permissions,
        },
        version: 0,
      };
      localStorage.setItem("electi.auth", JSON.stringify(next));

      // Update live store if available
      try {
        const { useAuthStore } = await import("@/stores/auth-store");
        useAuthStore.getState().setSession(session);
      } catch {
        /* store may not be ready */
      }

      return session;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function rawFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    throw new Error(
      msg === "Failed to fetch"
        ? `Cannot reach API (${API_BASE}). Check network or try again.`
        : msg,
    );
  }
}

async function fetchWithAuth(
  path: string,
  init: RequestInit,
  token: string,
  companyId?: string | null,
): Promise<Response> {
  const headers = {
    ...(init.headers as Record<string, string>),
    ...authHeaders(token, companyId),
  };
  let res = await rawFetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status !== 401) return res;

  const refreshed = await tryRefreshSession();
  if (!refreshed?.accessToken) return res;

  const retryHeaders = {
    ...(init.headers as Record<string, string>),
    ...authHeaders(refreshed.accessToken, companyId ?? refreshed.activeCompany?.id),
  };
  res = await rawFetch(`${API_BASE}${path}`, { ...init, headers: retryHeaders });
  return res;
}

export async function apiLogin(email: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? "Login failed");
  }
  return res.json();
}

export async function apiRefresh(refreshToken: string): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) throw new Error("Session expired");
  return res.json();
}

export async function apiMe(token: string) {
  const res = await fetchWithAuth("/auth/me", { method: "GET" }, token);
  if (!res.ok) throw new Error("Session expired");
  return res.json();
}

export async function apiSwitchCompany(token: string, companyId: string) {
  const res = await fetchWithAuth(
    "/auth/switch-company",
    { method: "POST", body: JSON.stringify({ companyId }) },
    token,
  );
  if (!res.ok) throw new Error("Unable to switch company");
  return res.json();
}

export async function apiGet<T>(
  path: string,
  token: string,
  companyId?: string | null,
): Promise<T> {
  const res = await fetchWithAuth(path, { method: "GET" }, token, companyId);
  if (!res.ok) await parseError(res, path);
  return res.json();
}

export async function apiPost<T>(
  path: string,
  token: string,
  body: unknown,
  companyId?: string | null,
): Promise<T> {
  const res = await fetchWithAuth(
    path,
    { method: "POST", body: JSON.stringify(body ?? {}) },
    token,
    companyId,
  );
  if (!res.ok) await parseError(res, path);
  return res.json();
}

export async function apiPatch<T>(
  path: string,
  token: string,
  body: unknown,
  companyId?: string | null,
): Promise<T> {
  const res = await fetchWithAuth(
    path,
    { method: "PATCH", body: JSON.stringify(body ?? {}) },
    token,
    companyId,
  );
  if (!res.ok) await parseError(res, path);
  return res.json();
}

export async function apiDelete<T = { ok: boolean }>(
  path: string,
  token: string,
  companyId?: string | null,
): Promise<T> {
  const res = await fetchWithAuth(path, { method: "DELETE" }, token, companyId);
  if (!res.ok) await parseError(res, path);
  if (res.status === 204) return { ok: true } as T;
  const text = await res.text();
  if (!text) return { ok: true } as T;
  return JSON.parse(text) as T;
}

export type MediaUploadResult = {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  byteSize: number;
  mimeType: string;
  originalName: string;
};

/** Multipart upload (do not set Content-Type — browser sets boundary). */
export async function apiUpload<T = MediaUploadResult>(
  path: string,
  token: string,
  formData: FormData,
  companyId?: string | null,
  onProgress?: (pct: number) => void,
): Promise<T> {
  if (onProgress) {
    return new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE}${path}`);
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      if (companyId) xhr.setRequestHeader("X-Company-Id", companyId);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = async () => {
        try {
          if (xhr.status === 401) {
            const refreshed = await tryRefreshSession();
            if (refreshed?.accessToken) {
              try {
                const retry = await apiUpload<T>(
                  path,
                  refreshed.accessToken,
                  formData,
                  companyId ?? refreshed.activeCompany?.id,
                );
                resolve(retry);
                return;
              } catch (err) {
                reject(err);
                return;
              }
            }
          }
          const body = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
          else reject(new Error(body.message ?? `Request failed: ${path}`));
        } catch {
          reject(new Error(`Request failed: ${path}`));
        }
      };
      xhr.onerror = () => reject(new Error(`Request failed: ${path}`));
      xhr.send(formData);
    });
  }

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (companyId) headers["X-Company-Id"] = companyId;
  let res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: formData,
  });
  if (res.status === 401) {
    const refreshed = await tryRefreshSession();
    if (refreshed?.accessToken) {
      const retryHeaders: Record<string, string> = {
        Authorization: `Bearer ${refreshed.accessToken}`,
      };
      if (companyId || refreshed.activeCompany?.id) {
        retryHeaders["X-Company-Id"] = companyId ?? refreshed.activeCompany!.id;
      }
      res = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        headers: retryHeaders,
        body: formData,
      });
    }
  }
  if (!res.ok) await parseError(res, path);
  return res.json();
}

/** Fetch an authenticated binary (e.g. /api/media/:id/file) as an object URL. */
export async function apiFetchBlobUrl(
  pathOrUrl: string,
  token: string,
  companyId?: string | null,
): Promise<string> {
  const path = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : pathOrUrl.startsWith("/api/")
      ? `${API_BASE.replace(/\/api$/, "")}${pathOrUrl}`
      : `${API_BASE}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (companyId) headers["X-Company-Id"] = companyId;
  let res = await fetch(path, { headers });
  if (res.status === 401) {
    const refreshed = await tryRefreshSession();
    if (refreshed?.accessToken) {
      const retryHeaders: Record<string, string> = {
        Authorization: `Bearer ${refreshed.accessToken}`,
      };
      if (companyId || refreshed.activeCompany?.id) {
        retryHeaders["X-Company-Id"] = companyId ?? refreshed.activeCompany!.id;
      }
      res = await fetch(path, { headers: retryHeaders });
    }
  }
  if (!res.ok) await parseError(res, pathOrUrl);
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/** Fetch a binary file with auth and open it in a new tab (PDF, etc.). */
export async function apiOpenAuthenticatedFile(
  path: string,
  token: string,
  companyId?: string | null,
): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (companyId) headers["X-Company-Id"] = companyId;
  let res = await fetch(`${API_BASE}${path}`, { headers });
  if (res.status === 401) {
    const refreshed = await tryRefreshSession();
    if (refreshed?.accessToken) {
      res = await fetch(`${API_BASE}${path}`, {
        headers: authHeaders(
          refreshed.accessToken,
          companyId ?? refreshed.activeCompany?.id,
        ) as Record<string, string>,
      });
    }
  }
  if (!res.ok) await parseError(res, path);
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.target = "_blank";
    a.rel = "noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

/** Fetch a binary file with auth and save it to disk under `fileName`. */
export async function apiDownloadAuthenticatedFile(
  path: string,
  token: string,
  fileName: string,
  companyId?: string | null,
): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (companyId) headers["X-Company-Id"] = companyId;
  let res = await fetch(`${API_BASE}${path}`, { headers });
  if (res.status === 401) {
    const refreshed = await tryRefreshSession();
    if (refreshed?.accessToken) {
      res = await fetch(`${API_BASE}${path}`, {
        headers: authHeaders(
          refreshed.accessToken,
          companyId ?? refreshed.activeCompany?.id,
        ) as Record<string, string>,
      });
    }
  }
  if (!res.ok) await parseError(res, path);
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}
