"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AssemblyPart } from "@/lib/assemblies";
import { addCartItem, type AddCartItem } from "@/lib/cart";

type PartDetailProps = {
  assembly: { title: string; status: string; diagramImage: string; imageAlt: string };
  partsList: AssemblyPart[];
};

const PAGE_STEP = 8;
const MOBILE_QUERY = "(max-width: 991px)";

const FAQ_ITEMS = [
  {
    id: "order",
    question: "How can I order this part?",
    answer:
      "Add your desired parts to your cart, confirm the list, and submit an enquiry with your details. Our team will contact you with a quote and further assistance.",
  },
  {
    id: "shipping",
    question: "What are the shipping options and costs for this part?",
    answer:
      "Shipping options vary by region and part availability. After you submit your parts list, our team will provide shipping estimates and delivery timelines tailored to your location.",
  },
  {
    id: "dealers",
    question: "What if I am not able to find my desired parts near my location or dealers?",
    answer:
      "Contact our parts support team at parts@danniimachine.com with your machine details and part numbers. We can help locate alternatives or arrange delivery through authorized dealers.",
  },
];

const EMAIL_PATTERN = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;

function subscribeMobile(callback: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}
const getIsMobile = () => window.matchMedia(MOBILE_QUERY).matches;

/** The first part whose image file number matches its sort order, else the first part with an image. */
function getInitialActivePart(list: AssemblyPart[]) {
  if (!list.length) return null;
  const withImage = list.filter((p) => p.image);
  if (!withImage.length) return list[0];
  return (
    withImage.find((p) => {
      const match = ((p.image || "").split("/").pop() || "").match(/_(\d+)(?:-\d+)?\.(?:jpe?g|png|webp)$/i);
      return match && parseInt(match[1], 10) === p.sortOrder;
    }) || withImage[0]
  );
}

