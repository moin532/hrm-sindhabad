# ELECTI — RTL Layout Audit

**Date:** 2026-10-16  
**Overall:** Shell **Pass** (logical CSS dominant) · Hardcode leftovers **Fail** / open · Device visual QA **NOT VERIFIED**

---

## Direction / font plumbing

| Check | Path | Status |
|-------|------|--------|
| `dir` / `lang` on `<html>` | `apps/web/src/stores/locale-store.ts` | **Pass** |
| Re-apply after hydrate | `apps/web/src/components/layout/AppShell.tsx` | **Pass** (inventory notes `setLocale` re-apply) |
| RTL font stack | `apps/web/src/app/globals.css` `html[dir="rtl"]` → `var(--font-arabic)` | **Pass** |
| Font load | `apps/web/src/app/layout.tsx` `IBM_Plex_Sans_Arabic` → `--font-arabic` | **Pass** |
| SSR default `<html lang>` | `layout.tsx` still English until client hydrate | **Partial** — flash risk **NOT VERIFIED** in prod |

---

## Logical properties — shell (Pass)

| Component | Evidence | Status |
|-----------|----------|--------|
| App shell sidebar dock | `AppShell.tsx` — `fixed … start-0`, drawer `start-0` | **Pass** |
| Sidebar active rail | `Sidebar.tsx` — `start-0` accent bar; `end-0` edge line | **Pass** |
| Top navbar menus | `TopNavbar.tsx` — `absolute end-0`; badge `-end-1` | **Pass** |
| Login locale / demo chips | `login/page.tsx` — `absolute end-4` | **Pass** |
| AI panel dock | `AIChatPanel.tsx` — `fixed … end-0`, `border-s` | **Pass** |

E2E: `apps/web/tests/e2e/arabic-rtl.spec.ts` asserts `dir=rtl` after login AR toggle — **Pass** for smoke only.

---

## AI panel RTL shadow fix (Pass)

**File:** `apps/web/src/components/ai/AIChatPanel.tsx`

```text
ltr:shadow-[-12px_0_40px_rgba(7,29,39,0.08)]
rtl:shadow-[12px_0_40px_rgba(7,29,39,0.08)]
```

Physical X offset is mirrored for RTL so the panel (docked `end-0`) casts inward correctly. Status: **Pass** (source-level). Visual regression on devices: **NOT VERIFIED**.

---

## Studio / editor logical tweaks (Pass / Partial)

| Fix | File | Status |
|-----|------|--------|
| Empty-state placeholder inset | `DocumentDropEditor.tsx` — `absolute start-8 top-8` | **Pass** |
| Block chip alignment | `MergeFieldPicker.tsx` — `text-start` | **Pass** |
| Editor contentEditable RTL shaping | same studio files | **NOT VERIFIED** (see Document Studio audit) |

---

## Remaining physical hardcodes (open)

Found under `apps/web/src` (excluding reference/build noise):

| Location | Class / rule | Risk | Status |
|----------|--------------|------|--------|
| `components/studio/EmployeeMergePicker.tsx` | `absolute right-2`, `text-left` | Clear / list align wrong in RTL | **Fail** |
| `app/recruitment/campaigns/[jobId]/page.tsx` | `ml-2` | Spacing sticks to physical left | **Fail** |
| `app/globals.css` | `border-right-color: …` (line ~296) | Physical border tint | **Partial** / inspect context |
| `ConfirmDialog.tsx` | `justify-end` on action row | Flex-end is not `justify-end` logical in all cases; button order in RTL **NOT VERIFIED** | **NOT VERIFIED** |
| `globals.reference.css` | Multiple `border-right` / `border-left` | Reference only — confirm not imported in prod | **N/A** if unused |

**Search note:** Shell has largely moved to `start`/`end`/`ms`/`me`/`ps`/`pe`/`border-s`/`border-e`. Remaining `left-` / `right-` / `ml-` / `text-left` hits above are the actionable list from source scan.

---

## Charts / absolute overlays

Dashboards using Apex/Recharts (`dashboard`, `analytics`) — axis labels and tooltip LTR assumptions: **NOT VERIFIED** under `dir=rtl`.

---

## Summary for master audit

- Logical CSS for primary chrome: **Pass**
- AI panel shadow mirror: **Pass**
- Hardcoded leftovers: **Fail** (open issues)
- Full visual RTL sign-off on real viewports: **NOT VERIFIED**
