# EXISTING MODULE AUDIT — Client Enhancements v2

**Branch:** `feature/client-enhancements-v2`  
**Baseline commit:** `53e8bf9` (pre-enhancement snapshot)  
**Audit date:** 2026-11-03  
**Scope:** Actual code under `apps/api` and `apps/web` — not aspirational docs alone.

---

## 1. Executive summary

ELECTI HR already has a **working multi-company core** (Master Key + Sindabad), JWT/RBAC, leave, payroll runs/WPS/EOS, Document Studio (templates → PDF → verify), compliance expiry list/tasks, day-level attendance + shifts, workflow inbox (single-step), expense claims, in-app notifications, AI chat (OpenAI or local rules), and bilingual UI chrome.

Client v2 requirements map to **extensions**, not a rebuild:

| Client need | Existing capability | Gap |
|---|---|---|
| Employee requests (flight, cert, permission, advance, payment) | Leave requests, expense claims, tickets, OT decide, Document Studio issue | **No unified service request engine**; travel/advances/payments/permissions missing |
| Document expiry + alerts | `ComplianceDocument` + `ComplianceTask` + compliance UI calendar | Alert scheduler, renewal workflow depth, OCR assist incomplete |
| Exact clock-in / clock-out | `AttendanceRecord.checkInAt` / `checkOutAt` (day summary) | **No raw punch ledger**, exceptions, corrections, timesheet certification |

**Non-negotiable reuse:** Do not duplicate Employee/Company/PayrollRun/GeneratedDocument/ComplianceDocument/AttendanceRecord. Extend them.

---

## 2. Architecture map

| Layer | Location | Notes |
|---|---|---|
| Web | `apps/web` Next.js App Router | ~37 pages; premium white UI + tokens |
| API | `apps/api` NestJS | Global prefix `/api`; JWT default-deny |
| DB | Prisma → PostgreSQL | ~70 models in `prisma/schema.prisma` |
| Mega-module | `src/platform/catalog/` | Attendance, docs, workflows, finance expenses, compliance, tickets, etc. |
| Dedicated modules | leave, payroll, ai, training, media, auth, employees, companies, dashboard | Prefer this pattern for new Services module |

Empty placeholder dirs under `src/platform/{attendance,finance,workflows,...}` contain **no code** — logic lives in Catalog or dedicated modules.

---

## 3. Capability scorecard

Legend: **Implemented** · **Needs extension** · **Partial** · **UI only** · **Missing** · **Broken** · **External integration** · **Policy/legal confirm**

### Auth / tenancy / RBAC
| Item | Status | Evidence |
|---|---|---|
| Multi-company JWT + `x-company-id` | Implemented | `auth/`, `common/tenant.ts` |
| Roles / permissions seed | Implemented | ~50 codes in `prisma/seed.ts` |
| Company isolation on queries | Implemented | Services filter `companyId` |
| MFA | Partial | `User.mfaEnabled` unused |
| Record-level employee self-scope | Needs extension | Self-service exists; new request types need own-record checks |

### Employee / company / dashboard
| Item | Status | Evidence |
|---|---|---|
| Employees CRUD + rich profile | Implemented | `employees/`, Employee model |
| Companies Master Key / Sindabad | Implemented | Seed + UI |
| Dashboard / analytics KPIs | Needs extension | Live APIs; need service/expiry/punch KPIs |

### Leave
| Item | Status | Evidence |
|---|---|---|
| Leave types / balances / requests / decide | Implemented | `platform/leave/` |
| Link leave ↔ flight request | Missing | To be linked via ServiceRequest payload |

### Workflows / approvals
| Item | Status | Evidence |
|---|---|---|
| WorkflowDefinition / Instance / Action | Partial | Single-shot approve/reject; leave-linked |
| Multi-step / SLA / escalation / delegation | Missing | Required for service engine |
| Inbox UI | Implemented | `/workflows` |

### Attendance
| Item | Status | Evidence |
|---|---|---|
| Daily AttendanceRecord + lateMinutes | Partial | Catalog + `/attendance` |
| Shifts + assignments | Implemented | CRUD |
| Overtime create | Missing | Decide-only API |
| Raw punch events / devices / timesheets / corrections | Missing | Phase 4 |
| Biometric sync | External integration | Adapter stubs needed |
| Exact seconds display | Needs extension | Timestamps exist but no event ledger |

### Payroll / finance
| Item | Status | Evidence |
|---|---|---|
| Periods / runs / calculate / approve / lock / WPS / EOS | Implemented | `platform/payroll/` |
| ExpenseClaim approve | Partial | `/finance` expenses only |
| Salary advances / installments / disbursements | Missing | Phase 2 |
| Payment / reimbursement engine | Missing | Extend beyond ExpenseClaim or subsume into ServiceRequest + finance fulfillment |
| AI calculating payroll | N/A (forbidden) | Deterministic payroll code only |

### Documents / certificates
| Item | Status | Evidence |
|---|---|---|
| Document Studio templates + merge + PDF | Implemented | `DocumentTemplate`, `GeneratedDocument` |
| Public QR verify (minimal) | Implemented | `/documents/verify/[ref]` |
| Employee salary certificate **request** | Missing | Wire via service engine → Studio |
| Authorized signatory | Implemented | Model + seed |
| E-sign provider | External integration | Env stub |

