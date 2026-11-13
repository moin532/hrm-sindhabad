# MODAL_DIALOG_AUDIT — EntityModal / ConfirmDialog / ViewDetailsModal

**Date:** 2026-10-16  
**Method:** Source inspection of shared components + page usages (`ALL_ROUTES.md` § Modal usages).  
**Runtime E2E:** **NOT VERIFIED** (no Playwright modal specs).

---

## Shared components

| Component | Path | Role |
|-----------|------|------|
| `EntityModal` | `apps/web/src/components/ui/EntityModal.tsx` | Create/edit shell; Cancel + primary Save; optional Delete in edit mode |
| `ConfirmDialog` | `apps/web/src/components/ui/ConfirmDialog.tsx` | Confirm / cancel; optional `danger` styling |
| `ViewDetailsModal` | `apps/web/src/components/ui/ViewDetailsModal.tsx` | Read-only field list; optional Edit + `footerExtra` |

---

## Pattern behaviors (source)

| Behavior | EntityModal | ConfirmDialog | ViewDetailsModal |
|----------|-------------|---------------|------------------|
| Backdrop click closes | Yes (`onClick={onClose}` on overlay) | **No** (overlay has no onClick) | Yes |
| Escape key | **Not implemented** | **Not implemented** | **Not implemented** |
| Focus trap | **Not implemented** | **Not implemented** | **Not implemented** |
| `role="dialog"` / `aria-modal` | Yes | **No** | Yes (+ `aria-labelledby`) |
| z-index | `z-[80]` | `z-[90]` | `z-[80]` |
| Busy disable on actions | Yes | No busy prop | N/A |

### Known issues / risks (source-derived)

| ID | Sev | Issue | Status |
|----|-----|-------|--------|
| M1 | P2 | No Escape / focus trap — a11y & keyboard trap risk | Open — **NV** in browser |
| M2 | P3 | ConfirmDialog lacks `role="dialog"` / backdrop dismiss | Open |
| M3 | P3 | EntityModal + ViewDetails both z-80; Confirm overlays OK at 90 | OK by design |
| M4 | P2 | `/documents` and `/attendance` pages that host modals returned HTTP **500** in Playwright | **Fail** (page-level) — modal UX **Blocked** until fixed |
| M5 | P3 | `ImageUploadField` embeds its own `ConfirmDialog` for delete | Present — **NV** |

---

## Usage matrix (by route)

Cross-ref full list in `ALL_ROUTES.md`. Condensed:

| Route | ViewDetails | EntityModal | ConfirmDialog |
|-------|-------------|-------------|---------------|
| `/compliance` | Doc + task | Renew | — |
| `/communications` | — | New automation rule | — |
| `/knowledge` | Doc | Create/edit | Delete |
| `/attendance` | Record + OT | Shift + assign | Delete shift |
| `/documents/studio/[id]` | — | — | Delete document |
| `/leave` | Request | — | — |
| `/self-service` | — | Request leave | — |
| `/recruitment` | Campaign + candidate | AI screen | — |
| `/payroll` | Run | — | Lock run |
| `/companies` | Company | — | — |
| `/training` | Path | — | Delete path |
| `/employees` | Employee | — | — |
| `/tickets` | Ticket | Raise/edit | Delete |
| `/workflows` | Instance | — | — |
| `/onboarding` | Task | — | — |
| `/documents` | Doc | (create overlay separate) | Delete |
| `/finance` | Claim | New/edit | Delete |
| `/offboarding` | Case | New/edit | Delete |
| `/employee-relations` | Case | New/edit | Delete |
| `/performance` | Goal | New/edit | Delete |
| `/assets` | Asset | New/edit | Delete |
| `/settings/roles/[roleId]` | — | — | Delete role |
| `/employees/[employeeId]` | — | — | Delete employee |
| TopNavbar | — | — | Sign out |

**Pages without these three modals:** login, learn, verify, dashboard, analytics, reports, ai, companies/new, companies/[id] edit page, employees/new, campaign new/detail, settings main, roles/new.

---

## Test status

| Check | Result |
|-------|--------|
| Inventory completeness vs source | **Pass** (matches `ALL_ROUTES` + greps) |
| Open → save → list refresh per modal | **NV** |
| Delete confirm cancels safely | **NV** |
| Nested Confirm over EntityModal (upload delete) | **NV** |
| Mobile full-screen usability | **NV** (see `MOBILE_RESPONSIVENESS.md`) |

Do not mark Pass for modal workflows until Playwright or manual session logs exist.
