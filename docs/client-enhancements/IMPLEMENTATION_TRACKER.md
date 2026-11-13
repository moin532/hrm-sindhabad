# IMPLEMENTATION TRACKER — Client Enhancements v2

**Branch:** `feature/client-enhancements-v2`  
**Last updated:** 2026-11-03

| ID | Item | Phase | Status |
|---|---|---|---|
| P0-1 | Git baseline + feature branch | 0 | Done |
| P0-2 | EXISTING_MODULE_AUDIT.md | 0 | Done |
| P0-3 | PRODUCT_REQUIREMENTS.md | 0 | Done |
| P0-4 | ROUTE_INVENTORY.md | 0 | Done |
| P0-5 | EMPLOYEE_REQUEST_ENGINE.md | 0 | Done |
| P0-6 | Remaining module docs (scaffolds + filled as built) | 0–6 | Partial |
| P1-1 | Prisma service engine models | 1 | Done |
| P1-2 | NestJS ServicesModule APIs + lifecycle | 1 | Done (smoke verified) |
| P1-3 | Seed catalog (5 types) + permissions | 1 | Done |
| P1-4 | Web `/services*` + `/self-service/requests*` | 1 | Done (foundation) |
| P1-5 | Nav + Arabic labels on new pages | 1 | Done |
| P1-6 | Lifecycle unit tests | 1 | Added (jest runner needs ts-jest fix) |
| P2-1 | Flight ticket fulfillment (quotations/booking records) | 2 | Pending |
| P2-2 | Salary certificate → Document Studio | 2 | Pending |
| P2-3 | Permission ↔ attendance reconciliation | 2 | Pending |
| P2-4 | Salary advances + repayment | 2 | Pending |
| P2-5 | Payment requests + SoD | 2 | Pending |
| P3-1 | Expiry alert scheduler | 3 | Pending |
| P3-2 | Renewal workflow deepen | 3 | Pending |
| P4-1 | AttendancePunchEvent ledger | 4 | Pending |
| P4-2 | Exceptions + corrections + timesheets | 4 | Pending |
| P5-1 | Dashboard KPI extensions | 5 | Pending |
| P5-2 | AI tools for services/attendance | 5 | Pending |
| P6-1 | Demos A–G + Playwright | 6 | Pending |
| P6-2 | PRODUCTION_READINESS gate | 6 | **Not ready** |

## Smoke evidence (Phase 1)

- `GET /api/services/catalog` → 4 categories / 5 services
- Created `MK-REQ-2026-000001` → `AWAITING_APPROVAL`
- `POST .../transition` → `APPROVED`
- Overview reflects open request count
