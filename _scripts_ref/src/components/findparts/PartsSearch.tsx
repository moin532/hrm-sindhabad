"use client";

import { useState, type FormEvent } from "react";

type SearchMode = "serial" | "part";

const SEARCH_TABS: { id: SearchMode; label: string }[] = [
  { id: "serial", label: "Search by Serial #" },
  { id: "part", label: "Search by Part Name / Number" },
];
const SERIAL_LABEL = "Machine Serial Number";
const PART_LABEL = "Part Name/Number";

type PartsSearchProps = {
  onSearch: (query: { serial: string; part: string }) => void;
  isSearching?: boolean;
};

export default function PartsSearch({ onSearch, isSearching = false }: PartsSearchProps) {
  const [mode, setMode] = useState<SearchMode>("serial");
  const [serial, setSerial] = useState("");
  const [part, setPart] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch({ serial, part });
  };

  return (
    <div className="p-parts_search_card">
      <div className="p-parts_search_tabs" role="tablist" aria-label="Search method">
        {SEARCH_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            className={`p-parts_search_tab ${mode === tab.id ? "p-parts_search_tab_active" : ""}`}
            onClick={() => setMode(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <form className="p-parts_search_form" onSubmit={submit}>
        <div className="p-parts_search_dual">
          <label
            htmlFor="parts-search-serial"
            className={`p-parts_search_dual_label ${mode === "serial" ? "p-parts_search_dual_label_active" : ""}`}
          >
            {SERIAL_LABEL}
          </label>
          <label
            htmlFor="parts-search-part"
            className={`p-parts_search_dual_label ${mode === "part" ? "p-parts_search_dual_label_active" : ""}`}
          >
            {PART_LABEL}
          </label>
        </div>
        <div className="p-parts_search_row">
          <div className="p-parts_search_dual_inputs">
            <input
              id="parts-search-serial"
              type="text"
              className="p-parts_search_input"
              placeholder="Enter machine serial number"
              value={serial}
              autoComplete="off"
              aria-label={SERIAL_LABEL}
              onFocus={() => setMode("serial")}
              onChange={(e) => {
                setMode("serial");
                setSerial(e.target.value);
              }}
            />
            <input
              id="parts-search-part"
              type="text"
              className="p-parts_search_input"
              placeholder="Enter part name or part number"
              value={part}
              autoComplete="off"
              aria-label={PART_LABEL}
              onFocus={() => setMode("part")}
              onChange={(e) => {
                setMode("part");
                setPart(e.target.value);
              }}
            />
          </div>
          <button type="submit" className="p-parts_search_btn" disabled={isSearching}>
            {isSearching ? "Searching..." : "Locate Parts"}
          </button>
        </div>
      </form>
    </div>
  );
}
