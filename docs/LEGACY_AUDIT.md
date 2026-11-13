# Legacy HRMS Audit — `hrms-main`

**Source:** `C:\Users\91810\Desktop\hrms-main.zip` → extracted to `legacy/hrms-main`  
**Audit date:** 2026-10-15 (reaffirmed 2026-10-16 — zip not at workspace root; use `legacy/hrms-main`)  
**Purpose:** Classify reuse for MASTER KEY HR360. Do not run as production runtime.

**Disposition for HR360 runtime:** Express + MongoDB stack is **not** the production runtime. HR360 runs Next.js + NestJS + PostgreSQL/Prisma. Legacy is reference-only.

---

## 1. Stack summary

| Layer | Technology | Evidence |
|-------|------------|----------|
| Frontend | React 19 + Vite + Tailwind + Radix + RHF + Zod + Recharts + Framer Motion | `legacy/hrms-main/README.md`, `frontend/package.json` |
| Backend | Node.js + Express 5 + TypeScript | `backend/package.json`, `backend/server.ts` |
| Database | MongoDB + Mongoose | Models under `backend/models/` |
| Auth | JWT + bcrypt; roles Admin / HR / Employee | `backend/middlewares/auth.middleware.ts`, `User.model.ts` |
| Storage | AWS S3 | README + document routes |
| AI | OpenAI chatbot | `backend/controllers/chat.controllers.ts`, `routes/chat.routes.ts` |
| Package manager | PNPM (documented) | README |
| Deploy target | Vercel + Railway | README |

**License:** No clear open-source LICENSE file found at repo root in this extract. Treat as proprietary/third-party; do not copy wholesale without legal clearance. Prefer clean-room reimplementation with concept mapping.

---

## 2. Module inventory & classification

| Module | Path hints | Classification | Why |
|--------|------------|----------------|-----|
| Auth (JWT login/reset) | `routes/auth.ts`, `passwordReset.ts`, `auth.middleware.ts` | **Refactor** | Pattern OK; rebuild on NestJS with MFA/SSO hooks and company membership |
| Users / coarse roles | `routes/user.ts`, `User.model.ts` | **Rebuild** | Only Admin/HR/Employee; HR360 needs fine-grained RBAC + per-company roles |
| Employees | `routes/employee.ts`, `Employee.model.ts`, validators | **Rebuild** | Mandatory Indian IDs; no true multi-company tenant; adapt field concepts only |
| Attendance | `routes/attendance.ts`, controllers | **Rebuild** | Domain concepts useful; rewrite for shifts/timezones/Saudi rules |
| Leave | `routes/leave.ts` | **Rebuild** | Approval flow concepts reusable; policies must be Saudi/versioned |
| Regularization / WFH | `regularization.ts`, `wfhRequest.ts` | **Refactor** | Useful HR ops patterns; rebind to workflow engine |
| Salary slips / structure | `salarySlip.*`, `salaryStructure.*` | **Remove → Rebuild** | Indian tax/PAN assumptions; rebuild deterministic Saudi payroll |
| Documents | `routes/document.ts`, `EmployeeDocument.model.ts` | **Rebuild** | S3 pattern useful; authZ weak; types include Aadhaar/PAN Card |
| Dashboard / reports | `routes/dashboard.ts`, frontend charts | **Refactor** | UX ideas only; metrics must be company-scoped |
| Holidays / office locations | `holiday.ts`, `officeLocation.ts` | **Refactor** | Rebind to company/branch calendars |
| Policies | `policy.routes.ts` | **Refactor** | Seed for Knowledge Vault acknowledgments |
| Notifications | `notification.routes.ts` | **Refactor** | Channel abstraction useful; extend to WhatsApp officially |
| AI chat | `chat.controllers.ts` | **Rebuild** | Prompt allows broad data access for “HR/admin”; unsafe for multi-tenant; rebuild with tool authZ |
| Expenses / announcements / tasks | various routes | **Refactor** | Keep as Phase 7 feature backlog concepts |
| Tetris easter egg | `features/tetris` | **Remove** | Not enterprise HR |
| Frontend landing / UI | `frontend/src` | **Remove** (as shell) | Replaced by corporate-admin design system |
| Mongo schemas | `backend/models/*` | **Remove** (as store) | Migrate data via ETL mapping, not schema reuse |

