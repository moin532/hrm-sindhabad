import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, EmploymentStatus, Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';

export type AccrualMode = 'MONTHLY' | 'ANNUAL' | 'NONE';

export type ParsedLeaveRules = {
  annualEntitlement?: number;
  accrual: {
    mode: AccrualMode;
    daysPerPeriod?: number;
  };
  carryForward: {
    enabled: boolean;
    maxDays?: number;
  };
  eligibility: {
    minMonthsOfService?: number;
    excludeProbation: boolean;
  };
  joiningDateProration: boolean;
};

const defaultRules = (): ParsedLeaveRules => ({
  accrual: { mode: 'MONTHLY' },
  carryForward: { enabled: false },
  eligibility: { excludeProbation: true },
  joiningDateProration: true,
});

@Injectable()
export class LeaveAccrualService {
  constructor(private readonly prisma: PrismaService) {}

  parseRules(rules: Prisma.JsonValue | null | undefined): ParsedLeaveRules {
    const base = defaultRules();
    if (rules === null || rules === undefined) return base;
    if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) {
      return base;
    }
    const r = rules as Record<string, unknown>;

    if (r.annualEntitlement !== undefined && r.annualEntitlement !== null) {
      const n = Number(r.annualEntitlement);
      if (Number.isFinite(n) && n >= 0) base.annualEntitlement = n;
    }

    const acc = r.accrual;
    if (acc && typeof acc === 'object' && !Array.isArray(acc)) {
      const a = acc as Record<string, unknown>;
      const mode = a.mode;
      if (mode === 'MONTHLY' || mode === 'ANNUAL' || mode === 'NONE') {
        base.accrual.mode = mode;
      }
      if (a.daysPerPeriod !== undefined && a.daysPerPeriod !== null) {
        const d = Number(a.daysPerPeriod);
        if (Number.isFinite(d) && d >= 0) base.accrual.daysPerPeriod = d;
      }
    }

    const cf = r.carryForward;
    if (cf && typeof cf === 'object' && !Array.isArray(cf)) {
      const c = cf as Record<string, unknown>;
      if (typeof c.enabled === 'boolean') base.carryForward.enabled = c.enabled;
      if (c.maxDays !== undefined && c.maxDays !== null) {
        const m = Number(c.maxDays);
        if (Number.isFinite(m) && m >= 0) base.carryForward.maxDays = m;
      }
    }

    const el = r.eligibility;
    if (el && typeof el === 'object' && !Array.isArray(el)) {
      const e = el as Record<string, unknown>;
      if (e.minMonthsOfService !== undefined && e.minMonthsOfService !== null) {
        const m = Number(e.minMonthsOfService);
        if (Number.isFinite(m) && m >= 0) base.eligibility.minMonthsOfService = m;
      }
      if (typeof e.excludeProbation === 'boolean') {
        base.eligibility.excludeProbation = e.excludeProbation;
      }
    }

    if (typeof r.joiningDateProration === 'boolean') {
      base.joiningDateProration = r.joiningDateProration;
    }

