# ELECTI — Translation Key Matrix

**Date:** 2026-10-16  
**Status:** Catalog parity **Pass** · Page migration **In Progress**

---

## How to run the key check

From the web app package:

```bash
cd apps/web
npm run i18n:check
```

This runs `apps/web/scripts/check-i18n-keys.mjs`, which:

1. Loads `apps/web/messages/en.json` and `apps/web/messages/ar.json`
2. Flattens nested objects to dotted leaf keys (e.g. `common.save`, `brand.aiAssistant`)
3. Exits **1** if either side is missing keys

**Measured (2026-10-16):** 601 leaf keys on each side; 0 missing / 0 extra.

Alternate (repo root with Node):

```bash
node apps/web/scripts/check-i18n-keys.mjs
```

---

## Catalog topology

| Namespace (top-level) | Purpose | Typical consumers |
|-----------------------|---------|-------------------|
| `brand` | Product chrome (`name` = **ELECTI**, control panel, AI title) | `Sidebar.tsx`, `AIChatPanel.tsx` |
| `common` | Save / cancel / view / edit / sign-in / demo login / etc. | Modals, `RowActions`, login |
| `navigation` | Route labels (catalog copy; nav still also has `nav.ts` pairs) | Future migration |
| `validation` | Generic errors | Login |
| Module sections (`dashboard`, `employees`, `leave`, …) | Seeded for migration | **Partial** adoption |

Exact tree: open `apps/web/messages/en.json` (source of truth for key structure).

---

## Runtime resolution

| Piece | Path | Notes |
|-------|------|-------|
| `t(locale, key, vars?)` | `apps/web/src/i18n/messages.ts` | Dot-path; `{name}` interpolation |
| `useT()` | `apps/web/src/i18n/useT.ts` | Reads `useLocaleStore` locale |
| Locale | `apps/web/src/stores/locale-store.ts` | `"en"` \| `"ar"` |

**Brand:** `brand.name` is `"ELECTI"` in **both** `en.json` and `ar.json` — never translate the Latin mark in catalogs.

---

## Dual-system reality (honest)

| Mechanism | Status | Evidence |
|-----------|--------|----------|
| JSON catalogs + `useT` | **Pass** for shared chrome | ConfirmDialog, EntityModal, ViewDetailsModal, RowActions, login, Sidebar brand, AIChatPanel title |
| Inline `locale === "ar" ? "…" : "…"` | **In Progress** (still dominant on pages) | ~200+ sites under `apps/web/src` (TopNavbar, documents, attendance, employee detail, etc.) |
| `config/nav.ts` `labelEn` / `labelAr` | **Pass** functionally; not catalog-backed | Sidebar / `getPageTitle` |
| `next-intl` | Installed, **NOT VERIFIED** as active pipeline | `apps/web/package.json` dependency; no provider wiring in `src` |

**Do not treat green `i18n:check` as “all UI strings localized.”** It only proves catalog trees match. Page ternaries can diverge from catalogs and glossary.

---

## Wired to catalogs (sample)

| Surface | File | Keys used (examples) |
|---------|------|----------------------|
| Login | `apps/web/src/app/login/page.tsx` | `common.signIn`, `common.email`, `common.password`, `common.demoLogin` |
| Confirm | `apps/web/src/components/ui/ConfirmDialog.tsx` | `common.cancel`, `common.confirm` |
| Entity / view modals | `EntityModal.tsx`, `ViewDetailsModal.tsx` | shared defaults via `useT` |
| Row actions | `apps/web/src/components/ui/RowActions.tsx` | `common.view`, `common.edit` |
| Sidebar brand | `apps/web/src/components/layout/Sidebar.tsx` | `brand.name`, `brand.controlPanel` |
| AI panel | `apps/web/src/components/ai/AIChatPanel.tsx` | `brand.aiAssistant`, `common.close` |

---

## Still ternary / not catalog-migrated (sample)

| Area | File(s) | Status |
|------|---------|--------|
| Top shell chrome | `TopNavbar.tsx` | **In Progress** — many AR pairs inline |
| Documents list | `app/documents/page.tsx` | **Partial** |
| Attendance / leave / payroll | respective `app/*/page.tsx` | **Partial** |
| Employee profile tabs | `app/employees/[employeeId]/page.tsx` | **Partial** |
| Studio toolbar | `components/studio/StudioToolbar.tsx` | **Fail** / English-only chrome (“Issue PDF”) |
| Merge field picker copy | `components/studio/MergeFieldPicker.tsx` | **Fail** / English-only labels |

---

## Migration rule of thumb

1. Add / reuse key in `en.json` + `ar.json`
2. Run `npm run i18n:check`
3. Replace ternary with `t("…")` / `useT()`
4. Prefer glossary terms from `SAUDI_HR_TERMINOLOGY_GLOSSARY.md`
5. Keep tenant names from seed (`ماستر كي`, `سندباد`); keep **ELECTI** Latin

**Matrix status for master audit:** Ready for linguistic review of catalogs; engineering migration **In Progress**.
