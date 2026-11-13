# ELECTI — Arabic SEO / AEO Report

**Date:** 2026-10-16  
**Product posture:** Private HR app — **noindex** by default  
**Brand:** **ELECTI** (Latin) — do not SEO-translate the mark

---

## Global metadata

| Item | Path | Value / behavior | Status |
|------|------|------------------|--------|
| Robots | `apps/web/src/app/layout.tsx` `metadata.robots` | `{ index: false, follow: false }` | **Pass** for private app |
| Title / template | same + `BRAND` | `ELECTI` / `%s \| ELECTI` | **Pass** |
| Description | `BRAND.descriptionEn` in metadata | English default; AR description exists on `BRAND.descriptionAr` but **not** wired into `metadata` | **Partial** |
| Open Graph | `BRAND.name`, `ogImagePath` | Site name **ELECTI** | **Pass** (brand) |
| Application name | `BRAND.name` | **ELECTI** | **Pass** |

**AEO (answer-engine optimization):** Not a public content site. Treating AEO as **N/A** for authenticated HR surfaces; public pages below are thin.

---

## Public / lightly public routes

| Route | File | Index intent | Arabic status |
|-------|------|--------------|---------------|
| `/login` | `app/login/page.tsx` | Covered by root **noindex** | UI AR **Pass** (toggle + catalogs); brand **ELECTI** |
| `/learn/[slug]` | `app/learn/[slug]/page.tsx` | Root noindex applies unless overridden | Chrome largely EN (**Fail** / **Partial** for AR learners) |
| `/documents/verify/[ref]` | `app/documents/verify/[ref]/page.tsx` | Root noindex | EN verify chrome; `BRAND.platformIssuedEn` — AR variant exists on brand config but page inventory marks English-only |

If any public route must become indexable later: add explicit per-route metadata, bilingual titles/descriptions, and `hreflang` — currently **NOT VERIFIED** / not implemented.

---

## Brand vs tenant in SERP / shares

| Entity | Rule | Seed / config |
|--------|------|---------------|
| Product | Always **ELECTI** Latin | `apps/web/src/config/branding.ts`, `messages/*/brand.name` |
| Tenants | Keep seed Arabic forms | `apps/api/prisma/seed.ts` — **ماستر كي**, **سندباد** |

Do not invent SEO titles that “translate” ELECTI into unrelated Arabic product names.

---

## AEO-specific notes

| Topic | Status |
|-------|--------|
| Public FAQ / schema.org HR content | **N/A** / absent |
| AI crawler-facing glossary pages | **N/A** |
| In-app AI assistant discoverability | Internal UI only — see `ARABIC_AI_TEST_REPORT.md` |

---

## Summary

| Claim | Status |
|-------|--------|
| Private app correctly noindex | **Pass** |
| Public login/learn/verify AR SEO polish | **Partial** / **Fail** on learn & verify copy |
| Brand consistency (**ELECTI**) | **Pass** |
| Production public AR SEO | **N/A** unless product opens indexing |

**Master input:** SEO stance is appropriately private; public AR pages need copy work if ever marketed.
