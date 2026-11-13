# ALL_ROUTES — Phase 1–2 QA inventory (source-derived)

> Generated from `apps/web/src/app/**/page.tsx` + `AppShell` public-route checks.  
> **Auth model:** no Next.js `middleware.ts` in `apps/web`. Client gate in `apps/web/src/components/layout/AppShell.tsx`.

## Auth / public classification

| Source | Rule |
|--------|------|
| `AppShell.tsx` `isPublicPage` | `pathname.startsWith("/login")` \| `"/learn"` \| `"/documents/verify"` |
| Public behavior | Renders children only (no Sidebar / TopNavbar); no token redirect |
| Auth behavior | If `!isPublicPage && !token` → `router.replace("/login")`; otherwise AppShell + Sidebar + TopNavbar |

**No** Next.js middleware matcher found under `apps/web`.

---

## Complete App Router page inventory (38 `page.tsx`)

| # | File | URL path | Access | Notes |
|---|------|----------|--------|-------|
| 1 | `app/page.tsx` | `/` | Auth* | `redirect("/dashboard")` — never renders UI |
| 2 | `app/login/page.tsx` | `/login` | **Public** | Auth entry |
| 3 | `app/learn/[slug]/page.tsx` | `/learn/[slug]` | **Public** | Learner portal (own login) |
| 4 | `app/documents/verify/[ref]/page.tsx` | `/documents/verify/[ref]` | **Public** | Document verification |
| 5 | `app/dashboard/page.tsx` | `/dashboard` | Auth | |
| 6 | `app/analytics/page.tsx` | `/analytics` | Auth | |
| 7 | `app/tickets/page.tsx` | `/tickets` | Auth | Client: `TicketsClient`; query `?raise=1` opens create |
| 8 | `app/companies/page.tsx` | `/companies` | Auth | |
| 9 | `app/companies/new/page.tsx` | `/companies/new` | Auth | |
| 10 | `app/companies/[companyId]/page.tsx` | `/companies/[companyId]` | Auth | |
| 11 | `app/employees/page.tsx` | `/employees` | Auth | Client: `EmployeesClient`; `?workforceType=` |
| 12 | `app/employees/new/page.tsx` | `/employees/new` | Auth | |
| 13 | `app/employees/[employeeId]/page.tsx` | `/employees/[employeeId]` | Auth | |
| 14 | `app/recruitment/page.tsx` | `/recruitment` | Auth | |
| 15 | `app/recruitment/campaigns/new/page.tsx` | `/recruitment/campaigns/new` | Auth | |
| 16 | `app/recruitment/campaigns/[jobId]/page.tsx` | `/recruitment/campaigns/[jobId]` | Auth | |
| 17 | `app/onboarding/page.tsx` | `/onboarding` | Auth | |
| 18 | `app/attendance/page.tsx` | `/attendance` | Auth | Tabs: records / shifts |
| 19 | `app/leave/page.tsx` | `/leave` | Auth | Query `?status=` |
| 20 | `app/payroll/page.tsx` | `/payroll` | Auth | |
| 21 | `app/compliance/page.tsx` | `/compliance` | Auth | |
| 22 | `app/finance/page.tsx` | `/finance` | Auth | |
| 23 | `app/documents/page.tsx` | `/documents` | Auth | Document Studio library |
| 24 | `app/documents/studio/[id]/page.tsx` | `/documents/studio/[id]` | Auth | Editor |
| 25 | `app/knowledge/page.tsx` | `/knowledge` | Auth | |
| 26 | `app/workflows/page.tsx` | `/workflows` | Auth | |
| 27 | `app/self-service/page.tsx` | `/self-service` | Auth | |
| 28 | `app/performance/page.tsx` | `/performance` | Auth | |
| 29 | `app/training/page.tsx` | `/training` | Auth | Issues `/learn/[slug]` links |
| 30 | `app/assets/page.tsx` | `/assets` | Auth | |
| 31 | `app/employee-relations/page.tsx` | `/employee-relations` | Auth | |
| 32 | `app/offboarding/page.tsx` | `/offboarding` | Auth | |
| 33 | `app/ai/page.tsx` | `/ai` | Auth | |
| 34 | `app/reports/page.tsx` | `/reports` | Auth | |
| 35 | `app/communications/page.tsx` | `/communications` | Auth | |
| 36 | `app/settings/page.tsx` | `/settings` | Auth | Tabs via `?tab=` |
| 37 | `app/settings/roles/new/page.tsx` | `/settings/roles/new` | Auth | |
| 38 | `app/settings/roles/[roleId]/page.tsx` | `/settings/roles/[roleId]` | Auth | |

