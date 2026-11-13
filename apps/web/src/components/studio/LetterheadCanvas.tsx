"use client";

import { forwardRef } from "react";
import {
  DocumentDropEditor,
  type DocumentDropEditorHandle,
} from "./DocumentDropEditor";
import type { MergeValues } from "./mergeFields";

type Props = {
  companyName: string;
  companyNameAr?: string;
  title: string;
  bodyHtml: string;
  mergeValues?: MergeValues;
  onChangeBody: (html: string) => void;
  letterheadUrl?: string | null;
  readOnly?: boolean;
};

export const LetterheadCanvas = forwardRef<DocumentDropEditorHandle, Props>(
  function LetterheadCanvas(
    {
      companyName,
      companyNameAr,
      title,
      bodyHtml,
      mergeValues,
      onChangeBody,
      letterheadUrl,
      readOnly,
    },
    ref,
  ) {
    return (
      <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-card)]">
        <div
          className="relative border-b border-[var(--border-subtle)] px-8 py-6"
          style={
            letterheadUrl
              ? {
                  backgroundImage: `url(${letterheadUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : {
                  background:
                    "linear-gradient(135deg, #071d27 0%, #1a3a5c 55%, #c4a35a 160%)",
                }
          }
        >
          <div className={letterheadUrl ? "rounded bg-white/90 px-4 py-3 backdrop-blur-sm" : ""}>
            <p
              className={`text-lg font-semibold tracking-tight drop-shadow-sm ${
                letterheadUrl ? "text-[var(--text-primary)]" : "text-white"
              }`}
            >
              {companyName}
            </p>
            {companyNameAr && (
              <p
                className={`mt-0.5 text-sm ${
                  letterheadUrl ? "text-[var(--text-muted)]" : "text-white/80"
                }`}
                dir="rtl"
              >
                {companyNameAr}
              </p>
            )}
            <p className="mt-3 text-xs font-medium uppercase tracking-[0.2em] text-[#c4a35a]">
              {title || "Untitled document"}
            </p>
          </div>
        </div>

        <DocumentDropEditor
          ref={ref}
          valueHtml={bodyHtml}
          mergeValues={mergeValues}
          onChangeHtml={onChangeBody}
          readOnly={readOnly}
          placeholder="Drag fields or blocks from the right panel into this area…"
        />
      </div>
    );
  },
);