### Compliance / expiry
| Item | Status | Evidence |
|---|---|---|
| ComplianceDocument + tasks + renew action | Partial | `/compliance` |
| Configurable multi-interval alerts | Missing | Phase 3 |
| Renewal case workflow + history preserve | Needs extension | Tasks exist; deepen |
| AI/OCR extraction with human verify | Partial / External | AI module exists; no OCR pipeline |

### Travel / flight tickets
| Item | Status | Evidence |
|---|---|---|
| Travel benefits / quotations / booking records | Missing | Phase 2 |
| Live GDS booking | External integration | Manual booking record first |

### Notifications / WhatsApp / email
| Item | Status | Evidence |
|---|---|---|
| In-app AppNotification | Implemented | `NotificationsService` |
| WhatsApp send/webhook | External integration | Demo queue without tokens |
| Email SMTP | Missing | |

### AI
| Item | Status | Evidence |
|---|---|---|
| Chat + company-scoped tools | Partial | `platform/ai/` |
| Prefill service requests / eligibility explain | Needs extension | Phase 5 |
| Autonomous approve/disburse | Forbidden | Must never implement |

### Self-service / tickets / services
| Item | Status | Evidence |
|---|---|---|
| `/self-service` leave + payslip + attendance read | Partial | |
| Support tickets | Partial | Not a service catalog |
| Unified ServiceRequest engine | Missing | Phase 1 |

### Tests
| Item | Status | Evidence |
|---|---|---|
| Playwright smoke/auth/RTL/branding | Partial | `apps/web/tests/e2e` |
| Domain e2e demos A–G | Missing | |
| API unit tests | Broken / Partial | Hello World specs stale; tenant.spec ok |

---

## 4. Web route inventory (current)

See also `ROUTE_INVENTORY.md`.

**Present:** `/dashboard`, `/analytics`, `/tickets`, `/companies*`, `/employees*`, `/recruitment*`, `/onboarding`, `/attendance`, `/leave`, `/payroll`, `/compliance`, `/finance`, `/documents*`, `/knowledge`, `/workflows`, `/self-service`, `/performance`, `/training`, `/learn/[slug]`, `/assets`, `/employee-relations`, `/offboarding`, `/ai`, `/settings*`, redirects for `/reports`, `/communications`.

**Missing vs directive (will add/alias without duplicating):**  
`/self-service/requests*`, travel/certificates/permissions/advances/payments/documents/attendance/timesheets/notifications under self-service; `/services*`; workflow sub-routes; compliance document sub-routes; attendance sub-routes; finance advances/payments.

---

## 5. Reuse decisions (binding)

1. **Service engine** — new Prisma models + `ServicesModule`; do **not** overload `SupportTicket` or `LeaveRequest`.
2. **Certificates** — fulfillment creates/uses `GeneratedDocument` via existing Studio APIs.
3. **Document expiry** — extend `ComplianceDocument` / `ComplianceTask`; do not create a second document store.
4. **Attendance punches** — new `AttendancePunchEvent` ledger; keep `AttendanceRecord` as daily summary derived/linked.
5. **Advances** — new finance models linked to `PayrollRunItem.deductions` inputs; never AI amounts.
6. **Payments** — generalize/extend `ExpenseClaim` into service-backed payment requests with segregation of duties.
7. **Workflows** — extend `WorkflowDefinition` steps JSON + instance advancement; keep leave integration.
8. **Permissions** — add `services.*`, `travel.*`, `advances.*`, `payments.*`, `attendance.punch.*` codes; assign per company role.
9. **UI** — preserve `tokens.css`, `AppShell`, `EntityDataTable`, bilingual patterns; integrate into nav without clutter (Services under Experience; deepen Attendance/Compliance/Finance pages).

---

## 6. Risks

| Risk | Mitigation |
|---|---|
| Schema ahead of migrations (historical drift) | Use explicit migrations for enhancements; `db push` only in local recovery |
| Catalog mega-service size | New domains in dedicated Nest modules |
| Fake integrations | Mark WhatsApp/device/GDS as stubs until credentials verified |
| Duplicate request numbers | Atomic `RequestNumberSequence` table |
| Double disbursement | Idempotency keys on finance mutations |

---

## 7. Phase readiness

| Phase | Depends on | Audit conclusion |
|---|---|---|
| 0 Audit | — | **Complete** (this doc) |
| 1 Shared service foundation | Auth, Employee, Workflow, Notifications | Ready to implement |
| 2 Request types | Phase 1 + Studio/Payroll/Attendance | Gaps confirmed |
| 3 Document compliance | ComplianceDocument | Extend |
| 4 Attendance ledger | AttendanceRecord/Shifts | Extend |
| 5 Dashboards / AI | Phases 1–4 data | Extend live KPIs |
| 6 Hardening | Tests + auth matrix | Expand from smoke |

---

## 8. Source references

- API modules: `apps/api/src/app.module.ts`
- Schema: `apps/api/prisma/schema.prisma`
- Seed: `apps/api/prisma/seed.ts`
- Nav: `apps/web/src/config/nav.ts`
- Prior product docs: `docs/IMPLEMENTATION_PROGRESS.md`, `docs/ROUTE_INVENTORY.md`, `docs/qa/PRODUCTION_READINESS.md`
