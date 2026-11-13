# SEO_AEO_AUDIT — indexing & answer-engine exposure

**Date:** 2026-10-16  
**Product type:** Private multi-tenant HRMS (auth-gated app shell).

---

## Private app — noindex evidence

| Control | Evidence | Status |
|---------|----------|--------|
| Next.js metadata robots | `apps/web/src/app/layout.tsx` → `robots: { index: false, follow: false }` | **Present** |
| `apps/web/public/robots.txt` | **Absent** (SECURITY_AUDIT also notes only legacy robots) | Optional gap |
| Next.js `middleware` robots | No `middleware.ts` | N/A |
| Sitemap | None found under `apps/web` | Appropriate for private app |

**Intent:** Entire default app metadata opts out of indexing. Belt-and-suspenders `Disallow: /` still recommended before any internet exposure.

---

## Public pages (AppShell `isPublicPage`)

From `apps/web/src/components/layout/AppShell.tsx`:

| URL | Purpose | SEO desire | Notes |
|-----|---------|------------|-------|
| `/login` | Staff auth | Prefer **noindex** (inherits root) | Demo credentials UI present — do not market-index |
| `/learn/[slug]` | Learner portal | Usually **noindex** (private training links) | Own learner login; inherits root robots |
| `/documents/verify/[ref]` | Document authenticity | Optionally allow index of verify UX — **currently noindex via root** | Public API `GET /api/documents/verify/:ref` (ISSUED only) |

**Careers / public job board:** **None** under `apps/web` (no `careers` routes). Recruitment campaigns are **auth** app pages (`/recruitment/...`), not a public careers site.

---

## AEO (Answer Engine Optimization)

| Question | Answer |
|----------|--------|
| Should private HRMS optimize for ChatGPT/Perplexity citations? | **N/A** — authenticated product; noindex; no public marketing site in this repo |
| Public verify / learn content for AEO? | **N/A / not desired** for employee PII & internal training |
| Structured data (JobPosting, Organization)? | **Not present** — correct until a public careers brand site exists |

---

## Checks

| # | Check | Result |
|---|-------|--------|
| 1 | Root metadata `index: false` | **Pass** (source) |
| 2 | Public robots.txt Disallow | **NV / missing file** |
| 3 | Login/learn/verify crawl in production | **NV** (no prod crawl run) |
| 4 | Careers public SEO | **N/A** — no careers app |
| 5 | AEO content strategy | **N/A** for private HRMS |

**Verdict:** Private-app noindex is correctly set in metadata. AEO is out of scope. Add `robots.txt` before shared hosting.
