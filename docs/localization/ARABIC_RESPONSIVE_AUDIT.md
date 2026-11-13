# ELECTI — Arabic Responsive Audit

**Date:** 2026-10-16  
**Source CSS (logical):** **Pass** (primary shell)  
**Real-device Arabic QA:** **NOT VERIFIED**

---

## Source-level findings

| Area | Path / pattern | Status |
|------|----------------|--------|
| Shell gutters / sidebar | `AppShell.tsx` — `start-0`, responsive `lg:block` drawer | **Pass** |
| Navbar overflow menus | `TopNavbar.tsx` — `end-0` | **Pass** |
| Login controls | `login/page.tsx` — `end-4` / `sm:end-6` | **Pass** |
| AI panel | `AIChatPanel.tsx` — `w-full max-w-md`, `end-0`, mirrored shadow | **Pass** (source) |
| Document editor placeholder | `DocumentDropEditor.tsx` — `start-8` | **Pass** |
| Page header actions | `PageHeader.tsx` documents start-aligned title + actions | **Pass** (intent) |

Physical leftovers that hurt small RTL viewports:

| Path | Issue | Status |
|------|-------|--------|
| `EmployeeMergePicker.tsx` | `right-2`, `text-left` | **Fail** |
| `recruitment/campaigns/[jobId]/page.tsx` | `ml-2` | **Fail** |

---

## Breakpoints / devices — test matrix (not executed)

| Viewport | Locale AR | Status |
|----------|-----------|--------|
| Desktop ≥1280 | RTL shell + dense tables | **NOT VERIFIED** |
| Tablet ~768 | Drawer / navbar | **NOT VERIFIED** |
| Mobile ~390 iOS Safari | Login, dashboard, AI panel, Studio | **NOT VERIFIED** |
| Mobile ~360 Android Chrome | Same | **NOT VERIFIED** |

Playwright AR smoke (`tests/e2e/arabic-rtl.spec.ts`) runs in default desktop viewport only — **not** a responsive AR suite.

---

## Risk hotspots for AR + narrow screens

1. Data tables (`EntityDataTable` consumers) — horizontal scroll + RTL sticky columns **NOT VERIFIED**
2. Studio two-pane (editor + merge picker) — stacking order in RTL **NOT VERIFIED**
3. AI panel full-width on mobile covering primary content — UX **NOT VERIFIED**
4. Long Arabic strings in chips / uppercase tracking labels — truncation **NOT VERIFIED**

---

## Summary

| Claim | Status |
|-------|--------|
| “We use logical CSS in shell” | **Pass** |
| “Arabic UI verified on real devices” | **NOT VERIFIED** |
| Production responsive AR | **Fail** until device Pass |

**Master input:** Engineering direction is sound; device AR sign-off outstanding.
