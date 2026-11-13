/** Pure metric helpers for Wave 14 — no fabricated data */

export function safeRate(numerator: number, denominator: number, digits = 1): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  const f = 10 ** digits;
  return Math.round((numerator / denominator) * 100 * f) / f;
}

export function attritionRate(exits: number, avgHeadcount: number): number | null {
  return safeRate(exits, avgHeadcount);
}

export function growthRate(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function average(nums: number[]): number | null {
  const vals = nums.filter((n) => Number.isFinite(n));
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
}

/** Simple linear least-squares forecast — returns projected next values */
export function linearForecast(
  history: number[],
  horizon = 3,
): {
  method: 'LINEAR_LEAST_SQUARES';
  historyPoints: number;
  horizon: number;
  projected: number[];
  slope: number | null;
  confidence: 'LOW' | 'MEDIUM';
  note: string;
} {
  const y = history.filter((n) => Number.isFinite(n));
  if (y.length < 2) {
    return {
      method: 'LINEAR_LEAST_SQUARES',
      historyPoints: y.length,
      horizon,
      projected: [],
      slope: null,
      confidence: 'LOW',
      note: 'Insufficient history for forecast (need ≥ 2 points).',
    };
  }
  const n = y.length;
  const xs = y.map((_, i) => i);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((a, x, i) => a + x * y[i], 0);
  const sumXX = xs.reduce((a, x) => a + x * x, 0);
  const denom = n * sumXX - sumX * sumX;
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const projected = Array.from({ length: horizon }, (_, i) => {
    const x = n + i;
    return Math.max(0, Math.round((intercept + slope * x) * 10) / 10);
  });
  return {
    method: 'LINEAR_LEAST_SQUARES',
    historyPoints: n,
    horizon,
    projected,
    slope: Math.round(slope * 1000) / 1000,
    confidence: n >= 6 ? 'MEDIUM' : 'LOW',
    note: 'Forecast is a linear extrapolation of historical series — not a guarantee.',
  };
}

export function monthKeys(count = 12, from = new Date()) {
  const keys: Array<{ key: string; start: Date; end: Date }> = [];
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - i, 1));
    const start = d;
    const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    keys.push({ key, start, end });
  }
  return keys;
}

export function inMonth(d: Date, start: Date, end: Date) {
  return d >= start && d < end;
}

/** Attendance day statuses treated as “present for work” */
export const ATTENDANCE_PRESENT_STATUSES = new Set([
  'PRESENT',
  'LATE',
  'REMOTE',
  'HALF_DAY',
  'WFH',
]);

export const ATTENDANCE_ABSENT_STATUSES = new Set([
  'ABSENT',
  'NO_SHOW',
]);

export const ATTENDANCE_LEAVE_STATUSES = new Set([
  'LEAVE',
  'ON_LEAVE',
  'ANNUAL_LEAVE',
  'SICK_LEAVE',
]);

export function classifyAttendanceStatus(status: string): {
  present: boolean;
  absent: boolean;
  leave: boolean;
  late: boolean;
  remote: boolean;
} {
  const s = String(status || '').toUpperCase();
  return {
    present: ATTENDANCE_PRESENT_STATUSES.has(s),
    absent: ATTENDANCE_ABSENT_STATUSES.has(s),
    leave: ATTENDANCE_LEAVE_STATUSES.has(s) || s.includes('LEAVE'),
    late: s === 'LATE',
    remote: s === 'REMOTE' || s === 'WFH',
  };
}

export type DatasetField = {
  key: string;
  label: string;
  /** Permission required beyond analytics.read */
  requires?: string;
  sensitive?: boolean;
};

export const DATASET_FIELDS: Record<string, DatasetField[]> = {
  EXECUTIVE: [
    { key: 'headcount', label: 'Headcount' },
    { key: 'activeEmployees', label: 'Active employees' },
    { key: 'hires', label: 'New hires' },
    { key: 'exits', label: 'Exits' },
    { key: 'attritionRate', label: 'Attrition %' },
    { key: 'attendanceRate', label: 'Attendance %' },
    { key: 'absenteeismRate', label: 'Absence %' },
    { key: 'leaveApprovedInPeriod', label: 'Leave approved' },
  ],
  WORKFORCE: [
    { key: 'presentDays', label: 'Present days' },
    { key: 'absentDays', label: 'Absent days' },
    { key: 'leaveDays', label: 'Leave days' },
    { key: 'lateDays', label: 'Late arrivals' },
    { key: 'remoteDays', label: 'Remote / WFH days' },
    { key: 'loggedDays', label: 'Logged attendance days' },
    { key: 'attendanceRate', label: 'Attendance %' },
    { key: 'absenceRate', label: 'Absence %' },
    { key: 'overtimeHours', label: 'Overtime hours' },
  ],
  PAYROLL: [
    { key: 'gross', label: 'Gross payroll', requires: 'payroll.read', sensitive: true },
    { key: 'net', label: 'Net payroll', requires: 'payroll.read', sensitive: true },
    { key: 'gosi', label: 'GOSI totals', requires: 'payroll.read', sensitive: true },
  ],
  PERFORMANCE: [
    { key: 'reviewsFinalized', label: 'Reviews finalized', requires: 'performance.read' },
    { key: 'goalCompletion', label: 'Goal completion %', requires: 'performance.read' },
  ],
  LEARNING: [
    { key: 'completionRate', label: 'Learning completion %', requires: 'training.read' },
    { key: 'certificates', label: 'Certificates', requires: 'training.read' },
  ],
  ENGAGEMENT: [
    { key: 'surveyResponses', label: 'Survey responses', requires: 'engagement.read' },
    { key: 'recognitions', label: 'Recognitions', requires: 'engagement.read' },
  ],
  RECRUITMENT: [
    { key: 'applicants', label: 'Applicants', requires: 'recruitment.read' },
    { key: 'offers', label: 'Offers', requires: 'recruitment.read' },
    { key: 'hires', label: 'Hires', requires: 'recruitment.read' },
  ],
};

export const CHART_TYPES = [
  'LINE',
  'BAR',
  'STACKED_BAR',
  'AREA',
  'PIE',
  'DONUT',
  'TABLE',
  'KPI',
  'TREND',
] as const;

export function filterAllowedFields(
  dataset: string,
  requested: string[],
  permissions: string[],
): { allowed: string[]; denied: string[] } {
  const catalog = DATASET_FIELDS[dataset] ?? [];
  const allowed: string[] = [];
  const denied: string[] = [];
  for (const key of requested) {
    const field = catalog.find((f) => f.key === key);
    if (!field) {
      denied.push(key);
      continue;
    }
    if (field.requires && !permissions.includes(field.requires)) {
      denied.push(key);
      continue;
    }
    allowed.push(key);
  }
  return { allowed, denied };
}
