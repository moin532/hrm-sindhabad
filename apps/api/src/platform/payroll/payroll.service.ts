import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { requireCompanyId, assertPermission } from '../../common/tenant';
import {
  computeEmployeePay,
  d,
  periodBounds,
  prorationFactor,
  resolveCompensation,
  yearsBetween,
} from './payroll-calc';

@Injectable()
export class PayrollService {
  constructor(private readonly prisma: PrismaService) {}

  periods(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.payrollPeriod.findMany({
      where: { companyId: requireCompanyId(user) },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: { runs: { orderBy: { createdAt: 'desc' }, take: 3 } },
    });
  }

  async ensureOpenPeriod(user: AuthUser) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const label = `${year}-${String(month).padStart(2, '0')}`;
    return this.prisma.payrollPeriod.upsert({
      where: { companyId_year_month: { companyId, year, month } },
      update: {},
      create: { companyId, year, month, label, status: 'OPEN' },
    });
  }

  private summarizeItems(
    items: Array<{
      basicSalary: Prisma.Decimal | number;
      housingAllowance: Prisma.Decimal | number;
      transportAllowance: Prisma.Decimal | number;
      otherAllowances: Prisma.Decimal | number;
      overtimePay: Prisma.Decimal | number;
      adjustments: Prisma.Decimal | number;
      grossPay: Prisma.Decimal | number;
      deductions: Prisma.Decimal | number;
      gosiEmployee: Prisma.Decimal | number;
      gosiEmployer: Prisma.Decimal | number;
      netPay: Prisma.Decimal | number;
      snapshot?: unknown;
    }>,
  ) {
    const n = (v: Prisma.Decimal | number) => Number(v ?? 0);
    const snapN = (snap: unknown, key: string) => {
      if (!snap || typeof snap !== 'object') return 0;
      const v = (snap as Record<string, unknown>)[key];
      return typeof v === 'number' ? v : Number(v ?? 0) || 0;
    };
    const basic = items.reduce((s, i) => s + n(i.basicSalary), 0);
    const housing = items.reduce((s, i) => s + n(i.housingAllowance), 0);
    const transport = items.reduce((s, i) => s + n(i.transportAllowance), 0);
    const other = items.reduce((s, i) => s + n(i.otherAllowances), 0);
    const overtime = items.reduce((s, i) => s + n(i.overtimePay), 0);
    const adjustments = items.reduce((s, i) => s + n(i.adjustments), 0);
    const gross = items.reduce((s, i) => s + n(i.grossPay), 0);
    const deductions = items.reduce((s, i) => s + n(i.deductions), 0);
    const gosiEmployee = items.reduce((s, i) => s + n(i.gosiEmployee), 0);
    const gosiEmployer = items.reduce((s, i) => s + n(i.gosiEmployer), 0);
    const net = items.reduce((s, i) => s + n(i.netPay), 0);
    const absentDeduction = items.reduce(
      (s, i) => s + snapN(i.snapshot, 'absentDeduction'),
      0,
    );
    const lateDeduction = items.reduce(
      (s, i) => s + snapN(i.snapshot, 'lateDeduction'),
      0,
    );
    const unpaidDeduction = items.reduce(
      (s, i) => s + snapN(i.snapshot, 'unpaidDeduction'),
      0,
    );
    const absentDays = items.reduce(
      (s, i) => s + snapN(i.snapshot, 'absentDays'),
      0,
    );
    const allowances = housing + transport + other;
    const additions = overtime + Math.max(0, adjustments);
    const totalDeductions = deductions + gosiEmployee + Math.max(0, -adjustments);
    return {
      employeeCount: items.length,
      basicSalary: Math.round(basic * 100) / 100,
      allowances: Math.round(allowances * 100) / 100,
      housingAllowance: Math.round(housing * 100) / 100,
      transportAllowance: Math.round(transport * 100) / 100,
      otherAllowances: Math.round(other * 100) / 100,
      overtimePay: Math.round(overtime * 100) / 100,
      adjustments: Math.round(adjustments * 100) / 100,
      grossPay: Math.round(gross * 100) / 100,
      deductions: Math.round(deductions * 100) / 100,
      absentDeduction: Math.round(absentDeduction * 100) / 100,
      lateDeduction: Math.round(lateDeduction * 100) / 100,
      unpaidDeduction: Math.round(unpaidDeduction * 100) / 100,
      absentDays: Math.round(absentDays * 100) / 100,
      gosiEmployee: Math.round(gosiEmployee * 100) / 100,
      gosiEmployer: Math.round(gosiEmployer * 100) / 100,
      totalAdditions: Math.round(additions * 100) / 100,
      totalDeductions: Math.round(totalDeductions * 100) / 100,
      netPay: Math.round(net * 100) / 100,
    };
  }

  async runs(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const rows = await this.prisma.payrollRun.findMany({
      where: { companyId },
      include: {
        period: true,
        company: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        items: {
          select: {
            basicSalary: true,
            housingAllowance: true,
            transportAllowance: true,
            otherAllowances: true,
            overtimePay: true,
            adjustments: true,
            grossPay: true,
            deductions: true,
            gosiEmployee: true,
            gosiEmployer: true,
            netPay: true,
            snapshot: true,
          },
        },
        _count: { select: { items: true, payslips: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => {
      const summary = this.summarizeItems(r.items);
      const { items: _items, ...rest } = r;
      return {
        ...rest,
        summary,
        issueDate: r.lockedAt ?? r.approvedAt ?? r.exportedAt ?? r.createdAt,
      };
    });
  }

  async getRun(user: AuthUser, id: string) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id, companyId },
      include: {
        period: true,
        company: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        items: {
          include: {
            employee: {
              select: {
                id: true,
                employeeNumber: true,
                firstNameEn: true,
                lastNameEn: true,
                department: { select: { nameEn: true } },
              },
            },
          },
        },
        wageFiles: true,
        payslips: {
          select: {
            id: true,
            employeeId: true,
            issuedAt: true,
            payload: true,
          },
        },
        adjustments: {
          include: {
            employee: {
              select: {
                employeeNumber: true,
                firstNameEn: true,
                lastNameEn: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!run) throw new BadRequestException('Payroll run not found');
    const summary = this.summarizeItems(run.items);
    const attendanceAdjustments = this.syntheticAttendanceAdjustments(run);
    const mergedAdjustments = [
      ...attendanceAdjustments,
      ...(run.adjustments ?? []),
    ];
    return {
      ...run,
      adjustments: mergedAdjustments,
      summary,
      issueDate: run.lockedAt ?? run.approvedAt ?? run.exportedAt ?? run.createdAt,
    };
  }

  /** Surface attendance ABSENT/LATE deductions on the Deductions/Additions tab. */
  private syntheticAttendanceAdjustments(run: {
    id: string;
    period?: { year: number; month: number } | null;
    items: Array<{
      employeeId: string;
      snapshot?: unknown;
      employee?: {
        employeeNumber?: string | null;
        firstNameEn?: string | null;
        lastNameEn?: string | null;
      } | null;
    }>;
  }) {
    const out: Array<{
      id: string;
      companyId?: string;
      employeeId: string;
      runId: string;
      adjType: string;
      code: string;
      description: string;
      amount: number;
      status: string;
      periodYear: number | null;
      periodMonth: number | null;
      createdAt: string;
      appliedAt: string | null;
      source: 'ATTENDANCE';
      employee: {
        employeeNumber: string;
        firstNameEn: string;
        lastNameEn: string;
      } | null;
    }> = [];
    for (const item of run.items) {
      const snap =
        item.snapshot && typeof item.snapshot === 'object'
          ? (item.snapshot as Record<string, unknown>)
          : {};
      const absentDays = Number(snap.absentDays ?? 0) || 0;
      const absentDeduction = Number(snap.absentDeduction ?? 0) || 0;
      const lateHours = Number(snap.lateHours ?? 0) || 0;
      const lateDeduction = Number(snap.lateDeduction ?? 0) || 0;
      const emp = item.employee
        ? {
            employeeNumber: item.employee.employeeNumber ?? '',
            firstNameEn: item.employee.firstNameEn ?? '',
            lastNameEn: item.employee.lastNameEn ?? '',
          }
        : null;
      const when = new Date(
        Date.UTC(run.period?.year ?? 1970, (run.period?.month ?? 1) - 1, 1),
      ).toISOString();
      if (absentDays > 0 && absentDeduction > 0) {
        out.push({
          id: `att-absent-${item.employeeId}`,
          employeeId: item.employeeId,
          runId: run.id,
          adjType: 'DEDUCTION',
          code: 'ABSENT',
          description: `Absent deduction · ${absentDays} day(s) × package/30`,
          amount: Math.round(absentDeduction * 100) / 100,
          status: 'APPLIED',
          periodYear: run.period?.year ?? null,
          periodMonth: run.period?.month ?? null,
          createdAt: when,
          appliedAt: when,
          source: 'ATTENDANCE',
          employee: emp,
        });
      }
      if (lateHours > 0 && lateDeduction > 0) {
        out.push({
          id: `att-late-${item.employeeId}`,
          employeeId: item.employeeId,
          runId: run.id,
          adjType: 'DEDUCTION',
          code: 'LATE',
          description: `Late deduction · ${lateHours.toFixed(2)} hour(s)`,
          amount: Math.round(lateDeduction * 100) / 100,
          status: 'APPLIED',
          periodYear: run.period?.year ?? null,
          periodMonth: run.period?.month ?? null,
          createdAt: when,
          appliedAt: when,
          source: 'ATTENDANCE',
          employee: emp,
        });
      }
    }
    return out;
  }

  async getWpsCsv(user: AuthUser, runId: string): Promise<string> {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const wageFile = await this.prisma.wageFile.findFirst({
      where: { runId, companyId, format: 'WPS' },
      orderBy: { createdAt: 'desc' },
    });
    if (!wageFile) throw new BadRequestException('WPS file not found for this run');
    return wageFile.content;
  }

  async createRun(
    user: AuthUser,
    periodId?: string,
    runType = 'REGULAR',
  ) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    let resolvedPeriodId = periodId;
    if (!resolvedPeriodId) {
      const period = await this.ensureOpenPeriod(user);
      resolvedPeriodId = period.id;
    } else {
      const period = await this.prisma.payrollPeriod.findFirst({
        where: { id: resolvedPeriodId, companyId },
      });
      if (!period) throw new BadRequestException('Period not found');
      if (period.status === 'CLOSED') {
        throw new BadRequestException('Period is closed');
      }
    }

    const existing = await this.prisma.payrollRun.findFirst({
      where: {
        companyId,
        periodId: resolvedPeriodId,
        runType,
        status: { in: ['DRAFT', 'CALCULATED', 'APPROVED', 'IN_REVIEW'] },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        period: true,
        items: {
          include: {
            employee: {
              select: {
                id: true,
                employeeNumber: true,
                firstNameEn: true,
                lastNameEn: true,
              },
            },
          },
        },
        wageFiles: true,
      },
    });
    if (existing) return existing;

    const locked = await this.prisma.payrollRun.findFirst({
      where: {
        companyId,
        periodId: resolvedPeriodId,
        runType,
        status: { in: ['LOCKED', 'EXPORTED', 'CLOSED'] },
      },
    });
    if (locked && runType === 'REGULAR') {
      throw new BadRequestException(
        'This period already has a locked payroll. Open that run instead of creating another.',
      );
    }

    return this.prisma.payrollRun.create({
      data: {
        companyId,
        periodId: resolvedPeriodId,
        status: 'DRAFT',
        runType,
      },
      include: { period: true },
    });
  }

  async calculate(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, companyId },
      include: { period: true },
    });
    if (!run) throw new BadRequestException('Run not found');
    if (['LOCKED', 'EXPORTED', 'CLOSED'].includes(run.status)) {
      throw new BadRequestException('Locked payroll cannot be recalculated');
    }

    const { start: periodStart, end: periodEnd } = periodBounds(
      run.period.year,
      run.period.month,
    );

    const gosi = await this.prisma.gosiConfig.findFirst({
      where: { companyId, isActive: true },
      orderBy: { effectiveFrom: 'desc' },
    });
    const employeeRate = (gosi?.employeeRatePct ?? 9.75) / 100;
    const employerRate = (gosi?.employerRatePct ?? 11.75) / 100;
    const contributableBase = gosi?.contributableBase ?? 'BASIC_HOUSING';

    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'PROBATION', 'ON_LEAVE'] },
      },
      include: {
        compensationHistory: { orderBy: { effectiveFrom: 'desc' } },
      },
    });

    const [
      overtimeRows,
      unpaidLeaves,
      dueInstallments,
      pendingAdjustments,
      activeBenefits,
      otPolicy,
      attendanceRows,
    ] = await Promise.all([
      this.prisma.overtimeRequest.findMany({
        where: {
          companyId,
          status: 'APPROVED',
          workDate: { gte: periodStart, lte: periodEnd },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          companyId,
          status: 'APPROVED',
          startDate: { lte: periodEnd },
          endDate: { gte: periodStart },
          OR: [
            { leaveType: { code: { contains: 'UNPAID', mode: 'insensitive' } } },
            { leaveType: { nameEn: { contains: 'Unpaid', mode: 'insensitive' } } },
            { leaveType: { nameAr: { contains: 'Unpaid', mode: 'insensitive' } } },
            { leaveType: { paid: false } },
          ],
        },
        include: { leaveType: true },
      }),
      this.prisma.loanInstallment.findMany({
        where: {
          status: 'PENDING',
          dueDate: { lte: periodEnd },
          loan: { companyId, status: 'ACTIVE' },
        },
        include: { loan: true },
      }),
      this.prisma.payrollAdjustment.findMany({
        where: {
          companyId,
          status: 'PENDING',
          OR: [
            { periodYear: run.period.year, periodMonth: run.period.month },
            { periodYear: null, periodMonth: null },
            { runId },
          ],
        },
      }),
      this.prisma.employeeBenefit.findMany({
        where: {
          companyId,
          status: 'ACTIVE',
          effectiveFrom: { lte: periodEnd },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: periodStart } }],
        },
        include: { plan: true },
      }),
      this.prisma.overtimePolicy.findFirst({
        where: { companyId, isActive: true },
        orderBy: { effectiveFrom: 'desc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          companyId,
          workDate: { gte: periodStart, lte: periodEnd },
          status: { in: ['ABSENT', 'LATE'] },
        },
        select: {
          employeeId: true,
          status: true,
          lateMinutes: true,
          workDate: true,
        },
      }),
    ]);

    const defaultOtMul = otPolicy?.weekdayMultiplier ?? 1.5;
    const otByEmployee = new Map<string, { hours: number; payUnits: number }>();
    for (const ot of overtimeRows) {
      const mul = ot.rateMultiplier ?? defaultOtMul;
      const cur = otByEmployee.get(ot.employeeId) ?? { hours: 0, payUnits: 0 };
      cur.hours += ot.hours;
      cur.payUnits += ot.hours * mul;
      otByEmployee.set(ot.employeeId, cur);
    }
    const unpaidByEmployee = new Map<string, number>();
    for (const leave of unpaidLeaves) {
      unpaidByEmployee.set(
        leave.employeeId,
        (unpaidByEmployee.get(leave.employeeId) ?? 0) + leave.days,
      );
    }
    /** Attendance ABSENT days and LATE hours (lateMinutes / 60) per employee. */
    const absentByEmployee = new Map<string, number>();
    const lateHoursByEmployee = new Map<string, number>();
    for (const row of attendanceRows) {
      if (row.status === 'ABSENT') {
        absentByEmployee.set(
          row.employeeId,
          (absentByEmployee.get(row.employeeId) ?? 0) + 1,
        );
      } else if (row.status === 'LATE') {
        const hours = Math.max(0, (row.lateMinutes ?? 0) / 60);
        if (hours > 0) {
          lateHoursByEmployee.set(
            row.employeeId,
            (lateHoursByEmployee.get(row.employeeId) ?? 0) + hours,
          );
        }
      }
    }
    const loanByEmployee = new Map<
      string,
      { amount: Prisma.Decimal; installmentIds: string[] }
    >();
    for (const inst of dueInstallments) {
      const cur = loanByEmployee.get(inst.loan.employeeId) ?? {
        amount: new Prisma.Decimal(0),
        installmentIds: [] as string[],
      };
      cur.amount = cur.amount.add(d(inst.amount));
      cur.installmentIds.push(inst.id);
      loanByEmployee.set(inst.loan.employeeId, cur);
    }
    const adjByEmployee = new Map<
      string,
      { net: Prisma.Decimal; ids: string[]; codes: string[] }
    >();
    for (const adj of pendingAdjustments) {
      if (adj.status === 'CANCELLED') continue;
      const signed =
        adj.adjType === 'DEDUCTION' ? d(adj.amount).neg() : d(adj.amount);
      const cur = adjByEmployee.get(adj.employeeId) ?? {
        net: new Prisma.Decimal(0),
        ids: [] as string[],
        codes: [] as string[],
      };
      cur.net = cur.net.add(signed);
      cur.ids.push(adj.id);
      cur.codes.push(String(adj.code ?? '').toUpperCase());
      adjByEmployee.set(adj.employeeId, cur);
    }
    const benefitByEmployee = new Map<string, Prisma.Decimal>();
    for (const b of activeBenefits) {
      if (!b.plan.payrollDeduct) continue;
      const cost = d(b.employeeCost ?? b.plan.employeeCost);
      benefitByEmployee.set(
        b.employeeId,
        (benefitByEmployee.get(b.employeeId) ?? new Prisma.Decimal(0)).add(cost),
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.payrollRunItem.deleteMany({ where: { runId } });

      for (const emp of employees) {
        const comp = resolveCompensation({
          periodEnd,
          current: {
            basicSalary: emp.basicSalary,
            housingAllowance: emp.housingAllowance,
            transportAllowance: emp.transportAllowance,
            otherAllowances: emp.otherAllowances,
          },
          history: emp.compensationHistory,
        });
        const pr = prorationFactor({
          year: run.period.year,
          month: run.period.month,
          hireDate: emp.hireDate,
          terminationDate: null,
        });
        if (pr.factor === 0) continue;

        const otInfo = otByEmployee.get(emp.id) ?? { hours: 0, payUnits: 0 };
        const unpaidDays = unpaidByEmployee.get(emp.id) ?? 0;
        const loanInfo = loanByEmployee.get(emp.id);
        const adjInfo = adjByEmployee.get(emp.id);
        const benefitDeduction =
          benefitByEmployee.get(emp.id) ?? new Prisma.Decimal(0);
        /** Manual ABSENT/LATE adjustments win; skip attendance auto-deduct to avoid double count. */
        const hasManualAbsent = (adjInfo?.codes ?? []).some((c) =>
          ['ABSENT', 'ABSENT_DEDUCTION'].includes(c),
        );
        const hasManualLate = (adjInfo?.codes ?? []).some((c) =>
          ['LATE', 'LATE_DEDUCTION'].includes(c),
        );
        const absentDays = hasManualAbsent
          ? 0
          : (absentByEmployee.get(emp.id) ?? 0);
        const lateHours = hasManualLate
          ? 0
          : (lateHoursByEmployee.get(emp.id) ?? 0);

        const pay = computeEmployeePay({
          basic: comp.basic,
          housing: comp.housing,
          transport: comp.transport,
          other: comp.other,
          otPayUnits: otInfo.payUnits,
          unpaidDays,
          absentDays,
          lateHours,
          loanDeduction: loanInfo?.amount ?? new Prisma.Decimal(0),
          benefitDeduction,
          adjustmentNet: adjInfo?.net ?? new Prisma.Decimal(0),
          proration: pr.factor,
          employeeRate,
          employerRate,
          contributableBase,
        });

        await tx.payrollRunItem.create({
          data: {
            runId,
            employeeId: emp.id,
            basicSalary: pay.basic,
            housingAllowance: pay.housing,
            transportAllowance: pay.transport,
            otherAllowances: pay.other,
            overtimePay: pay.overtimePay,
            adjustments: pay.adjustments,
            grossPay: pay.gross,
            deductions: pay.deductions,
            gosiEmployee: pay.gosiEmployee,
            gosiEmployer: pay.gosiEmployer,
            netPay: pay.net,
            prorationFactor: pr.factor,
            snapshot: {
              employeeNumber: emp.employeeNumber,
              name: `${emp.firstNameEn} ${emp.lastNameEn}`,
              compensationSource: comp.source,
              otHours: otInfo.hours,
              unpaidDays,
              absentDays,
              lateHours,
              otherAllowances: pay.other.toNumber(),
              loanDeduction: (loanInfo?.amount ?? new Prisma.Decimal(0)).toNumber(),
              loanInstallmentIds: loanInfo?.installmentIds ?? [],
              adjustmentIds: adjInfo?.ids ?? [],
              benefitDeduction: benefitDeduction.toNumber(),
              unpaidDeduction: pay.unpaidDeduction.toNumber(),
              absentDeduction: pay.absentDeduction.toNumber(),
              lateDeduction: pay.lateDeduction.toNumber(),
              dailyRate: pay.dailyRate.toNumber(),
              packageDailyRate: pay.packageDailyRate.toNumber(),
              prorationFactor: pr.factor,
              paidDays: pr.paidDays,
              calendarDays: pr.calendarDays,
              contributableBase,
              gosiContribWage: pay.contribBase.toNumber(),
              iban: emp.iban,
              nationalId: emp.nationalId ?? emp.iqamaNumber,
              hireDate: emp.hireDate?.toISOString?.() ?? emp.hireDate,
            },
          },
        });
      }

      return tx.payrollRun.update({
        where: { id: runId },
        data: { status: 'CALCULATED' },
        include: {
          period: true,
          items: {
            include: {
              employee: {
                select: {
                  id: true,
                  employeeNumber: true,
                  firstNameEn: true,
                  lastNameEn: true,
                },
              },
            },
          },
          wageFiles: true,
        },
      });
    });
  }

  async submitForReview(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, companyId },
    });
    if (!run || run.status !== 'CALCULATED') {
      throw new BadRequestException('Run must be CALCULATED before review');
    }
    return this.prisma.payrollRun.update({
      where: { id: runId },
      data: { status: 'IN_REVIEW' },
      include: { period: true },
    });
  }

  async approve(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.approve');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, companyId },
    });
    if (!run || !['CALCULATED', 'IN_REVIEW'].includes(run.status)) {
      throw new BadRequestException(
        'Run must be CALCULATED or IN_REVIEW before approval',
      );
    }
    return this.prisma.payrollRun.update({
      where: { id: runId },
      data: { status: 'APPROVED', approvedAt: new Date() },
      include: {
        period: true,
        items: {
          include: {
            employee: {
              select: {
                id: true,
                employeeNumber: true,
                firstNameEn: true,
                lastNameEn: true,
              },
            },
          },
        },
        wageFiles: true,
      },
    });
  }

  async lock(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, companyId },
      include: { items: true, payslips: true },
    });
    if (!run) throw new BadRequestException('Run not found');
    if (['LOCKED', 'EXPORTED', 'CLOSED'].includes(run.status)) {
      // Idempotent: return locked run without duplicating payslips/WPS
      return this.getRun(user, runId);
    }
    if (run.status !== 'APPROVED' && run.status !== 'CALCULATED') {
      throw new BadRequestException('Run cannot be locked in current state');
    }

    const empIds = run.items.map((i) => i.employeeId);
    const emps = await this.prisma.employee.findMany({
      where: { id: { in: empIds }, companyId },
      select: {
        id: true,
        employeeNumber: true,
        firstNameEn: true,
        lastNameEn: true,
        iban: true,
        bankAccountNumber: true,
        bankName: true,
        nationalId: true,
        iqamaNumber: true,
        basicSalary: true,
      },
    });
    const empMap = new Map(emps.map((e) => [e.id, e]));

    return this.prisma.$transaction(async (tx) => {
      const existingPayslipEmp = new Set(
        (
          await tx.payslip.findMany({
            where: { runId },
            select: { employeeId: true },
          })
        ).map((p) => p.employeeId),
      );

      for (const item of run.items) {
        if (!existingPayslipEmp.has(item.employeeId)) {
          await tx.payslip.create({
            data: {
              companyId,
              runId,
              employeeId: item.employeeId,
              payload: {
                basic: item.basicSalary,
                housing: item.housingAllowance,
                transport: item.transportAllowance,
                otherAllowances: item.otherAllowances,
                overtime: item.overtimePay,
                adjustments: item.adjustments,
                gross: item.grossPay,
                deductions: item.deductions,
                gosiEmployee: item.gosiEmployee,
                gosiEmployer: item.gosiEmployer,
                net: item.netPay,
                prorationFactor: item.prorationFactor,
                snapshot: item.snapshot,
              },
            },
          });
        }

        const snap = item.snapshot as {
          loanInstallmentIds?: string[];
          adjustmentIds?: string[];
        } | null;
        const installmentIds = snap?.loanInstallmentIds ?? [];
        for (const installmentId of installmentIds) {
          const inst = await tx.loanInstallment.findFirst({
            where: { id: installmentId, status: 'PENDING' },
            include: { loan: true },
          });
          if (!inst) continue;
          await tx.loanInstallment.update({
            where: { id: installmentId },
            data: {
              status: 'DEDUCTED',
              payrollRunId: runId,
              deductedAt: new Date(),
            },
          });
          const remaining = d(inst.loan.remaining).sub(d(inst.amount));
          const paid = inst.loan.installmentsPaid + 1;
          await tx.employeeLoan.update({
            where: { id: inst.loanId },
            data: {
              remaining: remaining.lt(0) ? 0 : remaining,
              installmentsPaid: paid,
              status:
                remaining.lte(0) || paid >= inst.loan.installmentsTotal
                  ? 'PAID_OFF'
                  : 'ACTIVE',
            },
          });
        }
        for (const adjId of snap?.adjustmentIds ?? []) {
          await tx.payrollAdjustment.updateMany({
            where: { id: adjId, status: 'PENDING' },
            data: { status: 'APPLIED', appliedAt: new Date(), runId },
          });
        }
      }

      const existingWps = await tx.wageFile.findFirst({
        where: { runId, format: 'WPS' },
      });
      if (!existingWps) {
        const header =
          'BankCode,AccountNumber,PaymentAmount,EmployeeNumber,EmployeeName,NationalID,BasicSalary,NetPay';
        const lines = run.items.map((i) => {
          const emp = empMap.get(i.employeeId);
          const snap = i.snapshot as {
            employeeNumber?: string;
            name?: string;
            iban?: string;
            nationalId?: string;
          } | null;
          const account =
            emp?.iban || emp?.bankAccountNumber || snap?.iban || '';
          const nationalId =
            emp?.nationalId || emp?.iqamaNumber || snap?.nationalId || '';
          const name =
            snap?.name ||
            (emp ? `${emp.firstNameEn} ${emp.lastNameEn}` : i.employeeId);
          const bankCode = (emp?.bankName || 'SA').toString().slice(0, 8);
          return [
            bankCode,
            account,
            i.netPay,
            snap?.employeeNumber ?? emp?.employeeNumber ?? i.employeeId,
            `"${name.replace(/"/g, '')}"`,
            nationalId,
            i.basicSalary,
            i.netPay,
          ].join(',');
        });
        await tx.wageFile.create({
          data: {
            companyId,
            runId,
            format: 'WPS',
            content: [header, ...lines].join('\n'),
          },
        });
      }

      return tx.payrollRun.update({
        where: { id: runId },
        data: { status: 'LOCKED', lockedAt: new Date() },
        include: {
          period: true,
          items: {
            include: {
              employee: {
                select: {
                  id: true,
                  employeeNumber: true,
                  firstNameEn: true,
                  lastNameEn: true,
                },
              },
            },
          },
          wageFiles: true,
          payslips: true,
        },
      });
    });
  }

  async markExported(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, companyId },
    });
    if (!run || !['LOCKED', 'EXPORTED'].includes(run.status)) {
      throw new BadRequestException('Run must be LOCKED before export mark');
    }
    return this.prisma.payrollRun.update({
      where: { id: runId },
      data: { status: 'EXPORTED', exportedAt: new Date() },
      include: { period: true },
    });
  }

  async closeRun(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.approve');
    const companyId = requireCompanyId(user);
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, companyId },
      include: { period: true },
    });
    if (!run || !['LOCKED', 'EXPORTED'].includes(run.status)) {
      throw new BadRequestException('Run must be LOCKED/EXPORTED to close');
    }
    await this.prisma.payrollPeriod.update({
      where: { id: run.periodId },
      data: { status: 'CLOSED' },
    });
    return this.prisma.payrollRun.update({
      where: { id: runId },
      data: { status: 'CLOSED', closedAt: new Date() },
      include: { period: true },
    });
  }

  async accountingExport(user: AuthUser, runId: string) {
    assertPermission(user, 'payroll.read');
    const run = await this.getRun(user, runId);
    if (!['LOCKED', 'EXPORTED', 'CLOSED', 'APPROVED'].includes(run.status)) {
      throw new BadRequestException('Run not ready for accounting export');
    }
    const items = run.items ?? [];
    const sum = (fn: (i: (typeof items)[0]) => number) =>
      items.reduce((s, i) => s + fn(i), 0);
    const gross = sum((i) => Number(i.grossPay ?? 0));
    const net = sum((i) => Number(i.netPay ?? 0));
    const gosiEmp = sum((i) => Number(i.gosiEmployee ?? 0));
    const gosiEr = sum((i) => Number(i.gosiEmployer ?? 0));
    const deductions = sum((i) => Number(i.deductions ?? 0));
    return {
      format: 'ELECTI_PAYROLL_JOURNAL_V1',
      disclaimer:
        'JSON journal draft for ERP import — not a live SAP/Oracle/Qiwa integration',
      runId: run.id,
      period: run.period,
      status: run.status,
      generatedAt: new Date().toISOString(),
      totals: { gross, net, gosiEmployee: gosiEmp, gosiEmployer: gosiEr, deductions },
      lines: [
        { account: 'SALARY_EXPENSE', debit: gross, credit: 0 },
        { account: 'GOSI_EMPLOYER_EXPENSE', debit: gosiEr, credit: 0 },
        { account: 'GOSI_PAYABLE', debit: 0, credit: gosiEmp + gosiEr },
        { account: 'DEDUCTIONS_PAYABLE', debit: 0, credit: deductions },
        { account: 'NET_PAY_PAYABLE', debit: 0, credit: net },
      ],
      employeeLines: items.map((i) => ({
        employeeId: i.employeeId,
        employeeNumber: i.employee?.employeeNumber,
        net: Number(i.netPay),
        gross: Number(i.grossPay ?? 0),
      })),
    };
  }

  async analytics(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const runs = await this.prisma.payrollRun.findMany({
      where: {
        companyId,
        status: { in: ['LOCKED', 'EXPORTED', 'CLOSED'] },
      },
      include: { period: true, items: true },
      orderBy: { createdAt: 'desc' },
      take: 12,
    });
    const openRevisions = await this.prisma.salaryRevision.count({
      where: { companyId, status: { in: ['DRAFT', 'SUBMITTED'] } },
    });
    const activeLoans = await this.prisma.employeeLoan.count({
      where: { companyId, status: 'ACTIVE' },
    });
    const pendingAdj = await this.prisma.payrollAdjustment.count({
      where: { companyId, status: 'PENDING' },
    });
    return {
      lockedRuns: runs.map((r) => ({
        id: r.id,
        period: r.period.label,
        status: r.status,
        employees: r.items.length,
        net: r.items.reduce((s, i) => s + Number(i.netPay), 0),
        gross: r.items.reduce((s, i) => s + Number(i.grossPay ?? 0), 0),
        gosiEmployee: r.items.reduce((s, i) => s + Number(i.gosiEmployee), 0),
      })),
      openRevisions,
      activeLoans,
      pendingAdjustments: pendingAdj,
    };
  }

  // ——— Salary structures ———
  listStructures(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.salaryStructure.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        components: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { assignments: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async setStructureActive(
    user: AuthUser,
    id: string,
    isActive: boolean,
  ) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const row = await this.prisma.salaryStructure.findFirst({
      where: { id, companyId },
    });
    if (!row) throw new BadRequestException('Structure not found');
    return this.prisma.salaryStructure.update({
      where: { id },
      data: {
        isActive,
        effectiveTo: isActive ? null : new Date(),
      },
      include: {
        components: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { assignments: true } },
      },
    });
  }

  listAssignments(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.employeeSalaryAssignment.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            basicSalary: true,
            housingAllowance: true,
            transportAllowance: true,
            status: true,
          },
        },
        structure: {
          select: {
            id: true,
            code: true,
            nameEn: true,
            version: true,
            isActive: true,
          },
        },
      },
      orderBy: [{ effectiveFrom: 'desc' }],
      take: 500,
    });
  }

  /** Employee compensation roster with current structure assignment */
  async listCompensation(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'PROBATION'] },
      },
      select: {
        id: true,
        employeeNumber: true,
        firstNameEn: true,
        lastNameEn: true,
        basicSalary: true,
        housingAllowance: true,
        transportAllowance: true,
        otherAllowances: true,
        status: true,
        department: { select: { nameEn: true } },
        compensationHistory: {
          orderBy: { effectiveFrom: 'desc' },
          take: 3,
          select: {
            id: true,
            effectiveFrom: true,
            basicSalary: true,
            housingAllowance: true,
            transportAllowance: true,
            reason: true,
          },
        },
      },
      orderBy: { employeeNumber: 'asc' },
    });
    const assignments = await this.prisma.employeeSalaryAssignment.findMany({
      where: { companyId, effectiveTo: null },
      include: {
        structure: {
          select: { id: true, code: true, nameEn: true, version: true },
        },
      },
    });
    const byEmp = new Map(assignments.map((a) => [a.employeeId, a]));
    return employees.map((e) => {
      const basic = Number(e.basicSalary ?? 0);
      const housing = Number(e.housingAllowance ?? 0);
      const transport = Number(e.transportAllowance ?? 0);
      const other = Number(e.otherAllowances ?? 0);
      const gross = basic + housing + transport + other;
      const asg = byEmp.get(e.id);
      return {
        ...e,
        grossSalary: gross,
        assignment: asg
          ? {
              id: asg.id,
              effectiveFrom: asg.effectiveFrom,
              structure: asg.structure,
            }
          : null,
      };
    });
  }

  async upsertStructure(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const code = String(body.code ?? '').trim();
    if (!code) throw new BadRequestException('code required');
    const data = {
      nameEn: String(body.nameEn ?? code),
      nameAr: (body.nameAr as string) || null,
      description: (body.description as string) || null,
      currency: String(body.currency ?? 'SAR'),
      isActive: body.isActive !== false,
      effectiveFrom: body.effectiveFrom
        ? new Date(String(body.effectiveFrom))
        : undefined,
    };
    const structure = await this.prisma.salaryStructure.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        description: data.description,
        currency: data.currency,
        isActive: data.isActive,
      },
      update: {
        ...data,
        version: { increment: 1 },
      },
    });

    if (Array.isArray(body.components)) {
      await this.prisma.salaryStructureComponent.deleteMany({
        where: { structureId: structure.id },
      });
      let order = 0;
      for (const c of body.components as Array<Record<string, unknown>>) {
        await this.prisma.salaryStructureComponent.create({
          data: {
            structureId: structure.id,
            code: String(c.code),
            nameEn: String(c.nameEn ?? c.code),
            nameAr: (c.nameAr as string) || null,
            componentType: String(c.componentType ?? 'ALLOWANCE'),
            calcMethod: String(c.calcMethod ?? 'FIXED'),
            calcBase: (c.calcBase as string) || null,
            amount: d(c.amount as number),
            percent: c.percent != null ? Number(c.percent) : null,
            sortOrder: Number(c.sortOrder ?? order++),
            isRecurring: c.isRecurring !== false,
            taxable: c.taxable !== false,
            gosiEligible: Boolean(c.gosiEligible),
            wpsInclude: c.wpsInclude !== false,
            payrollInclude: c.payrollInclude !== false,
            prorate: c.prorate !== false,
            isActive: c.isActive !== false,
          },
        });
      }
    }

    return this.prisma.salaryStructure.findUnique({
      where: { id: structure.id },
      include: { components: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async assignStructure(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const employeeIds = Array.isArray(body.employeeIds)
      ? (body.employeeIds as string[])
      : [String(body.employeeId)];
    const structureId = String(body.structureId);
    const effectiveFrom = new Date(String(body.effectiveFrom ?? new Date()));
    const structure = await this.prisma.salaryStructure.findFirst({
      where: { id: structureId, companyId },
    });
    if (!structure) throw new BadRequestException('Structure not found');

    const created = [];
    for (const employeeId of employeeIds.filter(Boolean)) {
      await this.prisma.employeeSalaryAssignment.updateMany({
        where: {
          employeeId,
          companyId,
          effectiveTo: null,
        },
        data: { effectiveTo: effectiveFrom },
      });
      created.push(
        await this.prisma.employeeSalaryAssignment.create({
          data: {
            companyId,
            employeeId,
            structureId,
            effectiveFrom,
          },
        }),
      );
    }
    return { assigned: created.length, rows: created };
  }

  async previewStructure(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    let components = Array.isArray(body.components)
      ? (body.components as Array<Record<string, unknown>>)
      : [];
    if (body.structureId && !components.length) {
      const structure = await this.prisma.salaryStructure.findFirst({
        where: { id: String(body.structureId), companyId },
        include: { components: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!structure) throw new BadRequestException('Structure not found');
      components = structure.components.map((c) => ({
        code: c.code,
        nameEn: c.nameEn,
        componentType: c.componentType,
        calcMethod: c.calcMethod,
        calcBase: c.calcBase,
        amount: Number(c.amount),
        percent: c.percent,
        payrollInclude: c.payrollInclude,
        isActive: c.isActive,
        gosiEligible: c.gosiEligible,
      }));
    }
    const basic = d(body.basicSalary as number);
    let total = basic;
    let gosiBase = basic;
    const lines = components
      .filter((c) => c.payrollInclude !== false && c.isActive !== false)
      .map((c) => {
        let amount = d(0);
        if (String(c.calcMethod) === 'PERCENT') {
          const base =
            String(c.calcBase ?? 'BASIC').toUpperCase() === 'GROSS'
              ? total
              : basic;
          amount = base.mul(Number(c.percent ?? 0) / 100).toDecimalPlaces(2);
        } else {
          amount = d(c.amount as number);
        }
        const type = String(c.componentType ?? 'ALLOWANCE');
        if (type === 'DEDUCTION') total = total.sub(amount);
        else if (type !== 'EMPLOYER_CONTRIBUTION') total = total.add(amount);
        if (c.gosiEligible && type !== 'DEDUCTION') {
          gosiBase = gosiBase.add(amount);
        }
        return {
          code: c.code,
          nameEn: c.nameEn,
          componentType: type,
          amount: amount.toNumber(),
        };
      });
    return {
      basic: basic.toNumber(),
      lines,
      estimatedGross: total.toNumber(),
      estimatedGosiBase: gosiBase.toNumber(),
      note: 'Preview uses structure formulas + provided basic — not an official payslip.',
    };
  }

  // ——— Salary revisions ———
  listRevisions(user: AuthUser, status?: string) {
    assertPermission(user, 'payroll.read');
    return this.prisma.salaryRevision.findMany({
      where: {
        companyId: requireCompanyId(user),
        ...(status ? { status } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        structure: { select: { id: true, code: true, nameEn: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRevision(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const employeeId = String(body.employeeId);
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new BadRequestException('Employee not found');
    return this.prisma.salaryRevision.create({
      data: {
        companyId,
        employeeId,
        structureId: (body.structureId as string) || null,
        status: 'DRAFT',
        reason: (body.reason as string) || null,
        effectiveFrom: new Date(String(body.effectiveFrom ?? new Date())),
        retroactive: Boolean(body.retroactive),
        previousBasic: d(emp.basicSalary),
        previousHousing: d(emp.housingAllowance),
        previousTransport: d(emp.transportAllowance),
        previousOther: d(emp.otherAllowances),
        newBasic: d(body.newBasic as number),
        newHousing: d((body.newHousing as number) ?? emp.housingAllowance),
        newTransport: d(
          (body.newTransport as number) ?? emp.transportAllowance,
        ),
        newOther: d((body.newOther as number) ?? emp.otherAllowances),
        currency: emp.salaryCurrency ?? 'SAR',
        createdByUserId: user.userId,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
    });
  }

  async transitionRevision(
    user: AuthUser,
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'apply' | 'cancel',
  ) {
    const companyId = requireCompanyId(user);
    const rev = await this.prisma.salaryRevision.findFirst({
      where: { id, companyId },
    });
    if (!rev) throw new BadRequestException('Revision not found');

    if (action === 'submit') {
      assertPermission(user, 'payroll.run');
      if (rev.status !== 'DRAFT') throw new BadRequestException('Must be DRAFT');
      return this.prisma.salaryRevision.update({
        where: { id },
        data: { status: 'SUBMITTED', submittedAt: new Date() },
      });
    }
    if (action === 'approve') {
      assertPermission(user, 'payroll.approve');
      if (rev.status !== 'SUBMITTED') {
        throw new BadRequestException('Must be SUBMITTED');
      }
      return this.prisma.salaryRevision.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedAt: new Date(),
          approvedByUserId: user.userId,
        },
      });
    }
    if (action === 'reject' || action === 'cancel') {
      assertPermission(user, 'payroll.approve');
      return this.prisma.salaryRevision.update({
        where: { id },
        data: { status: action === 'reject' ? 'REJECTED' : 'CANCELLED' },
      });
    }
    // apply
    assertPermission(user, 'payroll.run');
    if (rev.status !== 'APPROVED') {
      throw new BadRequestException('Must be APPROVED to apply');
    }
    return this.prisma.$transaction(async (tx) => {
      // Close open history row
      await tx.employeeCompensationHistory.updateMany({
        where: { employeeId: rev.employeeId, effectiveTo: null },
        data: { effectiveTo: rev.effectiveFrom },
      });
      await tx.employeeCompensationHistory.create({
        data: {
          companyId,
          employeeId: rev.employeeId,
          effectiveFrom: rev.effectiveFrom,
          basicSalary: rev.newBasic,
          housingAllowance: rev.newHousing,
          transportAllowance: rev.newTransport,
          otherAllowances: rev.newOther,
          currency: rev.currency,
          reason: rev.reason ?? 'Salary revision',
          changedByUserId: user.userId,
        },
      });
      await tx.employee.update({
        where: { id: rev.employeeId },
        data: {
          basicSalary: rev.newBasic,
          housingAllowance: rev.newHousing,
          transportAllowance: rev.newTransport,
          otherAllowances: rev.newOther,
          salaryEffectiveDate: rev.effectiveFrom,
        },
      });
      if (rev.structureId) {
        await tx.employeeSalaryAssignment.updateMany({
          where: {
            employeeId: rev.employeeId,
            companyId,
            effectiveTo: null,
          },
          data: { effectiveTo: rev.effectiveFrom },
        });
        await tx.employeeSalaryAssignment.create({
          data: {
            companyId,
            employeeId: rev.employeeId,
            structureId: rev.structureId,
            effectiveFrom: rev.effectiveFrom,
          },
        });
      }
      if (rev.retroactive) {
        const delta = d(rev.newBasic)
          .add(d(rev.newHousing))
          .add(d(rev.newTransport))
          .add(d(rev.newOther))
          .sub(d(rev.previousBasic))
          .sub(d(rev.previousHousing))
          .sub(d(rev.previousTransport))
          .sub(d(rev.previousOther));
        if (!delta.eq(0)) {
          await tx.payrollAdjustment.create({
            data: {
              companyId,
              employeeId: rev.employeeId,
              adjType: delta.gt(0) ? 'RETRO' : 'DEDUCTION',
              code: 'SALARY_REVISION_RETRO',
              description: `Retro from revision ${rev.id}`,
              amount: delta.abs(),
              status: 'PENDING',
            },
          });
        }
      }
      return tx.salaryRevision.update({
        where: { id },
        data: { status: 'APPLIED', appliedAt: new Date() },
        include: {
          employee: {
            select: {
              id: true,
              employeeNumber: true,
              firstNameEn: true,
              lastNameEn: true,
            },
          },
        },
      });
    });
  }

  // ——— Adjustments ———
  listAdjustments(user: AuthUser, status?: string) {
    assertPermission(user, 'payroll.read');
    return this.prisma.payrollAdjustment.findMany({
      where: {
        companyId: requireCompanyId(user),
        ...(status ? { status } : {}),
      },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Day rate helpers for Malachite-style Absent / Late deductions.
   * Absent = full package / 30 × days; Late = (package / 30 / 8) × hours.
   */
  private async resolveEmployeePackageRate(
    companyId: string,
    employeeId: string,
    asOf = new Date(),
  ) {
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId },
      include: {
        compensationHistory: { orderBy: { effectiveFrom: 'desc' } },
      },
    });
    if (!emp) throw new NotFoundException('Employee not found');
    const comp = resolveCompensation({
      periodEnd: asOf,
      current: {
        basicSalary: emp.basicSalary,
        housingAllowance: emp.housingAllowance,
        transportAllowance: emp.transportAllowance,
        otherAllowances: emp.otherAllowances,
      },
      history: emp.compensationHistory,
    });
    const packageMonthly = comp.basic
      .add(comp.housing)
      .add(comp.transport)
      .add(comp.other);
    const packageDaily = packageMonthly.div(30).toDecimalPlaces(2);
    const basicDaily = comp.basic.div(30).toDecimalPlaces(2);
    return {
      employee: emp,
      comp,
      packageMonthly,
      packageDaily,
      basicDaily,
      lateHourly: packageDaily.div(8).toDecimalPlaces(4),
    };
  }

  async previewAdjustmentAmount(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const employeeId = String(body.employeeId ?? '');
    if (!employeeId) throw new BadRequestException('employeeId required');
    const code = String(body.code ?? 'GENERAL').toUpperCase();
    const days = Math.max(0, Number(body.days ?? 1) || 0);
    const hours = Math.max(0, Number(body.hours ?? 0) || 0);
    const rates = await this.resolveEmployeePackageRate(companyId, employeeId);
    let amount = new Prisma.Decimal(0);
    let formula = '';
    if (code === 'ABSENT' || code === 'ABSENT_DEDUCTION') {
      amount = rates.packageDaily.mul(days || 1).toDecimalPlaces(2);
      formula = `${rates.packageDaily.toNumber()} × ${days || 1} day(s) (package/30)`;
    } else if (code === 'LATE' || code === 'LATE_DEDUCTION') {
      amount = rates.lateHourly.mul(hours || 1).toDecimalPlaces(2);
      formula = `${rates.lateHourly.toNumber()} × ${hours || 1} hour(s)`;
    } else {
      amount = d(body.amount as number);
      formula = 'manual';
    }
    return {
      employeeId,
      code,
      days: days || 1,
      hours,
      packageMonthly: rates.packageMonthly.toNumber(),
      packageDailyRate: rates.packageDaily.toNumber(),
      basicDailyRate: rates.basicDaily.toNumber(),
      lateHourlyRate: rates.lateHourly.toNumber(),
      amount: amount.toNumber(),
      formula,
    };
  }

  async createAdjustment(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const employeeId = String(body.employeeId ?? '');
    if (!employeeId) throw new BadRequestException('employeeId required');

    const adjType = String(body.adjType ?? 'DEDUCTION').toUpperCase();
    if (!['EARNING', 'DEDUCTION', 'RETRO'].includes(adjType)) {
      throw new BadRequestException('adjType must be EARNING, DEDUCTION, or RETRO');
    }
    const code = String(body.code ?? 'GENERAL').toUpperCase();
    let amount = body.amount != null ? d(body.amount as number) : null;
    const days = Math.max(0, Number(body.days ?? 0) || 0);
    const hours = Math.max(0, Number(body.hours ?? 0) || 0);
    const autoCalculate = body.autoCalculate !== false;

    let description =
      (body.description as string) ||
      (body.notes as string) ||
      null;

    if (
      autoCalculate &&
      (amount == null || amount.eq(0)) &&
      (code === 'ABSENT' ||
        code === 'ABSENT_DEDUCTION' ||
        code === 'LATE' ||
        code === 'LATE_DEDUCTION')
    ) {
      const rates = await this.resolveEmployeePackageRate(companyId, employeeId);
      if (code === 'ABSENT' || code === 'ABSENT_DEDUCTION') {
        const dCount = days > 0 ? days : 1;
        amount = rates.packageDaily.mul(dCount).toDecimalPlaces(2);
        description =
          description ||
          `Absent deduction · ${dCount} day(s) × ${rates.packageDaily.toNumber()} (package/30)`;
      } else {
        const hCount = hours > 0 ? hours : 1;
        amount = rates.lateHourly.mul(hCount).toDecimalPlaces(2);
        description =
          description ||
          `Late deduction · ${hCount} hour(s) × ${rates.lateHourly.toNumber()}`;
      }
    }

    if (amount == null) {
      throw new BadRequestException('amount is required');
    }
    if (amount.lte(0)) {
      throw new BadRequestException('amount must be greater than zero');
    }

    let runId = body.runId != null ? String(body.runId) : null;
    let periodYear =
      body.periodYear != null ? Number(body.periodYear) : null;
    let periodMonth =
      body.periodMonth != null ? Number(body.periodMonth) : null;

    if (runId) {
      const run = await this.prisma.payrollRun.findFirst({
        where: { id: runId, companyId },
        include: { period: true },
      });
      if (!run) throw new BadRequestException('Payroll run not found');
      if (['LOCKED', 'EXPORTED', 'CANCELLED'].includes(run.status)) {
        throw new BadRequestException(
          'Cannot add adjustments to a locked/exported/cancelled run',
        );
      }
      periodYear = periodYear ?? run.period.year;
      periodMonth = periodMonth ?? run.period.month;
    }

    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    return this.prisma.payrollAdjustment.create({
      data: {
        companyId,
        employeeId,
        runId,
        adjType,
        code,
        description,
        amount,
        periodYear,
        periodMonth,
        status: 'PENDING',
      },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
    });
  }

  async cancelAdjustment(user: AuthUser, id: string) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const adj = await this.prisma.payrollAdjustment.findFirst({
      where: { id, companyId },
    });
    if (!adj) throw new NotFoundException('Adjustment not found');
    if (adj.status === 'CANCELLED') return adj;
    if (adj.id.startsWith('att-')) {
      throw new BadRequestException(
        'Attendance-derived deductions are cleared by recalculating the run after fixing attendance',
      );
    }
    return this.prisma.payrollAdjustment.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  // ——— Benefits ———
  listBenefitPlans(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.benefitPlan.findMany({
      where: { companyId: requireCompanyId(user) },
      include: { _count: { select: { enrollments: true } } },
      orderBy: { code: 'asc' },
    });
  }

  async getBenefitPlan(user: AuthUser, id: string) {
    assertPermission(user, 'payroll.read');
    const companyId = requireCompanyId(user);
    const plan = await this.prisma.benefitPlan.findFirst({
      where: { id, companyId },
      include: { _count: { select: { enrollments: true } } },
    });
    if (!plan) throw new NotFoundException('Benefit plan not found');
    return plan;
  }

  async upsertBenefitPlan(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const code = String(body.code);
    return this.prisma.benefitPlan.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'OTHER'),
        employerCost: d(body.employerCost as number),
        employeeCost: d(body.employeeCost as number),
        payrollDeduct: body.payrollDeduct !== false,
        isActive: body.isActive !== false,
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'OTHER'),
        employerCost: d(body.employerCost as number),
        employeeCost: d(body.employeeCost as number),
        payrollDeduct: body.payrollDeduct !== false,
        isActive: body.isActive !== false,
      },
    });
  }

  async updateBenefitPlan(
    user: AuthUser,
    id: string,
    body: Record<string, unknown>,
  ) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.benefitPlan.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Benefit plan not found');

    const nextCode =
      body.code != null && String(body.code).trim()
        ? String(body.code).trim()
        : existing.code;
    if (nextCode !== existing.code) {
      const clash = await this.prisma.benefitPlan.findFirst({
        where: { companyId, code: nextCode, NOT: { id } },
      });
      if (clash) {
        throw new BadRequestException(`Plan code already exists: ${nextCode}`);
      }
    }

    return this.prisma.benefitPlan.update({
      where: { id },
      data: {
        code: nextCode,
        nameEn: String(body.nameEn ?? existing.nameEn),
        nameAr:
          body.nameAr !== undefined
            ? (body.nameAr as string) || null
            : existing.nameAr,
        category: String(body.category ?? existing.category),
        employerCost:
          body.employerCost != null
            ? d(body.employerCost as number)
            : existing.employerCost,
        employeeCost:
          body.employeeCost != null
            ? d(body.employeeCost as number)
            : existing.employeeCost,
        payrollDeduct:
          body.payrollDeduct != null
            ? body.payrollDeduct !== false
            : existing.payrollDeduct,
        isActive:
          body.isActive != null ? body.isActive !== false : existing.isActive,
      },
    });
  }

  async enrollBenefit(user: AuthUser, body: Record<string, unknown>) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    return this.prisma.employeeBenefit.create({
      data: {
        companyId,
        employeeId: String(body.employeeId),
        planId: String(body.planId),
        effectiveFrom: new Date(String(body.effectiveFrom ?? new Date())),
        employeeCost:
          body.employeeCost != null ? d(body.employeeCost as number) : null,
        employerCost:
          body.employerCost != null ? d(body.employerCost as number) : null,
      },
      include: { plan: true },
    });
  }

  listEmployeeBenefits(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.employeeBenefit.findMany({
      where: { companyId: requireCompanyId(user), status: 'ACTIVE' },
      include: {
        plan: true,
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ——— Loans ———
  listLoans(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.employeeLoan.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        installments: { orderBy: { sequence: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async myLoans(user: AuthUser) {
    assertPermission(user, 'self_service.read');
    const companyId = requireCompanyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { companyId, userId: user.userId, deletedAt: null },
    });
    if (!emp) return [];
    return this.prisma.employeeLoan.findMany({
      where: { companyId, employeeId: emp.id },
      include: { installments: { orderBy: { sequence: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async myPayslips(user: AuthUser) {
    assertPermission(user, 'self_service.read');
    const companyId = requireCompanyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { companyId, userId: user.userId, deletedAt: null },
    });
    if (!emp) return [];
    return this.prisma.payslip.findMany({
      where: { companyId, employeeId: emp.id },
      include: { run: { include: { period: true } } },
      orderBy: { issuedAt: 'desc' },
    });
  }

  // ——— EOS / GOSI (existing) ———
  listEos(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.finalSettlement.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async calculateEos(
    user: AuthUser,
    data: { employeeId: string; lastWorkingDay: string },
  ) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    const employee = await this.prisma.employee.findFirst({
      where: { id: data.employeeId, companyId, deletedAt: null },
    });
    if (!employee) throw new BadRequestException('Employee not found');

    const lastWorkingDay = new Date(data.lastWorkingDay);
    const hireDate = employee.hireDate ?? employee.createdAt;
    const years = yearsBetween(hireDate, lastWorkingDay);
    const basic = d(employee.basicSalary);
    const dailyRate = basic.div(30);

    let eosAmount: Prisma.Decimal;
    if (years < 5) {
      eosAmount = basic.mul(0.5).mul(years);
    } else {
      eosAmount = basic.mul(0.5).mul(5).add(basic.mul(years - 5));
    }
    eosAmount = eosAmount.toDecimalPlaces(2);

    const unpaidLeaves = await this.prisma.leaveRequest.findMany({
      where: {
        companyId,
        employeeId: employee.id,
        status: 'APPROVED',
        OR: [
          { leaveType: { code: { contains: 'UNPAID', mode: 'insensitive' } } },
          { leaveType: { nameEn: { contains: 'Unpaid', mode: 'insensitive' } } },
          { leaveType: { paid: false } },
        ],
      },
    });
    const unpaidLeaveDays = Math.round(
      unpaidLeaves.reduce((sum, l) => sum + l.days, 0),
    );
    const unpaidLeaveDeduction = dailyRate
      .mul(unpaidLeaveDays)
      .toDecimalPlaces(2);
    const netPayable = eosAmount.sub(unpaidLeaveDeduction).toDecimalPlaces(2);

    const formulaNotes =
      years < 5
        ? `Saudi demo EOS: 0.5 × basic × years (${years.toFixed(2)} yrs)`
        : `Saudi demo EOS: 0.5×basic×5 + 1×basic×(years-5); years=${years.toFixed(2)}`;

    return this.prisma.finalSettlement.create({
      data: {
        companyId,
        employeeId: employee.id,
        lastWorkingDay,
        yearsOfService: Math.round(years * 100) / 100,
        basicSalary: basic,
        eosAmount,
        unpaidLeaveDays,
        unpaidLeaveDeduction,
        netPayable,
        formulaNotes,
        calculatedById: user.userId,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
    });
  }

  listGosiConfig(user: AuthUser) {
    assertPermission(user, 'payroll.read');
    return this.prisma.gosiConfig.findMany({
      where: { companyId: requireCompanyId(user) },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async upsertGosiConfig(
    user: AuthUser,
    body: {
      employeeRatePct: number;
      employerRatePct: number;
      contributableBase?: string;
      effectiveFrom?: string;
      legalReviewNote?: string;
    },
  ) {
    assertPermission(user, 'payroll.run');
    const companyId = requireCompanyId(user);
    if (!(body.employeeRatePct >= 0) || !(body.employerRatePct >= 0)) {
      throw new BadRequestException('GOSI rates must be non-negative');
    }
    await this.prisma.gosiConfig.updateMany({
      where: { companyId, isActive: true },
      data: { isActive: false },
    });
    return this.prisma.gosiConfig.create({
      data: {
        companyId,
        employeeRatePct: body.employeeRatePct,
        employerRatePct: body.employerRatePct,
        contributableBase: body.contributableBase ?? 'BASIC_HOUSING',
        effectiveFrom: body.effectiveFrom
          ? new Date(body.effectiveFrom)
          : new Date(),
        legalReviewNote:
          body.legalReviewNote ??
          'Rates require legal/payroll validation before production',
        isActive: true,
      },
    });
  }
}
