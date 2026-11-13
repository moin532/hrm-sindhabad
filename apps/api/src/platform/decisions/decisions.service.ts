import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';
import {
  DECISION_META,
  DECISION_TYPES,
  WORKFLOW_STEPS,
  type DecisionType,
} from './decision-types';

function d(n: number | Prisma.Decimal | null | undefined) {
  return new Prisma.Decimal(n ?? 0);
}

@Injectable()
export class DecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertRead(user: AuthUser) {
    if (
      !user.permissions.includes('decisions.read') &&
      !user.permissions.includes('decisions.write') &&
      !user.permissions.includes('employees.read') &&
      !user.permissions.includes('employee_relations.read') &&
      !user.permissions.includes('workflows.act')
    ) {
      assertPermission(user, 'decisions.read');
    }
  }

  private assertWrite(user: AuthUser) {
    if (
      !user.permissions.includes('decisions.write') &&
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('employee_relations.write')
    ) {
      assertPermission(user, 'decisions.write');
    }
  }

  types() {
    return DECISION_TYPES.map((code) => ({ code, ...DECISION_META[code] }));
  }

  /**
   * Compensation snapshot for Change Salary / Promotion wizards.
   * Always returns the selected employee's live DB values (not hardcoded).
   */
  async employeeCompensation(user: AuthUser, employeeId: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
      select: {
        id: true,
        employeeNumber: true,
        firstNameEn: true,
        lastNameEn: true,
        firstNameAr: true,
        lastNameAr: true,
        jobTitleEn: true,
        hireDate: true,
        status: true,
        basicSalary: true,
        housingAllowance: true,
        transportAllowance: true,
        otherAllowances: true,
        department: { select: { id: true, nameEn: true, code: true } },
        compensationHistory: {
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
          select: {
            basicSalary: true,
            housingAllowance: true,
            transportAllowance: true,
            otherAllowances: true,
            currency: true,
            effectiveFrom: true,
            reason: true,
          },
        },
      },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const hist = emp.compensationHistory[0] ?? null;
    const basic = Number(emp.basicSalary ?? hist?.basicSalary ?? 0);
    const housing = Number(emp.housingAllowance ?? hist?.housingAllowance ?? 0);
    const transport = Number(
      emp.transportAllowance ?? hist?.transportAllowance ?? 0,
    );
    const other = Number(
      (emp as { otherAllowances?: unknown }).otherAllowances ??
        hist?.otherAllowances ??
        0,
    );
    const socialInsuranceRate = 0.0975;
    const socialInsurance = Math.round(basic * socialInsuranceRate * 100) / 100;
    const totalSalary = basic + housing + transport + other;
    const netSalary = Math.round((totalSalary - socialInsurance) * 100) / 100;

    return {
      employee: {
        id: emp.id,
        employeeNumber: emp.employeeNumber,
        firstNameEn: emp.firstNameEn,
        lastNameEn: emp.lastNameEn,
        firstNameAr: emp.firstNameAr,
        lastNameAr: emp.lastNameAr,
        jobTitleEn: emp.jobTitleEn,
        hireDate: emp.hireDate,
        status: emp.status,
        department: emp.department,
      },
      source: emp.basicSalary != null ? 'employee' : hist ? 'history' : 'empty',
      currency: hist?.currency ?? 'SAR',
      lastChange: hist
        ? {
            effectiveFrom: hist.effectiveFrom,
            reason: hist.reason,
          }
        : null,
      current: {
        basicSalary: basic,
        housingAllowance: housing,
        transportAllowance: transport,
        otherAllowances: other,
        socialInsuranceRate,
        socialInsurance,
        totalSalary,
        netSalary,
      },
    };
  }

  async list(
    user: AuthUser,
    query?: { type?: string; status?: string; employeeId?: string },
  ) {
    this.assertRead(user);
    const rows = await this.prisma.hrDecision.findMany({
      where: {
        companyId: this.companyId(user),
        ...(query?.type ? { decisionType: query.type } : {}),
        ...(query?.status ? { status: query.status } : {}),
        ...(query?.employeeId ? { employeeId: query.employeeId } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            departmentId: true,
            jobTitleEn: true,
            photoUrl: true,
            hireDate: true,
            createdAt: true,
            status: true,
            basicSalary: true,
            housingAllowance: true,
            transportAllowance: true,
            department: { select: { nameEn: true, code: true } },
          },
        },
        _count: { select: { comments: true, files: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });

    const creatorIds = [
      ...new Set(
        rows
          .map((r) => r.createdByUserId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const creators =
      creatorIds.length === 0
        ? []
        : await this.prisma.user.findMany({
            where: { id: { in: creatorIds } },
            select: {
              id: true,
              fullNameEn: true,
              fullNameAr: true,
              email: true,
            },
          });
    const byId = new Map(creators.map((u) => [u.id, u]));

    return rows.map((r) => {
      const creator = r.createdByUserId
        ? byId.get(r.createdByUserId)
        : undefined;
      const hire = r.employee.hireDate ?? r.employee.createdAt;
      const end = r.effectiveDate ?? r.appliedAt ?? new Date();
      const service = this.serviceBreakdown(hire, end);
      const monthly =
        Number(r.employee.basicSalary ?? 0) +
        Number(r.employee.housingAllowance ?? 0) +
        Number(r.employee.transportAllowance ?? 0);
      const eos =
        r.decisionType === 'TERMINATE'
          ? this.estimateEosReward(monthly, service.totalYears)
          : null;
      const details = (r.details ?? {}) as Record<string, unknown>;
      return {
        ...r,
        createdBy: creator
          ? {
              id: creator.id,
              name:
                creator.fullNameEn ||
                creator.fullNameAr ||
                creator.email ||
                'User',
            }
          : null,
        yearsOfService: service,
        endOfServiceReward:
          details.endOfServiceReward != null
            ? Number(details.endOfServiceReward)
            : eos,
      };
    });
  }

  private serviceBreakdown(from: Date | null | undefined, to: Date) {
    if (!from || Number.isNaN(from.getTime())) {
      return { years: 0, months: 0, days: 0, totalYears: 0, label: '0 Years' };
    }
    let years = to.getUTCFullYear() - from.getUTCFullYear();
    let months = to.getUTCMonth() - from.getUTCMonth();
    let days = to.getUTCDate() - from.getUTCDate();
    if (days < 0) {
      months -= 1;
      const prev = new Date(
        Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 0),
      ).getUTCDate();
      days += prev;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    const totalYears = Math.max(0, years + months / 12 + days / 365);
    return {
      years: Math.max(0, years),
      months: Math.max(0, months),
      days: Math.max(0, days),
      totalYears,
      label: `${Math.max(0, years)} Years ${Math.max(0, months)} Months ${Math.max(0, days)} Days`,
    };
  }

  /** Simplified KSA-style EOS estimate (half-month × years under 5, full after). */
  private estimateEosReward(monthlyPackage: number, totalYears: number) {
    if (!monthlyPackage || totalYears <= 0) return 0;
    const y = Math.min(totalYears, 40);
    if (y <= 5) return Math.round(monthlyPackage * 0.5 * y * 100) / 100;
    return (
      Math.round(
        (monthlyPackage * 0.5 * 5 + monthlyPackage * (y - 5)) * 100,
      ) / 100
    );
  }

  async get(user: AuthUser, id: string) {
    this.assertRead(user);
    const row = await this.prisma.hrDecision.findFirst({
      where: { id, companyId: this.companyId(user) },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            departmentId: true,
            jobTitleEn: true,
            photoUrl: true,
            basicSalary: true,
            housingAllowance: true,
            transportAllowance: true,
            status: true,
            department: { select: { id: true, nameEn: true, code: true } },
            branch: { select: { id: true, nameEn: true } },
            manager: {
              select: {
                id: true,
                firstNameEn: true,
                lastNameEn: true,
                employeeNumber: true,
              },
            },
          },
        },
        steps: { orderBy: { sortOrder: 'asc' } },
        comments: { orderBy: { createdAt: 'asc' } },
        files: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!row) throw new NotFoundException('Decision not found');
    return row;
  }

  async create(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const decisionType = String(body.decisionType ?? '').toUpperCase();
    if (!DECISION_TYPES.includes(decisionType as DecisionType)) {
      throw new BadRequestException(
        `decisionType must be one of ${DECISION_TYPES.join(', ')}`,
      );
    }
    const employeeId = String(body.employeeId ?? '');
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new BadRequestException('Employee not found');

    const meta = DECISION_META[decisionType as DecisionType];
    const titleEn =
      String(body.titleEn ?? '').trim() ||
      `${meta.titleEn} — ${emp.firstNameEn} ${emp.lastNameEn}`;
    const details = (body.details as object) ?? {};
    const amount =
      body.amount != null ? d(body.amount as number) : undefined;
    const effectiveDate = body.effectiveDate
      ? new Date(String(body.effectiveDate))
      : null;
    const autoTransitionAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const decision = await this.prisma.hrDecision.create({
      data: {
        companyId,
        employeeId,
        decisionType,
        titleEn,
        titleAr: (body.titleAr as string) || meta.titleAr,
        status: 'DRAFT',
        reason: (body.reason as string) || null,
        effectiveDate,
        details,
        amount,
        currency: String(body.currency ?? 'SAR'),
        autoTransitionAt,
        createdByUserId: user.userId,
        steps: {
          create: WORKFLOW_STEPS.map((s, i) => ({
            stepKey: s.stepKey,
            labelEn: s.labelEn,
            labelAr: s.labelAr,
            status: i === 0 ? 'DONE' : 'PENDING',
            sortOrder: i,
            completedAt: i === 0 ? new Date() : null,
            actorUserId: i === 0 ? user.userId : null,
            actorName: i === 0 ? 'System Admin' : null,
            note: i === 0 ? 'Decision created' : null,
          })),
        },
      },
    });

    return this.get(user, decision.id);
  }

  async update(user: AuthUser, id: string, body: Record<string, unknown>) {
    this.assertWrite(user);
    const existing = await this.prisma.hrDecision.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!existing) throw new NotFoundException('Decision not found');
    if (['APPLIED', 'CANCELLED'].includes(existing.status)) {
      throw new BadRequestException('Decision is locked');
    }

    await this.prisma.hrDecision.update({
      where: { id },
      data: {
        reason:
          body.reason !== undefined
            ? (body.reason as string) || null
            : undefined,
        employeeJustification:
          body.employeeJustification !== undefined
            ? (body.employeeJustification as string) || null
            : undefined,
        managerJustification:
          body.managerJustification !== undefined
            ? (body.managerJustification as string) || null
            : undefined,
        hrNotes:
          body.hrNotes !== undefined
            ? (body.hrNotes as string) || null
            : undefined,
        details:
          body.details !== undefined
            ? (body.details as Prisma.InputJsonValue)
            : undefined,
        amount:
          body.amount !== undefined ? d(body.amount as number) : undefined,
        effectiveDate:
          body.effectiveDate !== undefined
            ? body.effectiveDate
              ? new Date(String(body.effectiveDate))
              : null
            : undefined,
        titleEn:
          body.titleEn !== undefined
            ? String(body.titleEn)
            : undefined,
      },
    });
    return this.get(user, id);
  }

  async submit(user: AuthUser, id: string) {
    this.assertWrite(user);
    const row = await this.get(user, id);
    if (!['DRAFT', 'WAITING_EMPLOYEE'].includes(row.status)) {
      throw new BadRequestException('Cannot submit from current status');
    }
    await this.advanceSteps(id, 'WAITING_EMPLOYEE', user);
    await this.prisma.hrDecision.update({
      where: { id },
      data: {
        status: 'WAITING_MANAGER',
        submittedAt: new Date(),
      },
    });
    await this.setActiveStep(id, 'WAITING_MANAGER');
    await this.notifyEmployee(row, 'Decision submitted — awaiting manager');
    return this.get(user, id);
  }

  async act(
    user: AuthUser,
    id: string,
    body: { action: 'APPROVE' | 'REJECT' | 'ADVANCE'; note?: string },
  ) {
    this.assertWrite(user);
    const row = await this.get(user, id);
    const action = String(body.action ?? '').toUpperCase();

    if (action === 'REJECT') {
      await this.prisma.hrDecision.update({
        where: { id },
        data: {
          status: 'REJECTED',
          decidedAt: new Date(),
          decidedByUserId: user.userId,
          hrNotes: body.note ?? row.hrNotes,
        },
      });
      await this.completeActiveSteps(id, 'SKIPPED');
      await this.notifyEmployee(row, 'Decision rejected');
      return this.get(user, id);
    }

    if (row.status === 'WAITING_MANAGER' || action === 'ADVANCE') {
      if (row.status === 'WAITING_MANAGER') {
        await this.markStepDone(id, 'WAITING_MANAGER', user, body.note);
        await this.prisma.hrDecision.update({
          where: { id },
          data: { status: 'WAITING_HR' },
        });
        await this.setActiveStep(id, 'WAITING_HR');
        return this.get(user, id);
      }
    }

    if (row.status === 'WAITING_HR' || action === 'APPROVE') {
      await this.markStepDone(id, 'WAITING_HR', user, body.note);
      await this.prisma.hrDecision.update({
        where: { id },
        data: {
          status: 'APPROVED',
          decidedAt: new Date(),
          decidedByUserId: user.userId,
          hrNotes: body.note ?? row.hrNotes,
        },
      });
      await this.applyDecision(user, id);
      await this.notifyEmployee(row, 'Decision approved and applied');
      return this.get(user, id);
    }

    throw new BadRequestException('Invalid action for current status');
  }

  async addComment(user: AuthUser, id: string, body: { body?: string }) {
    this.assertWrite(user);
    const text = String(body.body ?? '').trim();
    if (!text) throw new BadRequestException('body required');
    const row = await this.prisma.hrDecision.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!row) throw new NotFoundException('Decision not found');
    const author = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { fullNameEn: true },
    });
    await this.prisma.hrDecisionComment.create({
      data: {
        decisionId: id,
        authorUserId: user.userId,
        authorName: author?.fullNameEn ?? 'User',
        body: text,
      },
    });
    return this.get(user, id);
  }

  async addFile(
    user: AuthUser,
    id: string,
    body: {
      url?: string;
      mediaId?: string;
      originalName?: string;
      mimeType?: string;
    },
  ) {
    this.assertWrite(user);
    const row = await this.prisma.hrDecision.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!row) throw new NotFoundException('Decision not found');
    const url = String(body.url ?? '').trim();
    if (!url) throw new BadRequestException('url required');
    await this.prisma.hrDecisionFile.create({
      data: {
        decisionId: id,
        url,
        mediaId: body.mediaId ? String(body.mediaId) : null,
        originalName: String(body.originalName ?? 'file'),
        mimeType: body.mimeType ? String(body.mimeType) : null,
        uploadedById: user.userId,
      },
    });
    return this.get(user, id);
  }

  async myDecisions(user: AuthUser) {
    if (
      !user.permissions.includes('self_service.read') &&
      !user.permissions.includes('decisions.read')
    ) {
      assertPermission(user, 'self_service.read');
    }
    const me = await this.prisma.employee.findFirst({
      where: {
        companyId: this.companyId(user),
        userId: user.userId,
        deletedAt: null,
      },
    });
    if (!me) return [];
    return this.prisma.hrDecision.findMany({
      where: { companyId: this.companyId(user), employeeId: me.id },
      include: {
        steps: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { comments: true, files: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private async advanceSteps(
    id: string,
    toKey: string,
    user: AuthUser,
  ) {
    await this.markStepDone(id, 'ASSIGN', user, 'Submitted');
    await this.setActiveStep(id, toKey);
  }

  private async setActiveStep(decisionId: string, stepKey: string) {
    await this.prisma.hrDecisionStep.updateMany({
      where: { decisionId, status: 'ACTIVE' },
      data: { status: 'PENDING' },
    });
    await this.prisma.hrDecisionStep.updateMany({
      where: { decisionId, stepKey },
      data: { status: 'ACTIVE' },
    });
  }

  private async markStepDone(
    decisionId: string,
    stepKey: string,
    user: AuthUser,
    note?: string,
  ) {
    const author = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { fullNameEn: true },
    });
    await this.prisma.hrDecisionStep.updateMany({
      where: { decisionId, stepKey },
      data: {
        status: 'DONE',
        completedAt: new Date(),
        actorUserId: user.userId,
        actorName: author?.fullNameEn ?? 'User',
        note: note ?? null,
      },
    });
  }

  private async completeActiveSteps(decisionId: string, status: string) {
    await this.prisma.hrDecisionStep.updateMany({
      where: { decisionId, status: { in: ['ACTIVE', 'PENDING'] } },
      data: { status },
    });
  }

  private async applyDecision(user: AuthUser, id: string) {
    const row = await this.get(user, id);
    const companyId = this.companyId(user);
    const details = (row.details ?? {}) as Record<string, unknown>;
    const emp = row.employee;

    if (row.decisionType === 'TERMINATE') {
      await this.prisma.employee.update({
        where: { id: emp.id },
        data: { status: 'TERMINATED' },
      });
      await this.prisma.employeeLifecycleEvent.create({
        data: {
          companyId,
          employeeId: emp.id,
          eventType: 'TERMINATION',
          fromStatus: emp.status,
          toStatus: 'TERMINATED',
          summary: row.reason || 'Terminated via HR decision',
          metadata: { decisionId: id },
          actorUserId: user.userId,
        },
      });
    }

    if (row.decisionType === 'SUSPEND_SALARY') {
      await this.prisma.employee.update({
        where: { id: emp.id },
        data: { status: 'SUSPENDED' },
      });
      await this.prisma.employeeLifecycleEvent.create({
        data: {
          companyId,
          employeeId: emp.id,
          eventType: 'SALARY_SUSPEND',
          fromStatus: emp.status,
          toStatus: 'SUSPENDED',
          summary: row.reason || 'Salary suspended via HR decision',
          metadata: { decisionId: id, details } as Prisma.InputJsonValue,
          actorUserId: user.userId,
        },
      });
    }

    if (
      row.decisionType === 'CHANGE_SALARY' ||
      row.decisionType === 'PROMOTION'
    ) {
      const basic =
        details.basicSalary != null
          ? Number(details.basicSalary)
          : Number(emp.basicSalary ?? 0);
      const housing =
        details.housingAllowance != null
          ? Number(details.housingAllowance)
          : Number(emp.housingAllowance ?? 0);
      const transport =
        details.transportAllowance != null
          ? Number(details.transportAllowance)
          : Number(emp.transportAllowance ?? 0);
      await this.prisma.employee.update({
        where: { id: emp.id },
        data: {
          basicSalary: d(basic),
          housingAllowance: d(housing),
          transportAllowance: d(transport),
          ...(details.jobTitleEn
            ? { jobTitleEn: String(details.jobTitleEn) }
            : {}),
          ...(details.grade ? { grade: String(details.grade) } : {}),
        },
      });
      await this.prisma.employeeCompensationHistory.create({
        data: {
          companyId,
          employeeId: emp.id,
          basicSalary: d(basic),
          housingAllowance: d(housing),
          transportAllowance: d(transport),
          currency: row.currency,
          effectiveFrom: row.effectiveDate ?? new Date(),
          reason:
            row.decisionType === 'PROMOTION'
              ? row.reason || 'Promotion decision'
              : row.reason || 'Salary change decision',
          changedByUserId: user.userId,
        },
      });
      if (row.decisionType === 'PROMOTION') {
        await this.prisma.employeeLifecycleEvent.create({
          data: {
            companyId,
            employeeId: emp.id,
            eventType: 'PROMOTION',
            summary: row.reason || 'Promoted via HR decision',
            metadata: { decisionId: id, details } as Prisma.InputJsonValue,
            actorUserId: user.userId,
          },
        });
      }
    }

    if (row.decisionType === 'TRANSFER') {
      await this.prisma.employeeTransfer.create({
        data: {
          companyId,
          employeeId: emp.id,
          status: 'APPROVED',
          effectiveDate: row.effectiveDate ?? new Date(),
          fromDepartmentId: emp.departmentId,
          toDepartmentId: details.toDepartmentId
            ? String(details.toDepartmentId)
            : emp.departmentId,
          fromBranchId: emp.branch?.id ?? null,
          toBranchId: details.toBranchId
            ? String(details.toBranchId)
            : null,
          fromManagerId: emp.manager?.id ?? null,
          toManagerId: details.toManagerId
            ? String(details.toManagerId)
            : null,
          fromPositionId: null,
          toPositionId: details.toPositionId
            ? String(details.toPositionId)
            : null,
          reason: row.reason,
          requestedById: user.userId,
          approvedById: user.userId,
          decidedAt: new Date(),
        },
      });
      await this.prisma.employee.update({
        where: { id: emp.id },
        data: {
          ...(details.toDepartmentId
            ? { departmentId: String(details.toDepartmentId) }
            : {}),
          ...(details.toBranchId
            ? { branchId: String(details.toBranchId) }
            : {}),
          ...(details.toManagerId
            ? { managerId: String(details.toManagerId) }
            : {}),
          ...(details.toPositionId
            ? { positionId: String(details.toPositionId) }
            : {}),
        },
      });
    }

    if (row.decisionType === 'ABSENT_LATE_DEDUCTION') {
      await this.prisma.employeeLifecycleEvent.create({
        data: {
          companyId,
          employeeId: emp.id,
          eventType: 'ATTENDANCE_DEDUCTION',
          summary:
            row.reason ||
            `Late/Absent deduction ${row.amount ? Number(row.amount) : ''}`.trim(),
          metadata: {
            decisionId: id,
            details,
            amount: row.amount ? Number(row.amount) : null,
          } as Prisma.InputJsonValue,
          actorUserId: user.userId,
        },
      });
    }

    await this.prisma.hrDecisionStep.create({
      data: {
        decisionId: id,
        stepKey: 'APPLIED',
        labelEn: 'Applied',
        labelAr: 'تم التطبيق',
        status: 'DONE',
        sortOrder: 99,
        completedAt: new Date(),
        actorUserId: user.userId,
        note: 'Effects applied to employee record',
      },
    });

    await this.prisma.hrDecision.update({
      where: { id },
      data: { status: 'APPLIED', appliedAt: new Date() },
    });
  }

  private async notifyEmployee(
    row: { employeeId: string; titleEn: string; companyId: string },
    body: string,
  ) {
    const emp = await this.prisma.employee.findUnique({
      where: { id: row.employeeId },
      select: { userId: true },
    });
    if (!emp?.userId) return;
    await this.notifications.notify({
      userId: emp.userId,
      companyId: row.companyId,
      title: row.titleEn,
      body,
      href: '/employee/decisions',
      templateCode: 'HR_DECISION',
      channels: ['IN_APP', 'EMAIL'],
    });
  }
}
