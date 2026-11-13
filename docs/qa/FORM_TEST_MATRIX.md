# FORM_TEST_MATRIX — major forms (source inventory)

**Date:** 2026-10-16  
**Legend:** **Pass** | **Fail** | **NV** (NOT VERIFIED — not executed) | **Blocked**  
**Evidence base:** `apps/web/src/app/**/page.tsx` + clients; Playwright only covers login submit (`BUTTON_TEST_MATRIX.md`).

---

## Summary

| Metric | Value |
|--------|-------|
| Major forms inventoried | 20+ |
| Executed E2E | Login only (**Pass**) |
| All other form submits | **NV** |
| Known blockers affecting form pages | `/attendance`, `/documents` HTTP **500** in auth-routes (**Fail** / page may be Blocked for UI testing) |

---

## Full-page forms (`<form onSubmit>`)

| Form | File | Submit action | Key fields | Result | Notes |
|------|------|---------------|------------|--------|-------|
| Sign in | `app/login/page.tsx` | `apiLogin` → `/dashboard` | email, password | **Pass** | Playwright `smoke` + `auth-routes` |
| Create company | `app/companies/new/page.tsx` | `POST /companies` | nameEn/Ar, code, CR, etc. | **NV** | |
| Edit company | `app/companies/[companyId]/page.tsx` | `PATCH /companies/:id` | logo via `ImageUploadField`, brand assets, branches | **NV** | Upload path Phase 4; live NV |
| New employee | `app/employees/new/page.tsx` | `POST /employees` | photo upload, IDs, experience, docs URLs | **NV** | |
| Edit employee | `app/employees/[employeeId]/page.tsx` | save / delete | photo upload when editing | **NV** | Delete uses ConfirmDialog |
| New campaign | `app/recruitment/campaigns/new/page.tsx` | `POST` campaign | links[].url, attachments[].fileUrl | **NV** | Still URL paste for attachments |
| New access role | `app/settings/roles/new/page.tsx` | `POST` role | permissions, `ImageUploadField` ROLE_IMAGE | **NV** | |
| Edit access role | `app/settings/roles/[roleId]/page.tsx` | save / assign / delete | image upload, permission grid | **NV** | |
| Learner login | `app/learn/[slug]/page.tsx` | `POST /learn/:slug/login` | email, password | **NV** | Public |
| Learner quiz | `app/learn/[slug]/page.tsx` | quiz submit | answers | **NV** | Public |

---

## EntityModal / overlay forms (create-edit shells)

| Form | Route / file | API | Result | Notes |
|------|--------------|-----|--------|-------|
| Raise / edit ticket | `tickets/TicketsClient.tsx` | ticket CRUD | **NV** | `?raise=1` auto-open |
| Renew compliance doc | `compliance/page.tsx` | renew POST | **NV** | |
| New automation rule | `communications/page.tsx` | `createAutomationRule` | **NV** | |
| Knowledge create/edit | `knowledge/page.tsx` | `POST/PATCH /knowledge` + pdfBase64 | **NV** | FileReader base64 |
| Shift create/edit | `attendance/page.tsx` | shifts API | **Blocked** | Page **500** in Playwright |
| Assign shift | `attendance/page.tsx` | assign POST | **Blocked** | Same |
| Correct attendance | `attendance/page.tsx` | `POST /attendance` | **Blocked** | Inline + modal patterns |
| AI screen resume | `recruitment/page.tsx` | screen POST + file | **NV** | |
| Request leave (self-service) | `self-service/page.tsx` | leave create | **NV** | Admin without employee → API **403** (SEC-T2) |
| Request leave (leave page) | `leave/page.tsx` | `POST /leave/requests` | **NV** | Inline form, not EntityModal |
| Expense claim | `finance/page.tsx` | expenses CRUD | **NV** | Cross-tenant create fixed SEC-T1 |
| Offboarding case | `offboarding/page.tsx` | offboarding CRUD | **NV** | |
| ER case | `employee-relations/page.tsx` | cases CRUD | **NV** | |
| Performance goal | `performance/page.tsx` | goals CRUD | **NV** | |
| Asset | `assets/page.tsx` | assets CRUD | **NV** | |
| New document (library) | `documents/page.tsx` | create from template | **Blocked** | Page **500** in Playwright |
| Training path builder | `training/page.tsx` | programs + pdfBase64 | **NV** | Panel, not EntityModal |
| Payroll new run / EOS | `payroll/page.tsx` | runs + EOS | **NV** | |
| WhatsApp send composer | `communications/page.tsx` | `POST .../whatsapp/:id/send` | **NV** | Demo queue if no WA env |
| AI Ask | `ai/page.tsx` | `POST /ai/chat` | **NV** | |

---

## Studio form controls

| Control | File | Result | Notes |
|---------|------|--------|-------|
| Title + body save | `documents/studio/[id]/page.tsx` | **NV** | Depends on library/studio load; library route Fail |
| Status transitions | `StudioToolbar.tsx` | **NV** | DRAFT→…→ISSUED |
| Merge employee picker | `EmployeeMergePicker` | **NV** | |

---

## Validation / UX notes (source, not executed)

| Observation | Evidence |
|-------------|----------|
| Many modals save on button click without HTML5 `required` on all fields | e.g. tickets subject `if (!form.subject.trim()) return` only |
| Login shows error string on failure | `login/page.tsx` |
| Image client max 10MB; server 8MB | `IMAGE_UPLOAD_AUDIT.md` / `media.service.ts` |
| No Playwright form coverage beyond login | `playwright.config.ts` — Desktop Chrome only; no form specs |

---

## How to execute later

1. Unblock `/attendance` and `/documents` (investigate Next 500).  
2. Add Playwright specs per form: open → fill → submit → assert toast/list row.  
3. Re-mark this matrix; do not flip NV→Pass without a recorded run.
