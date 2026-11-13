"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import PartsSearch from "@/components/findparts/PartsSearch";
import { getPartDetailsPath, partMatchesQuery, type Part } from "@/lib/parts";

const PAGE_SIZE = 6;

const STATUS_LABELS: Record<string, string> = { "in-stock": "In Stock", "pre-order": "Pre-Order" };

type ProductId = "backhoe" | "mixer";

const PRODUCT_OPTIONS: { id: ProductId; label: string }[] = [
  { id: "backhoe", label: "Backhoe Loader" },
  { id: "mixer", label: "Concrete Mixer" },
];

function ArrowIcon() {
  return (
    <svg width="15" height="11" viewBox="0 0 15 11" fill="none" aria-hidden="true">
      <path d="M1 5.5H13M13 5.5L8.5 1M13 5.5L8.5 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function partProduct(part: Part): ProductId {
  const hay = [part.name, part.categoryName, part.sku, part.partNo, ...(part.tags || [])].join(" ").toLowerCase();
  if (/\b(mixer|concrete|cmx|t250)\b/.test(hay)) return "mixer";
  return "backhoe";
}

type PartsResultsProps = {
  initialParts: Part[];
  totalParts: number;
  heroStyle?: CSSProperties;
};

export default function PartsResults({ initialParts, totalParts, heroStyle }: PartsResultsProps) {
  const [results, setResults] = useState(initialParts);
  const [product, setProduct] = useState<ProductId>("backhoe");
  const [searchLabel, setSearchLabel] = useState("All Parts");
  const [total, setTotal] = useState(totalParts);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = useMemo(() => results.filter((part) => partProduct(part) === product), [results, product]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const onSearch = ({ serial, part }: { serial: string; part: string }) => {
    const serialQuery = serial.trim();
    const partQuery = part.trim();
    setVisibleCount(PAGE_SIZE);

    if (!serialQuery && !partQuery) {
      setResults(initialParts);
      setTotal(totalParts);
      setSearchLabel("All Parts");
      return;
    }

    const label = [serialQuery ? `Serial: ${serialQuery}` : null, partQuery ? `Part: ${partQuery}` : null].filter(Boolean).join(" · ");
    const matches = initialParts.filter(
      (p) => (!serialQuery || partMatchesQuery(p, serialQuery, "serial")) && (!partQuery || partMatchesQuery(p, partQuery, "part")),
    );
    setResults(matches);
    setTotal(matches.length);
    setSearchLabel(label);
  };

  return (
    <>
      <section className="p-parts_hero" style={heroStyle} aria-labelledby="parts-hero-heading">
        <div className="p-parts_hero_wrapper wrapper">
          <h1 id="parts-hero-heading" className="p-parts_hero_eyebrow">
            Genuine Parts
          </h1>
          <div className="p-parts_hero_search">
            <PartsSearch onSearch={onSearch} />
          </div>
        </div>
      </section>
      <section className="p-parts_results" aria-label="Parts search results">
        <div className="p-parts_results_inner wrapper">
          <div className="p-parts_results_layout p-parts_results_layout_simple">
            <div className="p-parts_list_col">
              <div className="p-parts_product_switch" role="tablist" aria-label="Choose equipment">
                {PRODUCT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="tab"
                    aria-selected={product === option.id}
                    className={`p-parts_product_btn ${product === option.id ? "p-parts_product_btn_active" : ""}`}
                    onClick={() => {
                      setProduct(option.id);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="p-parts_list_head">
                <h2 className="p-parts_list_title">Search Results: {searchLabel}</h2>
                <span className="p-parts_list_count">
                  {`${filtered.length} parts found`}
                  {total > filtered.length ? ` of ${total}` : ""}
                </span>
              </div>

              {filtered.length === 0 && (
                <p className="p-parts_filter_empty">
                  {product === "mixer"
                    ? "No concrete mixer parts matched your search yet."
                    : "No parts matched your search."}
                </p>
              )}

              <ul className="p-parts_list">
                {visible.map((part) => (
                  <li key={part.id} className="p-parts_card">
                    <div className="p-parts_card_main">
                      <h3 className="p-parts_card_name">{part.name}</h3>
                      <p className="p-parts_card_partno">Part No: {part.partNo}</p>
                      <div className="p-parts_card_tags">
                        {part.tags.map((tag) => (
                          <span key={tag} className="p-parts_card_tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <span
                        className={`p-parts_card_status ${part.status === "in-stock" ? "p-parts_card_status_in" : "p-parts_card_status_pre"}`}
                      >
                        {STATUS_LABELS[part.status]}
                      </span>
                    </div>
                    <Link href={getPartDetailsPath(part)} className="p-parts_card_link">
                      View Details
                      <ArrowIcon />
                    </Link>
                  </li>
                ))}
              </ul>

              {hasMore && (
                <div className="p-parts_view_more_wrap">
                  <button
                    type="button"
                    className="p-parts_view_more_btn"
                    onClick={() => setVisibleCount((n) => Math.min(n + PAGE_SIZE, filtered.length))}
                  >
                    View More
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
