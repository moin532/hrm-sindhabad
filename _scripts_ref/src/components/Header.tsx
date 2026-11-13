"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { primaryNav } from "@/lib/navigation";
import { getPreference, openRegionModal } from "@/lib/region";

const SCROLL_THRESHOLD = 48;

function subscribeScroll(callback: () => void) {
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      callback();
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}

const getScrolled = () => window.scrollY > SCROLL_THRESHOLD;

export default function Header() {
  const pathname = usePathname();
  const scrolled = useSyncExternalStore(subscribeScroll, getScrolled, () => false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoverHref, setHoverHref] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [langLabel, setLangLabel] = useState("EN");
  const titleId = useId();

  const solidPaths = ["/parts", "/findparts", "/findpartdetails", "/parts-enquiry", "/my-account", "/contact", "/contactus"];
  const forceSolid = solidPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const pref = getPreference();
    setLangLabel((pref?.language || "en").toUpperCase());
  }, [pathname, menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.documentElement.classList.toggle("lux-menu-open", menuOpen);
    return () => document.documentElement.classList.remove("lux-menu-open");
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const activeImage =
    primaryNav.find((item) => item.href === hoverHref)?.image ||
    primaryNav.find((item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href)))?.image ||
    primaryNav[0].image;

  const activeAlt =
    primaryNav.find((item) => item.href === hoverHref)?.imageAlt ||
    primaryNav.find((item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href)))?.imageAlt ||
    primaryNav[0].imageAlt;

  const overlay =
    mounted &&
    createPortal(
      <div className={`lux-nav ${menuOpen ? "lux-nav_open" : ""}`} aria-hidden={!menuOpen}>
        <div className="lux-nav_panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <div className="lux-nav_close_wrap">
            <button type="button" className="lux-nav_close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <span aria-hidden="true">✕</span>
              Close
            </button>
          </div>
          <div className="lux-nav_list_wrap">
            <h2 id={titleId} className="visually-hidden">
              Site navigation
            </h2>
            <ul className="lux-nav_list" onMouseLeave={() => setHoverHref(null)}>
              {primaryNav.map((item) => {
                const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`lux-nav_link ${active ? "lux-nav_link_active" : ""}`}
                      onClick={() => setMenuOpen(false)}
                      onMouseEnter={() => setHoverHref(item.href)}
                      onFocus={() => setHoverHref(item.href)}
                    >
                      <span className="lux-nav_num">{item.number}</span>
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="lux-nav_media" aria-hidden="true">
            {activeImage ? (
              <Image
                key={activeImage}
                src={activeImage}
                alt={activeAlt || ""}
                fill
                sizes="50vw"
                className="lux-nav_media_img lux-nav_media_img_visible"
                priority={menuOpen}
              />
            ) : null}
            <div className="lux-nav_media_veil" />
          </div>
        </div>
      </div>,
      document.body,
    );

  return (
    <>
      <header className={`lux-header ${scrolled || forceSolid || menuOpen ? "lux-header_scrolled" : ""}`}>
        <div className="lux-header_bar">
          <div className="lux-header_left">
            <button
              type="button"
              className="lux-menu_trigger"
              aria-expanded={menuOpen}
              aria-controls={titleId}
              onClick={() => setMenuOpen(true)}
            >
              <span className="lux-burger" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              Menu
            </button>
          </div>
          <div className="lux-header_center">
            <Link href="/" className="lux-logo" aria-label="DANNII home">
              <Image src="/images/danni_logo.png" alt="DANNII" width={180} height={48} priority />
            </Link>
          </div>
          <div className="lux-header_right">
            <button type="button" className="lux-lang_btn" onClick={() => openRegionModal()} aria-label="Change language">
              {langLabel}
              <span className="lux-lang_chevron" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      {overlay}
    </>
  );
}
