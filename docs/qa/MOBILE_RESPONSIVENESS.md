# MOBILE_RESPONSIVENESS — source review

**Date:** 2026-10-16  
**Method:** Tailwind / layout source inspection.  
**Real devices / BrowserStack / Playwright mobile projects:** **NOT VERIFIED**.

---

## Breakpoint model (shell)

Primary evidence: `apps/web/src/components/layout/AppShell.tsx`, `TopNavbar.tsx`.

| Breakpoint | Behavior |
|------------|----------|
| `< lg` (&lt;1024px) | Desktop sidebar **hidden** (`aside … hidden … lg:block`) |
| `< lg` | Hamburger opens full-height drawer (`fixed inset-0 z-50 lg:hidden`, width `w-72`) |
| `lg+` | Fixed sidebar `w-56`; main content `lg:ms-56` |
| Main padding | `px-4` → `sm:px-6` → `lg:px-8`; top offset `pt-[5.25rem]` for navbar |
| TopNavbar | Menu button `lg:hidden`; search `hidden md:block`; AI/Alerts labels `hidden sm:inline` |

**RTL note:** Drawer uses logical `start-0` / `end-0` (good for Arabic `dir=rtl`).

---

## Playwright viewport status

| Item | Evidence | Status |
|------|----------|--------|
| `playwright.config.ts` projects | Only `devices["Desktop Chrome"]` | **No mobile project** |
| `iPhone` / `Pixel` viewport tests | None under `apps/web/tests/e2e` | **NOT RUN** |
| Smoke / auth-routes | Desktop chromium @ baseURL `:3002` | Pass/Fail per `BUTTON_TEST_MATRIX.md` — not mobile |

---

## Source risks (not device-verified)

| Risk | Evidence | Device result |
|------|----------|---------------|
| Data tables / EntityDataTable horizontal overflow | Many list pages use tables | **NV** |
| EntityModal `max-w-lg` on small screens with long forms | `EntityModal.tsx` | **NV** |
| Document Studio `lg:grid-cols-[1fr_300px]` collapses below lg | `documents/studio/[id]/page.tsx` | **NV** |
| Attendance / Documents pages 500 | Playwright desktop | **Fail** — blocks mobile QA of those routes |
| Touch targets on dash-chip / row actions | Widespread | **NV** |

---

## Checklist (for future device pass)

| # | Check | Result |
|---|-------|--------|
| 1 | Open hamburger → all 25 nav links reachable | **NV** |
| 2 | Backdrop closes drawer | **NV** |
| 3 | Login form usable at 375×812 | **NV** |
| 4 | Raise ticket modal scrollable on phone | **NV** |
| 5 | Locale toggle + RTL drawer from right | **NV** |
| 6 | No horizontal page scroll on dashboard | **NV** |

**Verdict:** Mobile layout **implemented in source** for shell; **NOT VERIFIED** on real phones or Playwright mobile.
