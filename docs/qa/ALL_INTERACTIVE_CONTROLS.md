# ALL_INTERACTIVE_CONTROLS — inventory + release-scope status

> Companion to `ALL_ROUTES.md`. Exhaustive on **nav + primary page actions**.  
> **Status legend (execution honesty):**
>
> | Status | Meaning |
> |--------|---------|
> | **Verified** | Exercised in Playwright smoke/auth-routes or live API probe this QA cycle |
> | **Defective** | Executed and failed (e.g. HTTP 500) |
> | **Blocked** | Cannot test until a dependency is fixed (page crash, missing S3, etc.) |
> | **Not tested** | Present in source; no automated/manual pass recorded |
>
> Evidence: `BUTTON_TEST_MATRIX.md`, `BUG_FIX_REGISTER.md`, `SECURITY_AUDIT.md`.  
> Playwright: `apps/web/tests/e2e/smoke.spec.ts`, `auth-routes.spec.ts` — **Desktop Chrome only** (`playwright.config.ts`). No click-through of most CTAs beyond login + route load.

---

## A. Global shell controls

### Sidebar (`config/nav.ts` + `Sidebar.tsx`)

| Control | Label (EN) | Type | Target | Status |
|---------|------------|------|--------|--------|
| Nav link × 25 | See ALL_ROUTES § Sidebar nav | Link | listed `href`s | **Verified** (route load via auth-routes; exceptions Defective below) |
| Ticket system | Ticket system | Button → Link | `/tickets?raise=1` | **Not tested** (link target page Verified load) |

Nav routes **Defective** on load: `/attendance`, `/documents` → HTTP **500**.

### TopNavbar (`TopNavbar.tsx`)

| Control | Label (EN) | Type | Target / behavior | Status |
|---------|------------|------|-------------------|--------|
| Open menu | (aria) Open menu | Button | Mobile sidebar | **Not tested** (no mobile Playwright project) |
| Search | Search | Button + panel | Search results → routes | **Not tested** |
| Company switcher | Active company name | Button + list | Switch company (API) | **Not tested** |
| Locale | EN / عربي | Button | Toggle locale store | **Not tested** |
| AI | AI | Button | Open `AIChatPanel` | **Not tested** (`/ai` page load Verified) |
| Alerts | Alerts | Button + panel | Notifications; Mark all read | **Not tested** |
| User menu → Settings | Settings | Link | `/settings` | **Not tested** (settings page load Verified) |
| User menu → Raise ticket | Raise a ticket | Link | `/tickets?raise=1` | **Not tested** |
| User menu → Sign out | Sign out | Button | ConfirmDialog → logout → `/login` | **Not tested** |

**Search result actions:** Employee directory, Leave requests, Payroll runs, Iqama / expiry tasks, Document Studio, Support tickets, Executive analytics, Reports hub — all **Not tested** as clicks (targets mostly Verified as route loads; Document Studio library **Defective**).

---

## B. Primary page actions (by route) — with status

