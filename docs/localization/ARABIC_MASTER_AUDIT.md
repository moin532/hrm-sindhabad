# ELECTI — Arabic Master Audit

**Date:** 2026-10-16  
**Classification:** **Ready for Linguistic Review** — **NOT Production Ready**  
**Scope:** `apps/web` UI localization + related API stubs that affect AR delivery

---

## Verdict

| Gate | Status |
|------|--------|
| Overall product readiness for Arabic production | **Fail** (not production ready) |
| Ready for linguistic / SA HR terminology review | **Pass** |
| Message catalogs parity (`en` ↔ `ar`) | **Pass** (601 leaf keys; `i18n:check`) |
| Shared chrome (modals, row actions, login AR toggle) | **Pass** (wired) |
| Full page / form migration off inline ternaries | **In Progress** |
| Document Studio Arabic PDF shaping | **NOT VERIFIED** |
| WhatsApp / email Arabic templates | **BLOCKED** / **NOT VERIFIED** |
| AI Arabic Q&A quality | **NOT VERIFIED** |
| Real-device RTL + a11y Escape/focus | **NOT VERIFIED** |

**Brand rule:** Product mark stays **ELECTI** (Latin) in catalogs (`apps/web/messages/ar.json` → `brand.name`). Tenant seed names remain **ماستر كي** / **سندباد** (`apps/api/prisma/seed.ts`). Do not improvise alternate spellings.

---

## 1. Architecture (as implemented)

| Layer | Path | Status |
|-------|------|--------|
| Locale store | `apps/web/src/stores/locale-store.ts` | **Pass** — sets `document.documentElement.lang` + `dir` (`rtl` when `ar`) |
| Message catalogs | `apps/web/messages/en.json`, `apps/web/messages/ar.json` | **Pass** — ~601 leaf keys each |
| Resolver / hook | `apps/web/src/i18n/messages.ts`, `apps/web/src/i18n/useT.ts` | **Pass** |
| Date / SAR format | `apps/web/src/i18n/format.ts` | **Pass** (Gregorian `en-SA` / `ar-SA`; **no Hijri** yet) |
| Key parity CI script | `apps/web/scripts/check-i18n-keys.mjs` (`npm run i18n:check` in `apps/web`) | **Pass** |
| RTL font | `apps/web/src/app/globals.css` → `html[dir="rtl"]` uses `--font-arabic` (IBM Plex Sans Arabic from `apps/web/src/app/layout.tsx`) | **Pass** |
| Shell logical CSS | `AppShell`, `Sidebar`, `TopNavbar` mostly `start` / `end` | **Pass** (with known leftovers — see RTL audit) |
| Nav bilingual pairs | `apps/web/src/config/nav.ts` | **Pass** (still inline `labelEn` / `labelAr`, not catalog) |
| Branding constants | `apps/web/src/config/branding.ts` | **Pass** — ELECTI Latin; optional `nameAr` exists but UI catalog keeps `ELECTI` |
| E2E smoke | `apps/web/tests/e2e/arabic-rtl.spec.ts` | **Pass** (login AR + dashboard RTL smoke) |
| `next-intl` package | listed in `apps/web/package.json` | **NOT VERIFIED** as runtime path — catalogs use custom `useT` |

**Coexistence model:** Catalogs + `useT` for shared chrome; **~200+** page-level `locale === "ar" ? … : …` ternaries remain across feature pages. Migration is **In Progress**.

---

## 2. Inventory baseline

| Doc | Role |
|-----|------|
| `docs/localization/ARABIC_STRING_INVENTORY.md` | Phase-1 route / string inventory (pre-catalog baseline; still useful for Partial routes) |
| `docs/localization/SAUDI_HR_TERMINOLOGY_GLOSSARY.md` | Preferred EN↔AR HR terms + brand / tenant rules |

Linguistic review should reconcile glossary preferred terms against `ar.json` and remaining inline AR strings.

---

## 3. Fixes landed (engineering)

