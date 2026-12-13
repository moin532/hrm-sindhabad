"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  Ticket,
  X,
} from "lucide-react";
import { getBreadcrumbs } from "@/config/nav";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { apiGet, apiPost, apiSwitchCompany } from "@/lib/api";
import { AIChatPanel } from "@/components/ai/AIChatPanel";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BrandMark } from "@/components/brand/BrandMark";

type AppNotification = {
  id: string;
  title: string;
  body?: string | null;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
};

type Props = {
  onMenuClick?: () => void;
};

function formatRelative(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function toTitleCase(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function initialsFrom(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

/** Thin-line AI mark — sparkle + orbit ring, gold-tinted via CSS */
function AiOrbitIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className="lux-ai-icon"
    >
      <ellipse
        cx="12"
        cy="12"
        rx="9"
        ry="5.2"
        stroke="currentColor"
        strokeWidth="1.5"
        transform="rotate(-28 12 12)"
      />
      <path
        d="M12 6.2l.85 2.55L15.4 9.6l-2.55.85L12 13l-.85-2.55L8.6 9.6l2.55-.85L12 6.2z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <circle cx="18.2" cy="8.2" r="1.05" fill="currentColor" />
      <circle cx="6.4" cy="15.2" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function TopNavbar({ onMenuClick }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const toggleLocale = useLocaleStore((s) => s.toggle);
  const { user, activeCompany, companies, accessToken, patchCompany, logout } =
    useAuthStore();
  const canUseAi = useAuthStore((st) => st.permissions.includes("ai.use"));
  const [companyOpen, setCompanyOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const knownUnreadRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const userRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const companyRef = useRef<HTMLDivElement>(null);

  const crumbs = useMemo(() => getBreadcrumbs(pathname, locale), [pathname, locale]);
  const unread = notifications.filter((n) => !n.readAt).length;

  const displayName = toTitleCase(
    (locale === "ar" ? user?.fullNameAr : user?.fullNameEn) ||
      user?.fullNameEn ||
      user?.email ||
      (locale === "ar" ? "المستخدم" : "User"),
  );
  const roleLine =
    companies.find((c) => c.id === activeCompany?.id)?.role ??
    companies.find((c) => c.isDefault)?.role ??
    "";
  const avatarLetters = initialsFrom(displayName);
  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);
  const shortcutHint = isMac ? "⌘K" : "Ctrl K";

  function playNotifySound() {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {
      /* ignore autoplay restrictions */
    }
  }

  const loadNotifications = useCallback(() => {
    if (!accessToken || !activeCompany?.id) return;
    apiGet<AppNotification[]>("/notifications", accessToken, activeCompany.id)
      .then((rows) => {
        const nextUnread = rows.filter((n) => !n.readAt).length;
        if (
          knownUnreadRef.current !== null &&
          nextUnread > knownUnreadRef.current
        ) {
          playNotifySound();
        }
        knownUnreadRef.current = nextUnread;
        setNotifications(rows);
      })
      .catch(() => setNotifications([]));
  }, [accessToken, activeCompany?.id]);

  useEffect(() => {
    loadNotifications();
    if (!accessToken || !activeCompany?.id) return;
    const timer = setInterval(loadNotifications, 15_000);
    return () => clearInterval(timer);
  }, [accessToken, activeCompany?.id, loadNotifications]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (userRef.current && !userRef.current.contains(t)) setUserOpen(false);
      if (alertsRef.current && !alertsRef.current.contains(t)) setAlertsOpen(false);
      if (searchRef.current && !searchRef.current.contains(t)) {
        setSearchOpen(false);
        // Keep expanded if the field still has text
        if (!searchQuery.trim()) setSearchExpanded(false);
      }
      if (companyRef.current && !companyRef.current.contains(t)) setCompanyOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [searchQuery]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function openSearch() {
    setSearchExpanded(true);
    setSearchOpen(true);
    requestAnimationFrame(() => searchInputRef.current?.focus());
  }

  function collapseSearch(force = false) {
    setSearchOpen(false);
    if (force || !searchQuery.trim()) setSearchExpanded(false);
  }

  function switchLocale() {
    const root = document.documentElement;
    root.classList.add("lux-locale-fade");
    window.setTimeout(() => {
      toggleLocale();
      window.setTimeout(() => root.classList.remove("lux-locale-fade"), 200);
    }, 80);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      }
      if (!typing && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        openSearch();
      }
      if (e.key === "Escape") {
        collapseSearch(true);
        setSearchQuery("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchQuery]);

  async function handleSwitch(companyId: string) {
    if (!accessToken || companyId === activeCompany?.id) {
      setCompanyOpen(false);
      return;
    }
    setBusy(true);
    try {
      const result = await apiSwitchCompany(accessToken, companyId);
      patchCompany(result);
      setCompanyOpen(false);
      router.refresh();
    } catch (error) {
      console.error(error);
    } finally {
      setBusy(false);
    }
  }

  async function markRead(n: AppNotification) {
    if (!accessToken || !activeCompany?.id) return;
    setNotifications((rows) =>
      rows.map((x) =>
        x.id === n.id ? { ...x, readAt: x.readAt ?? new Date().toISOString() } : x,
      ),
    );
    try {
      await apiPost(`/notifications/${n.id}/read`, accessToken, {}, activeCompany.id);
    } catch {
      /* keep optimistic UI */
    }
    setAlertsOpen(false);
    if (n.href) router.push(n.href);
  }

  async function markAllRead() {
    if (!accessToken || !activeCompany?.id) return;
    setNotifications((rows) =>
      rows.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
    );
    try {
      await apiPost("/notifications/read-all", accessToken, {}, activeCompany.id);
    } catch {
      /* keep optimistic UI */
    }
  }

  const q = searchQuery.toLowerCase().trim();
  const searchResults = q
    ? [
        { type: "Employees", label: "Employee directory", href: "/employees" },
        { type: "Leave", label: "Leave requests", href: "/leave" },
        { type: "Payroll", label: "Payroll runs", href: "/payroll" },
        { type: "Compliance", label: "Iqama / expiry tasks", href: "/compliance" },
        { type: "Documents", label: "Document Studio", href: "/documents" },
        { type: "Tickets", label: "Support tickets", href: "/tickets" },
        { type: "Analytics", label: "Executive analytics", href: "/analytics" },
        { type: "Analytics", label: "Analytics & reports", href: "/analytics" },
      ].filter(
        (r) =>
          r.label.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q),
      )
    : [];

  return (
    <header className={`dash-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="lux-header">
        <div className="lux-header__left">
          <button
            type="button"
            onClick={onMenuClick}
            className="lux-header__icon-btn lg:hidden"
            aria-label="Open menu"
          >
            <Menu size={18} strokeWidth={1.6} />
          </button>
          <span className="lux-header__brand flex items-center lg:hidden" aria-hidden>
            <BrandMark width={32} markId="header" />
          </span>

          <nav className="lux-header__crumbs" aria-label="Breadcrumb">
            {crumbs.map((crumb, i) => {
              const last = i === crumbs.length - 1;
              return (
                <span key={`${crumb.label}-${i}`} className="lux-header__crumb">
                  {i > 0 ? (
                    <span className="lux-header__crumb-sep" aria-hidden>
                      /
                    </span>
                  ) : null}
                  {last || !crumb.href ? (
                    <span className={`lux-header__crumb-text ${last ? "is-current" : ""}`}>
                      {crumb.label}
                    </span>
                  ) : (
                    <Link href={crumb.href} className="lux-header__crumb-link">
                      {crumb.label}
                    </Link>
                  )}
                </span>
              );
            })}
          </nav>
        </div>

        <div className="lux-header__right">
          <div className="lux-header__cluster">
          <div
            className={`lux-header__search-wrap ${searchExpanded ? "is-expanded" : ""}`}
            ref={searchRef}
          >
            <button
              type="button"
              className={`lux-header__icon-btn lux-header__search-toggle ${
                searchExpanded ? "is-hidden" : ""
              }`}
              aria-label={locale === "ar" ? "بحث" : "Search"}
              aria-expanded={searchExpanded}
              onClick={openSearch}
            >
              <Search size={16} strokeWidth={1.6} />
            </button>

            <div
              className={`lux-header__search ${searchExpanded ? "is-open" : ""}`}
              aria-hidden={!searchExpanded}
            >
              <Search size={15} strokeWidth={1.6} className="lux-header__search-icon" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                placeholder={locale === "ar" ? "بحث…" : "Search…"}
                className="lux-header__search-input"
                aria-label={locale === "ar" ? "بحث" : "Search"}
                tabIndex={searchExpanded ? 0 : -1}
              />
              <kbd className="lux-header__kbd">{shortcutHint}</kbd>
              <button
                type="button"
                className="lux-header__search-close"
                aria-label={locale === "ar" ? "إغلاق البحث" : "Close search"}
                onClick={() => {
                  setSearchQuery("");
                  collapseSearch(true);
                }}
              >
                <X size={14} strokeWidth={1.7} />
              </button>
            </div>

            {searchOpen && searchExpanded ? (
              <div className="lux-header__menu lux-header__menu--search">
                <div className="max-h-64 space-y-0.5 overflow-y-auto p-2">
                  {(searchResults.length ? searchResults : []).map((r) => (
                    <button
                      key={r.href + r.label}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchExpanded(false);
                        setSearchQuery("");
                        router.push(r.href);
                      }}
                      className="lux-header__menu-item"
                    >
                      <span>{r.label}</span>
                      <span className="lux-header__menu-meta">{r.type}</span>
                    </button>
                  ))}
                  {!q ? (
                    <p className="px-3 py-3 text-[12px] text-[var(--text-secondary)]">
                      {locale === "ar"
                        ? "اكتب للبحث في المنصة"
                        : "Type to search across the platform"}
                    </p>
                  ) : null}
                  {q && searchResults.length === 0 ? (
                    <p className="px-3 py-3 text-[12px] text-[var(--text-secondary)]">
                      {locale === "ar" ? "لا نتائج" : "No results"}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {canUseAi ? (
          <button
            type="button"
            className={`lux-header__slide lux-header__slide--ai ${
              aiOpen || pathname.startsWith("/ai") ? "is-active" : ""
            }`}
            aria-label={locale === "ar" ? "اسأل الذكاء الاصطناعي" : "Ask AI"}
            aria-pressed={aiOpen}
            onClick={() => setAiOpen(true)}
          >
            <span className="lux-header__slide-icon">
              <AiOrbitIcon size={16} />
            </span>
            <span className="lux-header__slide-label">
              {locale === "ar" ? "اسأل AI" : "Ask AI"}
            </span>
          </button>
          ) : null}

          <button
            type="button"
            className="lux-header__slide lux-header__slide--lang"
            onClick={switchLocale}
            aria-label={
              locale === "en" ? "Switch to Arabic" : "Switch to English"
            }
            lang={locale === "en" ? "ar" : "en"}
          >
            <span className="lux-header__slide-icon lux-header__lang-code">
              {locale === "en" ? "ع" : "EN"}
            </span>
            <span className="lux-header__slide-label">
              {locale === "en" ? "العربية" : "English"}
            </span>
          </button>

          <div className="relative" ref={alertsRef}>
            <button
              type="button"
              className={`lux-header__icon-btn relative ${alertsOpen ? "is-active" : ""}`}
              aria-label="Alerts"
              aria-pressed={alertsOpen}
              onClick={() => setAlertsOpen((v) => !v)}
            >
              <Bell size={16} strokeWidth={1.6} />
              {unread > 0 ? (
                <span className="lux-header__badge">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </button>
            {alertsOpen ? (
              <div className="lux-header__menu w-[min(24rem,calc(100vw-2rem))]">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
                  <h3 className="text-[13px] font-semibold text-[var(--charcoal)]">
                    {locale === "ar" ? "الإشعارات" : "Notifications"}
                  </h3>
                  <button
                    type="button"
                    className="text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--charcoal)]"
                    onClick={markAllRead}
                  >
                    {locale === "ar" ? "تعليم الكل كمقروء" : "Mark all read"}
                  </button>
                </div>
                <div className="max-h-[360px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-5 py-6 text-[12px] text-[var(--text-secondary)]">
                      {locale === "ar" ? "لا إشعارات" : "No notifications"}
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markRead(n)}
                        className={`block w-full border-b border-[var(--border-subtle)] px-5 py-3.5 text-start last:border-0 hover:bg-[var(--surface-mist)] ${
                          !n.readAt ? "bg-[var(--gold-muted)]/35" : ""
                        }`}
                      >
                        <p
                          className={`text-[13px] ${
                            !n.readAt
                              ? "font-medium text-[var(--charcoal)]"
                              : "text-[var(--charcoal)]/70"
                          }`}
                        >
                          {n.title}
                        </p>
                        {n.body ? (
                          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                            {n.body}
                          </p>
                        ) : null}
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                          {formatRelative(n.createdAt)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
          </div>

          <span className="lux-header__divider" aria-hidden />

          <div className="relative lux-header__master" ref={companyRef}>
            <button
              type="button"
              className={`lux-header__pill ${companyOpen ? "is-active" : ""}`}
              onClick={() => setCompanyOpen((v) => !v)}
              aria-expanded={companyOpen}
              aria-label="Master Key"
            >
              <span className="max-w-[9rem] truncate">
                {activeCompany
                  ? locale === "ar"
                    ? activeCompany.nameAr
                    : activeCompany.nameEn
                  : locale === "ar"
                    ? "المفتاح الرئيسي"
                    : "Master Key"}
              </span>
              <ChevronDown
                size={14}
                strokeWidth={1.7}
                className={`transition-transform ${companyOpen ? "rotate-180" : ""}`}
              />
            </button>
            {companyOpen ? (
              <div className="lux-header__menu w-64 p-2">
                {companies.map((company) => (
                  <button
                    key={company.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSwitch(company.id)}
                    className={`lux-header__menu-item flex-col !items-start gap-0.5 ${
                      company.id === activeCompany?.id ? "is-selected" : ""
                    }`}
                  >
                    <span className="text-[13px] font-semibold">
                      {locale === "ar" ? company.nameAr : company.nameEn}
                    </span>
                    <span className="text-[11px] opacity-60">{company.code}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="relative" ref={userRef}>
            <button
              type="button"
              className={`lux-header__user ${userOpen ? "is-active" : ""}`}
              aria-expanded={userOpen}
              aria-label="Account menu"
              onClick={() => setUserOpen((v) => !v)}
            >
              <span className="lux-header__avatar">{avatarLetters}</span>
              <span className="lux-header__user-meta">
                <span className="lux-header__user-name">{displayName}</span>
                {roleLine ? (
                  <span className="lux-header__user-role">{toTitleCase(roleLine.replace(/_/g, " "))}</span>
                ) : null}
              </span>
              <ChevronDown
                size={14}
                strokeWidth={1.7}
                className={`lux-header__user-chevron transition-transform ${userOpen ? "rotate-180" : ""}`}
              />
            </button>
            {userOpen ? (
              <div className="lux-header__menu w-64">
                <div className="border-b border-[var(--border-subtle)] px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="lux-header__avatar lux-header__avatar--lg">
                      {avatarLetters}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--charcoal)]">
                        {displayName}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {user?.email ?? "admin@hr360.local"}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="p-2">
                  <div className="lux-header__master-mobile">
                    <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                      {locale === "ar" ? "المفتاح الرئيسي" : "Master Key"}
                    </p>
                    {companies.map((company) => (
                      <button
                        key={company.id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setUserOpen(false);
                          void handleSwitch(company.id);
                        }}
                        className={`lux-header__menu-item flex-col !items-start gap-0.5 ${
                          company.id === activeCompany?.id ? "is-selected" : ""
                        }`}
                      >
                        <span className="text-[13px] font-semibold">
                          {locale === "ar" ? company.nameAr : company.nameEn}
                        </span>
                        <span className="text-[11px] opacity-60">{company.code}</span>
                      </button>
                    ))}
                    <div className="my-1 border-t border-[var(--border-subtle)]" />
                  </div>
                  {canUseAi ? (
                  <button
                    type="button"
                    className="lux-header__menu-item lux-header__ai-menu-item"
                    onClick={() => {
                      setUserOpen(false);
                      setAiOpen(true);
                    }}
                  >
                    <AiOrbitIcon size={14} />
                    {locale === "ar" ? "اسأل الذكاء الاصطناعي" : "Ask AI"}
                  </button>
                  ) : null}
                  <Link
                    href="/settings"
                    onClick={() => setUserOpen(false)}
                    className={`lux-header__menu-item ${
                      pathname.startsWith("/settings") ? "is-selected" : ""
                    }`}
                    aria-current={pathname.startsWith("/settings") ? "page" : undefined}
                  >
                    <Settings size={14} strokeWidth={1.6} />
                    {locale === "ar" ? "الإعدادات" : "Settings"}
                  </Link>
                  <Link
                    href="/tickets?raise=1"
                    onClick={() => setUserOpen(false)}
                    className="lux-header__menu-item"
                  >
                    <Ticket size={14} strokeWidth={1.6} />
                    {locale === "ar" ? "رفع تذكرة" : "Raise a ticket"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setUserOpen(false);
                      setLogoutOpen(true);
                    }}
                    className="lux-header__menu-item text-[#D21F1F]"
                  >
                    <LogOut size={14} strokeWidth={1.6} />
                    {locale === "ar" ? "تسجيل الخروج" : "Sign out"}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title={locale === "ar" ? "تسجيل الخروج" : "Sign out"}
        message={
          locale === "ar"
            ? "إنهاء الجلسة والعودة إلى شاشة تسجيل الدخول؟"
            : "End this session and return to the login screen?"
        }
        confirmLabel={locale === "ar" ? "خروج" : "Sign out"}
        cancelLabel={locale === "ar" ? "إلغاء" : "Cancel"}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
          router.push("/login");
        }}
      />

      {canUseAi ? <AIChatPanel open={aiOpen} onClose={() => setAiOpen(false)} /> : null}
    </header>
  );
}
