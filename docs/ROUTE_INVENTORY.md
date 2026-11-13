# Route Inventory — MASTER KEY HR360

## Frontend (Next.js App Router)

| Route | Status | Backend |
|-------|--------|---------|
| `/login` | Implemented | `POST /api/auth/login` |
| `/dashboard` | Implemented | `GET /api/dashboard/overview` |
| `/companies` | Implemented | `GET /api/companies` |
| `/companies/[companyId]` | Implemented | `GET /api/companies/:id` |
| `/companies/new` | Not started | `POST /api/companies` |
| `/employees` | Implemented | `GET /api/employees` |
| `/employees/new` | Implemented | `POST /api/employees` |
| `/employees/[employeeId]` | Implemented | `GET /api/employees/:id` |
| `/recruitment` … `/settings` | Shell placeholder (nav + design system) | Pending per phase |

Full target IA is defined in the master product prompt (Parts 4–23). Placeholders are intentionally **not** “Coming Soon” dead ends — they declare phase ownership and share the real app shell.

## Backend API (NestJS, prefix `/api`)

| Method | Path | AuthZ | Status |
|--------|------|-------|--------|
| GET | `/health` | Public | Implemented |
| POST | `/auth/login` | Public | Implemented |
| GET | `/auth/me` | JWT | Implemented |
| POST | `/auth/switch-company` | JWT + membership | Implemented |
| GET | `/companies` | `companies.read` | Implemented |
| GET | `/companies/:companyId` | `companies.read` + membership | Implemented |
| POST | `/companies` | `companies.create` | Implemented |
| GET | `/employees` | `employees.read` + active company | Implemented |
| GET | `/employees/:id` | `employees.read` + company scope | Implemented |
| POST | `/employees` | `employees.create` + company scope | Implemented |
| GET | `/dashboard/overview` | `dashboard.read` + company scope | Implemented |

Company scope is enforced server-side via JWT/`X-Company-Id` membership validation — never by trusting browser IDs alone.
