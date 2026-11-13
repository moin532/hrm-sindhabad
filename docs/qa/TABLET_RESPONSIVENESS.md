# TABLET_RESPONSIVENESS — source review

**Date:** 2026-10-16  
**Method:** Same shell/source review as mobile; focus on `md`–`lg` band (~768–1023px).  
**Real tablets / Playwright tablet projects:** **NOT VERIFIED**.

---

## Expected shell at tablet widths

| Width band | Sidebar | Search | Main |
|------------|---------|--------|------|
| `md` to `&lt;lg` (768–1023) | Still **drawer** (hamburger) — sidebar only at `lg:block` | Search visible (`hidden md:block`) | `sm:px-6`; **no** `lg:ms-56` offset |
| `lg+` (≥1024) | Fixed rail | Search + full chrome | Offset for sidebar |

Evidence: `AppShell.tsx` (`lg:block` / `lg:ms-56` / `lg:hidden` drawer), `TopNavbar.tsx` (`md:block` search, `lg:hidden` menu).

**Implication:** iPad portrait (~768–834) behaves like “mobile shell + tablet search,” not desktop rail. This is by design in source, not a bug — but **must be validated** for UX acceptance.

---

## Page grid patterns commonly hitting tablet

| Pattern | Examples | Tablet expectation (source) |
|---------|----------|-------------------------------|
| `md:grid-cols-2` | Company edit, employee new, roles | Two columns mid-width |
| `lg:grid-cols-2` | Employee detail cards, communications | Still single column until `lg` |
| `lg:grid-cols-[1fr_300px]` | Document studio | Side panel stacks below canvas until `lg` |
| `lg:grid-cols-[260px_1fr]` | Communications WhatsApp | Conversation list stacks until `lg` |

---

## Playwright

| Item | Status |
|------|--------|
| Tablet device project (e.g. iPad) | **Absent** — `playwright.config.ts` Desktop Chrome only |
| Viewport 768×1024 / 1024×768 tests | **NOT RUN** |
| Auth-routes on tablet | **NOT RUN** (desktop Fail on `/attendance`, `/documents`) |

---

## Checklist (future)

| # | Check | Result |
|---|-------|--------|
| 1 | iPad portrait: hamburger + search both usable | **NV** |
| 2 | iPad landscape ≥1024: sidebar rail appears | **NV** |
| 3 | Studio editor usable without horizontal chaos | **NV** |
| 4 | Tables: horizontal scroll vs wrap acceptable | **NV** |
| 5 | Company switcher / user menu not clipped | **NV** |

**Verdict:** Tablet behavior is **inferable from Tailwind breakpoints**; **NOT VERIFIED** on devices or automated viewports.
