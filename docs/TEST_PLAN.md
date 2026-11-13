# Test Plan — MASTER KEY HR360

## Priority scenarios (from master prompt)

1. Master Key HR cannot access Sindabad records without authorization.
2. Employee cannot access another employee’s payslip.
3. Employee cannot delete another employee’s document.
4. Company switching updates data and permissions.
5. Generated letter uses correct company logo/signatory (Phase 3).
6. Unauthorized signature blocked (Phase 3).
7. Arabic/English PDF rendering (Phase 3).
8. Issued documents immutable snapshots (Phase 3).
9. Locked payroll immutable (Phase 5).
10. AI cannot retrieve restricted records (Phase 4).
11. AI cannot send unauthorized WhatsApp (Phase 6).
12. Recruitment AI does not auto-reject (Phase 7).
13. Document expiry alerts (Phase 5).
14. Leave balances consistent across approvals (Phase 2).

## Tooling

- API: Jest + Nest testing module
- E2E: Playwright
- Payroll/leave: pure unit tests on calculation services

## Current status

Foundation authorization isolation tests: **Not started** (next hardening step after DB is online).
