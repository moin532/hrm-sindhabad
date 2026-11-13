# ELECTI HR — QA audit deliverables

Date: 2026-11-13  
Scope: `apps/web` (Next.js 15 admin panel)  
Design: **unchanged** (cream / charcoal / gold luxury shell). Fixes only.

---

## 1. Page / route inventory

**Total:** 134 `page.tsx` routes.

### Public
| Route | Notes |
|-------|--------|
| `/` | Redirects to `/dashboard` |
| `/login` | Indexed |
| `/reset-password` | Indexed; now treated as public shell |
| `/learn/[slug]` | Public learner |
| `/documents/verify/[ref]` | Public verify |

### Authenticated (noindex) — groups
- **Overview:** `/dashboard`, `/analytics` (+ tab deep-links), `/reports`, `/tickets`, `/ai`
- **Org:** `/companies`, `/organization`
- **Workforce:** `/employees`, `/workforce`, `/attendance`, `/leave`, `/pending-operations/*`
- **Pay:** `/payroll/*`, `/finance`, `/compliance`
- **Talent:** `/recruitment/*`, `/onboarding`, `/offboarding`, `/performance`, `/assessments`, `/training`, `/learning`
- **Engagement:** `/engagement/*`, `/surveys`
- **Ops:** `/decisions/*`, `/employee-relations`, `/assets`, `/workflows`, `/activities`, `/requests`
- **Services / comms:** `/services/*`, `/communications/*`
- **Docs:** `/documents`, `/documents/studio/[id]`, `/knowledge`
- **Benefits:** `/offers-benefits/*`, `/policies`
- **Settings:** `/settings`, `/settings/roles/*`
- **Employee self-service:** `/employee/*`, `/self-service/*`

### Shared overlays
- `ConfirmDialog`, `EntityModal`, `ViewDetailsModal`
- `AIChatPanel` (header drawer)
- Mobile sidebar drawer (`AppShell`)
- Page-local overlays: login forgot-password, leave, training, documents, employee detail

---

## 2. Issue log (fixed this pass)

| Page / area | Lang | Viewport | Issue | Severity | Fix applied | Verified |
|-------------|------|----------|-------|----------|-------------|----------|
| `/reset-password` | all | all | Treated as authenticated → forced login | critical | Added to `AppShell` `isPublicPage` | yes (code) |
| Global SEO | all | all | Auth pages indexable by default | major | Root `robots: noindex`; public layouts opt-in | yes (code) |
| Global SEO | all | all | Missing robots.txt / sitemap / manifest | major | `robots.ts`, `sitemap.ts`, `site.webmanifest` | yes (code) |
| Login / Reset | EN/AR | all | Weak public meta | major | Dedicated layouts + OG/hreflang meta | yes (code) |
| Browser tabs | EN/AR | all | Generic title after navigation | major | `DocumentTitle` from `navGroups` | yes (code) |
| Locale | AR | all | Flash of LTR before hydrate | major | Inline `localStorage` bootstrap on `<html>` | yes (code) |
| i18n | — | — | `navigation.reports` missing in EN | major | Added to `en.json` | yes (`i18n:check`) |
| i18n tooling | — | — | No English-as-Arabic detection | major | Enhanced `check-i18n-keys.mjs` | yes |
| `ConfirmDialog` | all | phone | No Esc/overlay/focus trap; not phone-friendly | major | Esc, overlay, focus trap, bottom sheet on sm | yes (code) |
| Mobile nav | all | &lt;1024 | No Esc / body scroll lock | major | Esc + overflow lock + dialog role | yes (code) |
| Sidebar rail | — | desktop | Semi-transparent rail (prior request) | minor | Solid `#ffffff` (already applied) | yes |
| Hard-coded strings | EN | all | ~689 JSX strings bypass `useT` | major | **Partial** — glossary + script; migration ongoing | no |
| Full click matrix 134×2×14 | all | all | Manual/e2e incomplete | critical | Playwright audit matrix scaffolded | partial |
| axe on all pages | EN/AR | all | No axe previously | major | `@axe-core/playwright` + login axe tests | partial |

---

## 3. Translation coverage

```bash
cd apps/web
npm run i18n:check          # key parity + English-looking AR warnings
npm run i18n:check:strict   # fail on English-looking AR (acronyms allowed)
```

**Final output (this pass):** key trees match after adding `navigation.reports`.  
GOSI / WPS intentionally Latin.

---

## 4. Arabic glossary

See [`docs/i18n-glossary.md`](./i18n-glossary.md).

---

## 5. Automated tests

| File | Purpose |
|------|---------|
| `tests/e2e/smoke.spec.ts` | Login / guard smoke |
| `tests/e2e/arabic-rtl.spec.ts` | RTL login + demo |
| `tests/e2e/audit-matrix.spec.ts` | Viewports × languages, no H-scroll, axe on login, public routes |
| `playwright.config.ts` | Chromium, Firefox, WebKit, Pixel 7, iPhone 14 |

```bash
npm run test:e2e
npm run test:e2e:audit
```

Requires app on `http://localhost:3002` (or `PLAYWRIGHT_BASE_URL`).

---

## 6. Summary

### Fixed
- Public reset-password shell
- Default noindex for authenticated product; public login/reset indexable
- robots / sitemap / web manifest / theme-color
- Locale bootstrap (no LTR flash)
- Route-aware bilingual document titles
- Confirm dialog a11y + mobile sheet
- Mobile nav Esc + scroll lock
- i18n key parity + stronger coverage script + glossary
- Playwright multi-browser + audit matrix + axe on login

### Remaining (needs continued page-by-page work)
1. **Migrate ~689 hard-coded strings** into `messages/*.json` (largest debt: `employees/[id]`, `learning`, recruitment campaigns). Pattern today is often `ar ? … : …` instead of `useT`.
2. **Expand axe + screenshot matrix** to authenticated pages (needs stable demo auth fixture).
3. **EntityModal / ViewDetailsModal** — apply same Esc/focus-trap pattern as ConfirmDialog.
4. **Physical CSS leftovers** — header `left`/`right` already mirrored via `html[dir]`; keep converting edge cases as found.
5. **Lighthouse CI** not wired yet — run manually on login / dashboard / analytics / employees.
6. **Full functional click-through** of every button on 134 routes — automate behind auth storage state next.

### Do not change without separate approval
- Business logic / API contracts
- Visual design tokens (cream/charcoal/gold, radii, Gahwa card)
