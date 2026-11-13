# ELECTI — Arabic Forms & Buttons

**Date:** 2026-10-16  
**Overall:** Shared chrome **Pass** · Module forms **Partial** / **NOT VERIFIED**

---

## Shared chrome (localized)

Defaults now resolve through `useT()` → catalogs (`apps/web/messages/ar.json`).

| Component | Path | Catalog keys (examples) | Status |
|-----------|------|-------------------------|--------|
| Confirm dialog | `apps/web/src/components/ui/ConfirmDialog.tsx` | `common.cancel`, `common.confirm` | **Pass** |
| Entity modal | `apps/web/src/components/ui/EntityModal.tsx` | shared close / save defaults via `useT` | **Pass** |
| View details modal | `apps/web/src/components/ui/ViewDetailsModal.tsx` | shared chrome via `useT` | **Pass** |
| Row actions | `apps/web/src/components/ui/RowActions.tsx` | `common.view`, `common.edit` | **Pass** |
| Login form | `apps/web/src/app/login/page.tsx` | `common.signIn`, `common.email`, `common.password`, `common.demoLogin` | **Pass** |
| Login AR toggle | same | sets locale via store; ELECTI mark via `BRAND.name` | **Pass** |

Call sites may still override labels with English props — those overrides are **NOT VERIFIED** exhaustively.

---

## Module forms — still Partial / NV

Pattern: page header / primary CTA often bilingual-inline; field labels, placeholders, table actions, empty states often English or ad-hoc AR.

| Module | Primary file(s) | Buttons / forms status |
|--------|-----------------|------------------------|
| Companies | `app/companies/**` | **Partial** — names bilingual; many form labels EN |
| Employees list / new | `EmployeesClient`, `employees/new/page.tsx` | **Partial** |
| Employee profile | `employees/[employeeId]/page.tsx` | **Partial** — tabs AR inline; some `Row` labels EN (e.g. WhatsApp) |
| Recruitment | `recruitment/**` | **Partial** |
| Attendance | `attendance/page.tsx` | **Partial** |
| Leave | `leave/page.tsx` | **Partial** — Approve/Reject often EN leftovers |
| Payroll | `payroll/page.tsx` | **Partial** |
| Finance | `finance/page.tsx` | **Partial** / EN-heavy tables |
| Documents list | `documents/page.tsx` | **Partial** |
| Document Studio toolbar | `components/studio/StudioToolbar.tsx` | **Fail** — e.g. “Issue PDF” EN |
| Merge field picker | `MergeFieldPicker.tsx` | **Fail** — EN instructional copy |
| Communications | `communications/page.tsx` | **Partial** — header AR; “Add rule” / integration banner EN |
| Settings | `settings/SettingsClient.tsx` | **Partial** |
| Training | `training/page.tsx` | **Partial** |
| Tickets | `TicketsClient.tsx` | **Partial** |

Baseline route table: `docs/localization/ARABIC_STRING_INVENTORY.md` §2 (still accurate for Partial classification even after catalog introduction).

---

## Button semantics guidance (linguistic)

Prefer glossary terms (`SAUDI_HR_TERMINOLOGY_GLOSSARY.md`) when migrating:

| EN | Preferred AR (glossary) |
|----|-------------------------|
| Save / Save Changes | حفظ / حفظ التغييرات (catalog `common.*`) |
| Cancel | إلغاء |
| Confirm | تأكيد |
| Approve / Reject | موافقة / رفض |
| Sign out | تسجيل الخروج |

**ELECTI** on buttons / logos stays Latin. Tenant names stay seed forms.

---

## Honest residual risks

1. Catalog defaults ≠ every button on every page (**In Progress** migration).
2. Danger confirms may pass English `confirmLabel` from parents — **NOT VERIFIED** sweep.
3. `justify-end` action rows in modals — RTL button order **NOT VERIFIED** (see RTL audit).
4. Form validation messages beyond `validation.genericError` — **Partial**.

**Master classification input:** Shared chrome ready for linguistic review; module forms not production-complete.
