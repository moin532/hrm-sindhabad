"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { phoneCountries, type PhoneCountry } from "@/lib/content";

function findCountry(iso2: string) {
  return phoneCountries.find((c) => c.iso2 === iso2) || phoneCountries.find((c) => c.iso2 === "GB") || phoneCountries[0];
}

function Flag({ country, prefix }: { country: PhoneCountry; prefix: string }) {
  return (
    <Image
      className={`${prefix}phone_flag`}
      src={`https://flagcdn.com/w80/${country.iso2.toLowerCase()}.png`}
      alt={`${country.name} flag`}
      width={22}
      height={16}
    />
  );
}

type PhoneFieldProps = {
  id: string;
  name: string;
  /** Class prefix of the stylesheet the field renders in (`l-` footer, `c-` contact page). */
  prefix: string;
  defaultIso2?: string;
  error?: string;
  onChange?: () => void;
};

export default function PhoneField({ id, name, prefix, defaultIso2 = "US", error, onChange }: PhoneFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState(() => findCountry(defaultIso2));
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const term = query.trim().toLowerCase();
  const filtered = term
    ? phoneCountries.filter((c) => c.name.toLowerCase().includes(term) || c.dial.includes(term.replace("+", "")))
    : phoneCountries;

  const select = (next: PhoneCountry) => {
    setCountry(next);
    setOpen(false);
    setQuery("");
    onChange?.();
  };

  return (
    <div className={`${prefix}phone_field`} ref={wrapRef}>
      <div className={`${prefix}phone_field_control`}>
        <button
          type="button"
          className={`${prefix}phone_country_btn`}
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Selected country ${country.name} +${country.dial}`}
        >
          <Flag country={country} prefix={prefix} />
          <span className={`${prefix}phone_dial`}>+{country.dial}</span>
          <svg className={`${prefix}phone_caret`} width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
            <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <input
          id={id}
          name={name}
          type="tel"
          className={`${prefix}phone_input`}
          inputMode="numeric"
          maxLength={country.maxLen}
          onChange={onChange}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </div>
      <input type="hidden" name={`${name}_dialCode`} value={`+${country.dial}`} />
      <input type="hidden" name={`${name}_iso2`} value={country.iso2} />
      {open && (
        <div className={`${prefix}phone_dropdown`} role="listbox">
          <input
            type="text"
            className={`${prefix}phone_search`}
            placeholder="Search country"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <ul className={`${prefix}phone_list`}>
            {filtered.length === 0 ? (
              <li className={`${prefix}phone_empty`}>No results</li>
            ) : (
              filtered.map((c) => (
                <li key={c.iso2}>
                  <button type="button" className={`${prefix}phone_option`} onClick={() => select(c)}>
                    <Flag country={c} prefix={prefix} />
                    <span className={`${prefix}phone_name`}>{c.name}</span>
                    <span className={`${prefix}phone_dial`}>+{c.dial}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