\* `/` redirects to `/dashboard`, which is auth-gated.

### Public URL list (exact prefixes used by AppShell)

- `/login`
- `/learn/*` (dynamic `[slug]`)
- `/documents/verify/*` (dynamic `[ref]`)

### Auth URL list (all other App Router pages)

`/`, `/dashboard`, `/analytics`, `/tickets`, `/companies`, `/companies/new`, `/companies/[companyId]`, `/employees`, `/employees/new`, `/employees/[employeeId]`, `/recruitment`, `/recruitment/campaigns/new`, `/recruitment/campaigns/[jobId]`, `/onboarding`, `/attendance`, `/leave`, `/payroll`, `/compliance`, `/finance`, `/documents`, `/documents/studio/[id]`, `/knowledge`, `/workflows`, `/self-service`, `/performance`, `/training`, `/assets`, `/employee-relations`, `/offboarding`, `/ai`, `/reports`, `/communications`, `/settings`, `/settings/roles/new`, `/settings/roles/[roleId]`

---

## Sidebar nav (from `apps/web/src/config/nav.ts` → `Sidebar.tsx`)

| Group (EN) | Label (EN) | Label (AR) | href |
|------------|------------|------------|------|
| Overview | Dashboard | لوحة التحكم | `/dashboard` |
| Overview | Analytics | التحليلات | `/analytics` |
| Overview | Tickets | التذاكر | `/tickets` |
| Organization | Companies | الشركات | `/companies` |
| Organization | Employees | الموظفون | `/employees` |
| Workforce | Recruitment | التوظيف | `/recruitment` |
| Workforce | Onboarding | التعيين | `/onboarding` |
| Workforce | Attendance | الحضور | `/attendance` |
| Workforce | Leave | الإجازات | `/leave` |
| Pay & Compliance | Payroll | الرواتب | `/payroll` |
| Pay & Compliance | Compliance | الامتثال | `/compliance` |
| Pay & Compliance | Finance | المالية | `/finance` |
| Documents | Document Studio | استوديو المستندات | `/documents` |
| Documents | Knowledge Vault | مستودع المعرفة | `/knowledge` |
| Experience | Workflows | سير العمل | `/workflows` |
| Experience | Self Service | الخدمة الذاتية | `/self-service` |
| Experience | Performance | الأداء | `/performance` |
| Experience | Training | التدريب | `/training` |
| Experience | Assets | الأصول | `/assets` |
| Experience | Employee Relations | علاقات الموظفين | `/employee-relations` |
| Experience | Offboarding | إنهاء الخدمة | `/offboarding` |
| Intelligence | AI Assistant | المساعد الذكي | `/ai` |
| Intelligence | Reports | التقارير | `/reports` |
| Intelligence | Communications | التواصل | `/communications` |
| Intelligence | Settings | الإعدادات | `/settings` |

**Extra sidebar CTA (not in `navGroups`):**

| Label (EN) | Label (AR) | href |
|------------|------------|------|
| Ticket system | نظام التذاكر | `/tickets?raise=1` |

### Routes with `page.tsx` but **not** in sidebar nav

| URL | How reached |
|-----|-------------|
| `/` | Redirect only |
| `/login` | Public / logout |
| `/learn/[slug]` | Training “Learn link” / issued URL |
| `/documents/verify/[ref]` | Studio verification link |
| `/companies/new` | Companies “Add company” |
| `/companies/[companyId]` | Company card / edit |
| `/employees/new` | Employees “Add employee” |
| `/employees/[employeeId]` | Employee row / profile |
| `/recruitment/campaigns/new` | Recruitment “Add new campaign” |
| `/recruitment/campaigns/[jobId]` | Campaign open / row |
| `/documents/studio/[id]` | Documents library → studio |
| `/settings/roles/new` | Settings → New access role |
| `/settings/roles/[roleId]` | Settings roles table |

