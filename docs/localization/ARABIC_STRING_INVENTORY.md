# ELECTI — Arabic String Inventory (Phase 1)

**Scope:** `apps/web/src` (excluding `.next` / `node_modules`)  
**Date:** 2026-10-16  
**Method:** Source inspection of App Router pages, shell layout, and shared UI.

---

## 1. Current i18n approach

| Piece | Location | Behavior |
|-------|----------|----------|
| Locale store | `stores/locale-store.ts` | Zustand + `persist` key `electi.locale`; locale is `"en"` \| `"ar"` |
| `dir` / `lang` | `setLocale` in locale-store | Sets `document.documentElement.lang` and `dir` (`rtl` when `ar`, else `ltr`) |
| Hydration apply | `components/layout/AppShell.tsx` | `useEffect(() => setLocale(locale), …)` re-applies after load |
| Toggle UI | `components/layout/TopNavbar.tsx` | Chip shows `عربي` when EN, `EN` when AR |
| Root HTML | `app/layout.tsx` | Hardcodes `<html lang="en">` — client override after hydrate |
| Fonts | `app/layout.tsx` | Quicksand (Latin) + `IBM_Plex_Sans_Arabic` (`--font-arabic`) |
| Nav labels | `config/nav.ts` | `labelEn` / `labelAr` + group `titleEn` / `titleAr`; `getPageTitle(pathname, locale)` |
| Brand strings | `config/branding.ts` | `brandName`, `brandAiAssistant`, control-panel captions |
| **String pattern** | Most feature pages | **Ad-hoc inline ternaries:** `locale === "ar" ? "…" : "…"` |
| **next-intl** | `apps/web/package.json` (`next-intl@^4.14.9`) | **Unused** — no `NextIntlClientProvider`, `useTranslations`, or message JSON under `apps/web/src` |

**Counts (source):**

| Metric | Count |
|--------|------:|
| Files with `locale === "ar"` | **41** |
| Approx. `locale === "ar"` ternary sites | **~202** |
| Files importing `useLocaleStore` | **38** |
| `next-intl` imports in `apps/web/src` | **0** |
| App Router `page.tsx` routes inventory | **38** (see §2) |

**Conclusion:** Phase 1 Arabic is **shell + page-level bilingual inline pairs**, not message catalogs. Shared modal chrome and several public/auth surfaces remain English-only.

---

## 2. Route classification (exhaustive)

Classification legend:

| Class | Meaning |
|-------|---------|
| **Bilingual-inline** | Titles, primary CTAs, and a large share of chrome use `locale === "ar"` pairs |
| **Partial** | Page header / some labels bilingual; tables, forms, actions, empty states often English |
| **English-only** | No `useLocaleStore` / no AR pairs on the page |
| **Missing AR** | Shared component defaults hard-coded English (call sites may pass AR props) |
| **N/A** | Redirect only — no UI copy |

