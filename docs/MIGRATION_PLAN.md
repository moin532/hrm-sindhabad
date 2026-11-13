# Migration Plan — Legacy HRMS → HR360

## Strategy

Clean-room rebuild on NestJS + PostgreSQL. Use legacy Mongo data only through controlled ETL.

## Mapping

See `LEGACY_AUDIT.md` §6.

## Rules

1. Do not migrate Aadhaar/PAN/IFSC as mandatory fields.
2. Do not migrate Indian tax payroll formulas.
3. Assign every employee to an explicit company (Master Key / Sindabad / other).
4. Re-hash passwords or force reset on first login.
5. Rehearse migration on staging with fictional + anonymized extracts before production.

## Status

ETL scripts: **Not started** (Phase 8). Development uses fictional seed data only.