---

## TopNavbar links & search targets (`TopNavbar.tsx`)

| Control | Label (EN) | href / action |
|---------|------------|---------------|
| User menu | Settings | `/settings` |
| User menu | Raise a ticket | `/tickets?raise=1` |
| User menu | Sign out | ConfirmDialog → `/login` |
| AI chip | AI | Opens `AIChatPanel` (overlay, not route) |
| Search result | Employee directory | `/employees` |
| Search result | Leave requests | `/leave` |
| Search result | Payroll runs | `/payroll` |
| Search result | Iqama / expiry tasks | `/compliance` |
| Search result | Document Studio | `/documents` |
| Search result | Support tickets | `/tickets` |
| Search result | Executive analytics | `/analytics` |
| Search result | Reports hub | `/reports` |

---

## Image / branding URL paste fields (no file upload)

| File | Field name | UI label / placeholder | Notes |
|------|------------|------------------------|-------|
| `app/companies/[companyId]/page.tsx` | `logoUrl` | “Logo URL” / `https://…` | Explicit paste; comment: upload later |
| `app/companies/[companyId]/page.tsx` | `brandAssets[].fileUrl` | “File URL *” | Kinds: `LOGO`, `LETTERHEAD`, `STAMP`, CR/VAT/LICENSE/OTHER |
| `app/employees/new/page.tsx` | `photoUrl` | “Photo URL” / `https://…` | |
| `app/employees/new/page.tsx` | `experiences[].referenceLetterUrl` | “Experience letter URL” | Document URL paste |
| `app/employees/new/page.tsx` | `documents[].fileUrl` | “File / letter URL” | Document URL paste |
| `app/settings/roles/new/page.tsx` | `imageUrl` | “Role image URL” | |
| `app/settings/roles/[roleId]/page.tsx` | `imageUrl` | “Role image URL” | |
| `app/recruitment/campaigns/new/page.tsx` | `attachments[].fileUrl` | “File URL / share link” | JD/offer/etc. |

### Related URL paste (not image branding)

| File | Field | Notes |
|------|-------|-------|
| `app/employees/new/page.tsx` | `linkedinUrl`, `twitterUrl`, `personalWebsite` | Social / site URLs |
| `app/recruitment/campaigns/new/page.tsx` | `links[].url` | Job posting URL (`placeholder="URL *"`) |

### Display-only / loaded from API (not paste inputs)

| File | Field | Notes |
|------|-------|-------|
| `app/documents/studio/[id]/page.tsx` | `letterheadUrl` (state) | Resolved from company `LETTERHEAD` asset / `logoUrl` — not a text input |
| `app/employees/[employeeId]/page.tsx` | `photoUrl` | Display only in edit UI (no URL input found) |
| `app/companies/new/page.tsx` | — | No `logoUrl` field |

### File upload patterns (contrast — not URL paste)

| File | Pattern |
|------|---------|
| `app/knowledge/page.tsx` | `FileReader.readAsDataURL` for attachment |
| `app/training/page.tsx` | PDF upload via `readAsDataURL` |
| `app/recruitment/page.tsx` | Resume file picker for AI screen |

---

## Modal usages (`EntityModal` / `ConfirmDialog` / `ViewDetailsModal`)