function BackIcon() {
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" fill="none" aria-hidden="true">
      <path d="M6 1L1 6M1 6L6 11M1 6H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 15 15" fill="none" aria-hidden="true">
      <path
        d="M0.75 1H2.5L3.6 9.2C3.66 9.66 4.06 10 4.52 10H11.2C11.65 10 12.04 9.68 12.12 9.24L13 4.5H3.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5" cy="12.5" r="1.1" fill="currentColor" />
      <circle cx="11" cy="12.5" r="1.1" fill="currentColor" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M9 3.5v11M3.5 9h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3.5 9h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function renderAnswer(answer: string) {
  return answer.split(EMAIL_PATTERN).map((chunk, i) =>
    chunk.includes("@") ? (
      <a key={`${chunk}-${i}`} href={`mailto:${chunk}`}>
        {chunk}
      </a>
    ) : (
      chunk
    ),
  );
}

export default function PartDetail({ assembly, partsList }: PartDetailProps) {
  const [activeId, setActiveId] = useState(() => getInitialActivePart(partsList)?.id ?? partsList[0]?.id);
  const [openFaq, setOpenFaq] = useState(0);
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [diagramLoading, setDiagramLoading] = useState(true);
  const isMobile = useSyncExternalStore(subscribeMobile, getIsMobile, () => false);
  const loadedImages = useRef(new Set<string>());
  const tableScrollRef = useRef<HTMLDivElement>(null);

  const preloadImage = useCallback((src: string | null | undefined) => {
    if (!src || loadedImages.current.has(src)) return;
    loadedImages.current.add(src);
    const img = new window.Image();
    img.onerror = () => loadedImages.current.delete(src);
    img.src = src;
  }, []);

  useEffect(() => {
    partsList.slice(0, 3).forEach((p) => preloadImage(p.image));
    const root = tableScrollRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) preloadImage((entry.target as HTMLElement).dataset.partImage);
        });
      },
      { root, rootMargin: "100px 0px", threshold: 0 },
    );
    root.querySelectorAll("[data-part-image]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [partsList, preloadImage]);

  const activePart = partsList.find((p) => String(p.id) === String(activeId)) || partsList[0];
  const displaySrc = activePart?.image || assembly.diagramImage;
  const displayAlt = activePart?.imageAlt || assembly.imageAlt || "Exploded view diagram";

  const highlightPart = (part: AssemblyPart) => {
    if (part.image) preloadImage(part.image);
    const index = partsList.findIndex((p) => p.id === part.id);
    for (let i = Math.max(0, index - 2); i <= Math.min(partsList.length - 1, index + 2); i += 1) {
      preloadImage(partsList[i]?.image);
    }
    if (part.image && part.image !== displaySrc) setDiagramLoading(true);
    setActiveId(part.id);
  };

  const addToCart = (item: AddCartItem) => {
    addCartItem({ ...item, image: item.image || assembly.diagramImage, imageAlt: item.imageAlt || item.partName });
  };

  const rows = isMobile ? partsList.slice(0, visibleCount) : partsList;
  const showLoadMore = isMobile && visibleCount < partsList.length;

  return (
    <div className="pd-fpd_page">
      <section className="pd-fpd_main" aria-label="Part assembly details">
        <div className="pd-fpd_main_inner wrapper">
          <div className="pd-fpd_card">
            <Link href="/parts" className="pd-fpd_back_link">
              <BackIcon />
              Back to Search Results
            </Link>
            <div className="pd-fpd_header">
              <h1 className="pd-fpd_title">{assembly.title}</h1>
              <span className="pd-fpd_status_badge">{assembly.status}</span>
            </div>
            <div className="pd-fpd_content">
              <div className="pd-fpd_diagram_col">
                <h2 className="pd-fpd_section_title">Exploded View Diagram</h2>
                <div className="pd-fpd_diagram_wrap">
                  <div className="pd-fpd_diagram_image" aria-busy={diagramLoading}>
                    <Image
                      key={displaySrc}
                      src={displaySrc}
                      alt={displayAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="pd-fpd_diagram_img pd-fpd_diagram_img_contain"
                      priority
                      onLoad={() => setDiagramLoading(false)}
                    />
                    {diagramLoading && (
                      <div className="pd-fpd_diagram_loader" role="status" aria-label="Loading diagram">
                        <span className="pd-fpd_diagram_spinner" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="pd-fpd_table_col">
                <h2 className="pd-fpd_section_title">Parts List</h2>
                <div className="pd-fpd_table_scroll" ref={tableScrollRef}>
                  <table className="pd-fpd_table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Part Number</th>
                        <th scope="col">Part Name</th>
                        <th scope="col">Qty</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((part) => {
                        const active = String(activeId) === String(part.id);
                        return (
                          <tr
                            key={part.id}
                            data-part-image={part.image || ""}
                            className={active ? "pd-fpd_row_active" : ""}
                            onClick={() => highlightPart(part)}
                            onMouseEnter={() => highlightPart(part)}
                          >
                            <td data-label="#">
                              <span className={`pd-fpd_row_badge ${active ? "pd-fpd_row_badge_active" : ""}`}>{part.sortOrder ?? part.id}</span>
                            </td>
                            <td data-label="Part Number">{part.partNumber}</td>
                            <td data-label="Part Name">{part.partName}</td>
                            <td data-label="Qty">{part.qty}</td>
                            <td data-label="Action">
                              <button
                                type="button"
                                className="pd-fpd_add_btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToCart({
                                    id: part.partNumber || part.id,
                                    partNumber: part.partNumber,
                                    partName: part.partName,
                                    categoryName: part.categoryName,
                                    image: part.image,
                                    imageAlt: part.imageAlt,
                                  });
                                }}
                              >
                                <CartIcon />
                                Add
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {showLoadMore && (
                  <div className="pd-fpd_loadmore_wrap">
                    <button
                      type="button"
                      className="pd-fpd_loadmore_btn"
                      onClick={() => setVisibleCount((n) => Math.min(n + PAGE_STEP, partsList.length))}
                    >
                      Load More
                      <span className="pd-fpd_loadmore_count">({partsList.length - visibleCount} more)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pd-fpd_faq" aria-labelledby="fpd-faq-heading">
        <div className="pd-fpd_faq_inner wrapper">
          <h2 id="fpd-faq-heading" className="pd-fpd_faq_heading">
            Frequently Asked Questions
          </h2>
          <ul className="pd-fpd_faq_list">
            {FAQ_ITEMS.map((item, index) => {
              const open = openFaq === index;
              const panelId = `fpd-faq-panel-${item.id}`;
              const triggerId = `fpd-faq-trigger-${item.id}`;
              return (
                <li key={item.id} className={`pd-fpd_faq_item ${open ? "pd-fpd_faq_item_open" : ""}`}>
                  <h3 className="pd-fpd_faq_question_heading">
                    <button
                      type="button"
                      id={triggerId}
                      className="pd-fpd_faq_trigger"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setOpenFaq((current) => (current === index ? -1 : index))}
                    >
                      <span className="pd-fpd_faq_question">{item.question}</span>
                      <span className="pd-fpd_faq_icon" aria-hidden="true">
                        <span className={`pd-fpd_faq_icon_symbol ${!open ? "pd-fpd_faq_icon_symbol_active" : ""}`}>
                          <PlusIcon />
                        </span>
                        <span className={`pd-fpd_faq_icon_symbol ${open ? "pd-fpd_faq_icon_symbol_active" : ""}`}>
                          <MinusIcon />
                        </span>
                      </span>
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    className={`pd-fpd_faq_panel ${open ? "pd-fpd_faq_panel_open" : ""}`}
                    role="region"
                    aria-labelledby={triggerId}
                    aria-hidden={!open}
                  >
                    <div className="pd-fpd_faq_panel_inner">
                      <p className="pd-fpd_faq_answer">{renderAnswer(item.answer)}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
