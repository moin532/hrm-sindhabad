# DATABASE CHANGES — Client Enhancements v2

## Phase 1 — Service request engine

New enums:
- `ServiceRequestStatus`
- `ServiceFulfillmentStatus`

New models:
- `ServiceCategory`
- `ServiceDefinition`
- `ServicePolicyVersion`
- `ServiceEligibilityRule`
- `RequestNumberSequence`
- `ServiceRequest`
- `ServiceRequestAttachment`
- `ServiceRequestComment`
- `ServiceRequestEvent`
- `ServiceRequestAssignment`
- `ServiceRequestFulfillment`
- `ServiceRequestEscalation`
- `ServiceRequestSla`
- `ServiceRequestFeedback`

Relations added on `Company` and `Employee`.

Migration: `prisma/migrations/*_service_request_engine` (or `db push` in local recovery).

## Later phases (planned)

- Phase 2: Advance / installment / disbursement tables (link payroll; no duplicate employee salary store)
- Phase 3: Expiry alert log on `ComplianceDocument`
- Phase 4: `AttendancePunchEvent` ledger (immutable; do not overwrite device events)