| Route | Primary control(s) | Label (EN) | Route load | Control status | Notes |
|-------|-------------------|------------|------------|----------------|-------|
| `/login` | Submit | Continue / Sign in | **Verified** | **Verified** | Smoke + auth-routes login |
| `/dashboard` | Metric cards / filter buttons | Analytics / workforce filters | **Verified** | **Not tested** | Cards navigate with query |
| `/analytics` | — | charts only | **Verified** | **Not tested** | No create CTA |
| `/tickets` | Header CTA | Raise a ticket | **Verified** | **Not tested** | EntityModal; `?raise=1` |
| `/tickets` | Status chips | All / Open / … | **Verified** | **Not tested** | |
| `/companies` | Header CTA | Add company | **Verified** | **Not tested** | → `/companies/new` |
| `/companies` | Card / View | View | **Verified** | **Not tested** | ViewDetailsModal |
| `/companies/new` | Submit | Create company | **Not tested** | **Not tested** | Not in auth-routes list |
| `/companies/[companyId]` | Submit + ImageUpload | Save | **Not tested** | **Not tested** | Upload live **NV** (IMAGE_UPLOAD) |
| `/employees` | Header CTA | Add employee | **Verified** | **Not tested** | |
| `/employees` | Row View | View / profile | **Verified** | **Not tested** | |
| `/employees/new` | Submit + photo upload | Create employee | **Not tested** | **Not tested** | |
| `/employees/[employeeId]` | Edit / Save / Delete | Edit, Save, Delete | **Not tested** | **Not tested** | ConfirmDialog delete |
| `/recruitment` | Header CTA | Add new campaign | **Verified** | **Not tested** | |
| `/recruitment` | AI screen | AI screen | **Verified** | **Not tested** | EntityModal + file |
| `/recruitment/campaigns/new` | Submit | Create campaign | **Not tested** | **Not tested** | |
| `/recruitment/campaigns/[jobId]` | Page actions | Open / edit | **Not tested** | **Not tested** | |
| `/onboarding` | Mark done | Mark done | **Verified** | **Not tested** | |
| `/attendance` | Correct / Assign / Add shift | … | **Defective** | **Blocked** | Page HTTP **500** |
| `/attendance` | OT Approve / Reject | Approve / Reject | **Defective** | **Blocked** | |
| `/leave` | Request leave | Request leave | **Verified** | **Not tested** | Inline form |
| `/leave` | Approve / Reject | Approve / Reject | **Verified** | **Not tested** | |
| `/payroll` | New run | New run | **Verified** | **Not tested** | |
| `/payroll` | Calculate / Approve / Lock / WPS | … | **Verified** | **Not tested** | Lock → ConfirmDialog |
| `/payroll` | Submit EOS | Submit EOS | **Verified** | **Not tested** | |
| `/compliance` | Calendar / Renew / Close | … | **Verified** | **Not tested** | |
| `/finance` | New claim / Approve / Reject | … | **Verified** | **Not tested** | SEC-T1 create scoped **Verified** (API) |
| `/documents` | New document / Open studio | … | **Defective** | **Blocked** | Page HTTP **500** |
| `/documents/studio/[id]` | StudioToolbar / PDF / Verify / Delete | Save / transitions | **Not tested** | **Blocked** | Blocked by library Fail + NV studio |
| `/knowledge` | Add document / Search | … | **Verified** | **Not tested** | |
| `/workflows` | Approve / Reject | … | **Verified** | **Not tested** | |
| `/self-service` | Request leave | Request leave | **Verified** | **Not tested** | API **403** without linked employee (SEC-T2 **Verified**) |
| `/performance` | Add goal | Add goal | **Verified** | **Not tested** | |
| `/training` | New learning path / Save / Delete | … | **Verified** | **Not tested** | |
| `/assets` | Add asset | Add asset | **Verified** | **Not tested** | |
| `/employee-relations` | Open case | Open case | **Verified** | **Not tested** | |
| `/offboarding` | Start case | Start case | **Verified** | **Not tested** | |
| `/ai` | Ask | Ask | **Verified** | **Not tested** | Chat submit |
| `/reports` | — | metrics | **Verified** | **Not tested** | |
| `/communications` | Add rule / Enable / Send | … | **Verified** | **Not tested** | WA stub / demo |
| `/settings` | Tabs / New access role | … | **Verified** | **Not tested** | |
| `/settings/roles/new` | Submit + image | Create role | **Not tested** | **Not tested** | |
| `/settings/roles/[roleId]` | Save / Delete / Assign | … | **Not tested** | **Not tested** | |
| `/learn/[slug]` | Login / Complete / Quiz | … | **Not tested** | **Not tested** | Public; file auth probe **Verified** (API) |
| `/documents/verify/[ref]` | Display | — | **Verified** | **Verified** (load) | Smoke missing-ref; issued happy-path **Not tested** |

