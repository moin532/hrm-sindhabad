# DOCUMENT_STUDIO_AUDIT — library, studio, PDF, verify, letterhead

**Date:** 2026-10-16  
**Method:** Source inspection of documents pages + catalog PDF/verify.  
**E2E studio workflows:** **NOT VERIFIED**. Library route Playwright: **Fail** (HTTP 500).

---

## Surfaces

| Surface | Path | Access |
|---------|------|--------|
| Library | `apps/web/src/app/documents/page.tsx` → `/documents` | Auth |
| Studio editor | `apps/web/src/app/documents/studio/[id]/page.tsx` | Auth |
| Public verify UI | `apps/web/src/app/documents/verify/[ref]/page.tsx` | Public |
| Public verify API | `CatalogService.verifyDocumentPublic` | `@Public()`, **ISSUED only** (SEC-V1 Fixed) |

---

## Studio controls

| Control | Source | Notes |
|---------|--------|-------|
| Save draft | `StudioToolbar` → `PATCH /documents/:id` | Saves title, bodyHtml, employeeId, mergeSnapshot |
| Send to review | status `DRAFT` → `IN_REVIEW` | `POST …/transition` |
| Approve | `IN_REVIEW` → `APPROVED` | |
| Awaiting signature | `APPROVED` → `AWAITING_SIGNATURE` | |
| Mark signed | `AWAITING_SIGNATURE` → `SIGNED` | |
| Issue PDF | from APPROVED / AWAITING_SIGNATURE / SIGNED → `ISSUED` | Triggers PDF write + open |
| Delete | ConfirmDialog; blocked when ISSUED/ARCHIVED | |
| Back to library | `router.push("/documents")` | |
| Open PDF | `apiOpenAuthenticatedFile(/documents/:id/pdf)` | Auth blob |
| Verify link | `/documents/verify/{verificationRef}` | New tab |
| LetterheadCanvas | merge fields + letterhead image | readOnly when ISSUED/ARCHIVED |
| EmployeeMergePicker | fills merge values | |
| MergeFieldPicker | drop fields | |

Toolbar file: `apps/web/src/components/studio/StudioToolbar.tsx`.

---

## Letterhead resolution

From studio page `useEffect` on company:

1. Brand asset `LETTERHEAD` `fileUrl`  
2. Brand asset `LOGO`  
3. `company.logoUrl`  
4. `activeCompany.logoUrl`  

Skips candidates that look like `.pdf`. Uploaded media URLs may need auth-aware image fetch (`IMAGE_UPLOAD_AUDIT` / `FILE_STORAGE_AUDIT` gap).

---

## PDF generation (server)

| Item | Evidence |
|------|----------|
| Writer | `CatalogService.writeDocumentPdf` |
| Disk | `storage/documents/{id}.pdf` + companion `.html` |
| Quality | **Minimal hand-built PDF** (Helvetica text snapshot of stripped HTML) — not full print fidelity / bilingual letterhead raster |
| URL returned | `/api/documents/{id}/pdf` |
| Serve | `resolveDocumentPdfPath` — company + `documents.read` |

**Honest assessment:** PDF is a **demo-grade** text PDF, not a pixel-perfect letterhead export. Full print QA **NV**.

---

## Verify

| Layer | Behavior | Test |
|-------|----------|------|
| API | Only `status: 'ISSUED'`; returns title, issuedAt, company names, contentHash | Draft → **404** live (SEC-V1) **Pass** |
| UI | `/documents/verify/:ref` fetches public API | Smoke: missing ref &lt;500 **Pass**; issued happy path **NV** |

---

## Library page

| Action | Notes | Result |
|--------|-------|--------|
| New document overlay | Create from template | **Blocked** — Playwright `/documents` **500** |
| Open studio | Navigate to `/documents/studio/[id]` | **NV** / blocked by library Fail |
| ViewDetails + Delete | ConfirmDialog | **NV** |

---

## Test matrix

| # | Case | Result |
|---|------|--------|
| 1 | `/documents` loads | **Fail** (BUTTON_TEST_MATRIX) |
| 2 | Create doc → open studio | **NV** / Blocked |
| 3 | Save draft persists reload | **NV** |
| 4 | Full status chain to ISSUED | **NV** |
| 5 | Open PDF authenticated | **NV** |
| 6 | Verify issued ref UI | **NV** |
| 7 | Verify draft ref API 404 | **Pass** (security live) |
| 8 | Letterhead shows uploaded LETTERHEAD | **NV** |
| 9 | Delete ISSUED blocked | **NV** (source: `canDelete` false) |

**Verdict:** Studio feature set exists in source; **release-blocked** until `/documents` 500 is fixed and core Issue/Verify path is executed.
