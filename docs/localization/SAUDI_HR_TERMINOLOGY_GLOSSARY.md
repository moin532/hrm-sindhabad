# ELECTI — Saudi HR Terminology Glossary (Phase 1)

**Purpose:** Preferred English ↔ Arabic terms for ELECTI UI localization.  
**Sources:** Existing in-app Arabic (`nav.ts`, page headers, seed data), Saudi HR product vocabulary used in the codebase.  
**Brand / companies:** See rules at bottom — do not invent product or tenant name translations.

---

## 1. Preferred terminology (core UI)

| English (EN) | Preferred Arabic (AR) | Notes / source |
|--------------|----------------------|----------------|
| Dashboard | لوحة التحكم | `nav.ts` |
| Analytics | التحليلات | `nav.ts` |
| Tickets | التذاكر | `nav.ts` |
| Companies | الشركات | `nav.ts` |
| Employees | الموظفون | `nav.ts` |
| Employee | الموظف | Leave/table columns |
| Recruitment | التوظيف | `nav.ts` |
| Onboarding | التعيين | `nav.ts` |
| Attendance | الحضور | `nav.ts` |
| Leave | الإجازات | `nav.ts` |
| Payroll | الرواتب | `nav.ts` |
| Compliance | الامتثال | `nav.ts` |
| Finance | المالية | `nav.ts` |
| Document Studio | استوديو المستندات | `nav.ts` |
| Knowledge Vault | مستودع المعرفة | `nav.ts` (nav); page title also uses قاعدة المعرفة |
| Workflows | سير العمل | `nav.ts` |
| Self Service | الخدمة الذاتية | `nav.ts` |
| Performance | الأداء | `nav.ts` |
| Training | التدريب | `nav.ts` |
| Assets | الأصول | `nav.ts` |
| Employee Relations | علاقات الموظفين | `nav.ts` |
| Offboarding | إنهاء الخدمة | `nav.ts` |
| ELECTI AI Assistant | مساعد إلكتي الذكي | `branding.ts` / `nav.ts` |
| Reports | التقارير | `nav.ts` |
| Communications | التواصل | `nav.ts` (nav); page may use الاتصالات |
| Settings | الإعدادات | `nav.ts` |
| Control Panel | لوحة التحكم | `branding.ts` |
| Overview | نظرة عامة | Nav group + employee tabs |
| Organization | المنظمة | Nav group |
| Workforce | القوى العاملة | Nav group / employee filters |
| Pay & Compliance | الأجور والامتثال | Nav group |
| Documents | المستندات | Nav group |
| Experience | تجربة الموظف | Nav group |
| Intelligence | الذكاء | Nav group |

---

## 2. Nav group + item pairs (from `apps/web/src/config/nav.ts`)

### Groups

| titleEn | titleAr |
|---------|---------|
| Overview | نظرة عامة |
| Organization | المنظمة |
| Workforce | القوى العاملة |
| Pay & Compliance | الأجور والامتثال |
| Documents | المستندات |
| Experience | تجربة الموظف |
| Intelligence | الذكاء |

### Items

| labelEn | labelAr | href |
|---------|---------|------|
| Dashboard | لوحة التحكم | `/dashboard` |
| Analytics | التحليلات | `/analytics` |
| Tickets | التذاكر | `/tickets` |
| Companies | الشركات | `/companies` |
| Employees | الموظفون | `/employees` |
| Recruitment | التوظيف | `/recruitment` |
| Onboarding | التعيين | `/onboarding` |
| Attendance | الحضور | `/attendance` |
| Leave | الإجازات | `/leave` |
| Payroll | الرواتب | `/payroll` |
| Compliance | الامتثال | `/compliance` |
| Finance | المالية | `/finance` |
| Document Studio | استوديو المستندات | `/documents` |
| Knowledge Vault | مستودع المعرفة | `/knowledge` |
| Workflows | سير العمل | `/workflows` |
| Self Service | الخدمة الذاتية | `/self-service` |
| Performance | الأداء | `/performance` |
| Training | التدريب | `/training` |
| Assets | الأصول | `/assets` |
| Employee Relations | علاقات الموظفين | `/employee-relations` |
| Offboarding | إنهاء الخدمة | `/offboarding` |
| ELECTI AI Assistant | مساعد إلكتي الذكي | `/ai` |
| Reports | التقارير | `/reports` |
| Communications | التواصل | `/communications` |
| Settings | الإعدادات | `/settings` |

---

## 3. Workforce, leave, pay & compliance terms

