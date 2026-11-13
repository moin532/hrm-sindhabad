import { Prisma } from '../../generated/prisma';
import {
  computeEmployeePay,
  d,
  gosiBase,
  prorationFactor,
  resolveCompensation,
} from './payroll-calc';

describe('payroll-calc', () => {
  it('prorates mid-month hire', () => {
    const r = prorationFactor({
      year: 2026,
      month: 11,
      hireDate: new Date(Date.UTC(2026, 10, 16)),
    });
    expect(r.calendarDays).toBe(30);
    expect(r.paidDays).toBe(15);
    expect(r.factor).toBeCloseTo(0.5);
  });

  it('resolves compensation from history over current', () => {
    const r = resolveCompensation({
      periodEnd: new Date(Date.UTC(2026, 10, 30)),
      current: {
        basicSalary: 10000,
        housingAllowance: 1000,
        transportAllowance: 500,
        otherAllowances: 0,
      },
      history: [
        {
          effectiveFrom: new Date(Date.UTC(2026, 0, 1)),
          effectiveTo: null,
          basicSalary: 12000,
          housingAllowance: 2000,
          transportAllowance: 800,
          otherAllowances: 100,
        },
      ],
    });
    expect(r.source).toBe('COMPENSATION_HISTORY');
    expect(r.basic.toNumber()).toBe(12000);
  });

  it('uses BASIC_HOUSING for GOSI base by default', () => {
    const base = gosiBase({
      contributableBase: 'BASIC_HOUSING',
      basic: d(10000),
      housing: d(2500),
      transport: d(500),
      other: d(200),
      overtime: d(1000),
      adjustments: d(0),
    });
    expect(base.toNumber()).toBe(12500);
  });

  it('computes net with OT, unpaid leave, loan, benefit', () => {
    const pay = computeEmployeePay({
      basic: d(9000),
      housing: d(2250),
      transport: d(500),
      other: d(0),
      otPayUnits: 2, // 2 hours at 1x unit → hourly = 9000/30/8 = 37.5 → 75
      unpaidDays: 1,
      loanDeduction: d(500),
      benefitDeduction: d(100),
      adjustmentNet: d(200),
      proration: 1,
      employeeRate: 0.0975,
      employerRate: 0.1175,
      contributableBase: 'BASIC_HOUSING',
    });
    expect(pay.overtimePay.toNumber()).toBe(75);
    expect(pay.unpaidDeduction.toNumber()).toBe(300);
    expect(pay.deductions.toNumber()).toBe(900); // 300+500+100
    expect(pay.gross.toNumber()).toBe(12025); // 9000+2250+500+75+200
    expect(pay.contribBase.toNumber()).toBe(11250); // basic+housing
    expect(pay.net.toNumber()).toBe(
      new Prisma.Decimal(12025)
        .sub(pay.gosiEmployee)
        .sub(900)
        .toDecimalPlaces(2)
        .toNumber(),
    );
  });

  it('deducts one day package salary per absent day', () => {
    // package = 9000+2250+500 = 11750 → daily = 391.666... → 391.67
    const pay = computeEmployeePay({
      basic: d(9000),
      housing: d(2250),
      transport: d(500),
      other: d(0),
      otPayUnits: 0,
      unpaidDays: 0,
      absentDays: 2,
      loanDeduction: d(0),
      benefitDeduction: d(0),
      adjustmentNet: d(0),
      proration: 1,
      employeeRate: 0.0975,
      employerRate: 0.1175,
      contributableBase: 'BASIC_HOUSING',
    });
    expect(pay.packageDailyRate.toDecimalPlaces(2).toNumber()).toBe(391.67);
    expect(pay.absentDeduction.toNumber()).toBe(783.33); // 391.666...×2
    expect(pay.deductions.toNumber()).toBe(783.33);
  });
});
