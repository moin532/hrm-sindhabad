# ELECTI — Arabic Accessibility Report

**Date:** 2026-10-16  
**lang / dir:** **Pass** (client)  
**Escape / focus trap:** **NOT VERIFIED**

---

## Document language & direction

| Check | Path | Status |
|-------|------|--------|
| Runtime `lang` + `dir` | `apps/web/src/stores/locale-store.ts` | **Pass** — `ar` → `lang=ar`, `dir=rtl` |
| Persist | same — `electi.locale` | **Pass** |
| Login toggle | `apps/web/src/app/login/page.tsx` | **Pass** — AR toggle; E2E asserts attributes |
| E2E | `apps/web/tests/e2e/arabic-rtl.spec.ts` | **Pass** for login + dashboard smoke |
| SSR `<html lang>` | `apps/web/src/app/layout.tsx` | **Partial** — defaults English until hydrate |

Screen readers that load before hydrate may announce EN briefly — **NOT VERIFIED** impact.

---

## Fonts & legibility

| Check | Path | Status |
|-------|------|--------|
| Arabic font on RTL | `globals.css` `html[dir="rtl"]` + IBM Plex Sans Arabic | **Pass** |
| Contrast / tracking on Arabic uppercase chips | various `tracking-[0.16em]` labels | **NOT VERIFIED** (Latin tracking on AR text can hurt readability) |

---

## Modals & dialogs

| Component | Path | Semantics present | Escape / focus trap |
|-----------|------|-------------------|---------------------|
| ConfirmDialog | `components/ui/ConfirmDialog.tsx` | `role="alertdialog"` `aria-modal="true"` | **NOT VERIFIED** — no Escape handler / focus trap observed in source |
| EntityModal | `components/ui/EntityModal.tsx` | `aria-modal="true"` | **NOT VERIFIED** |
| ViewDetailsModal | `components/ui/ViewDetailsModal.tsx` | `aria-modal` + `aria-labelledby` | **NOT VERIFIED** |
| AI panel | `AIChatPanel.tsx` | close `aria-label` via `t("common.close")` | Focus restore **NOT VERIFIED** |

---

## Forms

| Check | Status |
|-------|--------|
| Login email/password `dir="ltr"` on inputs | **Pass** (intentional for credentials) |
| Labeled fields via catalog on login | **Pass** |
| Module forms associated labels in AR | **Partial** / **NOT VERIFIED** |

---

## Keyboard / AT matrix (not run)

| Test ID | Scenario | Status |
|---------|----------|--------|
| A11Y-AR-01 | Tab order through RTL shell | **NOT VERIFIED** |
| A11Y-AR-02 | Escape closes ConfirmDialog | **NOT VERIFIED** |
| A11Y-AR-03 | Focus trapped in EntityModal | **NOT VERIFIED** |
| A11Y-AR-04 | NVDA / VoiceOver Arabic announcements | **NOT VERIFIED** |

---

## Summary

| Area | Status |
|------|--------|
| `lang` / `dir` for Arabic | **Pass** |
| Modal ARIA basics | **Partial** |
| Escape + focus trap | **NOT VERIFIED** |
| Production a11y claim | **Fail** until keyboard/AT Pass |

**Master input:** Directionality plumbing is good; interactive a11y incomplete.