---

## 3. Verification of known issues

### 3.1 Mandatory Indian Aadhaar / PAN — **CONFIRMED**

`backend/models/Employee.model.ts`:

- `aadhaarNumber` — `required: [true, 'Aadhaar number is required']`, 12-digit regex, unique index
- `panNumber` — `required: [true, 'PAN number is required']`, Indian PAN regex, unique index

Validators: `backend/validators/common.schemas.ts`, `employee.schemas.ts`  
Controllers enforce duplicate checks on Aadhaar/PAN: `employee.controllers.ts`

**HR360 action:** Replace with National ID / Iqama / Passport; never mandatory Aadhaar/PAN.

### 3.2 Indian IFSC — **CONFIRMED**

`Employee.model.ts` — `bankIFSCCode` required with IFSC regex `^[A-Z]{4}0[A-Z0-9]{6}$`  
Also in employee validators and create/update controllers.

**HR360 action:** Saudi IBAN; optional SWIFT for international.

### 3.3 Hard-coded Indian companies / locations — **CONFIRMED**

`backend/types/index.ts` hard-codes company enum:

- `Indra Financial Services Limited`
- `COSMOS INVESTIFIASSET MANAGEMENT LLP`
- `SENSIBLE TAX ADVISORY LLP`

Offices: `SanikColony` | `Indore` | `N.F.C.` | `Offsite`. Default timezone `Asia/Kolkata`. Slip addresses hard-coded in `frontend/src/utils/indianNumber.ts`.

No `companyId` / tenant model — `companyName` is a string enum on Employee, not a legal-entity table.

**HR360 action:** Configurable companies (Master Key, Sindabad); no India-default statutory pack.

### 3.4 Indian payroll tax assumptions — **CONFIRMED**

README: “Automated salary calculations with tax deductions (Indian tax regime support)”. Payslip population includes `panNumber`. No GOSI/WPS/EOS models found.

**HR360 action:** Full rebuild of payroll engine; discard Indian tax calculator.

### 3.5 Incomplete Arabic / RTL — **CONFIRMED (by absence)**

No systematic `next-intl` / RTL layout system in legacy Vite app comparable to HR360 requirements. TipTap RTL CSS appears in corporate-admin reference, not as complete bilingual HRMS UX in legacy.

### 3.6 Insufficient fine-grained permissions — **CONFIRMED**

`requireRole(...roles)` with coarse `UserRole` (Admin/HR/Employee). No field-level salary ACL, no ABAC, no per-company role matrix.

### 3.7 Salary-record authorization weaknesses — **CONFIRMED (IDOR)**

`salarySlip.routes.ts` allows role `employee` on `GET /:employeeId/:month/:year` and `GET /employee/:employeeId`. Controllers filter `status = 'finalized'` for employees but **do not** check `req.user.employeeId === params.employeeId`. Any authenticated employee can read another employee’s finalized slips (including bank/PAN via populate).

`hasEmployeeAccess()` exists in helpers but is **unused**. **Do not port endpoints as-is.**

### 3.8 Employee-document authorization weaknesses — **CONFIRMED (IDOR)**

`document.ts`: upload / `GET /employee/:employeeId` / `DELETE /:id` use `authMiddleware()` with **no ownership or HR-only checks**. Any authenticated user can upload/list/delete documents for any employee. Rebuild with signed URLs, access logs, and object-level authZ.

### 3.9 Incomplete automated testing — **CONFIRMED**

Limited test surface relative to enterprise needs; no multi-company isolation suite.

