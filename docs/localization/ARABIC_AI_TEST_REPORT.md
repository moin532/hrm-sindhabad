# ELECTI — Arabic AI Test Report

**Date:** 2026-10-16  
**UI branding:** **Pass**  
**Arabic Q&A response quality:** **NOT VERIFIED** (no OpenAI / model eval harness executed)

---

## UI surfaces

| Surface | Path | What was checked | Status |
|---------|------|------------------|--------|
| AI chat panel title | `apps/web/src/components/ai/AIChatPanel.tsx` | `t("brand.aiAssistant")` → catalogs; AR string includes إلكتي product form for assistant title | **Pass** |
| AI panel close | same | `t("common.close")` | **Pass** |
| AI panel dock / shadow | same | `end-0` + `ltr:`/`rtl:` shadow mirror | **Pass** (layout) |
| Placeholder / helper copy | same | Still inline ternary AR/EN in places | **Partial** |
| AI page | `apps/web/src/app/ai/page.tsx` | Inline AR description present | **Partial** |
| Brand constants | `apps/web/src/config/branding.ts` | `aiAssistantEn` / `aiAssistantAr` | **Pass** (aligned with glossary) |

**Product mark:** Catalog `brand.name` remains **ELECTI**. Assistant display title may use “مساعد إلكتي الذكي” per glossary — do not drop the product identity.

---

## Functional / quality tests (not run)

| Test ID | Scenario | Status |
|---------|----------|--------|
| AI-AR-01 | Ask Arabic question about leave balances (tool-using) | **NOT VERIFIED** |
| AI-AR-02 | Arabic follow-up with company isolation respected | **NOT VERIFIED** |
| AI-AR-03 | Refusal / empty tool result messaging in AR | **NOT VERIFIED** |
| AI-AR-04 | Mixed EN data in Arabic reply (names, SAR) | **NOT VERIFIED** |
| AI-AR-05 | Latency / streaming UX under `dir=rtl` | **NOT VERIFIED** |

**Blocker for quality rating:** Requires live model credentials + an eval set (prompt / expected terminology). No such run is recorded in-repo as of this date.

---

## Permissions note

Panel copy states tools respect user permissions / company isolation (`AIChatPanel.tsx`). That claim is a product rule — Arabic localization does **not** by itself verify tool ACL. ACL regression: **NOT VERIFIED** in this report.

---

## Summary

| Layer | Status |
|-------|--------|
| Branded UI chrome | **Pass** |
| Layout RTL for panel | **Pass** (source) |
| Model Arabic answer quality | **NOT VERIFIED** |
| Production AI Arabic readiness | **Fail** until eval Pass |

**Master input:** UI ready for linguistic review of titles; Q&A quality open.
