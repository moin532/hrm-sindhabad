# Role / Permission Matrix (Foundation)

## Seed permissions

| Code | Module |
|------|--------|
| dashboard.read | dashboard |
| companies.read / create / update | companies |
| employees.read / create / update | employees |
| employees.salary.read | employees |
| documents.read / issue | documents |
| payroll.read / run | payroll |
| leave.approve | leave |
| ai.use | ai |

## Seed role

`ADMIN_MK` / `ADMIN_SB` — all permissions for Master Key / Sindabad respectively.

Group admin user `admin@hr360.local` holds memberships in both companies.

Expanded HR / Manager / Employee / Payroll Officer matrices will be added as modules land.
