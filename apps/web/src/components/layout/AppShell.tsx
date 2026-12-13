"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { TopNavbar } from "./TopNavbar";
import { DocumentTitle } from "@/components/seo/DocumentTitle";
import { useAuthStore } from "@/stores/auth-store";
import { applyLocaleToDocument, useLocaleStore } from "@/stores/locale-store";
import { apiRefresh } from "@/lib/api";

const STORAGE_KEY = "electi.sidebar.expanded";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const setSession = useAuthStore((s) => s.setSession);
  const logout = useAuthStore((s) => s.logout);
  const hydrated = useAuthStore((s) => s._hasHydrated);
  const locale = useLocaleStore((s) => s.locale);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);

  const isPublicPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/verify-email") ||
    pathname === "/learn" ||
    pathname.startsWith("/learn/") ||
    pathname.startsWith("/documents/verify");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  // Only mirror the language onto <html>. Never write it back to the store here: during
  // hydration `locale` is still the server default ("en") and writing it would erase the
  // user's saved Arabic choice on every full page load.
  useEffect(() => {
    applyLocaleToDocument(useLocaleStore.getState().locale);
  }, [locale]);

  useEffect(() => {
    // Safety: if persist rehydration never fires, unlock the shell
    const t = window.setTimeout(() => {
      if (!useAuthStore.getState()._hasHydrated) {
        useAuthStore.getState().setHasHydrated(true);
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === "0") setSidebarExpanded(false);
    } catch {
      /* ignore */
    }
    function onSidebar(e: Event) {
      const detail = (e as CustomEvent<{ expanded: boolean }>).detail;
      if (detail && typeof detail.expanded === "boolean") {
        setSidebarExpanded(detail.expanded);
      }
    }
    window.addEventListener("electi:sidebar", onSidebar);
    return () => window.removeEventListener("electi:sidebar", onSidebar);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    function tokenExpired(accessToken: string | null) {
      if (!accessToken) return true;
      try {
        const payload = JSON.parse(atob(accessToken.split(".")[1] ?? ""));
        const exp = Number(payload?.exp ?? 0);
        return !exp || exp * 1000 <= Date.now() + 60_000;
      } catch {
        return true;
      }
    }

    async function ensureSession() {
      if (isPublicPage) {
        if (!cancelled) setSessionReady(true);
        return;
      }
      if (!token && !refreshToken) {
        if (!cancelled) {
          setSessionReady(true);
          router.replace("/login");
        }
        return;
      }
      if (refreshToken && tokenExpired(token)) {
        try {
          const session = await Promise.race([
            apiRefresh(refreshToken),
            new Promise<never>((_, reject) =>
              window.setTimeout(() => reject(new Error("refresh-timeout")), 8000),
            ),
          ]);
          if (!cancelled) setSession(session);
        } catch {
          if (!cancelled) {
            logout();
            router.replace("/login");
          }
        }
      }
      if (!cancelled) setSessionReady(true);
    }

    void ensureSession();
    return () => {
      cancelled = true;
    };
  }, [hydrated, isPublicPage, token, refreshToken, setSession, logout, router]);

  useEffect(() => {
    if (!isPublicPage) return;
    document.documentElement.dataset.appReady = "1";
    window.dispatchEvent(new Event("electi:app-ready"));
  }, [isPublicPage]);

  useEffect(() => {
    if (isPublicPage || !hydrated || !sessionReady) return;
    document.documentElement.dataset.appReady = "1";
    window.dispatchEvent(new Event("electi:app-ready"));
  }, [isPublicPage, hydrated, sessionReady, token]);

  if (isPublicPage) {
    return (
      <>
        <DocumentTitle />
        {children}
      </>
    );
  }

  if (!hydrated || !sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[13px] text-[var(--text-secondary)]">
        Loading session…
      </div>
    );
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[13px] text-[var(--text-secondary)]">
        Redirecting to login…
      </div>
    );
  }

  const sideW = sidebarExpanded
    ? "var(--sidebar-width)"
    : "var(--sidebar-width-collapsed)";

  return (
    <div
      className="relative flex min-h-screen bg-[var(--background)]"
      data-app-shell
      data-sidebar={sidebarExpanded ? "expanded" : "collapsed"}
      style={{ ["--shell-sidebar" as string]: sideW }}
    >
      <DocumentTitle />
      <aside
        className="lux-aside fixed inset-y-0 start-0 z-[60] hidden h-screen lg:block"
        style={{ width: sideW }}
        aria-label="Primary"
      >
        <Sidebar />
      </aside>

      <div
        className="flex min-h-screen w-full min-w-0 flex-1 flex-col transition-[margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:ms-[var(--shell-sidebar)]"
      >
        <TopNavbar onMenuClick={() => setMobileOpen(true)} />
        <main key={locale} className="relative z-0 min-w-0 flex-1 overflow-x-clip px-[var(--page-gutter)] pb-16 pt-[var(--page-top)]">
          {children}
        </main>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div
            className="absolute inset-0 bg-[var(--charcoal-deep)]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div
            className="absolute inset-y-0 start-0 flex h-full w-[min(22rem,92vw)] flex-col overflow-hidden rounded-e-[1.5rem] bg-[#ffffff] shadow-[var(--shadow-float)]"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <Sidebar forceExpanded onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
