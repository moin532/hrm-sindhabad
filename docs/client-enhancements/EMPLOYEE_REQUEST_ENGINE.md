# EMPLOYEE REQUEST ENGINE

## Purpose

One reusable service request engine for all employee/HR service types. Domain-specific modules (travel booking, certificate PDF, payroll recovery) attach as **fulfillment adapters**, not separate request frameworks.

## Models (Prisma / PostgreSQL)

| Model | Role |
|---|---|
| `ServiceCategory` | Grouping (TRAVEL, LETTERS, ATTENDANCE, FINANCE, …) |
| `ServiceDefinition` | Catalog entry (code, names, form schema JSON, workflow code, SLA hours) |
| `ServicePolicyVersion` | Effective-dated policy JSON governing eligibility |
| `ServiceEligibilityRule` | Optional structured rules linked to policy |
| `RequestNumberSequence` | Atomic `{companyId, year, prefix}` counter |
| `ServiceRequest` | Case header + payload + status + fulfillmentStatus |
| `ServiceRequestAttachment` | Uploaded evidence (media/storage refs) |
| `ServiceRequestComment` | Employee/HR comments (internal flag) |
| `ServiceRequestEvent` | Immutable audit timeline |
| `ServiceRequestAssignment` | Officer assignment history |
| `ServiceRequestFulfillment` | Fulfillment records (booking, PDF ref, disbursement ref) |
| `ServiceRequestEscalation` | Escalation records |
| `ServiceRequestSla` | SLA targets / breach markers |
| `ServiceRequestFeedback` | Post-completion rating |

## Lifecycle (status)

`DRAFT` → `SUBMITTED` → `UNDER_VALIDATION` → `CLARIFICATION_REQUIRED` ↔ … → `AWAITING_APPROVAL` → `APPROVED` | `REJECTED` | `WITHDRAWN` → `ASSIGNED_FOR_FULFILLMENT` → `IN_PROGRESS` → `FULFILLED` → `ACK_PENDING` → `COMPLETED`  
Also: `CANCELED`, `REOPENED`, `ESCALATED`

**Fulfillment status** (separate): `NOT_REQUIRED` | `PENDING` | `IN_PROGRESS` | `AWAITING_BOOKING` | `AWAITING_SIGNATURE` | `AWAITING_DISBURSEMENT` | `DONE` | `FAILED`

Invalid transitions are rejected by the API state machine.

## Numbering

Format: `{COMPANY_CODE}-REQ-{YYYY}-{######}` via `RequestNumberSequence` increment in a transaction (never `COUNT(*)`).

## Permissions

- `services.catalog.read` / `services.catalog.write`
- `services.request.create` / `services.request.read` / `services.request.read_all`
- `services.request.approve` / `services.request.assign` / `services.request.fulfill` / `services.request.configure`

Employees with `self_service.read` + `services.request.create` may create/view **own** requests only.

## API (Phase 1)

- `GET /api/services/catalog`
- `GET /api/services/eligibility/:code`
- `GET/POST /api/services/requests`
- `GET /api/services/requests/:id`
- `PATCH /api/services/requests/:id` (draft)
- `POST /api/services/requests/:id/submit`
- `POST /api/services/requests/:id/withdraw`
- `POST /api/services/requests/:id/transition` (HR/actions)
- `POST /api/services/requests/:id/comments`
- `GET /api/services/my-queue`

## Implementation status

Phase 1 foundation: **in progress** (models + APIs + ESS/HR pages). Type-specific adapters: Phase 2.
