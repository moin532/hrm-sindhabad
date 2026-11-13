import { Prisma } from '../../generated/prisma';

export function d(n: number | Prisma.Decimal | null | undefined): Prisma.Decimal {
  return new Prisma.Decimal(n ?? 0);
}

export function periodBounds(year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Inclusive calendar days overlap of [hire, term] with period; null term = still employed. */
export function prorationFactor(opts: {
  year: number;
  month: number;
  hireDate?: Date | null;
  terminationDate?: Date | null;
}): { factor: number; paidDays: number; calendarDays: number } {
  const calendarDays = daysInMonth(opts.year, opts.month);
  const { start, end } = periodBounds(opts.year, opts.month);
  let from = start;
  let to = end;
  if (opts.hireDate && opts.hireDate > from) from = opts.hireDate;
  if (opts.terminationDate && opts.terminationDate < to) to = opts.terminationDate;
  if (to < from) return { factor: 0, paidDays: 0, calendarDays };
  const paidDays =
    Math.floor((Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()) -
      Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())) /
      86400000) + 1;
  const clamped = Math.min(calendarDays, Math.max(0, paidDays));
  return {
    factor: clamped / calendarDays,
    paidDays: clamped,
    calendarDays,
  };
}

export function resolveCompensation(opts: {
  periodEnd: Date;
  current: {
    basicSalary: Prisma.Decimal | number | null;
    housingAllowance: Prisma.Decimal | number | null;
    transportAllowance: Prisma.Decimal | number | null;
    otherAllowances: Prisma.Decimal | number | null;
  };
  history: Array<{
    effectiveFrom: Date;
    effectiveTo: Date | null;
    basicSalary: Prisma.Decimal | number;
    housingAllowance: Prisma.Decimal | number | null;
    transportAllowance: Prisma.Decimal | number | null;
    otherAllowances: Prisma.Decimal | number | null;
  }>;
}) {
  const applicable = opts.history
    .filter(
      (h) =>
        h.effectiveFrom <= opts.periodEnd &&
        (!h.effectiveTo || h.effectiveTo >= opts.periodEnd),
    )
    .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());
  const row = applicable[0];
  if (!row) {
    return {
      basic: d(opts.current.basicSalary),
      housing: d(opts.current.housingAllowance),
      transport: d(opts.current.transportAllowance),
      other: d(opts.current.otherAllowances),
      source: 'EMPLOYEE_CURRENT' as const,
    };
  }
  return {
    basic: d(row.basicSalary),
    housing: d(row.housingAllowance),
    transport: d(row.transportAllowance),
    other: d(row.otherAllowances),
    source: 'COMPENSATION_HISTORY' as const,
  };
}

export function gosiBase(opts: {
  contributableBase: string;
  basic: Prisma.Decimal;
  housing: Prisma.Decimal;
  transport: Prisma.Decimal;
  other: Prisma.Decimal;
  overtime: Prisma.Decimal;
  adjustments: Prisma.Decimal;
}): Prisma.Decimal {
  const base = (opts.contributableBase || 'BASIC_HOUSING').toUpperCase();
  if (base === 'BASIC') return opts.basic;
  if (base === 'GROSS') {
    return opts.basic
      .add(opts.housing)
      .add(opts.transport)
      .add(opts.other)
      .add(opts.overtime)
      .add(opts.adjustments);
  }
  // BASIC_HOUSING default
  return opts.basic.add(opts.housing);
}

export function computeEmployeePay(input: {
  basic: Prisma.Decimal;
  housing: Prisma.Decimal;
  transport: Prisma.Decimal;
  other: Prisma.Decimal;
  otPayUnits: number;
  unpaidDays: number;
  /** Attendance ABSENT days — deducts full package daily rate × days */
  absentDays?: number;
  /** Late hours — deducts (package daily / 8) × hours */
  lateHours?: number;
  loanDeduction: Prisma.Decimal;
  benefitDeduction: Prisma.Decimal;
  adjustmentNet: Prisma.Decimal;
  proration: number;
  employeeRate: number;
  employerRate: number;
  contributableBase: string;
  /** Calendar divisor for day rate (default 30 — KSA common). */
  dayDivisor?: number;
}) {
  const divisor = new Prisma.Decimal(input.dayDivisor && input.dayDivisor > 0 ? input.dayDivisor : 30);
  const factor = new Prisma.Decimal(input.proration);
  const basic = input.basic.mul(factor).toDecimalPlaces(2);
  const housing = input.housing.mul(factor).toDecimalPlaces(2);
  const transport = input.transport.mul(factor).toDecimalPlaces(2);
  const other = input.other.mul(factor).toDecimalPlaces(2);
  /** Unpaid leave & OT day rate = basic / 30 */
  const basicDailyRate = input.basic.div(divisor);
  /** Absence / late day rate = full package / 30 */
  const packageDailyRate = input.basic
    .add(input.housing)
    .add(input.transport)
    .add(input.other)
    .div(divisor);
  const otHourlyRate = basicDailyRate.div(8);
  const lateHourlyRate = packageDailyRate.div(8);
  const overtimePay = otHourlyRate.mul(input.otPayUnits).toDecimalPlaces(2);
  const unpaidDeduction = basicDailyRate
    .mul(input.unpaidDays)
    .toDecimalPlaces(2);
  const absentDeduction = packageDailyRate
    .mul(input.absentDays ?? 0)
    .toDecimalPlaces(2);
  const lateDeduction = lateHourlyRate
    .mul(input.lateHours ?? 0)
    .toDecimalPlaces(2);
  const adjustments = input.adjustmentNet.toDecimalPlaces(2);
  const deductions = unpaidDeduction
    .add(absentDeduction)
    .add(lateDeduction)
    .add(input.loanDeduction)
    .add(input.benefitDeduction)
    .toDecimalPlaces(2);
  const gross = basic
    .add(housing)
    .add(transport)
    .add(other)
    .add(overtimePay)
    .add(adjustments)
    .toDecimalPlaces(2);
  const contrib = gosiBase({
    contributableBase: input.contributableBase,
    basic,
    housing,
    transport,
    other,
    overtime: overtimePay,
    adjustments,
  });
  const gosiEmployee = contrib.mul(input.employeeRate).toDecimalPlaces(2);
  const gosiEmployer = contrib.mul(input.employerRate).toDecimalPlaces(2);
  const net = gross.sub(gosiEmployee).sub(deductions).toDecimalPlaces(2);
  return {
    basic,
    housing,
    transport,
    other,
    overtimePay,
    adjustments,
    deductions,
    unpaidDeduction,
    absentDeduction,
    lateDeduction,
    gross,
    gosiEmployee,
    gosiEmployer,
    net,
    dailyRate: basicDailyRate,
    packageDailyRate,
    contribBase: contrib,
  };
}

export function yearsBetween(from: Date, to: Date): number {
  const ms = to.getTime() - from.getTime();
  return Math.max(0, ms / (365.25 * 24 * 60 * 60 * 1000));
}