    return base;
  }

  private async rulesForLeaveType(
    companyId: string,
    leaveTypeId: string,
  ): Promise<ParsedLeaveRules> {
    const policy = await this.prisma.leavePolicy.findFirst({
      where: {
        companyId,
        leaveTypeId,
        isActive: true,
      },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (policy) {
      return this.parseRules(policy.rules as Prisma.JsonValue);
    }
    const lt = await this.prisma.leaveType.findFirst({
      where: { id: leaveTypeId, companyId },
    });
    const parsed = defaultRules();
    if (lt?.annualQuota != null) {
      parsed.annualEntitlement = Number(lt.annualQuota);
      parsed.accrual.mode = 'MONTHLY';
      parsed.accrual.daysPerPeriod = Number(lt.annualQuota) / 12;
    }
    return parsed;
  }

  async ensureBalance(
    companyId: string,
    employeeId: string,
    leaveTypeId: string,
    year: number,
  ) {
    const existing = await this.prisma.leaveBalance.findFirst({
      where: { companyId, employeeId, leaveTypeId, year },
    });
    if (existing) return existing;
    return this.prisma.leaveBalance.create({
      data: {
        companyId,
        employeeId,
        leaveTypeId,
        year,
        entitled: 0,
        used: 0,
        pending: 0,
      },
    });
  }

  private monthsBetween(from: Date, to: Date) {
    const y = to.getUTCFullYear() - from.getUTCFullYear();
    const m = to.getUTCMonth() - from.getUTCMonth();
    return y * 12 + m;
  }

  private prorationFactor(
    hireDate: Date,
    year: number,
    month: number,
    joiningDateProration: boolean,
  ): number {
    if (!joiningDateProration) return 1;
    const accrualStart = Date.UTC(year, month - 1, 1);
    const accrualEnd = Date.UTC(year, month, 0, 23, 59, 59, 999);
    const h = Date.UTC(
      hireDate.getUTCFullYear(),
      hireDate.getUTCMonth(),
      hireDate.getUTCDate(),
    );
    if (h <= accrualStart) return 1;
    if (h > accrualEnd) return 0;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDay = hireDate.getUTCDate();
    const eligibleDays = Math.max(0, daysInMonth - startDay + 1);
    return eligibleDays / daysInMonth;
  }

  async runMonthlyAccrual(
    user: AuthUser,
    input: { year: number; month: number; dryRun?: boolean; leaveTypeId?: string },
  ) {
    assertPermission(user, 'leave.approve');
    const companyId = requireCompanyId(user);

    const { year, month } = input;
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new BadRequestException('Invalid year/month');
    }

    const periodKey = `${year}-${String(month).padStart(2, '0')}`;
    const dryRun = Boolean(input.dryRun);

    const leaveTypes = await this.prisma.leaveType.findMany({
      where: {
        companyId,
        isActive: true,
        ...(input.leaveTypeId ? { id: input.leaveTypeId } : {}),
      },
    });
    if (leaveTypes.length === 0) {
      throw new BadRequestException('No leave types to accrue');
    }

    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: [EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE] },
      },
    });

    const results: Array<{
      employeeId: string;
      leaveTypeId: string;
      amount: number;
      skipped?: string;
    }> = [];

    for (const emp of employees) {
      for (const lt of leaveTypes) {
        const rules = await this.rulesForLeaveType(companyId, lt.id);
        if (rules.accrual.mode === 'NONE') {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'accrual mode NONE',
          });
          continue;
        }
        if (rules.accrual.mode === 'ANNUAL' && month !== 1) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'ANNUAL accrual only in January',
          });
          continue;
        }

        if (rules.eligibility.excludeProbation && emp.status === 'PROBATION') {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'probation excluded',
          });
          continue;
        }

        if (emp.hireDate) {
          const hire = new Date(emp.hireDate);
          const ref = new Date(Date.UTC(year, month - 1, 15));
          const months = this.monthsBetween(hire, ref);
          if (
            rules.eligibility.minMonthsOfService != null &&
            months < rules.eligibility.minMonthsOfService
          ) {
            results.push({
              employeeId: emp.id,
              leaveTypeId: lt.id,
              amount: 0,
              skipped: 'minMonthsOfService',
            });
            continue;
          }
        }

        let daysPer =
          rules.accrual.daysPerPeriod ??
          (rules.annualEntitlement != null ? rules.annualEntitlement / 12 : undefined);
        if (daysPer === undefined && lt.annualQuota != null) {
          daysPer = Number(lt.annualQuota) / 12;
        }
        if (daysPer === undefined || !Number.isFinite(daysPer) || daysPer <= 0) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'no daysPerPeriod',
          });
          continue;
        }

        if (rules.accrual.mode === 'ANNUAL') {
          daysPer = rules.annualEntitlement ?? Number(lt.annualQuota ?? 0);
          if (!Number.isFinite(daysPer) || daysPer <= 0) {
            results.push({
              employeeId: emp.id,
              leaveTypeId: lt.id,
              amount: 0,
              skipped: 'no annual entitlement',
            });
            continue;
          }
        }

        let amount = daysPer;
        if (emp.hireDate && rules.joiningDateProration) {
          amount *= this.prorationFactor(
            new Date(emp.hireDate),
            year,
            month,
            rules.joiningDateProration,
          );
        }
        amount = Math.round(amount * 1e6) / 1e6;
        if (amount <= 0) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'zero after proration',
          });
          continue;
        }

        const existing = await this.prisma.leaveLedgerEntry.findUnique({
          where: {
            companyId_employeeId_leaveTypeId_entryType_periodKey: {
              companyId,
              employeeId: emp.id,
              leaveTypeId: lt.id,
              entryType: 'ACCRUAL',
              periodKey,
            },
          },
        });
        if (existing && !existing.dryRun) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'already accrued',
          });
          continue;
        }
        if (existing && existing.dryRun && dryRun) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'dry run already recorded',
          });
          continue;
        }

        if (dryRun) {
          await this.prisma.leaveLedgerEntry.create({
            data: {
              companyId,
              employeeId: emp.id,
              leaveTypeId: lt.id,
              year,
              entryType: 'ACCRUAL',
              periodKey,
              amount,
              dryRun: true,
              reason: 'Monthly accrual dry run',
              metadata: { month, year } as Prisma.InputJsonValue,
              actorUserId: user.userId,
            },
          });
        } else {
          await this.prisma.$transaction(async (tx) => {
            const prior = await tx.leaveLedgerEntry.findUnique({
              where: {
                companyId_employeeId_leaveTypeId_entryType_periodKey: {
                  companyId,
                  employeeId: emp.id,
                  leaveTypeId: lt.id,
                  entryType: 'ACCRUAL',
                  periodKey,
                },
              },
            });
            if (prior?.dryRun) {
              await tx.leaveLedgerEntry.delete({ where: { id: prior.id } });
            }
            await tx.leaveLedgerEntry.create({
              data: {
                companyId,
                employeeId: emp.id,
                leaveTypeId: lt.id,
                year,
                entryType: 'ACCRUAL',
                periodKey,
                amount,
                dryRun: false,
                reason: 'Monthly accrual',
                metadata: { month, year } as Prisma.InputJsonValue,
                actorUserId: user.userId,
              },
            });
            const balance = await this.ensureBalanceTx(
              tx,
              companyId,
              emp.id,
              lt.id,
              year,
            );
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { entitled: { increment: amount } },
            });
          });
        }

        results.push({ employeeId: emp.id, leaveTypeId: lt.id, amount });
      }
    }

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: dryRun ? AuditAction.VIEW : AuditAction.APPROVE,
        entityType: 'LeaveAccrual',
        entityId: periodKey,
        summary: dryRun
          ? `Dry run monthly leave accrual ${periodKey}`
          : `Monthly leave accrual ${periodKey}`,
        metadata: { count: results.length, dryRun } as Prisma.InputJsonValue,
      },
    });

    return { periodKey, dryRun, results };
  }

  private async ensureBalanceTx(
    tx: Prisma.TransactionClient,
    companyId: string,
    employeeId: string,
    leaveTypeId: string,
    year: number,
  ) {
    const existing = await tx.leaveBalance.findFirst({
      where: { companyId, employeeId, leaveTypeId, year },
    });
    if (existing) return existing;
    return tx.leaveBalance.create({
      data: {
        companyId,
        employeeId,
        leaveTypeId,
        year,
        entitled: 0,
        used: 0,
        pending: 0,
      },
    });
  }

  async runCarryForward(
    user: AuthUser,
    input: { fromYear: number; toYear: number; dryRun?: boolean },
  ) {
    assertPermission(user, 'leave.approve');
    const companyId = requireCompanyId(user);
    const { fromYear, toYear } = input;
    if (toYear !== fromYear + 1) {
      throw new BadRequestException('toYear must be fromYear + 1');
    }
    const dryRun = Boolean(input.dryRun);
    const periodKey = `CF:${fromYear}→${toYear}`;

    const leaveTypes = await this.prisma.leaveType.findMany({
      where: { companyId, isActive: true },
    });

    const employees = await this.prisma.employee.findMany({
      where: { companyId, deletedAt: null },
      select: { id: true },
    });

    const results: Array<{
      employeeId: string;
      leaveTypeId: string;
      amount: number;
      skipped?: string;
    }> = [];

    for (const emp of employees) {
      for (const lt of leaveTypes) {
        const rules = await this.rulesForLeaveType(companyId, lt.id);
        if (!rules.carryForward.enabled) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'carry forward disabled',
          });
          continue;
        }

        const fromBal = await this.prisma.leaveBalance.findFirst({
          where: {
            companyId,
            employeeId: emp.id,
            leaveTypeId: lt.id,
            year: fromYear,
          },
        });
        if (!fromBal) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'no from-year balance',
          });
          continue;
        }

        const entitled = Number(fromBal.entitled);
        const used = Number(fromBal.used);
        const pending = Number(fromBal.pending);
        const unused = Math.max(0, entitled - used - pending);
        let transfer = unused;
        if (rules.carryForward.maxDays != null) {
          transfer = Math.min(transfer, rules.carryForward.maxDays);
        }
        transfer = Math.round(transfer * 1e6) / 1e6;
        if (transfer <= 0) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'nothing to carry',
          });
          continue;
        }

        const existing = await this.prisma.leaveLedgerEntry.findUnique({
          where: {
            companyId_employeeId_leaveTypeId_entryType_periodKey: {
              companyId,
              employeeId: emp.id,
              leaveTypeId: lt.id,
              entryType: 'CARRY_FORWARD',
              periodKey,
            },
          },
        });
        if (existing && !existing.dryRun) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'already carried forward',
          });
          continue;
        }
        if (existing && existing.dryRun && dryRun) {
          results.push({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            amount: 0,
            skipped: 'dry run already recorded',
          });
          continue;
        }

        if (dryRun) {
          await this.prisma.leaveLedgerEntry.create({
            data: {
              companyId,
              employeeId: emp.id,
              leaveTypeId: lt.id,
              year: toYear,
              entryType: 'CARRY_FORWARD',
              periodKey,
              amount: transfer,
              dryRun: true,
              reason: 'Carry forward dry run',
              metadata: { fromYear, toYear } as Prisma.InputJsonValue,
              actorUserId: user.userId,
            },
          });
        } else {
          await this.prisma.$transaction(async (tx) => {
            const prior = await tx.leaveLedgerEntry.findUnique({
              where: {
                companyId_employeeId_leaveTypeId_entryType_periodKey: {
                  companyId,
                  employeeId: emp.id,
                  leaveTypeId: lt.id,
                  entryType: 'CARRY_FORWARD',
                  periodKey,
                },
              },
            });
            if (prior?.dryRun) {
              await tx.leaveLedgerEntry.delete({ where: { id: prior.id } });
            }
            await tx.leaveLedgerEntry.create({
              data: {
                companyId,
                employeeId: emp.id,
                leaveTypeId: lt.id,
                year: toYear,
                entryType: 'CARRY_FORWARD',
                periodKey,
                amount: transfer,
                dryRun: false,
                reason: 'Carry forward',
                metadata: { fromYear, toYear } as Prisma.InputJsonValue,
                actorUserId: user.userId,
              },
            });
            const toBal = await this.ensureBalanceTx(
              tx,
              companyId,
              emp.id,
              lt.id,
              toYear,
            );
            await tx.leaveBalance.update({
              where: { id: toBal.id },
              data: { entitled: { increment: transfer } },
            });
          });
        }

        results.push({
          employeeId: emp.id,
          leaveTypeId: lt.id,
          amount: transfer,
        });
      }
    }

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: dryRun ? AuditAction.VIEW : AuditAction.UPDATE,
        entityType: 'LeaveCarryForward',
        entityId: periodKey,
        summary: dryRun
          ? `Dry run carry forward ${periodKey}`
          : `Carry forward ${periodKey}`,
        metadata: { dryRun } as Prisma.InputJsonValue,
      },
    });

    return { periodKey, dryRun, results };
  }

  async adjustBalance(
    user: AuthUser,
    input: {
      employeeId: string;
      leaveTypeId: string;
      year: number;
      amount: number;
      reason: string;
    },
  ) {
    assertPermission(user, 'leave.approve');
    const companyId = requireCompanyId(user);
    if (!input.reason?.trim()) {
      throw new BadRequestException('reason is required');
    }
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount === 0) {
      throw new BadRequestException('amount must be non-zero');
    }

    const emp = await this.prisma.employee.findFirst({
      where: { id: input.employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const lt = await this.prisma.leaveType.findFirst({
      where: { id: input.leaveTypeId, companyId },
    });
    if (!lt) throw new NotFoundException('Leave type not found');

    const periodKey = `ADJ:${input.year}:${Date.now()}`;

    await this.prisma.$transaction(async (tx) => {
      await tx.leaveLedgerEntry.create({
        data: {
          companyId,
          employeeId: input.employeeId,
          leaveTypeId: input.leaveTypeId,
          year: input.year,
          entryType: 'ADJUSTMENT',
          periodKey,
          amount,
          dryRun: false,
          reason: input.reason,
          actorUserId: user.userId,
        },
      });
      const balance = await this.ensureBalanceTx(
        tx,
        companyId,
        input.employeeId,
        input.leaveTypeId,
        input.year,
      );
      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: { entitled: { increment: amount } },
      });
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: AuditAction.UPDATE,
        entityType: 'LeaveBalance',
        entityId: `${input.employeeId}:${input.leaveTypeId}:${input.year}`,
        summary: `Leave balance adjusted by ${amount}`,
        metadata: { reason: input.reason } as Prisma.InputJsonValue,
      },
    });

    return { ok: true };
  }

  async ledger(user: AuthUser, employeeId?: string, year?: number) {
    assertPermission(user, 'leave.read');
    const companyId = requireCompanyId(user);

    return this.prisma.leaveLedgerEntry.findMany({
      where: {
        companyId,
        ...(employeeId ? { employeeId } : {}),
        ...(year !== undefined ? { year } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        leaveType: { select: { id: true, code: true, nameEn: true } },
      },
    });
  }
}
