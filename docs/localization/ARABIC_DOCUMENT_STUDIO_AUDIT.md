# ELECTI — Arabic Document Studio Audit

**Date:** 2026-10-16  
**Overall:** UI chrome **Partial** · Editor RTL **NOT VERIFIED** · Issued PDF Arabic shaping **NOT VERIFIED** (treat as **Fail** for production legal docs until proven)  
**Gate:** **Legal / linguistic review required** before Arabic HR letters are production-trusted.

---

## Surfaces

| Surface | Path | Status |
|---------|------|--------|
| Documents list | `apps/web/src/app/documents/page.tsx` | **Partial** — header/templates bilingual-inline; table chrome mixed |
| Studio route | `apps/web/src/app/documents/studio/[id]/page.tsx` | **Partial** |
| Drop editor | `apps/web/src/components/studio/DocumentDropEditor.tsx` | **Partial** — placeholder uses `start-8` (RTL inset **Pass**); contentEditable Arabic shaping **NOT VERIFIED** |
| Merge field picker | `apps/web/src/components/studio/MergeFieldPicker.tsx` | **Fail** for copy (EN); chips use `text-start` (**Pass** layout) |
| Employee merge picker | `apps/web/src/components/studio/EmployeeMergePicker.tsx` | **Fail** RTL — `absolute right-2`, `text-left` |
| Toolbar | `apps/web/src/components/studio/StudioToolbar.tsx` | **Fail** — EN actions (e.g. “Issue PDF”) |
| Letterhead canvas | `apps/web/src/components/studio/LetterheadCanvas.tsx` | **NOT VERIFIED** under `dir=rtl` |
| Merge field defs | `apps/web/src/components/studio/mergeFields.ts` | EN group labels; keys are data tokens |

Public verify: `apps/web/src/app/documents/verify/[ref]/page.tsx` — English-only chrome per inventory (**Fail** / **Partial** for AR public).

---

## PDF issuance path (critical)

**API:** `apps/api/src/platform/catalog/catalog.service.ts` → `writeDocumentPdf`

Observed behavior:

- Strips HTML to a text blob for a **minimal PDF 1.4** content stream
- Embeds **Type1 Helvetica** (`/BaseFont /Helvetica`)
- Writes companion HTML with `Georgia, serif` — **no Arabic font stack**
- Encodes stream as `latin1` buffers

**Implication for Arabic:** Proper Arabic glyph shaping, RTL runs, and embedded Arabic fonts are **NOT VERIFIED**. Helvetica cannot reliably render Arabic. Until a shaping-capable PDF pipeline exists, classify issued Arabic PDFs as **NOT VERIFIED** / production **Fail**.

Companion HTML preview may look better in a browser with system fonts — still **NOT VERIFIED** for Saudi letterhead fidelity.

---

## What was fixed recently (layout only)

| Item | Evidence | Status |
|------|----------|--------|
| Editor empty placeholder logical inset | `DocumentDropEditor.tsx` `start-8` | **Pass** |
| Merge chip `text-start` | `MergeFieldPicker.tsx` | **Pass** |

These do **not** equal PDF readiness.

---

## Legal / linguistic requirements (mandatory)

Before production Arabic certificates / contracts / offer letters:

1. **Linguistic** review of template AR body vs `SAUDI_HR_TERMINOLOGY_GLOSSARY.md`
2. **Legal** review of Saudi labor phrasing (out of scope for engineering alone)
3. **PDF proof** with embedded Arabic font + correct bidirectional layout
4. Verification QR / ref pages in AR if public recipients are Arabic-first
5. Keep issuer company names as stored (`ماستر كي` / `سندباد` from seed); keep platform mark **ELECTI**

---

## Summary

| Question | Answer |
|----------|--------|
| Can users open Studio in `dir=rtl`? | Likely yes via locale store — **NOT VERIFIED** end-to-end beyond logical CSS fixes |
| Are Studio strings fully AR? | **No** — toolbar / picker **Fail** |
| Are issued PDFs Arabic-safe? | **NOT VERIFIED** — engine evidence suggests **Fail** |
| Production ready? | **No** — legal review required |
