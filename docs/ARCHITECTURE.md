# ELECTI — Architecture

## 1. Target stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Frontend | Next.js App Router, React, TypeScript strict, Tailwind | SSR/RSC + enterprise SPA patterns |
| UI kit | Reference-derived design system + Radix/shadcn primitives | Preserve corporate-admin identity |
| i18n | next-intl | EN/AR + RTL |
| Server state | TanStack Query | Interactive lists/filters |
| Backend | NestJS modular monolith | Clear domains, OpenAPI, DI |
| DB | PostgreSQL + Prisma | Relational integrity, migrations |
| Vectors | pgvector | AI knowledge retrieval |
| Jobs | Redis + BullMQ | PDF, notifications, indexing |
| Storage | S3-compatible private buckets | Short-lived URLs / streaming |
| Auth | JWT sessions + company membership + RBAC | SSO-ready later |

## 2. Monorepo layout

```
electi hr/
  apps/
    web/          # Next.js ELECTI frontend
    api/          # NestJS API
  packages/
    shared/       # Shared Zod schemas, types, permission constants
  docs/           # Product & engineering docs
  legacy/         # Extracted hrms-main (read-only reference)
  reference/      # Extracted corporate-admin (design source)
  docker/         # Compose for Postgres, Redis, MinIO
```

## 3. Backend domain modules (NestJS)

`auth`, `users`, `rbac`, `companies`, `branches`, `departments`, `employees`, `attendance`, `leave`, `payroll`, `compliance`, `documents`, `knowledge`, `workflows`, `notifications`, `whatsapp`, `ai`, `analytics`, `audit`, `settings`, `integrations`

Each module owns controllers, services, DTOs, and Prisma access patterns. Cross-cutting: `TenantContext`, `AuditInterceptor`, `PermissionGuard`.

## 4. Multi-company security model

1. Authenticate user → load memberships.
2. Resolve active `companyId` from session header `X-Company-Id` **only if** membership allows.
3. Every query filters by authorized company scope (or explicit multi-company aggregation for group roles).
4. Field-level masks for salary, bank, medical, disciplinary.
5. AI tools call the same services/guards — never direct DB with elevated rights.

## 5. Frontend shell

- Fixed sidebar (LTR left / RTL right)
- Top nav: breadcrumbs, search, company switcher, language, AI, notifications, user menu
- Ambient page background from reference light theme (`#f2f2f2`)
- Shared components under `src/design-system/` and `src/components/`

## 6. Legacy disposition

See `LEGACY_AUDIT.md`. Express/Mongo stack is **not** retained as runtime. Selective business concepts and migration mappings only.

## 7. Deployment (target)

Docker Compose for local/dev; managed Postgres/Redis for staging/prod; Saudi-region preference subject to PDPL processor review. CI runs lint, unit, integration, and Playwright smoke tests.
