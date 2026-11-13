# Deployment — ELECTI

## Local

`docker-compose.yml` provides Postgres (pgvector image), Redis, MinIO.

## Environments

| Env | Notes |
|-----|-------|
| Development | Local compose + seeded fictional data |
| Staging | Managed Postgres/Redis; Saudi region preference pending PDPL review |
| Production | Secrets manager, backups, migration gates, observability |

## CI/CD (planned)

Lint → unit → integration → migrate → Playwright smoke → deploy staging.

## Local PostgreSQL (resolved 2026-10-15)

- PostgreSQL 16 installed via winget (`postgresql-x64-16` service running)
- Database/role: `hr360` / `hr360_dev_only`
- Migration applied: `20261015134817_init`
- Seed: Master Key + Sindabad + `admin@hr360.local`

Docker Compose remains the preferred portable path when Docker is available.
