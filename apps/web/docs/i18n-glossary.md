# Arabic HR terminology glossary (ELECTI)

Use these terms consistently across UI, toasts, emails, and exports.
Numerals: Western digits (0–9) everywhere in Arabic UI (Saudi business convention).

| English | Arabic | Notes |
|---------|--------|-------|
| Employee | موظف | Plural: موظفون / موظفين (context) |
| Employees | الموظفون | |
| Department | قسم | |
| Attendance | الحضور | Not "الدوام" for attendance logs |
| Leave | إجازة | |
| Leave balances | أرصدة الإجازات | |
| Payroll | الرواتب | |
| Payslip | قسيمة راتب | |
| Overtime | العمل الإضافي | |
| Compliance | الامتثال | |
| Saudization | السعودة | |
| Expat | وافد | |
| Saudi | سعودي | |
| Onboarding | التهيئة | Prefer over "الانضمام" for process |
| Offboarding | إنهاء الخدمة / مغادرة | Use إنهاء الخدمة for HR ops |
| Decision | قرار | |
| Request | طلب | |
| Approval | موافقة | |
| Pending | معلّق | |
| Approved | معتمد | |
| Rejected | مرفوض | |
| Ticket | تذكرة | Support ticket |
| Survey | استبيان | |
| Engagement | المشاركة | |
| Recognition | التقدير | |
| Recruitment | التوظيف | |
| Candidate | مرشح | |
| Interview | مقابلة | |
| Offer | عرض وظيفي | |
| Probation | فترة التجربة | |
| Performance | الأداء | |
| Evaluation | تقييم | |
| Learning | التعلم | |
| Training | التدريب | |
| Asset / Custody | عهدة | Company asset assigned to employee |
| Violation | مخالفة | |
| Notice / Memo | إشعار / مذكرة | |
| Letter | خطاب | |
| Benefits | المزايا | |
| Policy | سياسة | |
| Organization | الهيكل التنظيمي | |
| Company | شركة | |
| Role | دور | Permission role |
| Settings | الإعدادات | |
| Reports | التقارير | |
| Analytics | التحليلات | |
| Dashboard / Home | الرئيسية | |
| Sign in | تسجيل الدخول | |
| Sign out | تسجيل الخروج | |
| Save | حفظ | |
| Cancel | إلغاء | |
| Delete | حذف | |
| Edit | تعديل | |
| Search | بحث | |
| Filter | تصفية | |
| Export | تصدير | |
| Loading… | جاري التحميل… | |
| No data | لا توجد بيانات | Prefer specific empties: "لا توجد إجازات هذا الشهر" |
| Retry | إعادة المحاولة | |
| Required | مطلوب | |
| Email | البريد الإلكتروني | Input stays `dir="ltr"` |
| Password | كلمة المرور | Input stays `dir="ltr"` |
| Phone | الجوال | Input stays `dir="ltr"` |
| IBAN | الآيبان | Input stays `dir="ltr"` |
| Employee code | رقم الموظف | Input stays `dir="ltr"` |

## Pluralization (Arabic)

Prefer ICU-style categories when adding new keys:

- `zero` / `one` / `two` / `few` / `many` / `other`

Until full ICU is wired, use explicit phrasing for counts (e.g. `{count} موظف` / `{count} موظفين`) rather than appending English plurals.