| # | Route | File | Class | Notes |
|---|-------|------|-------|-------|
| 1 | `/` | `app/page.tsx` | N/A | `redirect("/dashboard")` |
| 2 | `/login` | `app/login/page.tsx` | **English-only** | No locale store; all chrome EN |
| 3 | `/learn/[slug]` | `app/learn/[slug]/page.tsx` | **English-only** | Public learner portal; EN chrome; program may have `titleAr` in API |
| 4 | `/documents/verify/[ref]` | `app/documents/verify/[ref]/page.tsx` | **English-only** | Public verify; uses `BRAND.platformIssuedEn` only |
| 5 | `/dashboard` | `app/dashboard/page.tsx` | **Bilingual-inline** | Dense AR pairs (~27 sites); some EN leftovers (e.g. “Snapshot”) |
| 6 | `/analytics` | `app/analytics/page.tsx` | **Partial** | Header bilingual; chart/table chrome mixed |
| 7 | `/tickets` | `app/tickets/page.tsx` → `TicketsClient.tsx` | **Partial** | Header/CTA AR; table headers, delete confirm EN |
| 8 | `/companies` | `app/companies/page.tsx` | **Partial** | Titles/names bilingual; modal field labels often EN |
| 9 | `/companies/new` | `app/companies/new/page.tsx` | **Partial** | Header AR; form labels largely EN; Arabic name field `dir="rtl"` |
| 10 | `/companies/[companyId]` | `app/companies/[companyId]/page.tsx` | **Partial** | Title/branches/depts use `nameAr`; many form strings EN |
| 11 | `/employees` | `app/employees/page.tsx` → `EmployeesClient.tsx` | **Partial** | Strong header/filters/columns AR; `ID` column + RowActions defaults EN |
| 12 | `/employees/new` | `app/employees/new/page.tsx` | **Partial** | Section titles bilingual; many field labels still EN |
| 13 | `/employees/[employeeId]` | `app/employees/[employeeId]/page.tsx` | **Bilingual-inline** | Tabs + card titles heavily AR (~19 sites) |
| 14 | `/recruitment` | `app/recruitment/page.tsx` | **Partial** | Header AR; table headers EN |
| 15 | `/recruitment/campaigns/new` | `app/recruitment/campaigns/new/page.tsx` | **Partial** | Header AR; form chrome EN-heavy |
| 16 | `/recruitment/campaigns/[jobId]` | `app/recruitment/campaigns/[jobId]/page.tsx` | **Partial** | Title from `titleAr`; tables/actions EN |
| 17 | `/onboarding` | `app/onboarding/page.tsx` | **Partial** | Header AR; table/actions EN |
| 18 | `/attendance` | `app/attendance/page.tsx` | **Partial** | Header/CTA AR; grids/forms mixed EN |
| 19 | `/leave` | `app/leave/page.tsx` | **Partial** | Header/columns AR; balance cards, Approve/Reject, filter options EN |
| 20 | `/payroll` | `app/payroll/page.tsx` | **Partial** | Header/CTA/EOS section title AR; run actions, Period chips, WPS EN |
| 21 | `/compliance` | `app/compliance/page.tsx` | **Partial** | Header/calendar title AR; task rows mixed |
| 22 | `/finance` | `app/finance/page.tsx` | **Partial** | Header AR only (~2 sites); tables/modals EN |
| 23 | `/documents` | `app/documents/page.tsx` | **Partial** | Header/templates AR; table headers EN |
| 24 | `/documents/studio/[id]` | `app/documents/studio/[id]/page.tsx` | **Partial** | Editor header AR; **StudioToolbar** EN-only |
| 25 | `/knowledge` | `app/knowledge/page.tsx` | **Partial** | Header AR; vault UI mixed |
| 26 | `/workflows` | `app/workflows/page.tsx` | **Partial** | Header AR; inbox actions EN |
| 27 | `/self-service` | `app/self-service/page.tsx` | **Partial** | Header/CTA AR; body mixed |
| 28 | `/performance` | `app/performance/page.tsx` | **Partial** | Header AR; rest largely EN |
| 29 | `/training` | `app/training/page.tsx` | **Partial** | Header AR; program UI mixed |
| 30 | `/assets` | `app/assets/page.tsx` | **Partial** | Header AR; rest largely EN |
| 31 | `/employee-relations` | `app/employee-relations/page.tsx` | **Partial** | Header AR; rest largely EN |
| 32 | `/offboarding` | `app/offboarding/page.tsx` | **Partial** | Header AR; rest largely EN |
| 33 | `/ai` | `app/ai/page.tsx` | **Partial** | Title via `brandAiAssistant`; description AR; provider/placeholder EN |
| 34 | `/reports` | `app/reports/page.tsx` | **Partial** | Header + export labels AR; table mixed |
| 35 | `/communications` | `app/communications/page.tsx` | **Partial** | Header AR; rules UI mixed |
| 36 | `/settings` | `app/settings/page.tsx` → `SettingsClient.tsx` | **Partial** | Tabs bilingual; table/integration copy EN-heavy |
| 37 | `/settings/roles/new` | `app/settings/roles/new/page.tsx` | **Partial** | Header AR; form fields EN |
| 38 | `/settings/roles/[roleId]` | `app/settings/roles/[roleId]/page.tsx` | **Partial** | Role name AR-aware; permission chrome EN |

### Shell & shared UI (not routes)

| Area | Class | Notes |
|------|-------|-------|
| `Sidebar.tsx` | **Bilingual-inline** | Brand, groups, items, help card |
| `TopNavbar.tsx` | **Partial** | Many AR pairs; search empty states, “Mark all read”, relative time EN |
| `PageHeader.tsx` | Pass-through | No strings — callers supply title/description |
| `ConfirmDialog.tsx` | **Missing AR** | Defaults `"Confirm"` / `"Cancel"`; logout site passes AR |
| `EntityModal.tsx` | **Missing AR** | Hardcoded `"Edit"` / `"Create"` / `"Delete"` / `"Cancel"` / `"Save changes"` |
| `ViewDetailsModal.tsx` | **Missing AR** | Hardcoded `"View details"` / `"Close"` / default `"Edit"` |
| `RowActions.tsx` | **Missing AR** | Defaults `"View"` / `"Edit"` |
| `AIChatPanel.tsx` | **Partial** | Hint + placeholder AR; status (“Ready”, “Sources”) EN |
| `StudioToolbar.tsx` | **English-only** | All workflow buttons EN |
| `ModulePlaceholder.tsx` | **Bilingual-inline** | Unused by current routes (component still localized) |
| `EmptyState.tsx` / `StatusBadge.tsx` / `EntityDataTable` | **English-only** / pass-through | No locale awareness |

