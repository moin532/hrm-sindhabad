export type SelfServicePayload = {
  employee: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
    firstNameAr?: string | null;
    lastNameAr?: string | null;
    hireDate?: string | null;
    createdAt?: string | null;
    jobTitleEn?: string | null;
    email?: string | null;
    personalEmail?: string | null;
    phone?: string | null;
    phoneSecondary?: string | null;
    whatsapp?: string | null;
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    region?: string | null;
    postalCode?: string | null;
    department?: { nameEn: string; nameAr?: string | null; code: string } | null;
    branch?: { nameEn: string; nameAr?: string | null; code: string } | null;
  } | null;
  leaveBalances: Array<{
    id: string;
    year: number;
    entitled: number;
    used: number;
    pending: number;
    carriedForward?: number;
    leaveTypeId?: string;
    leaveType: { nameEn: string; nameAr?: string | null; code: string };
  }>;
  leaveRequests: Array<{
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    days: number;
    reason?: string | null;
    leaveType: { nameEn: string; nameAr?: string | null };
  }>;
  payslips: Array<{
    id: string;
    issuedAt: string;
    payload?: Record<string, unknown> | null;
  }>;
  attendance: Array<{
    id: string;
    workDate: string;
    status: string;
    checkInAt?: string | null;
    checkOutAt?: string | null;
    lateMinutes?: number;
  }>;
  punches?: Array<{
    id: string;
    eventType: string;
    originalPunchedAt: string;
    sourceSystem: string;
    deviceId?: string | null;
  }>;
  shiftAssignments?: Array<{
    id: string;
    effectiveFrom: string;
    effectiveTo?: string | null;
    shift: {
      id: string;
      name: string;
      startTime: string;
      endTime: string;
      breakMinutes: number;
    };
  }>;
  assets?: Array<{
    id: string;
    assignedAt: string;
    returnedAt?: string | null;
    asset: { id: string; name: string; code?: string | null; category?: string | null };
  }>;
  cases?: Array<{
    id: string;
    caseType: string;
    title: string;
    severity: string;
    status: string;
    notes?: string | null;
    createdAt: string;
  }>;
  serviceRequests?: Array<{
    id: string;
    requestNumber: string;
    status: string;
    fulfillmentStatus: string;
    serviceCode: string;
    createdAt: string;
    definition: { code: string; nameEn: string; nameAr: string };
  }>;
  attendanceSummary?: {
    today: {
      date: string;
      status: string;
      checkInAt?: string | null;
      checkOutAt?: string | null;
      present: number;
      absent: number;
    };
    month: {
      present: number;
      absent: number;
      leave: number;
      other: number;
      label: string;
    };
    year: {
      present: number;
      absent: number;
      leave: number;
      other: number;
      label: string;
    };
  };
  goals?: Array<{
    id: string;
    title: string;
    cycle: string;
    progress: number;
    status: string;
  }>;
};

export function formatExact(iso?: string | null, locale = "en") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale === "ar" ? "ar-SA" : "en-SA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}
