/** Default Malachite-aligned HR service catalog (company-scoped upserts). */

export type CatalogSeedCategory = {
  code: string;
  nameEn: string;
  nameAr: string;
  sortOrder: number;
};

export type CatalogSeedService = {
  category: string;
  code: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  workflowCode: string;
  sla: number;
  fulfillment:
    | 'PENDING'
    | 'AWAITING_BOOKING'
    | 'AWAITING_SIGNATURE'
    | 'AWAITING_DISBURSEMENT';
  formSchema: {
    fields: Array<{
      key: string;
      type: string;
      required?: boolean;
      options?: string[];
      optionsSource?: string;
    }>;
  };
  rules: Record<string, unknown>;
  /** Soft-retire duplicate/legacy types (hidden from catalog). */
  retired?: boolean;
};

export const DEFAULT_SERVICE_CATEGORIES: CatalogSeedCategory[] = [
  {
    code: 'TRAVEL',
    nameEn: 'Travel & Flight Tickets',
    nameAr: 'السفر وتذاكر الطيران',
    sortOrder: 1,
  },
  {
    code: 'LETTERS',
    nameEn: 'Certificates & Letters',
    nameAr: 'الشهادات والخطابات',
    sortOrder: 2,
  },
  {
    code: 'ATTENDANCE_PERM',
    nameEn: 'Attendance & Permissions',
    nameAr: 'الحضور والاستئذانات',
    sortOrder: 3,
  },
  {
    code: 'LEAVE',
    nameEn: 'Leave Requests',
    nameAr: 'طلبات الإجازات',
    sortOrder: 4,
  },
  {
    code: 'FINANCE',
    nameEn: 'Advances & Payments',
    nameAr: 'السلف والمدفوعات',
    sortOrder: 5,
  },
  {
    code: 'HR_OPS',
    nameEn: 'HR Operations',
    nameAr: 'عمليات الموارد البشرية',
    sortOrder: 6,
  },
  {
    code: 'SEPARATION',
    nameEn: 'Resignation & Clearance',
    nameAr: 'الاستقالة وإخلاء الطرف',
    sortOrder: 7,
  },
];

