# Security Model — MASTER KEY HR360

## Principles

1. Authenticate every sensitive request (JWT bearer).
2. Authorize with fine-grained permissions **and** company membership.
3. Never trust `companyId` from the client without membership validation.
4. Salary, bank, medical, and disciplinary fields require elevated permissions.
5. AI tools must call the same services/guards — no elevated side doors.
6. Audit significant auth and data events.

## Authentication

- Access JWT (short TTL) embeds `sub`, `email`, optional `companyId`.
- Optional `X-Company-Id` header may select another membership company; invalid IDs → 401.
- Refresh sessions stored hashed in `Session`.
- MFA / SSO hooks planned (schema: `User.mfaEnabled`).

## Authorization

- Permissions seeded as codes (`employees.read`, `employees.salary.read`, …).
- `PermissionsGuard` enforces decorator requirements.
- Employee queries always filter by `user.companyId`.
- Cross-company company detail access denied unless membership includes that company.

## Data protection

- Private object storage for documents (Phase 3+).
- PDPL: lawful basis, retention, processor governance — tracked in compliance docs.
- Secrets via environment variables only (see `.env.example`).

## Known legacy risks (not carried forward)

See `LEGACY_AUDIT.md` — coarse RBAC, Indian ID mandates, AI privacy bypass prompt.
