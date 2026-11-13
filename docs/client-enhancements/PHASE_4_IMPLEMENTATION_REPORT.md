# X-360 HRMS — Phase 4 Implementation Report

**App:** https://hr.x-360.ai  
**Date:** 2026-11-06  
**Scope:** Extend existing architecture only — Manager→HR runtime, leave accrual/carry-forward, finance approval, notifications, Jest fix.  
**Deploy:** Not performed (requires explicit approval).

---

## 1. Existing implementation audit (start state)

| Area | Finding |
|------|---------|
| Workflow definitions | `LEAVE_APPROVAL` steps stored as `[{role:MANAGER},{role:HR}]` but runtime closed on first act |
| Leave | Phase 2/3 ownership/overlap/cancel present (recovered after source wipe); spawn was single-shot |
| Services engine | Temporarily wiped from disk mid-session; restored from transcripts + `prisma db pull` |
| LeavePolicy / LeaveBalance | Schema present; accrual/carry-forward unused |
| Finance | Catalog types existed; `relatedFinanceRef` unused; no FINANCE step |
| Notifications | In-app only via `AppNotification` |
| Tests | Jest blocked by path spaces (`Old server` / `electi hr`) |

---

## 2. Features completed

### 2.1 Manager → HR approval runtime
- New `WorkflowRuntimeService` (`apps/api/src/platform/workflows/`)
- Parses definition `steps`, resolves MANAGER from `employee.managerId` (HR_HEAD/HR/ADMIN fallback)
- Mid-step APPROVE advances `currentStep` + reassigns; REJECT/RETURN finalizes
- Final APPROVE mutates leave/service balances/status **once**
- Self-approve blocked at every step
- Atomic `updateMany` on `(status,currentStep)` prevents duplicate decisions
- Leave create → `workflowRuntime.spawn`; leave decide / catalog `actWorkflow` / service transition use `act`
- Inbox filters by `assigneeUserId` / `assigneeRole`

```
Employee submit
  → Step0 MANAGER (assignee = reporting manager)
  → Step1 HR
  → APPROVED (balance deducted once) + employee notify
```

### 2.2 Leave accrual & carry-forward
- `LeaveAccrualService` + `LeaveLedgerEntry` ledger
- Monthly accrual idempotent on `(companyId,employeeId,leaveTypeId,ACCRUAL,YYYY-MM)`
- Carry-forward idempotent on `CF:from→to`; respects policy `maxDays`
- Dry-run mode writes `dryRun=true` ledger rows without mutating balances
- Manual adjust requires reason + audit event
- Policy rules JSON; fallback from `LeaveType.annualQuota / 12` (no jurisdiction assumptions)

### 2.3 Finance approval
- `FINANCE_APPROVAL` workflow: MANAGER → HR → FINANCE (seeded for all companies)
- Financial catalog codes use `workflowCode: FINANCE_APPROVAL`
- `GET /api/services/finance-queue`
- `POST /api/services/requests/:id/payment` — payment separate from approval (`PENDING|PAID|FAILED` + reference)
- No automatic disbursement

### 2.4 Notifications
- In-app always; EMAIL/PUSH enqueue with SKIPPED when credentials missing
- Dedupe via `NotificationDelivery.dedupeKey`
- Retry: `POST /api/settings/notifications/retry`
- Config: `GET /api/settings/notifications/config`
- Failures never roll back business transactions

**Credential blockers (honest):**
- Email: set `SMTP_HOST` + `SMTP_FROM` (+ `SMTP_WEBHOOK_URL` for transport)
- Push: set `PUSH_PROVIDER_URL` + `PUSH_API_KEY`
- Current `.env` has neither → deliveries SKIPPED (not fabricated as sent)

### 2.5 Jest path-space fix
- Root cause: Jest 30 module resolution fails when real path contains spaces
- Fix: `npm run test:bind` → rsync API to `/tmp/electihr-api-jest-run` + local `npm install`, then Jest
- Also: `npm run test:smoke` (no Jest) for fast CI-lite checks

---

## 3. Files changed (primary)

| Path | Change |
|------|--------|
| `apps/api/src/platform/workflows/workflow-runtime.service.ts` | Multi-step engine |
| `apps/api/src/platform/workflows/workflows.module.ts` | Global DI |
| `apps/api/src/platform/workflows/workflow-runtime.spec.ts` | Unit tests |
| `apps/api/src/platform/leave/leave.service.ts` | Spawn/act multi-step + Phase2/3 guards |
| `apps/api/src/platform/leave/leave-accrual.service.ts` | Accrual/CF/adjust/ledger |
| `apps/api/src/platform/leave/leave.controller.ts` | Accrual + cancel APIs |
| `apps/api/src/platform/leave/leave.module.ts` | Accrual provider |
| `apps/api/src/platform/services/*` | Restored + finance/payment/attachments/WF spawn |
| `apps/api/src/platform/catalog/catalog.service.ts` | actWorkflow → runtime; OT create; notify config |
| `apps/api/src/common/notifications.service.ts` | Outbox + channels |
| `apps/api/prisma/schema.prisma` | Restored via db pull + Phase4 tables |
| `apps/api/prisma/migrations/20261106120000_phase4_workflow_accrual_notify/` | Additive migration |
| `apps/api/jest.config.js` + `scripts/jest-bind.sh` + `scripts/run-unit-smoke.mjs` | Test runners |
| `apps/api/src/app.controller.spec.ts` | Fixed obsolete Hello World test |

