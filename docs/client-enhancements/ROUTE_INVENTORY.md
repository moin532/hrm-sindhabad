# ROUTE INVENTORY — Client Enhancements v2

Convention: reuse existing top-level modules where they already own the domain. Add nested routes; avoid duplicate URLs.

Status: **Existing** · **Planned** · **Implemented (enhancement)** · **Redirect/alias**

## Existing (pre-enhancement)

| Route | Owner | Status |
|---|---|---|
| `/dashboard` | Exec/HR | Existing — extend KPIs |
| `/analytics` | Reports | Existing — extend |
| `/tickets` | Support | Existing — keep; services is separate |
| `/attendance` | Attendance | Existing — deepen with tabs/subroutes |
| `/leave` | Leave | Existing |
| `/payroll` | Payroll | Existing |
| `/compliance` | Compliance | Existing — deepen |
| `/finance` | Finance | Existing — deepen |
| `/documents`, `/documents/studio/[id]`, `/documents/verify/[ref]` | Studio | Existing |
| `/workflows` | Approvals | Existing — deepen |
| `/self-service` | ESS hub | Existing — deepen |
| `/ai` | AI | Existing — extend tools |

## Employee self-service (planned / Phase 1+)

| Route | Purpose | Status |
|---|---|---|
| `/self-service` | Hub | Existing |
| `/self-service/requests` | My service requests | Implemented (Phase 1) |
| `/self-service/requests/new` | Choose service + create | Implemented (Phase 1) |
| `/self-service/requests/[requestId]` | Request detail | Implemented (Phase 1) |
| `/self-service/travel` | Travel benefits/requests | Planned Phase 2 |
| `/self-service/certificates` | Letter requests | Planned Phase 2 |
| `/self-service/permissions` | Short absences | Planned Phase 2 |
| `/self-service/advances` | Salary advances | Planned Phase 2 |
| `/self-service/payments` | Reimbursements | Planned Phase 2 |
| `/self-service/documents` | My compliance docs | Planned Phase 3 |
| `/self-service/attendance` | My punches/day detail | Planned Phase 4 |
| `/self-service/timesheets` | My timesheets | Planned Phase 4 |
| `/self-service/notifications` | My notifications | Planned Phase 1 (link existing API) |

## HR service management

| Route | Purpose | Status |
|---|---|---|
| `/services` | Services hub | Implemented (Phase 1) |
| `/services/catalog` | Service definitions | Implemented (Phase 1) |
| `/services/requests` | All company requests | Implemented (Phase 1) |
| `/services/requests/[requestId]` | HR case detail | Implemented (Phase 1) |
| `/services/my-queue` | Assigned to me | Implemented (Phase 1) |
| `/services/team-queue` | Team queue | Planned Phase 1.1 |
| `/services/escalations` | Escalated | Planned Phase 1.1 |
| `/services/fulfillment` | Fulfillment desk | Planned Phase 2 |
| `/services/analytics` | Service KPIs | Planned Phase 5 |
| `/services/settings` | Catalog/SLA config | Planned Phase 1.1 |

## Approvals / compliance / attendance / finance

| Route | Notes | Status |
|---|---|---|
| `/workflows` (+ pending/history via tabs) | Prefer tabs over parallel URLs initially | Existing → extend |
| `/compliance` (+ expiring/expired/renewals tabs) | Prefer tabs on existing page | Existing → extend |
| `/attendance` (+ live/punches/exceptions tabs) | Prefer tabs | Existing → extend |
| `/finance` (+ advances/payments tabs) | Prefer tabs | Existing → extend |

## API prefixes (new)

| Prefix | Module | Status |
|---|---|---|
| `/api/services/catalog` | ServicesModule | Phase 1 |
| `/api/services/requests` | ServicesModule | Phase 1 |
| `/api/services/requests/:id/*` | actions | Phase 1 |
| `/api/services/eligibility/:code` | eligibility | Phase 1 |
| `/api/attendance/punches` | Phase 4 | Planned |
| `/api/compliance/alerts` | Phase 3 | Planned |
| `/api/finance/advances` | Phase 2 | Planned |
