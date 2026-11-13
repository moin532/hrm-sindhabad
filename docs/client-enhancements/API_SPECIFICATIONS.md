# API SPECIFICATIONS — Client Enhancements v2

Base: `/api` · Auth: Bearer JWT · Tenant: `X-Company-Id`

## Phase 1 — Services module (`ServicesController`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/services/catalog` | catalog.read / self_service / create | Categories + definitions + active policy |
| GET | `/services/overview` | request.read_all | Open count, SLA breaches, by status |
| GET | `/services/eligibility/:code` | create / self_service | Policy snapshot; does not auto-approve |
| GET | `/services/requests` | read / read_all | Query: `mine`, `status`, `serviceCode`, `assignedToMe` |
| GET | `/services/my-queue` | assigned filter | Assigned officer queue |
| GET | `/services/requests/:id` | own or read_all / assignee | Full case with timeline |
| POST | `/services/requests` | create | Draft or submit; atomic request number |
| PATCH | `/services/requests/:id` | owner draft | Edit draft only |
| POST | `/services/requests/:id/submit` | owner | DRAFT → SUBMITTED (+ workflow) |
| POST | `/services/requests/:id/withdraw` | owner | Allowed transitions only |
| POST | `/services/requests/:id/transition` | approve/assign/fulfill | State machine enforced |
| POST | `/services/requests/:id/comments` | viewer; internal needs read_all | |

### Verified smoke (2026-11-03)

- Catalog: 4 categories / 5 services per company
- Created `MK-REQ-2026-000001` → `AWAITING_APPROVAL`
- Transition → `APPROVED` persisted with events/audit/notifications path

## Planned (later phases)

- `/attendance/punches*`
- `/compliance/alerts*`
- `/finance/advances*`
- Certificate fulfillment hooks into existing `/documents*`
