# PRODUCT REQUIREMENTS — Client Enhancements v2

Derived from the Master Enterprise Enhancement Directive and the existing-module audit.

## Goals

1. Unified **Employee Service Request** engine for flight tickets, salary certificates, permissions, salary advances, and payment/reimbursement requests.
2. **Document expiry & renewal** engine extending Compliance (alerts, assignments, verification, history).
3. **Exact attendance punch** visibility with immutable raw events, exceptions, corrections, and timesheet certification.

## Non-goals

- Rebuild of ELECTI HR or replacement of working modules.
- Duplicate employee/payroll/document/attendance databases.
- Fabricated government, GDS, biometric, or WhatsApp “delivered” states.
- AI-authoritative payroll or money movement.
- Auto-issuance of legally significant documents without approval.
- Production deploy without explicit authorization.

## Actors

Group Super Admin, Company Admin, HR Director/Supervisor/Officer, Department Manager, Travel Coordinator, Payroll/Finance roles, GRO/Compliance, Attendance Officer, Employee, Internal Auditor.

## Success criteria (per module)

Pages exist · buttons work · validation · persistence · authz · company isolation · workflow transitions · notifications · dashboards · bilingual · responsive · audit · tests pass.

## Phased delivery

| Phase | Outcome |
|---|---|
| 0 | Audit + docs + branch |
| 1 | Catalog, request lifecycle, SLA/events/audit, HR + employee queues |
| 2 | Five request types wired to Studio/Payroll/Attendance/Finance |
| 3 | Expiry alerts + renewals |
| 4 | Punch ledger + exceptions + corrections + timesheets |
| 5 | Dashboards, analytics, AI tools, WhatsApp events |
| 6 | Hardening + demos A–G + production readiness gate |

## Companies

Master Key (`MASTER_KEY`) and Sindabad (`SINDABAD`) remain independent tenants with company-scoped policies, sequences, and permissions.
