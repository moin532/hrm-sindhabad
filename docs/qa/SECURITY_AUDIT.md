# Phase 3 — Security Audit (HR360 / Electi HR)

**Date:** 2026-10-16  
**Scope:** `apps/api` + `apps/web` (source + live API `http://localhost:4000`)  
**Method:** Code review of auth/tenant/storage/public routes; live probes with `admin@hr360.local` / `ChangeMe123!`

---

## Executive summary

| Area | Verdict |
|------|---------|
| Auth (JWT / bcrypt / sessions) | Generally sound; JWT not global `APP_GUARD` (per-controller) |
| Tenant isolation (reads) | Employees/leave/payroll/dashboard correctly scope by `companyId` |
| Tenant isolation (writes) | **P0 found & fixed:** several create paths accepted foreign `employeeId` |
| Public routes | Limited surface; verify/learn/webhook need hardening notes |
| Secrets in repo | `.env` gitignored; no git repo yet — local `.env` present |
| robots / noindex | Web app sets `robots: { index: false, follow: false }` |

**Live baseline (post-fix):**

| Test | Result |
|------|--------|
| `GET /api/employees` unauthenticated | **401** |
| Login + list employees (company A) | **200**, 6 rows |
| `GET /api/employees/:id` with `X-Company-Id` = company B | **404** |
| Cross-tenant POST expense/attendance/offboarding/performance/cases | **400** `Employee not found in company` (after fix; was **201** before) |
| Same-tenant POST expense | **201** (auth not broken) |

---

## 1) Auth

### Evidence

| Control | Location | Notes |
|---------|----------|-------|
| Password hashing | `apps/api/src/auth/auth.service.ts` | `bcryptjs.compare` on login; seed/hash path uses bcrypt |
| Access JWT | `auth.service.ts` `issueTokens`, `jwt.strategy.ts` | Payload `{ sub, email, companyId }`; `JWT_ACCESS_SECRET`; default TTL `15m` |
| Refresh sessions | `auth.service.ts` | Refresh raw token hashed with SHA-256 into `Session`; **no refresh endpoint found** (sessions write-only today) |
| JWT guard | `apps/api/src/auth/jwt-auth.guard.ts` | Honors `@Public()` via `IS_PUBLIC_KEY` |
| Permissions | `apps/api/src/auth/permissions.guard.ts` | Requires all codes from `@RequirePermissions` |
| Strategy + company header | `jwt.strategy.ts` | `X-Company-Id` overrides JWT `companyId`; membership must exist or **401** |
| Helmet / CORS / validation | `apps/api/src/main.ts` | Helmet on; CORS from `CORS_ORIGIN`; global `ValidationPipe` whitelist |

### Findings

| ID | Sev | Finding | Status |
|----|-----|---------|--------|
| A1 | P2 | JWT/`PermissionsGuard` applied **per controller** (`@UseGuards`), not `APP_GUARD`. A new controller without guards is fully open. | Recommended |
| A2 | P2 | Swagger UI public at `/api/docs` (live **200**). Fine for local demo; disable or protect in production. | Recommended |
| A3 | P3 | Refresh tokens stored but no rotate/revoke API; sessions accumulate. | Recommended |
| A4 | P3 | Default demo password `ChangeMe123!` in seed — change before any shared deploy. | Recommended |

---

## 2) Tenant isolation (`X-Company-Id`)

### Enforcement path

1. Client sends `Authorization: Bearer …` and optional `X-Company-Id`.
2. `JwtStrategy.validate` resolves membership → `user.companyId` + `permissions`.
3. Services call `requireCompanyId(user)` (`apps/api/src/common/tenant.ts`) or local equivalent and put `companyId` in Prisma `where` / `create`.

### Controllers with guards (OK)

`employees`, `companies`, `dashboard`, `leave`, `payroll`, `catalog` (class-level), `ai`, `training/programs`.

### Endpoints that missed employee-company scoping (P0)

Writes that set `companyId` from the JWT but trusted body `employeeId` without `findFirst({ id, companyId })`:

| Method | Route (approx) | Service method | Pre-fix live |
|--------|----------------|----------------|----------------|
| POST | `/api/finance/expenses` | `createExpense` | **201** with Sindabad employee under Master Key |
| POST | `/api/attendance` | `upsertAttendance` | **201** + list leaked `SB-1002 Noura` |
| POST | `/api/offboarding` | `createOffboarding` | **201** |
| POST | `/api/performance` | `createGoal` | intended same class of bug |
| POST | `/api/employee-relations` | `createCase` | intended same class of bug |

**Impact:** Tenant A lists showed Tenant B employee PII (name, number) via includes.

**Fix applied (2026-10-16):** `assertEmployeeInCompany` in `catalog.service.ts`; attendance upsert scoped by `companyId` (no cross-tenant update via unique `employeeId+workDate`). Live retest: cross writes **400**, same-company **201**, employee cross-get still **404**.

### Already correctly scoped (sample)

- `EmployeesService.list/get/create/update/softDelete` — `companyId` in where  
- `LeaveService.createRequest` — employee checked in company  
- `PayrollService.calculateEos` — employee checked  
- `CatalogService.assignShift` / `createDocument` — employee checked  

### Residual tenant risks

| ID | Sev | Finding | Status |
|----|-----|---------|--------|
| T1 | P0 | Cross-tenant write via `employeeId` (expense/attendance/offboarding/goal/case) | **Fixed** |
| T2 | P1 | `selfService` demo fallback returns **first ACTIVE employee** in company when admin has no linked employee (`catalog.service.ts`) — salary/leave/payslip exposure for wrong person | **Fixed** (requires user→employee; **403** if none) |
| T3 | P2 | WhatsApp inbound webhook matches conversations **without company filter** on phone (`handleWhatsappWebhook`) | Recommended |
| T4 | P3 | `CompaniesService.create` does not auto-create membership for creator (orphan company risk) — not a cross-tenant read leak | Recommended |

---

## 3) Live API tests

Executed against `localhost:4000` with seeded admin.

```
UNAUTH /api/employees          → 401
LOGIN admin@hr360.local        → 200 (MASTER_KEY + SINDABAD memberships)
LIST employees (company A)     → 200 (6)
GET employee A with company B  → 404
CROSS POST (foreign employeeId)→ 400 after fix (was 201)
SAME POST expense              → 201
```

Fake `X-Company-Id` (non-membership) → **401** from JWT strategy.

---

## 4) Public routes — data leak review

| Route | Auth | Risk | Notes |
|-------|------|------|-------|
| `POST /api/auth/login` | Public | Low | Expected |
| `GET /api/health`, `GET /` | Public | None | AppController unguarded |
| `GET /api/documents/verify/:ref` | `@Public()` | P1→mitigated | Returned non-ISSUED docs by ref (title + company names). **Fixed:** requires `status: 'ISSUED'` |
| `GET/POST /api/communications/whatsapp/webhook` | `@Public()` | P2 | Verify token defaults to `hr360-demo` if env unset; POST accepts Meta-shaped payloads without signature check |
| `GET /api/learn/:slug` | No guard | Low | Meta only for published programs |
| `POST /api/learn/:slug/login` | No guard | Low | Learner bcrypt login |
| `GET /api/learn/files/:fileName` | Learner JWT / staff JWT | P1→**Fixed** | Requires `Authorization: Bearer` or `?token=` (learn JWT or staff access JWT with training permission); path sanitization kept |
| Learner JWT | Separate module secret | P2 | Falls back to hardcoded `hr360-dev-secret` if `JWT_SECRET` unset (`training.module.ts`) |

`verifyDocumentPublic` response (issued only): title, issuedAt, company names, contentHash — acceptable for verification UX; no body HTML/salary.

---

## 5) Upload / path traversal