### 3.10 Missing Saudi compliance / multi-company / Document Studio / WhatsApp — **CONFIRMED**

No Iqama/GOSI/Qiwa/Mudad modules; no Nest/Prisma multi-company; no letterhead studio.

**WhatsApp nuance:** USER_GUIDE / API docs mention WhatsApp, but **zero** `whatsapp` matches under `backend/**/*.ts`. Notifications are web-push + email only. Treat WhatsApp docs as aspirational — rebuild officially in HR360 Phase 6.

**AI nuance:** OpenAI chatbot is real (`chat.controllers.ts`); root `.env` may contain unused `GEMINI_API_KEY` — rotate if the extract is shared.

---

## 4. Security findings (static)

| Finding | Severity | Notes |
|---------|----------|-------|
| Coarse RBAC only | High | Insufficient for payroll/docs |
| AI chat data-access instruction | High | Instructs model that privacy declines are unnecessary for HR/admin |
| `.env` present in extract | High | Do not commit secrets; rotate any exposed keys; exclude from HR360 repo |
| Mongo multi-tenant absence | High | Cross-company leakage risk if naively shared |
| File upload to S3 | Medium | Reuse scanning/validation patterns carefully |
| Helmet + Zod validation present | Positive | Patterns to emulate in NestJS pipes |

**Rule:** Do not retain insecure endpoints because they already exist.

---

## 5. Useful patterns to adapt (not copy blindly)

1. Zod request validation middleware pattern  
2. Async handler + centralized error types  
3. JWT auth middleware structure (upgrade to guards)  
4. Attendance status detection concepts  
5. Leave request/approval state machine concepts  
6. S3 private document storage approach  
7. Salary slip PDF generation idea (rebuild templates bilingual)  
8. Activity/audit event thinking  

---

## 6. Migration mapping (useful business data)

| Legacy | HR360 target |
|--------|--------------|
| `Employee` core name/email/phone/join | `Employee` + `EmployeePersonal` (add AR names) |
| Department / position strings | `Department` / `Position` FKs |
| Bank account number | `EmployeeBank.iban` (transform; drop IFSC) |
| Aadhaar/PAN | **Do not migrate as mandatory**; map to notes or discard |
| Leave balances/requests | `LeaveBalance` / `LeaveRequest` with new policy IDs |
| Attendance punches | `AttendanceRecord` with company/branch TZ |
| Salary structures | Map components → Saudi pay components (basic/housing/transport); **drop Indian tax lines** |
| Documents metadata | `EmployeeDocument` with new categories |
| Users | `User` + `CompanyMembership` (assign to Master Key or Sindabad explicitly) |

Provide ETL scripts in Phase 8; seed HR360 with fictional Master Key / Sindabad data for development.

---

## 7. API route inventory (legacy backend)

Observed route modules under `backend/routes/`:

`activity`, `auth`, `attendance`, `announcement`, `chat`, `document`, `dashboard`, `expense`, `employee`, `health`, `help`, `holiday`, `leave`, `notification`, `officeLocation`, `passwordReset`, `policy`, `regularization`, `salarySlip`, `salaryStructure`, `settings`, `taskReport`, `test-scheduler`, `user`, `wfhRequest`

Plus `features/tetris`.

None of these are production endpoints for HR360 without rewrite.

---

## 8. Decision summary

| Strategy | Scope |
|----------|--------|
| **Reuse** | Almost none as runnable code |
| **Refactor** | Validation, auth middleware ideas, leave/attendance domain concepts, notification channels |
| **Rebuild** | Employees, payroll, documents, AI, RBAC, multi-company, UI shell |
| **Remove** | Indian statutory fields, Tetris, Vite/Express/Mongo runtime, insecure AI data policy |

**Verdict:** Treat `hrms-main` as a requirements and data-mapping reference. Implement HR360 on NestJS + PostgreSQL + Next.js with the corporate-admin visual system.