---

## 3. Sample hard-coded English UI strings (by area)

Samples only — not every literal in the repo.

### 3.1 Login (`app/login/page.tsx`) — English-only

| EN string |
|-----------|
| Demo login |
| Sign in |
| Email |
| Password |
| Signing in… |
| Continue |
| Login failed |

Brand line uses `BRAND.name` → **ELECTI** (correct — do not translate product Latin mark in login hero; see §5).

### 3.2 Sidebar (`components/layout/Sidebar.tsx`) — Bilingual-inline

| EN | AR (current) |
|----|----------------|
| Control Panel | لوحة التحكم (`BRAND`) |
| Need help | تحتاج مساعدة؟ |
| Ticket system | نظام التذاكر |
| *(nav groups/items)* | see `nav.ts` / glossary |

### 3.3 TopNavbar (`components/layout/TopNavbar.tsx`) — Partial

| EN | AR when present |
|----|-----------------|
| Search | بحث |
| Search employees, leave, payroll… | ابحث في المنصة... |
| Type to search across the platform | *(EN only)* |
| No results | *(EN only)* |
| Company | الشركة |
| Alerts | تنبيهات |
| Notifications | الإشعارات |
| Mark all read | *(EN only)* |
| No notifications | *(EN only)* |
| just now / N min ago / Nh ago | *(EN only — `formatRelative`)* |
| Group administrator | مسؤول المجموعة |
| Settings | الإعدادات |
| Raise a ticket | رفع تذكرة |
| Sign out | تسجيل الخروج |
| End this session… | إنهاء الجلسة والعودة إلى شاشة تسجيل الدخول؟ |
| Cancel / خروج | إلغاء / خروج |

### 3.4 PageHeader usages

`PageHeader` itself has no copy. Callers pass bilingual titles on most auth pages (see §2). Typical EN titles still appearing as the EN half of pairs: Dashboard metrics, Document Studio, Leave, Payroll, Employees, etc.

### 3.5 ConfirmDialog — Missing AR defaults

| Default / common EN |
|---------------------|
| Confirm |
| Cancel |
| Delete ticket? / Delete claim? (call-site EN) |
| This ticket will be removed… |

Logout in TopNavbar **does** pass AR labels.

### 3.6 EntityModal — Missing AR

| Hardcoded EN |
|--------------|
| Edit |
| Create |
| Delete |
| Cancel |
| Save changes |

### 3.7 ViewDetailsModal — Missing AR

| Hardcoded EN |
|--------------|
| View details |
| Close |
| Edit (default `editLabel`) |

### 3.8 RowActions — Missing AR

| Default EN |
|------------|
| View |
| Edit |

### 3.9 `nav.ts` labels

See §6 table and `SAUDI_HR_TERMINOLOGY_GLOSSARY.md` (full EN/AR pairs from source).

### 3.10 Dashboard — Bilingual-inline (samples)

| EN | AR |
|----|-----|
| Total employees | إجمالي الموظفين |
| Saudi / Expat | سعودي / وافد |
| Leave pending | إجازات معلّقة |
| Compliance | الامتثال |
| Executive overview | نظرة تنفيذية |
| Welcome back, {name} | مرحباً، {name} |
| Open analytics | فتح التحليلات |
| Saudization analytics | تحليل السعودة |
| Snapshot | *(EN only)* |

### 3.11 Employees — Partial (samples)

| EN | AR |
|----|-----|
| Employees | الموظفون |
| Add employee | إضافة موظف |
| Search employees... | بحث... |
| All workforce / Saudi / Expat | الكل / سعودي / وافد |
| Name / Title / Department / Workforce / Status / Actions | الاسم / المسمى / القسم / القوى العاملة / الحالة / إجراءات |
| ID | *(EN only)* |
| No employees found | لا يوجد موظفون |

### 3.12 Leave — Partial (samples)

