# ELECTI — Arabic Remediation Tracker

**Date:** 2026-10-16  
**Master classification:** Ready for Linguistic Review — **NOT** Production Ready  
**Brand rules:** Keep **ELECTI** Latin; tenants **ماستر كي** / **سندباد** from `apps/api/prisma/seed.ts`

Status values: **Pass** · **Fail** · **In Progress** · **NOT VERIFIED** · **BLOCKED**

---

## Closed / landed

| ID | Title | Status | Evidence |
|----|-------|--------|----------|
| **I18N-1** | Message catalogs created (`en`/`ar`, ~601 leaf keys) | **Pass** | `apps/web/messages/en.json`, `apps/web/messages/ar.json`; `npm run i18n:check` → `scripts/check-i18n-keys.mjs` |
| **I18N-2** | Shared modals / row actions wired to `useT` | **Pass** | `ConfirmDialog.tsx`, `EntityModal.tsx`, `ViewDetailsModal.tsx`, `RowActions.tsx` |
| **I18N-3** | Login Arabic toggle + catalog chrome | **Pass** | `apps/web/src/app/login/page.tsx`; E2E `tests/e2e/arabic-rtl.spec.ts` |
| **RTL-1** | Logical CSS fixes (editor inset, merge `text-start`, AI panel shadow) | **Pass** | `DocumentDropEditor.tsx` `start-8`; `MergeFieldPicker.tsx` `text-start`; `AIChatPanel.tsx` `ltr:`/`rtl:` shadows |
| — | Sidebar brand via catalog | **Pass** | `Sidebar.tsx` `t("brand.name")`, `t("brand.controlPanel")` — `brand.name` = **ELECTI** |
| — | AI panel title via catalog | **Pass** | `AIChatPanel.tsx` `t("brand.aiAssistant")` |
| — | Locale `dir`/`lang` + RTL font | **Pass** | `locale-store.ts`; `globals.css` `html[dir="rtl"]`; IBM Plex Sans Arabic in `layout.tsx` |

---

## Open

| ID | Title | Status | Notes / paths |
|----|-------|--------|---------------|
| **I18N-4** | Migrate page-level inline ternaries → catalogs | **In Progress** | ~200+ `locale === "ar"` sites remain (`TopNavbar`, module pages). Dual system documented in `TRANSLATION_KEY_MATRIX.md` |
| **I18N-5** | Studio toolbar + merge picker copy | **Fail** | `StudioToolbar.tsx`, `MergeFieldPicker.tsx` EN |
| **I18N-6** | Module forms / table chrome localization | **Partial** / **NOT VERIFIED** | See `ARABIC_FORMS_AND_BUTTONS.md` + string inventory |
| **I18N-7** | Public learn + document verify AR chrome | **Fail** / **Partial** | `learn/[slug]/page.tsx`, `documents/verify/[ref]/page.tsx` |
| **RTL-2** | Remove remaining physical hardcodes | **Fail** | `EmployeeMergePicker.tsx` (`right-2`, `text-left`); `recruitment/campaigns/[jobId]/page.tsx` (`ml-2`); review `globals.css` `border-right-color` |
| **RTL-3** | Modal action row order under RTL | **NOT VERIFIED** | e.g. `ConfirmDialog` `justify-end` |
| **PDF-1** | Arabic-capable PDF renderer (font + shaping) | **NOT VERIFIED** / engineering **Fail** risk | `catalog.service.ts` `writeDocumentPdf` Helvetica/latin1 |
| **PDF-2** | Execute Arabic PDF test suite | **NOT RUN** | `ARABIC_PDF_TEST_REPORT.md` |
| **DOC-1** | Legal + linguistic review of AR letter templates | **NOT VERIFIED** / required | `ARABIC_DOCUMENT_STUDIO_AUDIT.md` |
| **WA-1** | Meta WhatsApp Cloud connection | **BLOCKED** | Needs `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (+ verify token) |
| **WA-2** | Arabic WhatsApp / email template corpus | **NOT VERIFIED** | Stub `templateKey`s only — `communications/page.tsx` |
| **AI-1** | Arabic Q&A quality eval (OpenAI / model harness) | **NOT VERIFIED** | UI branded; no eval run — `ARABIC_AI_TEST_REPORT.md` |
| **A11Y-1** | Escape key + focus trap on modals | **NOT VERIFIED** | Confirm / Entity / ViewDetails |
| **RESP-1** | Real-device Arabic responsive QA | **NOT VERIFIED** | `ARABIC_RESPONSIVE_AUDIT.md` |
| **I18N-Hijri** | Optional Hijri calendar display | Open / optional | `format.ts` is Gregorian `en-SA` / `ar-SA` only |
| **SEO-1** | Wire AR meta description if public indexing ever enabled | **N/A** / **Partial** | Root `robots: noindex`; `BRAND.descriptionAr` unused in metadata |

---

## Suggested sequencing

1. Linguistic review of `ar.json` vs `SAUDI_HR_TERMINOLOGY_GLOSSARY.md`  
2. **I18N-4** high-traffic pages (dashboard, employees, leave, payroll)  
3. **RTL-2** hardcode sweep  
4. **PDF-1** → **PDF-2** → **DOC-1** before any Arabic certificate go-live  
5. **WA-1** then **WA-2**  
6. **AI-1**, **A11Y-1**, **RESP-1** for production gate  
7. **I18N-Hijri** only after Gregorian AR QA is Pass  

---

## Definition of Production Ready (not met)

All must be **Pass** (non-optional items):

- [ ] Catalogs + migrated critical pages (I18N-1…4)  
- [ ] RTL hardcodes cleared / verified (RTL-1…3)  
- [ ] Arabic PDF suite Pass (PDF-1…2) + legal (DOC-1)  
- [ ] WA/email templates Pass or explicitly out of scope  
- [ ] AI AR eval Pass or AI AR disabled  
- [ ] A11Y + responsive device Pass  

**Current gate:** Ready for Linguistic Review only.
