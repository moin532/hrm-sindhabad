export const DECISION_TYPES = [
  'TERMINATE',
  'SUSPEND_SALARY',
  'CHANGE_SALARY',
  'PROMOTION',
  'ABSENT_LATE_DEDUCTION',
  'TRANSFER',
] as const;

export type DecisionType = (typeof DECISION_TYPES)[number];

export const DECISION_META: Record<
  DecisionType,
  { titleEn: string; titleAr: string; descriptionEn: string }
> = {
  TERMINATE: {
    titleEn: 'Terminate Employee',
    titleAr: 'إنهاء خدمة موظف',
    descriptionEn: 'End employment with effective date and reason.',
  },
  SUSPEND_SALARY: {
    titleEn: 'Suspend employee salary',
    titleAr: 'إيقاف راتب موظف',
    descriptionEn: 'Temporarily suspend salary payments.',
  },
  CHANGE_SALARY: {
    titleEn: 'Change Salary',
    titleAr: 'تغيير الراتب',
    descriptionEn: 'Adjust basic / allowances with effective date.',
  },
  PROMOTION: {
    titleEn: 'Promotion Decision',
    titleAr: 'قرار ترقية',
    descriptionEn: 'Promote with new title, grade, and compensation.',
  },
  ABSENT_LATE_DEDUCTION: {
    titleEn: 'Absent / Late Deduction Decision',
    titleAr: 'قرار خصم غياب / تأخير',
    descriptionEn: 'Attendance penalty with late duration and justifications.',
  },
  TRANSFER: {
    titleEn: 'Transfer Employee decision',
    titleAr: 'قرار نقل موظف',
    descriptionEn: 'Transfer department, branch, manager, or position.',
  },
};

export const WORKFLOW_STEPS: Array<{
  stepKey: string;
  labelEn: string;
  labelAr: string;
}> = [
  { stepKey: 'ASSIGN', labelEn: 'Assign Request', labelAr: 'تعيين الطلب' },
  {
    stepKey: 'WAITING_EMPLOYEE',
    labelEn: 'Waiting Employee',
    labelAr: 'بانتظار الموظف',
  },
  {
    stepKey: 'WAITING_MANAGER',
    labelEn: 'Waiting Manager',
    labelAr: 'بانتظار المدير',
  },
  { stepKey: 'WAITING_HR', labelEn: 'Waiting HR', labelAr: 'بانتظار الموارد البشرية' },
];