| English (EN) | Preferred Arabic (AR) | Notes |
|--------------|----------------------|-------|
| Saudi | سعودي | Dashboard / filters |
| Expat | وافد | Prefer وافد over أجنبي in this product |
| Saudization | السعودة | e.g. تحليل السعودة، نسبة السعودة |
| Leave pending | إجازات معلّقة | Dashboard metric |
| Request leave | طلب إجازة | Leave / self-service CTA |
| Annual Leave | إجازة سنوية | Seed leave type |
| Sick Leave | إجازة مرضية | Seed |
| Unpaid Leave | إجازة بدون راتب | Seed |
| Hajj Leave | إجازة حج | Seed |
| Maternity Leave | إجازة أمومة | Seed |
| Status | الحالة | Common column |
| Type | النوع | Leave type column |
| Dates / Period | الفترة | Leave date range |
| Pending | معلّق / قيد الانتظار | Prefer UI consistency; enums often still EN |
| Approved | معتمد | |
| Rejected | مرفوض | |
| Approve | اعتماد | Action buttons still often EN |
| Reject | رفض | |
| New run | تشغيل جديد | Payroll CTA |
| End of service (EOS) | مكافأة نهاية الخدمة | Payroll section |
| WPS | WPS / حماية الأجور | Keep acronym; optional gloss حماية الأجور |
| GOSI | التأمينات الاجتماعية (GOSI) | Keep acronym in UI where official |
| Iqama | الإقامة | Compliance copy uses الإقامة |
| Passport | الجواز | Compliance |
| National ID | الهوية الوطنية | Employee IDs |
| Nitaqat | نطاقات | Prefer with سعودة context when explaining bands |
| Qiwa | قوى | Government platform — keep Latin or قوى |
| Muqeem | مقيم | Keep as product name |
| Mudad | مدد | Keep as product name |
| Salary Certificate | شهادة راتب | Document template seed |
| Payslip | كشف الراتب | Self-service context |
| Basic salary | الراتب الأساسي | EOS / compensation |
| Department | القسم | Employees / analytics |
| Branch | الفرع | Company / employee |
| Job title | المسمى | Employees table |
| Emergency contacts | جهات الطوارئ | Employee profile |
| Compensation | التعويضات | Employee profile |
| Personal | البيانات الشخصية | Employee profile |

---

## 4. Shell / common chrome (preferred when localizing)

| English (EN) | Preferred Arabic (AR) | Notes |
|--------------|----------------------|-------|
| Search | بحث | TopNavbar |
| Alerts | تنبيهات | |
| Notifications | الإشعارات | |
| Settings | الإعدادات | |
| Raise a ticket | رفع تذكرة | |
| Sign out | تسجيل الخروج | |
| Cancel | إلغاء | ConfirmDialog |
| Confirm | تأكيد | Default ConfirmDialog |
| Close | إغلاق | ViewDetailsModal |
| View | عرض | RowActions |
| Edit | تعديل | RowActions / EntityModal |
| Create | إنشاء | EntityModal |
| Delete | حذف | EntityModal |
| Save changes | حفظ التغييرات | EntityModal |
| Save | حفظ | Forms |
| Add employee | إضافة موظف | Employees CTA |
| New employee | موظف جديد | |
| Add company | إضافة شركة | |
| New document | مستند جديد | |
| Need help | تحتاج مساعدة؟ | Sidebar |
| Ticket system | نظام التذاكر | Sidebar |
| Company | الشركة | Switcher fallback |
| Actions | إجراءات | Table column |
| Name | الاسم | |
| View details | عرض التفاصيل | ViewDetailsModal chrome |
| Loading… | جاري التحميل… | Prefer when localizing skeletons |
| No results | لا توجد نتائج | Search |

---

## 5. Settings tabs (from `SettingsClient.tsx`)

| labelEn | labelAr |
|---------|---------|
| Integrations | التكاملات |
| Access roles | أدوار الوصول |
| People access | صلاحيات الأشخاص |
| Audit log | سجل التدقيق |

Related: New access role → دور وصول جديد (`settings/roles/new`).

---

## 6. Brand & company names (do not invent)

| Name | EN | AR | Rule |
|------|----|----|------|
| Product | **ELECTI** | إلكتي (optional form in `branding.ts`) | Keep **ELECTI** as Latin product mark; إلكتي OK where `brandName("ar")` is used |
| AI | ELECTI AI Assistant | مساعد إلكتي الذكي | Do not drop ELECTI / إلكتي |
| Tenant | Master Key | **ماستر كي** | Seed only — do not invent |
| Org | Master Key Group | **مجموعة ماستر كي** | Seed only |
| Tenant | Sindabad | **سندباد** | Seed only |

Trade names in seed match company `nameAr` (ماستر كي / سندباد).

---

## 7. Consistency notes

1. Prefer terms already in `nav.ts` for sidebar and page titles so chrome stays consistent.
2. Knowledge: nav uses **مستودع المعرفة**; knowledge page header currently uses **قاعدة المعرفة** — pick one in Phase 2 (prefer nav: مستودع المعرفة).
3. Communications: nav **التواصل** vs page title **الاتصالات** — align in Phase 2 (prefer nav: التواصل).
4. Status enum values (`PENDING`, `APPROVED`, …) may stay English in APIs; display labels should use this glossary.
5. Government platform names (Qiwa, Muqeem, Mudad, GOSI, WPS) may remain Latin with Arabic gloss on first use.
6. Never translate **ELECTI**, **Master Key**, or **Sindabad** with improvised spellings outside seed / branding.

---

## Related

- `docs/localization/ARABIC_STRING_INVENTORY.md` — route coverage and string samples  
- `docs/BRANDING.md` — product vs tenant branding  
- `apps/web/src/config/nav.ts` — canonical nav EN/AR pairs  
- `apps/api/prisma/seed.ts` — official company Arabic names  