| Route | Component | Modal title / purpose |
|-------|-----------|------------------------|
| `/compliance` | ViewDetailsModal | Document detail (`docType`) |
| `/compliance` | ViewDetailsModal | Expiry task detail |
| `/compliance` | EntityModal | `Renew · {docType}` |
| `/communications` | EntityModal | New automation rule |
| `/knowledge` | ViewDetailsModal | Document view |
| `/knowledge` | EntityModal | New knowledge document / edit title |
| `/knowledge` | ConfirmDialog | Delete document? |
| `/attendance` | ViewDetailsModal | Attendance record |
| `/attendance` | ViewDetailsModal | Overtime record |
| `/attendance` | EntityModal | New shift / edit shift name |
| `/attendance` | EntityModal | Assign shift |
| `/attendance` | ConfirmDialog | Delete shift? |
| `/documents/studio/[id]` | ConfirmDialog | Delete document? |
| `/leave` | ViewDetailsModal | Leave request detail |
| `/self-service` | EntityModal | Request leave |
| `/recruitment` | ViewDetailsModal | Campaign detail |
| `/recruitment` | ViewDetailsModal | Candidate detail |
| `/recruitment` | EntityModal | AI screen · {name} |
| `/payroll` | ViewDetailsModal | Payroll run |
| `/payroll` | ConfirmDialog | Lock payroll run? |
| `/companies` | ViewDetailsModal | Company detail |
| `/training` | ViewDetailsModal | Learning path detail |
| `/training` | ConfirmDialog | Delete learning path? |
| `/employees` | ViewDetailsModal | Employee detail (`EmployeesClient`) |
| `/tickets` | ViewDetailsModal | Ticket detail (`TicketsClient`) |
| `/tickets` | EntityModal | Raise support ticket / Edit {id} |
| `/tickets` | ConfirmDialog | Delete ticket? |
| `/workflows` | ViewDetailsModal | Workflow instance |
| `/onboarding` | ViewDetailsModal | Onboarding task |
| `/documents` | ViewDetailsModal | Document + Open studio / Delete |
| `/documents` | ConfirmDialog | Delete document? |
| `/finance` | ViewDetailsModal | Expense claim |
| `/finance` | EntityModal | New expense claim / edit |
| `/finance` | ConfirmDialog | Delete claim? |
| `/offboarding` | ViewDetailsModal | Offboarding case |
| `/offboarding` | EntityModal | New / Edit offboarding case |
| `/offboarding` | ConfirmDialog | Delete case? |
| `/employee-relations` | ViewDetailsModal | ER case |
| `/employee-relations` | EntityModal | New ER case / edit |
| `/employee-relations` | ConfirmDialog | Delete case? |
| `/performance` | ViewDetailsModal | Goal |
| `/performance` | EntityModal | New goal / edit |
| `/performance` | ConfirmDialog | Delete goal? |
| `/assets` | ViewDetailsModal | Asset |
| `/assets` | EntityModal | New asset / edit |
| `/assets` | ConfirmDialog | Delete asset? |
| `/settings/roles/[roleId]` | ConfirmDialog | Delete role? |
| `/employees/[employeeId]` | ConfirmDialog | Delete employee? |
| *(shell)* TopNavbar | ConfirmDialog | Sign out |

**Pages with no EntityModal / ConfirmDialog / ViewDetailsModal:**  
`/`, `/login`, `/learn/[slug]`, `/documents/verify/[ref]`, `/dashboard`, `/analytics`, `/reports`, `/ai`, `/companies/new`, `/companies/[companyId]`, `/employees/new`, `/recruitment/campaigns/new`, `/recruitment/campaigns/[jobId]`, `/settings`, `/settings/roles/new`, `/communications` has EntityModal only (no Confirm/ViewDetails).

---

## Playwright / test tooling

| Check | Result |
|-------|--------|
| `@playwright/test` / `playwright` in `apps/web/package.json` | **Not installed** |
| Root `package.json` Playwright dependency | **None** |
| Project `playwright.config.*` | **None** (only transitive under `node_modules/next/experimental/testmode`) |

### Relevant `package.json` scripts

**Root** (`package.json`):

| Script | Command |
|--------|---------|
| `dev:web` | `npm run dev -w apps/web` |
| `dev:api` | `npm run start:dev -w apps/api` |
| `dev` | `npm run dev:api & npm run dev:web` |
| `build` | build api + web |
| `db:generate` / `db:migrate` / `db:seed` | Prisma |
| `test` | `npm run test -w apps/api` (API only) |

**Web** (`apps/web/package.json`):

| Script | Command |
|--------|---------|
| `dev` | `next dev` |
| `build` | `next build` |
| `start` | `next start` |
| `lint` | `next lint` |

No `e2e`, `test:e2e`, or Playwright scripts.
