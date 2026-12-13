import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuditAction, Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  requireCompanyId,
  assertPermission,
  assertAnyPermission,
} from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';
import { MailService } from '../../common/mail.service';
import { resolveEmployeeForUser } from '../../common/employee-link';
import { WorkflowRuntimeService } from '../workflows/workflow-runtime.service';

export type LeaveDecideDto = {
  approve?: boolean;
  action?: 'APPROVE' | 'REJECT' | 'RETURN';
  note?: string;
};

@Injectable()
export class LeaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly workflowRuntime: WorkflowRuntimeService,
    private readonly mail: MailService,
  ) {}

  private static readonly DEFAULT_LEAVE_TYPES: Array<{
    code: string;
    nameEn: string;
    nameAr: string;
    paid: boolean;
    annualQuota: number | null;
  }> = [
    {
      code: 'ANNUAL',
      nameEn: 'Annual Leave',
      nameAr: 'إجازة سنوية',
      paid: true,
      annualQuota: 21,
    },
    {
      code: 'SICK',
      nameEn: 'Sick Leave',
      nameAr: 'إجازة مرضية',
      paid: true,
      annualQuota: 30,
    },
    {
      code: 'ADMINISTRATIVE',
      nameEn: 'Administrative Leave',
      nameAr: 'إجازة إدارية',
      paid: true,
      annualQuota: null,
    },
    {
      code: 'UNPAID',
      nameEn: 'Unpaid Leave',
      nameAr: 'إجازة بدون راتب',
      paid: false,
      annualQuota: null,
    },
    {
      code: 'EID_FITR',
      nameEn: 'Eid Al-Fitr',
      nameAr: 'إجازة عيد الفطر',
      paid: true,
      annualQuota: null,
    },
    {
      code: 'EID_ADHA',
      nameEn: 'Eid Al-Adha',
      nameAr: 'إجازة عيد الأضحى',
      paid: true,
      annualQuota: null,
    },
  ];

  /** Seed missing defaults only — never overwrite admin edits. */
  private async ensureDefaultLeaveTypes(companyId: string) {
    for (const def of LeaveService.DEFAULT_LEAVE_TYPES) {
      const existing = await this.prisma.leaveType.findFirst({
        where: { companyId, code: def.code },
      });
      if (existing) continue;
      await this.prisma.leaveType.create({
        data: {
          companyId,
          code: def.code,
          nameEn: def.nameEn,
          nameAr: def.nameAr,
          paid: def.paid,
          annualQuota: def.annualQuota,
          isActive: true,
        },
      });
    }
  }

  async types(user: AuthUser, opts?: { includeInactive?: boolean }) {
    assertAnyPermission(user, [
      'leave.read',
      'leave.create',
      'self_service.read',
      'settings.read',
      'settings.write',
      'services.request.create',
    ]);
    const companyId = requireCompanyId(user);
    await this.ensureDefaultLeaveTypes(companyId);
    return this.prisma.leaveType.findMany({
      where: {
        companyId,
        ...(opts?.includeInactive ? {} : { isActive: true }),
      },
      orderBy: { nameEn: 'asc' },
    });
  }

  async createType(
    user: AuthUser,
    data: {
      code: string;
      nameEn: string;
      nameAr?: string;
      paid?: boolean;
      annualQuota?: number | null;
    },
  ) {
    assertAnyPermission(user, ['settings.write', 'leave.create']);
    const companyId = requireCompanyId(user);
    const code = data.code.trim().toUpperCase().replace(/\s+/g, '_');
    if (!code || !data.nameEn?.trim()) {
      throw new BadRequestException('code and nameEn are required');
    }
    const existing = await this.prisma.leaveType.findFirst({
      where: { companyId, code },
    });
    if (existing) {
      if (!existing.isActive) {
        return this.prisma.leaveType.update({
          where: { id: existing.id },
          data: {
            nameEn: data.nameEn.trim(),
            nameAr: (data.nameAr ?? data.nameEn).trim(),
            paid: data.paid ?? existing.paid,
            annualQuota:
              data.annualQuota === undefined
                ? existing.annualQuota
                : data.annualQuota,
            isActive: true,
          },
        });
      }
      throw new BadRequestException(`Leave type code "${code}" already exists`);
    }
    return this.prisma.leaveType.create({
      data: {
        companyId,
        code,
        nameEn: data.nameEn.trim(),
        nameAr: (data.nameAr ?? data.nameEn).trim(),
        paid: data.paid ?? true,
        annualQuota: data.annualQuota ?? null,
        isActive: true,
      },
    });
  }

  async updateType(
    user: AuthUser,
    id: string,
    data: {
      nameEn?: string;
      nameAr?: string;
      paid?: boolean;
      annualQuota?: number | null;
      isActive?: boolean;
      code?: string;
    },
  ) {
    assertAnyPermission(user, ['settings.write', 'leave.create']);
    const companyId = requireCompanyId(user);
    const row = await this.prisma.leaveType.findFirst({
      where: { id, companyId },
    });
    if (!row) throw new BadRequestException('Leave type not found');

    let nextCode = row.code;
    if (data.code !== undefined) {
      nextCode = data.code.trim().toUpperCase().replace(/\s+/g, '_');
      if (!nextCode) throw new BadRequestException('code is required');
      if (nextCode !== row.code) {
        const clash = await this.prisma.leaveType.findFirst({
          where: { companyId, code: nextCode, NOT: { id } },
        });
        if (clash) {
          throw new BadRequestException(
            `Leave type code "${nextCode}" already exists`,
          );
        }
      }
    }

    return this.prisma.leaveType.update({
      where: { id },
      data: {
        code: nextCode,
        ...(data.nameEn !== undefined ? { nameEn: data.nameEn.trim() } : {}),
        ...(data.nameAr !== undefined
          ? { nameAr: data.nameAr.trim() || row.nameAr }
          : {}),
        ...(data.paid !== undefined ? { paid: data.paid } : {}),
        ...(data.annualQuota !== undefined
          ? { annualQuota: data.annualQuota }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });
  }

  async deleteType(user: AuthUser, id: string) {
    assertAnyPermission(user, ['settings.write', 'leave.create']);
    const companyId = requireCompanyId(user);
    const row = await this.prisma.leaveType.findFirst({
      where: { id, companyId },
    });
    if (!row) throw new BadRequestException('Leave type not found');

    const inUse = await this.prisma.leaveRequest.count({
      where: { companyId, leaveTypeId: id },
    });
    if (inUse > 0) {
      // Soft-remove so historical requests keep their type
      return this.prisma.leaveType.update({
        where: { id },
        data: { isActive: false },
      });
    }
    await this.prisma.leaveType.delete({ where: { id } });
    return { ok: true, id };
  }

  async requests(user: AuthUser, status?: string) {
    assertAnyPermission(user, ['leave.read', 'self_service.read']);
    const companyId = requireCompanyId(user);
    const canSeeAll =
      user.permissions.includes('leave.read') ||
      user.permissions.includes('leave.approve') ||
      this.canActForAnyEmployee(user);

    let employeeId: string | undefined;
    if (!canSeeAll) {
      const linked = await resolveEmployeeForUser(
        this.prisma,
        companyId,
        user.userId,
      );
      if (!linked) {
        throw new ForbiddenException('No employee profile linked to this user');
      }
      employeeId = linked.id;
    }

    return this.prisma.leaveRequest.findMany({
      where: {
        companyId,
        ...(employeeId ? { employeeId } : {}),
        ...(status ? { status: status as never } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            firstNameAr: true,
            lastNameAr: true,
          },
        },
        leaveType: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  balances(user: AuthUser) {
    assertPermission(user, 'leave.read');
    const year = new Date().getUTCFullYear();
    return this.prisma.leaveBalance.findMany({
      where: { employee: { companyId: requireCompanyId(user) }, year },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        leaveType: true,
      },
    });
  }

  /** Wave 5 — approved leave calendar for company or team scope */
  async calendar(
    user: AuthUser,
    opts: { from?: string; to?: string; scope?: 'company' | 'team' },
  ) {
    assertPermission(user, 'leave.read');
    const companyId = requireCompanyId(user);
    const from = opts.from
      ? new Date(opts.from)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = opts.to
      ? new Date(opts.to)
      : new Date(new Date().getFullYear(), new Date().getMonth() + 2, 0);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException('Invalid from/to dates');
    }

    let employeeIds: string[] | undefined;
    if (opts.scope === 'team') {
      const me = await this.prisma.employee.findFirst({
        where: { companyId, userId: user.userId, deletedAt: null },
      });
      if (!me) {
        return { from, to, scope: 'team', items: [] };
      }
      const reports = await this.prisma.employee.findMany({
        where: { companyId, managerId: me.id, deletedAt: null },
        select: { id: true },
      });
      employeeIds = [me.id, ...reports.map((r) => r.id)];
    }

    const items = await this.prisma.leaveRequest.findMany({
      where: {
        companyId,
        status: 'APPROVED',
        startDate: { lte: to },
        endDate: { gte: from },
        ...(employeeIds ? { employeeId: { in: employeeIds } } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            departmentId: true,
          },
        },
        leaveType: {
          select: { id: true, code: true, nameEn: true, nameAr: true, paid: true },
        },
      },
      orderBy: { startDate: 'asc' },
    });

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      scope: opts.scope ?? 'company',
      items,
    };
  }

  private canActForAnyEmployee(user: AuthUser) {
    return (
      user.permissions.includes('leave.approve') ||
      user.permissions.includes('employees.write') ||
      user.permissions.includes('employees.update') ||
      user.permissions.includes('employees.create')
    );
  }

  private balanceYear(startDate: Date) {
    return startDate.getUTCFullYear();
  }

  async createRequest(
    user: AuthUser,
    data: {
      employeeId: string;
      leaveTypeId: string;
      startDate: string;
      endDate: string;
      days: number;
      reason?: string;
    },
  ) {
    assertAnyPermission(user, ['leave.create', 'self_service.read']);
    const companyId = requireCompanyId(user);
    await this.ensureDefaultLeaveTypes(companyId);

    const linked = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    if (!this.canActForAnyEmployee(user)) {
      if (!linked) {
        throw new ForbiddenException('No employee profile linked to this user');
      }
      data = { ...data, employeeId: linked.id };
    }

    const employee = await this.prisma.employee.findFirst({
      where: { id: data.employeeId, companyId, deletedAt: null },
    });
    if (!employee) throw new BadRequestException('Employee not found in company');

    const leaveType = await this.prisma.leaveType.findFirst({
      where: { id: data.leaveTypeId, companyId, isActive: true },
    });
    if (!leaveType) throw new BadRequestException('Leave type not found');

    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid leave dates');
    }
    if (endDate < startDate) {
      throw new BadRequestException('End date must be on or after start date');
    }
    const days = Number(data.days);
    if (!Number.isFinite(days) || days <= 0) {
      throw new BadRequestException('Days must be a positive number');
    }

    const overlap = await this.prisma.leaveRequest.findFirst({
      where: {
        companyId,
        employeeId: data.employeeId,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });
    if (overlap) {
      throw new BadRequestException(
        'Overlapping leave request already exists for these dates',
      );
    }

    const year = this.balanceYear(startDate);
    let balance = await this.prisma.leaveBalance.findFirst({
      where: {
        companyId,
        employeeId: data.employeeId,
        leaveTypeId: data.leaveTypeId,
        year,
      },
    });
    if (!balance) {
      balance = await this.prisma.leaveBalance.create({
        data: {
          companyId,
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          year,
          entitled: 0,
          used: 0,
          pending: 0,
        },
      });
    }
    const entitled = Number(balance.entitled);
    const available = entitled - Number(balance.used) - Number(balance.pending);
    if (entitled > 0 && available < days) {
      throw new BadRequestException(
        `Insufficient leave balance (available ${available}, requested ${days})`,
      );
    }

    const leaveWorkflowDef = await this.prisma.workflowDefinition.findFirst({
      where: {
        companyId,
        isActive: true,
        code: { contains: 'LEAVE', mode: 'insensitive' },
      },
      orderBy: { version: 'desc' },
    });

    const request = await this.prisma.$transaction(async (tx) => {
      const created = await tx.leaveRequest.create({
        data: {
          companyId,
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          startDate,
          endDate,
          days,
          reason: data.reason,
          status: 'PENDING',
        },
      });

      await tx.leaveBalance.update({
        where: { id: balance!.id },
        data: { pending: { increment: days } },
      });

      await tx.auditEvent.create({
        data: {
          userId: user.userId,
          companyId,
          action: AuditAction.CREATE,
          entityType: 'LeaveRequest',
          entityId: created.id,
          summary: `Leave request created (${days} day(s))`,
        },
      });

      return created;
    });

    if (leaveWorkflowDef) {
      await this.workflowRuntime.spawn({
        companyId,
        definitionId: leaveWorkflowDef.id,
        entityType: 'LeaveRequest',
        entityId: request.id,
        subjectEmployeeId: data.employeeId,
        payload: {
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          days,
          reason: data.reason,
        } as Prisma.InputJsonValue,
      });
    }

    const emp = await this.prisma.employee.findFirst({
      where: { id: data.employeeId, companyId },
      select: {
        firstNameEn: true,
        lastNameEn: true,
        email: true,
        personalEmail: true,
        user: { select: { email: true, id: true } },
      },
    });
    const employeeName = emp
      ? `${emp.firstNameEn} ${emp.lastNameEn}`.trim()
      : 'Employee';
    const dateSummary = `${startDate.toISOString().slice(0, 10)} → ${endDate
      .toISOString()
      .slice(0, 10)}`;
    const to = emp?.user?.email || emp?.email || emp?.personalEmail;
    if (to && emp) {
      void this.mail.sendRequestSubmitted({
        to,
        fullName: employeeName,
        requestType: 'Leave',
        summary: `${dateSummary} (${days} day(s))`,
        href: '/employee/leaves',
      });
      if (emp.user?.id) {
        void this.notifications.notify({
          userId: emp.user.id,
          companyId,
          title: 'Leave request submitted',
          body: `Your leave request (${days} day(s)) was submitted and is pending approval.`,
          href: '/employee/leaves',
          templateCode: 'LEAVE_SUBMITTED',
          channels: ['IN_APP'],
          dedupeKey: `leave:${request.id}:submitted:employee`,
        });
      }
    }

    await this.notifyLeaveApprovers(companyId, {
      requestId: request.id,
      employeeName,
      days,
      dateSummary,
      leaveTypeName: leaveType.nameEn,
      excludeUserId: user.userId,
    });

    return request;
  }

  private async notifyLeaveApprovers(
    companyId: string,
    opts: {
      requestId: string;
      employeeName: string;
      days: number;
      dateSummary: string;
      leaveTypeName?: string;
      excludeUserId?: string;
    },
  ) {
    const memberships = await this.prisma.companyMembership.findMany({
      where: { companyId, status: 'ACTIVE' },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } },
        },
        user: { select: { id: true, email: true, fullNameEn: true } },
      },
    });

    const title = `Leave request — ${opts.employeeName}`;
    const body = `${opts.employeeName} requested ${opts.days} day(s)${
      opts.leaveTypeName ? ` (${opts.leaveTypeName})` : ''
    }: ${opts.dateSummary}. Approve or reject in Leave.`;
    const href = `/leave?request=${opts.requestId}&status=PENDING`;

    for (const m of memberships) {
      if (opts.excludeUserId && m.userId === opts.excludeUserId) continue;
      const codes = m.role.permissions.map((p) => p.permission.code);
      if (!codes.includes('leave.approve')) continue;

      await this.notifications.notify({
        userId: m.userId,
        companyId,
        title,
        body,
        href,
        templateCode: 'LEAVE_PENDING_APPROVAL',
        channels: ['IN_APP'],
        dedupeKey: `leave:${opts.requestId}:submitted:${m.userId}`,
      });

      if (m.user?.email) {
        void this.mail.sendLeavePendingToApprover({
          to: m.user.email,
          approverName: m.user.fullNameEn || 'HR',
          employeeName: opts.employeeName,
          days: opts.days,
          dateSummary: opts.dateSummary,
          leaveTypeName: opts.leaveTypeName,
          href,
        });
      }
    }
  }

  async notifyEmployeeLeaveDecision(input: {
    companyId: string;
    employeeId: string;
    approved: boolean;
    days: number;
    startDate: Date;
    endDate: Date;
    leaveTypeId?: string;
    note?: string | null;
    cancelled?: boolean;
  }) {
    const emp = await this.prisma.employee.findFirst({
      where: { id: input.employeeId, companyId: input.companyId },
      select: {
        firstNameEn: true,
        lastNameEn: true,
        email: true,
        personalEmail: true,
        userId: true,
        user: { select: { id: true, email: true } },
      },
    });
    if (!emp) return;

    let leaveTypeName: string | undefined;
    if (input.leaveTypeId) {
      const lt = await this.prisma.leaveType.findFirst({
        where: { id: input.leaveTypeId },
        select: { nameEn: true },
      });
      leaveTypeName = lt?.nameEn;
    }

    const fullName = `${emp.firstNameEn} ${emp.lastNameEn}`.trim();
    const dateSummary = `${input.startDate.toISOString().slice(0, 10)} → ${input.endDate
      .toISOString()
      .slice(0, 10)}`;
    const statusLabel = input.cancelled
      ? 'returned'
      : input.approved
        ? 'approved'
        : 'rejected';
    const title = input.cancelled
      ? 'Leave returned'
      : input.approved
        ? 'Leave approved'
        : 'Leave rejected';
    const body =
      input.note ||
      (input.cancelled
        ? 'Your leave request was returned'
        : input.approved
          ? 'Your leave was approved'
          : 'Your leave was rejected');

    if (emp.userId) {
      await this.notifications.notify({
        userId: emp.userId,
        companyId: input.companyId,
        title,
        body: `${body} (${dateSummary}, ${input.days} day(s))`,
        href: '/employee/leaves',
        templateCode: `LEAVE_${statusLabel.toUpperCase()}`,
        channels: ['IN_APP'],
      });
    }

    const to = emp.user?.email || emp.email || emp.personalEmail;
    if (to && !input.cancelled) {
      void this.mail.sendLeaveDecision({
        to,
        fullName,
        approved: input.approved,
        days: input.days,
        dateSummary,
        leaveTypeName,
        note: input.note ?? undefined,
        href: '/employee/leaves',
      });
    }
  }

  private resolveDecideAction(dto: LeaveDecideDto): 'APPROVE' | 'REJECT' | 'RETURN' {
    if (dto.action) {
      return dto.action;
    }
    if (dto.approve === true) return 'APPROVE';
    if (dto.approve === false) return 'REJECT';
    throw new BadRequestException('approve or action is required');
  }

  async decide(user: AuthUser, id: string, dto: LeaveDecideDto) {
    assertPermission(user, 'leave.approve');
    const companyId = requireCompanyId(user);
    const request = await this.prisma.leaveRequest.findFirst({
      where: { id, companyId },
      include: { employee: { select: { userId: true } } },
    });
    if (!request || request.status !== 'PENDING') {
      throw new BadRequestException('Request not actionable');
    }
    if (request.employee.userId && request.employee.userId === user.userId) {
      throw new ForbiddenException('Cannot approve your own leave request');
    }

    const year = this.balanceYear(request.startDate);
    const action = this.resolveDecideAction(dto);

    const pendingWf = await this.prisma.workflowInstance.findFirst({
      where: {
        companyId,
        entityType: 'LeaveRequest',
        entityId: id,
        status: 'PENDING',
      },
    });

    if (pendingWf) {
      const wfAction =
        action === 'RETURN' ? 'RETURN' : action === 'APPROVE' ? 'APPROVE' : 'REJECT';
      let result = await this.workflowRuntime.act({
        user,
        companyId,
        instanceId: pendingWf.id,
        action: wfAction,
        comment: dto.note,
      });

      // Leave page Approve should finalize in one click for HR/admins
      // (MANAGER → HR multi-step still advances via workflows inbox for managers).
      if (
        action === 'APPROVE' &&
        result.ok &&
        !result.finalized &&
        user.permissions.includes('leave.approve')
      ) {
        for (let i = 0; i < 8 && result.ok && !result.finalized; i++) {
          const still = await this.prisma.workflowInstance.findFirst({
            where: { id: pendingWf.id, companyId, status: 'PENDING' },
            select: { id: true },
          });
          if (!still) break;
          result = await this.workflowRuntime.act({
            user,
            companyId,
            instanceId: pendingWf.id,
            action: 'APPROVE',
            comment: dto.note,
          });
        }
      }

      if (!result.finalized) {
        await this.prisma.auditEvent.create({
          data: {
            userId: user.userId,
            companyId,
            action: AuditAction.APPROVE,
            entityType: 'LeaveRequest',
            entityId: id,
            summary: 'Leave workflow advanced to next step',
          },
        });
        return { ok: true, pending: true, workflow: result };
      }

      const finalStatus =
        result.status === 'APPROVED'
          ? 'APPROVED'
          : result.status === 'CANCELLED'
            ? 'CANCELLED'
            : 'REJECTED';

      const updated = await this.prisma.$transaction(async (tx) => {
        const row = await tx.leaveRequest.update({
          where: { id },
          data: {
            status: finalStatus as never,
            reviewerNote: dto.note,
          },
        });

        const bal = await tx.leaveBalance.findFirst({
          where: {
            companyId,
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            year,
          },
        });
        if (bal) {
          if (finalStatus === 'APPROVED') {
            await tx.leaveBalance.update({
              where: { id: bal.id },
              data: {
                pending: { decrement: request.days },
                used: { increment: request.days },
              },
            });
          } else {
            await tx.leaveBalance.update({
              where: { id: bal.id },
              data: { pending: { decrement: request.days } },
            });
          }
        }

        await tx.auditEvent.create({
          data: {
            userId: user.userId,
            companyId,
            action:
              finalStatus === 'APPROVED'
                ? AuditAction.APPROVE
                : AuditAction.REJECT,
            entityType: 'LeaveRequest',
            entityId: id,
            summary: `Leave ${finalStatus.toLowerCase()} via workflow`,
          },
        });

        return row;
      });

      if (finalStatus === 'APPROVED') {
        await this.fireLeaveApprovedAutomation(companyId, id, request.days);
      }
      await this.notifyEmployeeLeaveDecision({
        companyId,
        employeeId: request.employeeId,
        approved: finalStatus === 'APPROVED',
        cancelled: finalStatus === 'CANCELLED',
        days: Number(request.days),
        startDate: request.startDate,
        endDate: request.endDate,
        leaveTypeId: request.leaveTypeId,
        note: dto.note,
      });

      return updated;
    }

    if (action === 'RETURN') {
      throw new BadRequestException('RETURN requires an active leave workflow');
    }

    const approve = action === 'APPROVE';

    const updated = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.leaveRequest.findFirst({
        where: { id, companyId, status: 'PENDING' },
      });
      if (!locked) throw new BadRequestException('Request already decided');

      const result = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: approve ? 'APPROVED' : 'REJECTED',
          reviewerNote: dto.note,
        },
      });

      const balance = await tx.leaveBalance.findFirst({
        where: {
          companyId,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          year,
        },
      });

      if (balance) {
        await tx.leaveBalance.update({
          where: { id: balance.id },
          data: {
            pending: { decrement: request.days },
            ...(approve ? { used: { increment: request.days } } : {}),
          },
        });
      }

      await tx.auditEvent.create({
        data: {
          userId: user.userId,
          companyId,
          action: approve ? AuditAction.APPROVE : AuditAction.REJECT,
          entityType: 'LeaveRequest',
          entityId: id,
          summary: `${approve ? 'Approved' : 'Rejected'} leave request`,
        },
      });

      await tx.workflowInstance.updateMany({
        where: {
          companyId,
          entityType: 'LeaveRequest',
          entityId: id,
          status: 'PENDING',
        },
        data: { status: approve ? 'APPROVED' : 'REJECTED' },
      });

      return result;
    });

    if (approve) {
      await this.fireLeaveApprovedAutomation(companyId, id, request.days);
    }
    await this.notifyEmployeeLeaveDecision({
      companyId,
      employeeId: request.employeeId,
      approved: approve,
      days: Number(request.days),
      startDate: request.startDate,
      endDate: request.endDate,
      leaveTypeId: request.leaveTypeId,
      note: dto.note,
    });

    return updated;
  }

  async cancel(user: AuthUser, id: string, note?: string) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.leaveRequest.findFirst({
      where: { id, companyId },
      include: { employee: { select: { userId: true, id: true } } },
    });
    if (!request) throw new BadRequestException('Leave request not found');
    if (request.status !== 'PENDING') {
      throw new BadRequestException('Only pending leave can be cancelled');
    }

    const linked = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    const isOwner = linked?.id === request.employeeId;
    const isHr = this.canActForAnyEmployee(user);
    if (!isOwner && !isHr) {
      throw new ForbiddenException('Not allowed to cancel this leave');
    }

    const year = this.balanceYear(request.startDate);

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          reviewerNote: note ?? request.reviewerNote,
        },
      });
      await tx.leaveBalance.updateMany({
        where: {
          companyId,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          year,
        },
        data: { pending: { decrement: request.days } },
      });
      await tx.workflowInstance.updateMany({
        where: {
          companyId,
          entityType: 'LeaveRequest',
          entityId: id,
          status: 'PENDING',
        },
        data: { status: 'REJECTED' },
      });
      await tx.auditEvent.create({
        data: {
          userId: user.userId,
          companyId,
          action: AuditAction.UPDATE,
          entityType: 'LeaveRequest',
          entityId: id,
          summary: 'Leave request cancelled',
        },
      });
      return result;
    });
  }

  private async fireLeaveApprovedAutomation(
    companyId: string,
    leaveRequestId: string,
    days: number,
  ) {
    const rules = await this.prisma.automationRule.findMany({
      where: {
        companyId,
        triggerType: 'LEAVE_APPROVED',
        channel: 'WHATSAPP',
        isActive: true,
      },
    });
    if (rules.length === 0) return;

    const memberships = await this.prisma.companyMembership.findMany({
      where: { companyId, status: 'ACTIVE' },
      select: { userId: true },
      take: 5,
    });

    for (const rule of rules) {
      // eslint-disable-next-line no-console
      console.log(
        `[automation] would send WA template=${rule.templateKey} trigger=LEAVE_APPROVED leaveRequestId=${leaveRequestId}`,
      );
      for (const m of memberships) {
        await this.notifications.notify({
          userId: m.userId,
          companyId,
          title: 'Automation would send WA',
          body: `${rule.name} (${rule.templateKey}) · leave approved (${days} day(s))`,
          href: '/communications',
        });
      }
    }
  }
}
