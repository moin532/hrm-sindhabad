# Client feedback response — HR platform

## 1. Requests – New Request

**Fixed.** The New Request screen now loads the full company service catalog grouped by category, with clear loading / empty / error states.

**Expanded catalog** (Malachite-aligned request types now seeded and auto-ensured per company):

| Category | Request types |
|---|---|
| Travel | Flight ticket, Business trip, Hotel booking |
| Letters | Salary certificate, Employment letter, Experience letter, To-whom-it-may-concern |
| Attendance & permissions | Short absence / permission, Overtime, Attendance correction, Remote work |
| Leave | Annual, Sick, Emergency, Unpaid |
| Finance | Salary advance, Payment / reimbursement, Loan / receivable |
| HR operations | Notice / warning, Memo, Asset / custody |
| Separation | Resignation, Exit clearance |

Opening **Requests → New request** calls `GET /services/catalog`, which upserts any missing default types before returning them.

## 2. Activities — purpose

**Activities** is the HR **operational task list**:

- Compliance tasks that need follow-up
- Support / ticket items for day-to-day HR work

It is **not** used for attendance punches or submitting employee service requests. Those live under **Employee → My Attendance** and **Requests**.

## 3. Arabic translation

Reviewed and corrected HR terminology across sidebar / message catalog, including:

- Onboarding → تهيئة الموظف الجديد (was تعيين)
- Organization → الهيكل التنظيمي
- Attendance (HR) → إدارة الحضور والانصراف
- Employee attendance → حضوري وانصرافي
- Document Studio → المستندات والمحرر
- Knowledge Vault → مكتبة المعرفة
- Notices / Working Activity / Loans / Experience group labels aligned to Saudi HR wording

## 4. Studio & Documents

**Documents & Studio** is one HR document module with two jobs:

- **Documents list:** issued certificates / letters for employees (status, language, PDF).
- **Studio:** generate from an approved template → review → authorized signatory → official PDF snapshot.

Employee-facing letter requests still go through **Requests** (e.g. Salary Certificate); fulfillment uses Document Studio.

## 5. Reports

Dedicated **Reports** section added (`/reports`) with:

- Report types: Headcount, Leave, Attendance
- Filters: employee, department, date range
- **Export CSV**

Also linked from the Overview sidebar (separate from Analytics charts).

## 6. Attendance & Departure — two options

| Menu item | Who | Purpose |
|---|---|---|
| **Employee → My Attendance & Departure** | Employee | Self check-in / check-out and personal punch history + shift schedule |
| **Workforce → Attendance Management** | HR | Company-wide records, punch ledger, overtime, shifts for all employees |

Both use the same attendance engine; they differ by **audience and scope** (self vs company-wide).