export const DEFAULT_SERVICE_DEFINITIONS: CatalogSeedService[] = [
  {
    category: 'TRAVEL',
    code: 'FLIGHT_TICKET',
    nameEn: 'Flight Ticket Request',
    nameAr: 'طلب تذكرة سفر',
    descriptionEn: 'Annual contractual or business flight ticket request.',
    descriptionAr: 'طلب تذكرة سفر تعاقدية أو لأغراض العمل.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 96,
    fulfillment: 'AWAITING_BOOKING',
    formSchema: {
      fields: [
        { key: 'travelPurpose', type: 'select', required: true },
        { key: 'benefitCategory', type: 'select', required: true },
        { key: 'originCity', type: 'text', required: true },
        { key: 'destinationCity', type: 'text', required: true },
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: false },
        { key: 'tripType', type: 'select', required: true },
        { key: 'travelClass', type: 'select', required: false },
        { key: 'estimatedBudget', type: 'number', required: false },
      ],
    },
    rules: { requireActiveEmployment: true, entitlementFrequencyMonths: 12 },
  },
  {
    category: 'TRAVEL',
    code: 'BUSINESS_TRIP',
    nameEn: 'Business Trip Request',
    nameAr: 'طلب رحلة عمل',
    descriptionEn: 'Business travel request including dates, destination, and purpose.',
    descriptionAr: 'طلب رحلة عمل يشمل التواريخ والوجهة والغرض.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 72,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'destinationCity', type: 'text', required: true },
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'travelPurpose', type: 'textarea', required: true },
        { key: 'estimatedBudget', type: 'number', required: false },
      ],
    },
    rules: { requireActiveEmployment: true },
  },
  {
    category: 'TRAVEL',
    code: 'HOTEL_BOOKING',
    nameEn: 'Hotel Booking Request',
    nameAr: 'طلب حجز فندق',
    descriptionEn: 'Request hotel accommodation for business travel.',
    descriptionAr: 'طلب حجز فندق لرحلة عمل.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'AWAITING_BOOKING',
    formSchema: {
      fields: [
        { key: 'destinationCity', type: 'text', required: true },
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true },
  },
  {
    category: 'LETTERS',
    code: 'SALARY_CERTIFICATE',
    nameEn: 'Salary Certificate Request',
    nameAr: 'طلب شهادة تعريف بالراتب',
    descriptionEn: 'Request a salary certificate via Document Studio.',
    descriptionAr: 'طلب شهادة تعريف بالراتب عبر محرر المستندات.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'AWAITING_SIGNATURE',
    formSchema: {
      fields: [
        { key: 'letterType', type: 'select', required: true },
        { key: 'language', type: 'select', required: true },
        { key: 'recipient', type: 'text', required: true },
        { key: 'purpose', type: 'textarea', required: true },
        { key: 'salaryDisclosure', type: 'select', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, usesDocumentStudio: true },
  },
  {
    category: 'LETTERS',
    code: 'EMPLOYMENT_LETTER',
    nameEn: 'Employment Letter',
    nameAr: 'خطاب تعريف بالوظيفة',
    descriptionEn: 'Employment confirmation letter for banks or external parties.',
    descriptionAr: 'خطاب تعريف بالوظيفة للبنوك أو الجهات الخارجية.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'AWAITING_SIGNATURE',
    formSchema: {
      fields: [
        { key: 'language', type: 'select', required: true },
        { key: 'recipient', type: 'text', required: true },
        { key: 'purpose', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, usesDocumentStudio: true },
  },
  {
    category: 'LETTERS',
    code: 'EXPERIENCE_LETTER',
    nameEn: 'Experience Letter',
    nameAr: 'شهادة خبرة',
    descriptionEn: 'Experience / service certificate for current or departing employees.',
    descriptionAr: 'شهادة خبرة للموظفين الحاليين أو المغادرين.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 72,
    fulfillment: 'AWAITING_SIGNATURE',
    formSchema: {
      fields: [
        { key: 'language', type: 'select', required: true },
        { key: 'recipient', type: 'text', required: false },
        { key: 'purpose', type: 'textarea', required: true },
      ],
    },
    rules: { usesDocumentStudio: true },
  },
  {
    category: 'LETTERS',
    code: 'TO_WHOM_CONCERN',
    nameEn: 'To Whom It May Concern Letter',
    nameAr: 'خطاب إلى من يهمه الأمر',
    descriptionEn: 'General HR letter addressed to whom it may concern.',
    descriptionAr: 'خطاب عام من الموارد البشرية إلى من يهمه الأمر.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'AWAITING_SIGNATURE',
    formSchema: {
      fields: [
        { key: 'language', type: 'select', required: true },
        { key: 'purpose', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, usesDocumentStudio: true },
  },
  {
    category: 'ATTENDANCE_PERM',
    code: 'PERMISSION_SHORT_ABSENCE',
    nameEn: 'Permission / Short Absence',
    nameAr: 'طلب استئذان',
    descriptionEn: 'Late arrival, early departure, or short personal absence.',
    descriptionAr: 'تأخر صباحي أو انصراف مبكر أو غياب قصير.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 24,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        {
          key: 'permissionType',
          type: 'select',
          required: true,
          options: ['LATE_ARRIVAL', 'EARLY_DEPARTURE', 'SHORT_ABSENCE'],
        },
        { key: 'requestDate', type: 'date', required: true },
        { key: 'startTime', type: 'time', required: true },
        { key: 'endTime', type: 'time', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: {
      requireActiveEmployment: true,
      maxHoursPerRequest: 4,
      monthlyAllowanceHours: 8,
      linksToAttendance: true,
    },
  },
  {
    category: 'ATTENDANCE_PERM',
    code: 'OVERTIME_REQUEST',
    nameEn: 'Overtime Request',
    nameAr: 'طلب عمل إضافي',
    descriptionEn: 'Request approval for overtime hours.',
    descriptionAr: 'طلب اعتماد ساعات عمل إضافية.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'requestDate', type: 'date', required: true },
        { key: 'startTime', type: 'time', required: true },
        { key: 'endTime', type: 'time', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, linksToAttendance: true },
  },
  {
    category: 'ATTENDANCE_PERM',
    code: 'ATTENDANCE_CORRECTION',
    nameEn: 'Attendance Correction Request',
    nameAr: 'طلب تصحيح سجل الحضور والانصراف',
    descriptionEn: 'Request correction of a missing or incorrect punch.',
    descriptionAr: 'طلب تصحيح بصمة حضور أو انصراف ناقصة أو خاطئة.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'requestDate', type: 'date', required: true },
        { key: 'permissionType', type: 'select', required: true },
        { key: 'startTime', type: 'time', required: false },
        { key: 'endTime', type: 'time', required: false },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, linksToAttendance: true },
  },
  {
    category: 'ATTENDANCE_PERM',
    code: 'REMOTE_WORK',
    nameEn: 'Remote Work Request',
    nameAr: 'طلب العمل عن بُعد',
    descriptionEn: 'Request to work remotely for a specific date or period.',
    descriptionAr: 'طلب العمل عن بُعد لتاريخ أو فترة محددة.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 24,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: false },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true },
  },
  {
    category: 'LEAVE',
    code: 'LEAVE_REQUEST',
    nameEn: 'Leave Request',
    nameAr: 'طلب إجازة',
    descriptionEn:
      'Submit a leave request (Annual, Sick, Administrative, Unpaid, Eid Al-Fitr, or Eid Al-Adha).',
    descriptionAr:
      'تقديم طلب إجازة (سنوية، مرضية، إدارية، بدون راتب، عيد الفطر، أو عيد الأضحى).',
    workflowCode: 'LEAVE_APPROVAL',
    sla: 48,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        {
          key: 'leaveType',
          type: 'select',
          required: true,
          optionsSource: 'leaveTypes',
          options: [
            'ANNUAL',
            'SICK',
            'ADMINISTRATIVE',
            'UNPAID',
            'EID_FITR',
            'EID_ADHA',
          ],
        },
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: false },
      ],
    },
    rules: { requireActiveEmployment: true, linksToLeaveModule: true },
  },
  {
    category: 'LEAVE',
    code: 'ANNUAL_LEAVE',
    nameEn: 'Annual Leave Request',
    nameAr: 'طلب إجازة سنوية',
    descriptionEn: 'Request annual leave (tracked with leave balances).',
    descriptionAr: 'طلب إجازة سنوية (مرتبط بأرصدة الإجازات).',
    workflowCode: 'LEAVE_APPROVAL',
    sla: 48,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: false },
      ],
    },
    rules: { requireActiveEmployment: true, linksToLeaveModule: true },
    retired: true,
  },
  {
    category: 'LEAVE',
    code: 'SICK_LEAVE',
    nameEn: 'Sick Leave Request',
    nameAr: 'طلب إجازة مرضية',
    descriptionEn: 'Request sick leave with optional medical note.',
    descriptionAr: 'طلب إجازة مرضية مع إمكانية إرفاق تقرير طبي.',
    workflowCode: 'LEAVE_APPROVAL',
    sla: 24,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, linksToLeaveModule: true },
    retired: true,
  },
  {
    category: 'LEAVE',
    code: 'EMERGENCY_LEAVE',
    nameEn: 'Emergency Leave Request',
    nameAr: 'طلب إجازة اضطرارية',
    descriptionEn: 'Short-notice emergency leave request.',
    descriptionAr: 'طلب إجازة اضطرارية عاجلة.',
    workflowCode: 'LEAVE_APPROVAL',
    sla: 24,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, linksToLeaveModule: true },
    retired: true,
  },
  {
    category: 'LEAVE',
    code: 'UNPAID_LEAVE',
    nameEn: 'Unpaid Leave Request',
    nameAr: 'طلب إجازة بدون راتب',
    descriptionEn: 'Request unpaid leave subject to policy and approval.',
    descriptionAr: 'طلب إجازة بدون راتب وفق السياسة والاعتماد.',
    workflowCode: 'LEAVE_APPROVAL',
    sla: 72,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'returnDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, linksToLeaveModule: true },
    retired: true,
  },
  {
    category: 'FINANCE',
    code: 'SALARY_ADVANCE',
    nameEn: 'Advance Request',
    nameAr: 'طلب سلفة',
    descriptionEn:
      'Single advance request (salary advance / receivable) with repayment schedule. No automatic disbursement.',
    descriptionAr:
      'طلب سلفة واحد (سلفة راتب / ذمم) مع جدول سداد. بدون صرف تلقائي.',
    workflowCode: 'FINANCE_APPROVAL',
    sla: 72,
    fulfillment: 'AWAITING_DISBURSEMENT',
    formSchema: {
      fields: [
        { key: 'amount', type: 'number', required: true },
        {
          key: 'currency',
          type: 'select',
          required: true,
          options: ['SAR', 'USD', 'EUR'],
        },
        { key: 'reason', type: 'textarea', required: true },
        { key: 'installments', type: 'number', required: true },
      ],
    },
    rules: {
      requireActiveEmployment: true,
      maxPercentOfBasic: 50,
      maxActiveAdvances: 1,
      noAutoDisbursement: true,
    },
  },
  {
    category: 'FINANCE',
    code: 'PAYMENT_REIMBURSEMENT',
    nameEn: 'Payment Request',
    nameAr: 'طلب صرف / دفع',
    descriptionEn: 'Employee reimbursement or business expense payment request.',
    descriptionAr: 'طلب استرداد مصروف أو صرف متعلق بالعمل.',
    workflowCode: 'FINANCE_APPROVAL',
    sla: 72,
    fulfillment: 'AWAITING_DISBURSEMENT',
    formSchema: {
      fields: [
        { key: 'paymentCategory', type: 'select', required: true },
        { key: 'expenseDate', type: 'date', required: true },
        { key: 'amount', type: 'number', required: true },
        { key: 'currency', type: 'select', required: true },
        { key: 'description', type: 'textarea', required: true },
        { key: 'invoiceNumber', type: 'text', required: false },
      ],
    },
    rules: {
      requireActiveEmployment: true,
      requireAttachment: true,
      segregationOfDuties: true,
      noSelfApproveExecute: true,
    },
  },
  {
    category: 'FINANCE',
    code: 'LOAN_REQUEST',
    nameEn: 'Employee Loan / Receivable',
    nameAr: 'طلب سلفة / ذمم مدينة',
    descriptionEn: 'Longer-term employee loan or receivable (manual disbursement).',
    descriptionAr: 'سلفة طويلة الأجل أو ذمم مدينة (صرف يدوي).',
    workflowCode: 'FINANCE_APPROVAL',
    sla: 96,
    fulfillment: 'AWAITING_DISBURSEMENT',
    formSchema: {
      fields: [
        { key: 'amount', type: 'number', required: true },
        { key: 'currency', type: 'select', required: true },
        { key: 'installments', type: 'number', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, noAutoDisbursement: true },
    retired: true,
  },
  {
    category: 'HR_OPS',
    code: 'NOTICE_REQUEST',
    nameEn: 'Notice / Warning Request',
    nameAr: 'طلب إشعار / إنذار',
    descriptionEn:
      'HR/manager-only: issue a formal notice or warning to an employee (not a self-service request).',
    descriptionAr:
      'للموارد البشرية والمدير فقط: إصدار إشعار أو إنذار رسمي للموظف (ليس طلب خدمة ذاتية).',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        {
          key: 'noticeType',
          type: 'select',
          required: true,
          options: ['NOTICE', 'WARNING'],
        },
        { key: 'subject', type: 'text', required: true },
        { key: 'incidentDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, hrOnly: true },
  },
  {
    category: 'HR_OPS',
    code: 'MEMO_REQUEST',
    nameEn: 'Memo Request',
    nameAr: 'طلب مذكرة داخلية',
    descriptionEn: 'Internal HR memo request.',
    descriptionAr: 'طلب مذكرة داخلية من الموارد البشرية.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 48,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'purpose', type: 'textarea', required: true },
        { key: 'recipient', type: 'text', required: false },
      ],
    },
    rules: { requireActiveEmployment: true, hrOnly: true },
  },
  {
    category: 'HR_OPS',
    code: 'ASSET_CUSTODY',
    nameEn: 'Asset / Custody Request',
    nameAr: 'طلب عهدة / أصل',
    descriptionEn: 'Request assignment or return of company custody assets.',
    descriptionAr: 'طلب تسليم أو إرجاع عهدة من أصول الشركة.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 72,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        {
          key: 'assetId',
          type: 'select',
          required: true,
          optionsSource: 'assets',
        },
        {
          key: 'custodyAction',
          type: 'select',
          required: true,
          options: ['ASSIGN', 'RETURN', 'TRANSFER'],
        },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true },
  },
  {
    category: 'HR_OPS',
    code: 'VISA_REQUEST',
    nameEn: 'Visa Request',
    nameAr: 'طلب تأشيرة',
    descriptionEn:
      'Exit / re-entry visa request (Single or Multiple) with purpose, days, and optional attachment/image.',
    descriptionAr:
      'طلب تأشيرة خروج وعودة (مفردة أو متعددة) مع الغرض وعدد الأيام ومرفق/صورة اختياريين.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 120,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        {
          key: 'visaType',
          type: 'radio',
          required: true,
          options: ['SINGLE', 'MULTIPLE'],
        },
        { key: 'days', type: 'number', required: true },
        { key: 'purpose', type: 'textarea', required: true },
        {
          key: 'attachment',
          type: 'file',
          required: false,
          options: ['maxKb:4000'],
        },
        {
          key: 'image',
          type: 'image',
          required: false,
          options: ['maxKb:4000'],
        },
      ],
    },
    rules: {
      requireActiveEmployment: true,
      banner: 'Exit Entry Visa',
      bannerAr: 'تأشيرة خروج وعودة',
    },
  },
  {
    category: 'HR_OPS',
    code: 'GENERAL_REQUEST',
    nameEn: 'General Requests',
    nameAr: 'طلبات عامة',
    descriptionEn: 'Catch-all HR request when no specific service type applies.',
    descriptionAr: 'طلب موارد بشرية عام عندما لا ينطبق نوع خدمة محدد.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 72,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'subject', type: 'text', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true },
  },
  {
    category: 'HR_OPS',
    code: 'BANK_ACCOUNT_UPDATE',
    nameEn: 'Bank Account Update Request',
    nameAr: 'طلب تحديث الحساب البنكي',
    descriptionEn: 'Request update of salary bank account details on file.',
    descriptionAr: 'طلب تحديث بيانات الحساب البنكي للراتب.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 72,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'bankName', type: 'text', required: true },
        { key: 'iban', type: 'text', required: true },
        { key: 'accountHolderName', type: 'text', required: true },
        { key: 'reason', type: 'textarea', required: false },
      ],
    },
    rules: { requireActiveEmployment: true },
  },
  {
    category: 'SEPARATION',
    code: 'RESIGNATION_REQUEST',
    nameEn: 'Resignation Request',
    nameAr: 'طلب استقالة',
    descriptionEn: 'Submit a resignation request to start offboarding.',
    descriptionAr: 'تقديم طلب استقالة لبدء إجراءات إنهاء الخدمة.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 120,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'reason', type: 'textarea', required: true },
      ],
    },
    rules: { requireActiveEmployment: true, linksToOffboarding: true },
  },
  {
    category: 'SEPARATION',
    code: 'EXIT_CLEARANCE',
    nameEn: 'Clearance Request',
    nameAr: 'طلب إخلاء طرف',
    descriptionEn: 'Request exit clearance checklist and handover tracking.',
    descriptionAr: 'طلب إخلاء طرف وتتبع تسليم العهد والمهام.',
    workflowCode: 'SERVICE_APPROVAL',
    sla: 96,
    fulfillment: 'PENDING',
    formSchema: {
      fields: [
        { key: 'departureDate', type: 'date', required: true },
        { key: 'description', type: 'textarea', required: false },
      ],
    },
    rules: { linksToOffboarding: true },
  },
];
