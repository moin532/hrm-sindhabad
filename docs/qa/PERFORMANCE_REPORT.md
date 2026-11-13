# PERFORMANCE_REPORT

**Date:** 2026-10-16  
**Honesty rule:** No invented Lighthouse / Web Vitals / k6 scores.

---

## Measurements status

| Tool / metric | Status |
|---------------|--------|
| Lighthouse (Performance / a11y / SEO) | **NOT RUN** |
| Chrome DevTools Performance panel | **NOT RUN** |
| Core Web Vitals (LCP, INP, CLS) field or lab | **NOT RUN** |
| bundle analyzer (`@next/bundle-analyzer`) | **Not configured** |
| API load / k6 / autocannon | **NOT RUN** |
| Playwright timing budgets | **NOT RUN** — only smoke/auth-routes functional |

---

## Available indirect signals (not scores)

| Signal | Evidence | Interpretation |
|--------|----------|----------------|
| Playwright auth-routes soft Fail | `/attendance`, `/documents` HTTP **500** | Cannot measure page perf until pages render |
| API JSON body limit 25mb | SECURITY_AUDIT U1 | Large base64 PDF uploads → DoS / memory risk |
| AI OpenAI call | `ai.service.ts` network fetch | Latency env-dependent; **NV** |
| Charts (Apex/Recharts) on analytics/reports | dependencies in `apps/web/package.json` | Bundle weight unknown — **NV** |
| Client auth gate | `AppShell` token check | Flash of shell possible before redirect — **NV** UX |

---

## Source observations (qualitative only)

1. No route-level React Server Components data caching strategy documented for list pages (many `"use client"` pages + `useCompanyApi`).  
2. Knowledge/training PDFs sent as base64 in JSON inflate payloads.  
3. Media pipeline uses sharp server-side (CPU cost on upload) — expected; not measured.  
4. Document PDF writer is minimal (cheap CPU) vs full Chromium print (not used).

---

## Targets (suggested — not measured)

| Metric | Suggested gate | Actual |
|--------|----------------|--------|
| LCP `/dashboard` authenticated | &lt; 2.5s lab | **NOT RUN** |
| `/login` Lighthouse Performance | ≥ 80 | **NOT RUN** |
| API `GET /employees` p95 | &lt; 300ms local | **NOT RUN** |

**Verdict:** Do not publish performance scores. Re-run this report after fixing 500s and attaching Lighthouse/CI artifacts.
