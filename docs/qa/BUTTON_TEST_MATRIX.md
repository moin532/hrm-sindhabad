# Button / Route Test Matrix (starter)

**Date:** 2026-10-16  
**Runner:** Playwright (`apps/web` → `npm run test:e2e`)  
**baseURL:** `http://localhost:3002`  
**API:** `http://localhost:4000` (required for authenticated nav)

Legend: **Pass** | **Fail** | **Blocked**

---

## Smoke (`tests/e2e/smoke.spec.ts`)

| Area | Check | Result | Notes |
|------|-------|--------|-------|
| Login | `/login` loads (Sign in + Continue) | **Pass** | |
| Auth guard | Unauth `/dashboard` → `/login` | **Pass** | Client redirect via `AppShell` |
| Public verify | `/documents/verify/:ref` loads (&lt;500) | **Pass** | Missing ref shows not-found UX |

---

## Auth + major nav (`tests/e2e/auth-routes.spec.ts`)

Login: `admin@hr360.local` / `ChangeMe123!`

| Route | Result | Notes |
|-------|--------|-------|
| `/login` → `/dashboard` | **Pass** | Form fill + Continue |
| `/dashboard` | **Pass** | |
| `/analytics` | **Pass** | |
| `/tickets` | **Pass** | |
| `/companies` | **Pass** | |
| `/employees` | **Pass** | |
| `/recruitment` | **Pass** | |
| `/onboarding` | **Pass** | |
| `/attendance` | **Pass** | Was 500 (`window` SSR); fixed with React state |
| `/leave` | **Pass** | |
| `/payroll` | **Pass** | |
| `/compliance` | **Pass** | |
| `/finance` | **Pass** | |
| `/documents` | **Pass** | Was 500 (`window` SSR); fixed with React state |
| `/knowledge` | **Pass** | |
| `/workflows` | **Pass** | |
| `/self-service` | **Pass** | Seed links `admin@hr360.local` → MK-1001; ESS API **200**. Unmapped users still **403** (SEC-T2) |
| `/performance` | **Pass** | |
| `/training` | **Pass** | |
| `/assets` | **Pass** | |
| `/employee-relations` | **Pass** | |
| `/offboarding` | **Pass** | |
| `/ai` | **Pass** | |
| `/reports` | **Pass** | |
| `/communications` | **Pass** | |
| `/settings` | **Pass** | |

**Suite summary:** smoke **3/3 Pass**; auth-routes **Pass** (all major nav routes &lt;500).

---

## Security probes (manual / API, same session)

| Check | Result | Notes |
|-------|--------|-------|
| `GET /api/learn/files/:file` unauthenticated | **Pass** | **401** (SEC-L1) |
| `GET /api/self-service` admin (seed-linked to MK-1001) | **Pass** | **200** after intentional `employee.userId` mapping |
| `GET /api/self-service` user with no employee link | **Pass** | **403** (SEC-T2) — mapping required |

---

## How to re-run

```bash
# terminals: API :4000, web :3002
cd apps/web
npx playwright install chromium   # once
npm run test:e2e
```
