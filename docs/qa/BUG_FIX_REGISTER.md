# Bug / Fix Register — Security (Phase 3)

Starter register for **P0/P1** findings from `docs/qa/SECURITY_AUDIT.md`.  
Update status as items are verified in CI or staging.

| ID | Sev | Area | Summary | Evidence | Fix / mitigation | Status | Owner | Verified |
|----|-----|------|---------|----------|------------------|--------|-------|----------|
| SEC-T1 | P0 | Tenant | Create expense/attendance/offboarding/goal/case accepted foreign `employeeId`, leaking other-company employee PII on list | Live: POST as Master Key with Sindabad `employeeId` → **201**; `GET /finance/expenses` showed `SB-1002 Noura Alharbi` | `assertEmployeeInCompany` + company-scoped attendance upsert in `apps/api/src/platform/catalog/catalog.service.ts` | **Fixed** | API | 2026-10-16 live: cross POST **400**, same-tenant **201**, auth intact |
| SEC-V1 | P1 | Public | `GET /api/documents/verify/:ref` returned drafts / non-issued docs (title + company names) | Live: verify on non-ISSUED ref returned JSON with `issuedAt: null` | Filter `status: 'ISSUED'` in `verifyDocumentPublic` | **Fixed** | API | 2026-10-16 live: draft ref → **404** |
| SEC-L1 | P1 | Public / storage | `GET /api/learn/files/:fileName` serves PDFs with no auth | `LearnPublicController.file` — no guard; `resolveFilePath` only sanitizes name | Require learn JWT (`Authorization: Bearer` or `?token=`) validated via `requireLearner`; staff access JWT also accepted for admin preview with `training.read`/`write`; path sanitization kept (traversal → 404) | **Fixed** | API | 2026-10-16 code: `resolveAuthorizedFilePath` |
| SEC-L2 | P1 | Secrets | Learner temporary passwords stored plaintext in `TrainingLearnerAccess.tempPassword` | `training.service.ts` `createLearnerAccess`; Prisma field | Hash with bcrypt into `passwordHash` only; `tempPassword` column set `null`; plaintext returned once in issue API response; login uses `bcrypt.compare` | **Fixed** | API | 2026-10-16 code |
| SEC-T2 | P1 | Privacy | Self-service fallback uses first ACTIVE employee when user has no linked employee | `CatalogService.selfService` demo comment | Removed fallback; requires `employee.userId` mapping; **403** if none | **Fixed** | API | 2026-10-16 code |
| WEB-A1 | P1 | Web SSR | `/attendance` and `/documents` returned HTTP **500** | Playwright auth-routes; Next log `ReferenceError: window is not defined` during SSR of client pages | Replaced `(window as any).__*Employees` with React `useState` in page components | **Fixed** | Web | 2026-10-16 live: both routes **200** |
| DEMO-ESS | — | Seed | Admin demo ESS returned **403** (no employee link) after SEC-T2 | `GET /api/self-service` as `admin@hr360.local` | Seed intentionally sets `MK-1001.userId = admin.id` (Master Key). Documented: ESS requires user→employee mapping | **Fixed** | Seed | 2026-10-16 live: admin ESS **200** |
| SEC-A1 | P2 | AuthZ | Controllers could ship without JwtAuthGuard | Source: per-controller guards only | Global `APP_GUARD` → `JwtAuthGuard` in `app.module.ts`; `@Public()` on health, login, learn, verify, WA webhook | **Fixed** | API | 2026-10-16 code |
| SEC-W1 | P2 | WhatsApp | Default verify token `hr360-demo` | `verifyWhatsappWebhook` | Require `WHATSAPP_VERIFY_TOKEN` env; reject if unset | **Fixed** | API | 2026-10-16 code |
| WEB-SEO1 | P3 | SEO | No robots.txt | Missing `public/robots.txt` | Added Disallow:/ with allowlist for login/learn/verify | **Fixed** | Web | 2026-10-16 source |

## Verification checklist (SEC-T1)

- [x] Unauthenticated `GET /api/employees` → 401  
- [x] Cross-company `GET /api/employees/:id` → 404  
- [x] Cross-company POST expense / attendance / offboarding / performance / employee-relations → 400  
- [x] Same-company POST expense → 201  
- [x] Login still works for `admin@hr360.local`

## Verification checklist (SEC-L1 / L2 / T2)

- [ ] Unauthenticated `GET /api/learn/files/:fileName` → **401**
- [ ] Learner Bearer / `?token=` for own program PDF → **200**
- [ ] Path traversal `../.env` → **404**
- [ ] New learner access: DB `tempPassword` is null; issue response still shows plaintext once
- [ ] Learner login still works with issued password (`bcrypt.compare`)
- [x] Admin without linked employee: `GET /api/.../self-service` → **403** (SEC-T2 still enforced)
- [x] Seed demo: `admin@hr360.local` linked to MK-1001 → self-service **200** (intentional mapping)

## Notes

- Do not reopen SEC-T1 without a regression test that posts a foreign `employeeId` and expects 400.
- Prefer adding a shared helper (e.g. `assertEmployeeInCompany` in `common/tenant.ts`) if more modules grow write paths with `employeeId`.
- Legacy rows may still have plaintext in `tempPassword`; new creates clear it to `null`. Re-issue access to rotate hashes.
- **ESS mapping (intentional):** `prisma/seed.ts` links group admin → Master Key employee `MK-1001`. Self-service always requires `employee.userId`; unmapped users get **403**. Do not restore the “first ACTIVE employee” fallback.
- **WEB-A1:** Never read `window` during render in App Router client pages — Next still SSR them.
