/** Built-in labels for service-request form fields and option codes. */

export const FIELD_LABELS: Record<string, { en: string; ar: string }> = {
  travelPurpose: { en: "Travel purpose", ar: "غرض السفر" },
  benefitCategory: { en: "Benefit category", ar: "فئة الاستحقاق" },
  originCity: { en: "Origin city", ar: "مدينة المغادرة" },
  destinationCity: { en: "Destination city", ar: "مدينة الوصول" },
  departureDate: { en: "Start / departure date", ar: "تاريخ البداية / المغادرة" },
  returnDate: { en: "End / return date", ar: "تاريخ النهاية / العودة" },
  tripType: { en: "Trip type", ar: "نوع الرحلة" },
  travelClass: { en: "Travel class", ar: "درجة السفر" },
  estimatedBudget: { en: "Estimated budget (SAR)", ar: "الميزانية التقديرية (ر.س)" },
  letterType: { en: "Letter type", ar: "نوع الخطاب" },
  language: { en: "Language", ar: "اللغة" },
  recipient: { en: "Recipient", ar: "الجهة المستلمة" },
  purpose: { en: "Purpose", ar: "الغرض" },
  salaryDisclosure: { en: "Salary disclosure", ar: "إفصاح الراتب" },
  permissionType: { en: "Permission type", ar: "نوع الاستئذان" },
  requestDate: { en: "Requested date", ar: "تاريخ الطلب" },
  startTime: { en: "Start time", ar: "وقت البداية" },
  endTime: { en: "End time", ar: "وقت النهاية" },
  reason: { en: "Reason", ar: "السبب" },
  amount: { en: "Amount", ar: "المبلغ" },
  currency: { en: "Currency", ar: "العملة" },
  installments: { en: "Installments", ar: "عدد الأقساط" },
  paymentCategory: { en: "Payment category", ar: "فئة الصرف" },
  expenseDate: { en: "Expense date", ar: "تاريخ المصروف" },
  description: { en: "Description", ar: "الوصف" },
  invoiceNumber: { en: "Invoice number", ar: "رقم الفاتورة" },
  leaveType: { en: "Leave type", ar: "نوع الإجازة" },
  assetId: { en: "Asset", ar: "الأصل / العهدة" },
  custodyAction: { en: "Custody action", ar: "إجراء العهدة" },
  visaType: { en: "Visa Type", ar: "نوع التأشيرة" },
  days: { en: "Days", ar: "عدد الأيام" },
  attachment: { en: "Attachment (Optional)", ar: "مرفق (اختياري)" },
  image: { en: "Image (Optional)", ar: "صورة (اختياري)" },
  destinationCountry: { en: "Destination country", ar: "بلد الوجهة" },
  travelDate: { en: "Travel date", ar: "تاريخ السفر" },
  subject: { en: "Subject", ar: "الموضوع" },
  noticeType: { en: "Notice / warning type", ar: "نوع الإشعار / الإنذار" },
  incidentDate: { en: "Incident / effective date", ar: "تاريخ الواقعة / السريان" },
  bankName: { en: "Bank name", ar: "اسم البنك" },
  iban: { en: "IBAN", ar: "الآيبان" },
  accountHolderName: { en: "Account holder name", ar: "اسم صاحب الحساب" },
};

export const OPTION_LABELS: Record<string, { en: string; ar: string }> = {
  ANNUAL: { en: "Annual Leave", ar: "إجازة سنوية" },
  SICK: { en: "Sick Leave", ar: "إجازة مرضية" },
  ADMINISTRATIVE: { en: "Administrative Leave", ar: "إجازة إدارية" },
  UNPAID: { en: "Unpaid Leave", ar: "إجازة بدون راتب" },
  EID_FITR: { en: "Eid Al-Fitr", ar: "عيد الفطر" },
  EID_ADHA: { en: "Eid Al-Adha", ar: "عيد الأضحى" },
  ASSIGN: { en: "Assign", ar: "تسليم" },
  RETURN: { en: "Return", ar: "إرجاع" },
  TRANSFER: { en: "Transfer", ar: "نقل" },
  SINGLE: { en: "Single", ar: "مفردة" },
  MULTIPLE: { en: "Multiple", ar: "متعددة" },
  EXIT_REENTRY: { en: "Exit / Re-entry", ar: "خروج وعودة" },
  VISIT: { en: "Visit", ar: "زيارة" },
  WORK: { en: "Work", ar: "عمل" },
  FAMILY: { en: "Family", ar: "عائلية" },
  OTHER: { en: "Other", ar: "أخرى" },
  NOTICE: { en: "Notice", ar: "إشعار" },
  WARNING: { en: "Warning", ar: "إنذار" },
  LATE_ARRIVAL: { en: "Late arrival", ar: "تأخر صباحي" },
  EARLY_DEPARTURE: { en: "Early departure", ar: "انصراف مبكر" },
  SHORT_ABSENCE: { en: "Short absence", ar: "غياب قصير" },
  SAR: { en: "SAR", ar: "ر.س" },
  USD: { en: "USD", ar: "دولار" },
  EUR: { en: "EUR", ar: "يورو" },
};

type LabelledField = { key: string; labelEn?: string; labelAr?: string };

/** Label for a form field: admin override (Settings → Request forms) → built-in label → key. */
export function serviceFieldLabel(field: LabelledField, ar: boolean): string {
  const override = ar ? field.labelAr : field.labelEn;
  if (override?.trim()) return override.trim();
  if (ar && field.labelEn?.trim() && !FIELD_LABELS[field.key]) return field.labelEn.trim();
  const hit = FIELD_LABELS[field.key];
  if (!hit) return field.labelEn?.trim() || field.key;
  return ar ? hit.ar : hit.en;
}

export function serviceOptionLabel(value: string, ar: boolean): string {
  const hit = OPTION_LABELS[value];
  if (!hit) return value;
  return ar ? hit.ar : hit.en;
}