| Path | Mitigation | Verdict |
|------|------------|---------|
| `TrainingService.resolveFilePath` | Strips non `[a-zA-Z0-9._-]`; joins under `storage/training` | Path traversal blocked (live `../.env` → **404**) |
| `TrainingService.maybeSavePdf` | Sanitizes upload name | OK |
| `resolveKnowledgeStorageFile` | `basename` + reject `..` | OK |
| Knowledge/document PDFs | Auth + company-scoped resolve | OK |
| Body size | `express.json` **25mb** for PDF base64 | DoS surface in prod — rate-limit / size caps recommended (P3) |

---

## 6) Secrets in repo

| Item | Status |
|------|--------|
| Root `.gitignore` | Includes `.env`, `.env.local` |
| `apps/api/.env` | Present locally; **not** a git commit (workspace is not a git repo) |
| `apps/api/.env.example` | Placeholder secrets only (`change-me-…`) |
| `legacy/hrms-main/.env` | Present under ignored `legacy/` — do not copy into deploy artifacts |
| Learner `tempPassword` column | **Fixed:** bcrypt in `passwordHash` only; column set null; plaintext once in issue response |

---

## 7) robots / noindex

| Layer | Evidence | Status |
|-------|----------|--------|
| Next metadata | `apps/web/src/app/layout.tsx` → `robots: { index: false, follow: false }` | **OK** |
| `public/robots.txt` | Not present under `apps/web` (only legacy) | Optional add `Disallow: /` for crawlers that ignore meta |

---

## Severity index (all findings)

| ID | Sev | Title | Status |
|----|-----|-------|--------|
| T1 | P0 | Cross-tenant writes via unscoped `employeeId` | **Fixed** |
| L1 | P1 | Unauthenticated `/api/learn/files/:fileName` | **Fixed** |
| L2 | P1 | Learner `tempPassword` stored plaintext | **Fixed** |
| T2 | P1 | Self-service admin fallback to first employee | **Fixed** |
| V1 | P1 | Public verify returned non-issued documents | **Fixed** |
| A1 | P2 | No global JWT `APP_GUARD` | Open |
| A2 | P2 | Public Swagger `/api/docs` | Open |
| W1 | P2 | WhatsApp webhook weak verify / no signature | Open |
| L3 | P2 | Hardcoded learner JWT fallback secret | Open |
| T3 | P2 | WhatsApp inbound conversation match unscoped | Open |
| A3 | P3 | No refresh-token rotation endpoint | Open |
| A4 | P3 | Demo admin password | Open |
| U1 | P3 | 25mb JSON body DoS risk | Open |

---

## Recommended next steps

1. Register `JwtAuthGuard` + `PermissionsGuard` as global `APP_GUARD`s; keep `@Public()` for login/health/verify/webhook/learn.
2. Gate `/api/learn/files/*` with learner JWT (or signed short-lived URLs).
3. Stop persisting `tempPassword`; show once at issue time only.
4. Remove self-service “first employee” fallback outside explicit demo flag.
5. Disable Swagger and tighten WhatsApp verify (env-required token + HMAC) before internet exposure.
6. Add `apps/web/public/robots.txt` with `Disallow: /` as belt-and-suspenders.

---

## Fix log (this audit)

**File:** `apps/api/src/platform/catalog/catalog.service.ts`

- Added `assertEmployeeInCompany` and called from `upsertAttendance`, `createOffboarding`, `createGoal`, `createExpense`, `createCase`.
- Attendance upsert now finds/updates by `{ employeeId, workDate, companyId }` instead of global unique pair alone.
- `verifyDocumentPublic` filters `status: 'ISSUED'`.
- `selfService`: removed first-employee fallback; **403** without linked `userId` employee.

**Files:** `apps/api/src/platform/training/training.service.ts`, `training.controller.ts`

- `GET /api/learn/files/:fileName` gated via `resolveAuthorizedFilePath` (learn JWT Bearer/`?token=`, or staff access JWT with training permission).
- `createLearnerAccess` stores bcrypt `passwordHash` only; `tempPassword` column null; plaintext once in response.
- Web: learn + training PDF links append `?token=` (`absoluteApiUrlWithToken`).

Auth login / JWT / employee list+get paths were not changed.