| ID | Change | Evidence |
|----|--------|----------|
| I18N-1 | Message catalogs created | `apps/web/messages/en.json`, `ar.json` |
| I18N-2 | Shared modals / actions wired to `useT` | `ConfirmDialog.tsx`, `EntityModal.tsx`, `ViewDetailsModal.tsx`, `RowActions.tsx` |
| I18N-3 | Login Arabic toggle + catalog chrome | `apps/web/src/app/login/page.tsx` |
| — | Sidebar brand via catalog | `Sidebar.tsx` → `t("brand.name")`, `t("brand.controlPanel")` |
| — | AI panel title via catalog | `AIChatPanel.tsx` → `t("brand.aiAssistant")` |
| RTL-1 | Logical CSS / panel shadow | `DocumentDropEditor` `start-8`; `MergeFieldPicker` `text-start`; `AIChatPanel` `ltr:`/`rtl:` shadow |
| — | Playwright AR smoke | `tests/e2e/arabic-rtl.spec.ts` |

---

## 4. Gaps blocking production

1. **Page ternaries not fully migrated** — most modules still Partial bilingual-inline (`employees`, `payroll`, `leave`, etc.).
2. **Module forms / tables** — many field labels, empty states, and actions still English or ad-hoc AR (**Partial** / **NOT VERIFIED**).
3. **Document Studio PDF** — issuer writes Helvetica Type1 snapshot; Arabic shaping **NOT VERIFIED** / likely **Fail** for proper Arabic PDF (`catalog.service.ts` `writeDocumentPdf`).
4. **WhatsApp / email** — automation `templateKey` stubs; Meta Cloud API **BLOCKED** without tokens.
5. **AI response quality in Arabic** — UI branded; model Q&A **NOT VERIFIED**.
6. **Hijri** — optional; `format.ts` is Gregorian only.
7. **a11y** — `lang`/`dir` set; Escape / focus trap on modals **NOT VERIFIED**.
8. **Real devices** — responsive AR **NOT VERIFIED** on physical phones.

---

## 5. Report index

| Report | Status summary |
|--------|----------------|
| `TRANSLATION_KEY_MATRIX.md` | Catalog + `i18n:check`; migration In Progress |
| `RTL_LAYOUT_AUDIT.md` | Shell mostly logical; leftover hardcodes listed |
| `ARABIC_FORMS_AND_BUTTONS.md` | Shared chrome Pass; module forms Partial/NV |
| `ARABIC_DOCUMENT_STUDIO_AUDIT.md` | Editor RTL partial; PDF NV — legal review |
| `ARABIC_PDF_TEST_REPORT.md` | NOT RUN / NOT VERIFIED |
| `ARABIC_AI_TEST_REPORT.md` | UI Pass; Q&A NV |
| `ARABIC_WHATSAPP_EMAIL_REPORT.md` | Stub; BLOCKED on Meta / NV |
| `ARABIC_RESPONSIVE_AUDIT.md` | Source logical; device AR NV |
| `ARABIC_ACCESSIBILITY_REPORT.md` | lang/dir Pass; Escape/focus NV |
| `ARABIC_SEO_AEO_REPORT.md` | Private noindex; public routes noted |
| `ARABIC_REMEDIATION_TRACKER.md` | Issue IDs + open work |

---

## 6. Recommended next phase (linguistic → engineering)

1. Linguistic pass on `ar.json` vs `SAUDI_HR_TERMINOLOGY_GLOSSARY.md`.
2. Migrate high-traffic pages off ternaries into catalogs (dashboard, employees, leave, payroll).
3. Commission Arabic PDF rendering (font embedding + shaping) before legal template sign-off.
4. Define WhatsApp / email template corpus after Meta approval.
5. Optional Hijri display toggle after Gregorian AR QA is green.

**Bottom line:** Engineering foundation is in place for review. Do **not** claim production Arabic readiness until PDF, templates, form migration, and device/a11y verification close.
