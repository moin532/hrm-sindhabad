# MASTER KEY HR360 — Database Schema (Foundation)

ORM: **Prisma** · DB: **PostgreSQL** · Extensions: **pgvector** (Phase 4)

## Principles

- Stable UUIDs (`cuid`/`uuid`)
- `companyId` on every tenant-scoped entity
- Effective-dated records for compensation, leave policies, statutory rules
- Soft-delete only where legally safe; financial/legal records are immutable or archived
- Audit timestamps: `createdAt`, `updatedAt`; sensitive deletes → `audit_events`

## Core entities (Phase 1)

### Organization & company

| Model | Purpose |
|-------|---------|
| `Organization` | Group holding (optional parent) |
| `Company` | Legal employer (Master Key, Sindabad, …) |
| `CompanyProfile` | CR, tax, national address, bilingual names, branding refs |
| `Branch` | Locations under a company |
| `Department` | Org units |
| `Position` | Job positions |
| `CompanyBrandAsset` | Logos, stamps, letterheads |
| `BankAccount` | Company bank accounts |
| `AuthorizedSignatory` | Signature authority directory |

### Identity & access

| Model | Purpose |
|-------|---------|
| `User` | Login identity |
| `CompanyMembership` | User ↔ company with role |
| `Role` | Named role per company or system |
| `Permission` | Fine-grained permission codes |
| `RolePermission` | M2M |
| `Session` | Refresh/session tracking |
| `AuditEvent` | Immutable security/business audit |

### Employee (Phase 1–2)

| Model | Purpose |
|-------|---------|
| `Employee` | Core employee record scoped to company |
| `EmployeePersonal` | Names EN/AR, nationality, contacts |
| `EmployeeEmployment` | Join date, status, category |
| `EmployeeGovernmentId` | National ID / Iqama, passport (Saudi-ready) |
| `EmployeeBank` | Saudi IBAN |
| `EmployeeCompensation` | Effective-dated salary components |

**Removed from legacy:** mandatory Aadhaar, PAN, IFSC.

## ER sketch (foundation)

```
Organization 1──* Company 1──* Branch
Company 1──* Department 1──* Position
Company 1──* CompanyMembership *──1 User
Company 1──* Employee 1──* EmployeeCompensation
User 1──* Session
*── AuditEvent (polymorphic refs)
```

## Indexing

- Unique `(companyId, employeeNumber)`
- Unique membership `(userId, companyId)`
- Expiry indexes on government document dates (Phase 5)
- HNSW/IVFFlat on `knowledge_chunks.embedding` (Phase 4)

Full Prisma schema lives in `apps/api/prisma/schema.prisma` and expands per phase.
