"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { render420xText } from "@/components/BrandText";
import { backhoeContent, type AnatomyMarker } from "@/lib/backhoeContent";

const content = backhoeContent.anatomy;
const MOBILE_QUERY = "(max-width: 991px)";

function subscribeMobile(callback: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}
const getIsMobile = () => window.matchMedia(MOBILE_QUERY).matches;

export default function Anatomy() {
  const tabs = content.tabs;
  const [activeTabId, setActiveTabId] = useState(tabs[0].id);
  const [activeMarkers, setActiveMarkers] = useState<Record<string, string | null>>({});
  const [lastMarker, setLastMarker] = useState<AnatomyMarker | null>(null);
  const [scattered, setScattered] = useState(false);
  const isMobile = useSyncExternalStore(subscribeMobile, getIsMobile, () => false);
  const stageRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const previousTabIndex = useRef(0);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const activeMarker = activeTab.markers.find((m) => m.id === activeMarkers[activeTab.id]) ?? null;
  const mobileMarker = activeMarker ?? activeTab.markers[0];
  const cardMarker = activeMarker ?? lastMarker;

  const selectMarker = (tabId: string, markerId: string | null) => {
    setActiveMarkers((current) => ({ ...current, [tabId]: markerId }));
    const marker = tabs.find((tab) => tab.id === tabId)?.markers.find((m) => m.id === markerId);
    if (marker) setLastMarker(marker);
  };

  useEffect(() => {
    const strip = tabsRef.current;
    const tab = tabRefs.current[activeTabId];
    if (!strip || !tab) return;
    const index = tabs.findIndex((t) => t.id === activeTabId);
    const movingBack = index < previousTabIndex.current;
    previousTabIndex.current = index;
    const stripRect = strip.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const left = movingBack ? strip.scrollLeft + (tabRect.right - stripRect.right) : strip.scrollLeft + (tabRect.left - stripRect.left);
    strip.scrollTo({ left, behavior: "smooth" });
  }, [activeTabId, tabs]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setScattered(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 },
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="bl-anatomy" aria-labelledby="anatomy-heading">
      <div className="bl-anatomy_wrapper wrapper">
        <header className="bl-anatomy_header">
          <p className="bl-section_eyebrow">{content.heading.accent}</p>
          <h2 id="anatomy-heading" className="bl-anatomy_heading">
            {content.heading.base}
          </h2>
          <span className="bl-section_rule" aria-hidden="true" />
          <p className="bl-anatomy_subheading">{render420xText(content.subheading)}</p>
        </header>
        <div className="bl-anatomy_stage" ref={stageRef}>
          <div className="bl-anatomy_machine">
            <Image
              src={content.machineImage.src}
              alt={content.machineImage.alt}
              fill
              sizes="(max-width: 991px) 100vw, 74vw"
              className="bl-anatomy_machine_image"
              priority
            />
            {activeTab.markers.map((marker, index) => {
              const active = activeMarker?.id === marker.id;
              return (
                <button
                  key={marker.id}
                  type="button"
                  className={`bl-anatomy_marker ${scattered ? "bl-anatomy_marker_scattered" : ""} ${active ? "bl-anatomy_marker_active" : ""}`}
                  style={
                    { "--marker-top": marker.top, "--marker-left": marker.left, "--marker-delay": `${90 * index}ms` } as CSSProperties
                  }
                  aria-label={marker.cardTitle}
                  aria-pressed={active}
                  onMouseEnter={() => !isMobile && selectMarker(activeTab.id, marker.id)}
                  onMouseLeave={() => !isMobile && selectMarker(activeTab.id, null)}
                  onFocus={() => !isMobile && selectMarker(activeTab.id, marker.id)}
                  onBlur={() => !isMobile && selectMarker(activeTab.id, null)}
                  onClick={() => selectMarker(activeTab.id, active ? null : marker.id)}
                >
                  <span className="bl-anatomy_marker_ring" />
                  <span className="bl-anatomy_marker_plus" />
                </button>
              );
            })}
          </div>
          <aside
            className={`bl-anatomy_side_card ${activeMarker ? "bl-anatomy_side_card_visible" : ""}`}
            aria-live="polite"
            aria-hidden={activeMarker ? "false" : "true"}
          >
            {cardMarker && (
              <div key={cardMarker.id} className="bl-anatomy_side_card_inner">
                <span className="bl-anatomy_side_card_media">
                  <Image
                    src={cardMarker.cardImage}
                    alt={cardMarker.cardImageAlt}
                    fill
                    sizes="(max-width: 991px) 220px, 300px"
                    className="bl-anatomy_side_card_image"
                  />
                </span>
                <span className="bl-anatomy_side_card_content">
                  <span className="bl-anatomy_side_card_title">{cardMarker.cardTitle}</span>
                  <span className="bl-anatomy_side_card_text">{cardMarker.cardDescription}</span>
                </span>
              </div>
            )}
          </aside>
        </div>
        <article className="bl-anatomy_mobile_info_card" aria-live="polite">
          <h3 className="bl-anatomy_mobile_info_title">{mobileMarker.cardTitle}</h3>
          <p className="bl-anatomy_mobile_info_text">{mobileMarker.cardDescription}</p>
        </article>
        <div className="bl-anatomy_tabs" role="tablist" aria-label="Machine anatomy tabs" ref={tabsRef}>
          {tabs.map((tab) => {
            const selected = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                aria-selected={selected}
                aria-controls={`anatomy-panel-${tab.id}`}
                id={`anatomy-tab-${tab.id}`}
                className={`bl-anatomy_tab ${selected ? "bl-anatomy_tab_active" : ""}`}
                onClick={() => setActiveTabId(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