---

## C. Modal inventory cross-ref

See `ALL_ROUTES.md` § Modal usages and `MODAL_DIALOG_AUDIT.md`.

### Quick counts (source usages)

| Modal | Approx. page/shell usages | Execution |
|-------|---------------------------|-----------|
| `ViewDetailsModal` | compliance×2, knowledge, attendance×2, leave, recruitment×2, payroll, companies, training, employees, tickets, workflows, onboarding, documents, finance, offboarding, employee-relations, performance, assets | **Not tested** (attendance/documents **Blocked**) |
| `EntityModal` | compliance, communications, knowledge, attendance×2, self-service, recruitment, tickets, finance, offboarding, employee-relations, performance, assets | **Not tested** / **Blocked** on attendance |
| `ConfirmDialog` | knowledge, attendance, documents/studio, payroll, training, tickets, documents, finance, offboarding, employee-relations, performance, assets, settings/roles/[roleId], employees/[employeeId], TopNavbar logout, ImageUploadField | **Not tested** |

Known a11y gaps (source): no Escape / focus trap — see `MODAL_DIALOG_AUDIT.md` — **Not tested** in browser.

---

## D. URL-paste vs upload controls

| Route | Control | Field / component | Status |
|-------|---------|-------------------|--------|
| `/companies/[companyId]` | Logo / brand images | `ImageUploadField` → `/api/media/upload` | **Not tested** (implemented; IMAGE_UPLOAD cases NV) |
| `/companies/[companyId]` | Non-image certs | File URL paste | **Not tested** |
| `/employees/new` | Photo | `ImageUploadField` AVATAR | **Not tested** |
| `/employees/new` | Experience / docs | URL paste still | **Not tested** |
| `/employees/[employeeId]` | Photo edit | `ImageUploadField` | **Not tested** |
| `/settings/roles/new` + `[roleId]` | Role image | `ImageUploadField` ROLE_IMAGE | **Not tested** |
| `/recruitment/campaigns/new` | Attachments | `attachments[].fileUrl` paste | **Not tested** |
| S3-backed storage | — | — | **Blocked** (Phase 8) |

---

## E. Playwright / tooling status

| Item | Status |
|------|--------|
| `@playwright/test` in `apps/web` | Installed; `npm run test:e2e` |
| Config | `apps/web/playwright.config.ts` — Desktop Chrome, `baseURL` `http://localhost:3002` |
| Smoke | **3/3 Verified Pass** |
| Auth-routes | **Fail** suite due to soft asserts on `/attendance`, `/documents` |
| Viewport / mobile projects | **Absent** — see MOBILE/TABLET docs |
| Form / button click suites | **Absent** beyond login |

**Note:** Older `ALL_ROUTES.md` text saying Playwright is “not installed” is **stale**; this file + `BUTTON_TEST_MATRIX.md` are authoritative.

---

## F. Counts (release-scope primary controls)

Approximate primary controls in §B (one row ≈ one control group):

| Status | Approx. count |
|--------|---------------|
| **Verified** | Login submit; public verify load; most nav **page loads**; SEC API probes (learn files, self-service 403, tenant writes) |
| **Defective** | `/attendance` page, `/documents` page |
| **Blocked** | Attendance + documents CTAs; studio flows dependent on library; S3 |
| **Not tested** | Majority of CTAs, modals, uploads, locale, AI Ask, WA send, role CRUD, campaign forms |

---

## G. Suggested next inventory passes

1. Fix `/attendance` + `/documents` 500 → re-run auth-routes → flip Defective/Blocked.  
2. Playwright: open EntityModal create on tickets/finance/assets → assert list row.  
3. StudioToolbar status transitions (`DRAFT` → `ISSUED`) + verify link.  
4. ImageUploadField live matrix (IMAGE_UPLOAD_AUDIT cases 1–14).  
5. Mobile project in Playwright + locale toggle assertion on `dir=rtl`.