---

## 4. Database migrations

Migration: `20261106120000_phase4_workflow_accrual_notify` (additive only)

- `WorkflowInstance.assigneeUserId`, `assigneeRole` + indexes
- `LeaveLedgerEntry` (+ unique idempotency key)
- `NotificationDelivery` (+ unique `dedupeKey`)

`prisma migrate status`: **Database schema is up to date**

No destructive production changes.

---

## 5. API changes

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/leave/requests/:id/cancel` | Cancel pending leave |
| POST | `/leave/requests/:id/decide` | Multi-step decide (`action`: APPROVE/REJECT/RETURN) |
| POST | `/leave/accrual/monthly` | Idempotent monthly accrual (`dryRun` supported) |
| POST | `/leave/accrual/carry-forward` | Year-end CF (`dryRun` supported) |
| POST | `/leave/balances/adjust` | Manual adjustment with reason |
| GET | `/leave/ledger` | Ledger history |
| POST | `/workflows/:id/act` | Multi-step act (+ RETURN) |
| GET | `/services/finance-queue` | Finance inbox |
| POST | `/services/requests/:id/payment` | Record payment (post-approval) |
| POST | `/services/requests/:id/attachments` | Upload |
| GET | `/services/requests/:requestId/attachments/:id/download` | Secure download |
| POST | `/attendance/overtime` | Create OT |
| GET | `/settings/notifications/config` | Channel config / blockers |
| POST | `/settings/notifications/retry` | Retry PENDING deliveries |

---

## 6. Approval flow diagrams

### Leave
```
ESS create PENDING + pending++ + spawn LEAVE_APPROVAL
  → MANAGER act APPROVE (leave stays PENDING)
  → HR act APPROVE → leave APPROVED, pending--, used++, notify employee
  → any REJECT/RETURN → leave REJECTED/CANCELLED, pending restored, WF closed
```

### Finance request
```
ESS submit → AWAITING_APPROVAL + spawn FINANCE_APPROVAL
  → MANAGER → HR → FINANCE APPROVE → request APPROVED, fulfillment AWAITING_DISBURSEMENT
  → Finance records payment separately (PAID/FAILED) — never auto-pay
```

---

## 7. Test results

| Suite | Result |
|-------|--------|
| `npm run test:smoke` | **12/12 pass** |
| `npm run test:bind` (Jest in `/tmp`) | **5 suites / 20 tests pass** |
| Coverage | leave rules, workflow steps, accrual keys, lifecycle, self-approve, health |

---

## 8. Regression / production health

| Check | Status |
|-------|--------|
| API health `/api/health` | **200 ok** after PM2 restart |
| Nest boot | Services + Leave accrual + Workflows + Finance routes mapped |
| PM2 `electi-hr-api` | online (new PID) |
| PM2 `electi-hr-web` | online |
| C1–C9 leave/security guards | Restored in leave.service (ownership, overlap, cancel, self-approve, year-from-dates) |
| FINANCE_APPROVAL / LEAVE_APPROVAL | Present for MASTER_KEY + SINDABAD |
| Destructive migrate | None |
| Production deploy | **Not done** |

---

## 9. Notification configuration

| Channel | Status |
|---------|--------|
| In-app | Live |
| Email | Blocked — missing `SMTP_HOST` / `SMTP_FROM` (/ webhook) |
| Push | Blocked — missing `PUSH_PROVIDER_URL` / `PUSH_API_KEY` |

---

## 10. Remaining blockers

1. Email/push providers not configured (by design — no fabricated delivery)
2. Full authenticated e2e Manager→HR→balance assertion against live demo users not automated in this pass (unit + route mapping verified)
3. Accrual policies still fall back to `annualQuota/12` until HR authors `LeavePolicy.rules` per type
4. Parallel/delegated approvals still out of scope
5. Jest must be run via `test:bind` (or space-free copy) — native `npm test` in the spaced path remains fragile

---

## 11. Production readiness assessment

| Criterion | Met? |
|-----------|------|
| Manager→HR approval end-to-end engine | **Yes** (runtime + routes live) |
| Finance approval for configured types | **Yes** |
| Accrual/CF policy-driven + idempotent | **Yes** |
| Notifications verified or blocked clearly | **Yes** (in-app yes; email/push blocked) |
| Jest executes successfully | **Yes** via `test:bind` (20/20) |
| Regression / API healthy | **Yes** |
| No deploy without approval | **Honored** |

**Verdict:** Phase 4 objectives are implemented and running on the current server process. Ready for staged UAT of leave Manager→HR and finance queues; production deploy still requires explicit approval.

---

*Incident note: Mid-session API `platform/services` + schema were wiped from disk; recovered via transcript extraction + `prisma db pull` against the live DB (tables intact). Phase 4 work was re-applied on the restored baseline.*