| EN | AR |
|----|-----|
| Leave | الإجازات |
| Request leave | طلب إجازة |
| Employee / Type / Dates / Status | الموظف / النوع / الفترة / الحالة |
| Used · Pending | *(EN only on balance cards)* |
| All / Pending / Approved / Rejected | *(option labels EN)* |
| Approve / Reject | *(EN only)* |
| No leave requests | *(EN only)* |

### 3.13 Payroll — Partial (samples)

| EN | AR |
|----|-----|
| Payroll | الرواتب |
| New run | تشغيل جديد |
| End of service (EOS) | مكافأة نهاية الخدمة |
| Period {label} · {status} | *(EN shell)* |
| No payroll runs | *(EN only)* |
| Calculate / Approve / Lock / WPS | *(action buttons EN)* |

### 3.14 Documents — Partial (samples)

| EN | AR |
|----|-----|
| Document Studio | استوديو المستندات |
| New document | مستند جديد |
| Title / empty “No documents yet” | *(table EN)* |
| Salary Certificate (default form title) | *(EN default)* |

Studio toolbar: Save draft, Send to review, Approve, Issue PDF — **EN only**.

### 3.15 AI panel / AI page — Partial

| EN | AR |
|----|-----|
| ELECTI AI Assistant | مساعد إلكتي الذكي (`branding`) |
| Ask about employees… | اسأل عن الموظفين أو الإجازات أو الامتثال… |
| Ask a question... | اكتب سؤالك... |
| Ready / Connected / Manual / Demo mode | *(EN only)* |
| Sources | *(EN only)* |
| Provider: Connected (OpenAI)… | *(AI page EN)* |
| Who is on leave today?… (placeholder) | *(AI page EN)* |

---

## 4. Area classification summary

| Area | Class |
|------|-------|
| Locale store + RTL `dir`/`lang` | Implemented (client) |
| Nav (`nav.ts` + Sidebar) | **Bilingual-inline** |
| TopNavbar | **Partial** |
| Login / Learn / Document verify | **English-only** / **Missing AR** |
| Dashboard / Employee detail | **Bilingual-inline** |
| Most feature modules (leave, payroll, documents, tickets, finance, …) | **Partial** |
| Shared modals / RowActions / StudioToolbar | **Missing AR** / **English-only** |
| next-intl catalogs | **Missing** (dependency unused) |

---

## 5. Brand rule — ELECTI

| Rule | Detail |
|------|--------|
| Product name | Always **ELECTI** in Latin for product mark contexts (login hero currently uses `BRAND.name`) |
| Optional Arabic form | `BRAND.nameAr` = **إلكتي** — already in `branding.ts`; OK for sidebar `brandName("ar")` and AI assistant Arabic label |
| Do not invent | Do not rebrand as “إليكتي” / other spellings; do not replace tenant company names with ELECTI |
| AI | EN: `ELECTI AI Assistant` · AR: `مساعد إلكتي الذكي` |

---

## 6. Company names (seed — do not invent)

From `apps/api/prisma/seed.ts` (official seed Arabic):

| Entity | `nameEn` | `nameAr` (seed) | Also |
|--------|----------|-----------------|------|
| Organization | Master Key Group | مجموعة ماستر كي | |
| Company | Master Key | ماستر كي | `tradeNameAr`: ماستر كي |
| Company | Sindabad | سندباد | `tradeNameAr`: سندباد |

**Do not invent** alternate Arabic translations. UI should display `nameAr` / `nameEn` from API/seed as stored.

UI already switches company display via `locale === "ar" ? company.nameAr : company.nameEn` (TopNavbar, companies pages).

---

## 7. Phase 1 follow-ups (inventory-driven)

1. Localize shared chrome: `EntityModal`, `ViewDetailsModal`, `RowActions`, `ConfirmDialog` defaults, `StudioToolbar`.
2. Localize public surfaces: `/login`, `/documents/verify/[ref]`, `/learn/[slug]`.
3. Close Partial gaps: table headers, Approve/Reject, empty titles, filter option enums.
4. Decide whether to adopt **next-intl** (dependency present but unused) vs continue inline pairs.
5. Align root `<html lang>` / SSR with persisted locale to avoid EN flash.
6. Keep ELECTI / Master Key / Sindabad naming rules above.

---

## Related docs

- `docs/localization/SAUDI_HR_TERMINOLOGY_GLOSSARY.md` — preferred EN↔AR terms  
- `docs/qa/RTL_LOCALIZATION.md` — QA notes on RTL / coverage  
- `docs/qa/ALL_ROUTES.md` — route inventory  
- `docs/BRANDING.md` — product vs tenant branding  
