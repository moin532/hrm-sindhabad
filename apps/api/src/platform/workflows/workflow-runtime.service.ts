import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma, WorkflowStatus } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { NotificationsService } from '../../common/notifications.service';

export type WorkflowStepDef = {
  role: string;
  minAmount?: number;
};

const MANAGER_ALIASES = new Set([
  'MANAGER',
  'LINE_MANAGER',
  'REPORTING_MANAGER',
]);

const HR_ROLE_FALLBACK = new Set(['HR_HEAD', 'HR', 'ADMIN']);

export type WorkflowSpawnInput = {
  companyId: string;
  definitionId: string;
  entityType: string;
  entityId: string;
  subjectEmployeeId: string;
  payload?: Prisma.InputJsonValue;
  amount?: number;
};

type DbClient = PrismaService | Prisma.TransactionClient;

type WorkflowActResult =
  | {
      ok: true;
      status: 'PENDING';
      finalized: false;
      nextAssigneeUserId: string;
    }
  | {
      ok: true;
      status: WorkflowStatus;
      finalized: true;
    };

@Injectable()
export class WorkflowRuntimeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  parseSteps(raw: Prisma.JsonValue | null | undefined): WorkflowStepDef[] {
    if (raw === null || raw === undefined) {
      throw new BadRequestException('Workflow definition has no steps');
    }
    if (!Array.isArray(raw)) {
      throw new BadRequestException('Workflow steps must be an array');
    }
    const out: WorkflowStepDef[] = [];
    for (let i = 0; i < raw.length; i++) {
      const row = raw[i];
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new BadRequestException(`Invalid step at index ${i}`);
      }
      const obj = row as Record<string, unknown>;
      const role = obj.role;
      if (typeof role !== 'string' || !role.trim()) {
        throw new BadRequestException(`Step ${i}: role is required`);
      }
      let minAmount: number | undefined;
      if (obj.minAmount !== undefined && obj.minAmount !== null) {
        const n = Number(obj.minAmount);
        if (!Number.isFinite(n) || n < 0) {
          throw new BadRequestException(
            `Step ${i}: minAmount must be a non-negative number`,
          );
        }
        minAmount = n;
      }
      const normalized = role.trim().toUpperCase().replace(/[\s-]+/g, '_');
      const aliased =
        normalized === 'HR_MANAGER' ||
        normalized === 'HR_HEAD' ||
        normalized === 'HRMANAGER'
          ? 'HR'
          : normalized === 'LINE_MANAGER' ||
              normalized === 'REPORTING_MANAGER' ||
              normalized === 'DIRECT_MANAGER'
            ? 'MANAGER'
            : normalized;
      out.push({ role: aliased, minAmount });
    }
    if (out.length === 0) {
      throw new BadRequestException('Workflow must have at least one step');
    }
    return out;
  }

  filterStepsForAmount(
    steps: WorkflowStepDef[],
    amount?: number,
  ): WorkflowStepDef[] {
    if (amount === undefined || amount === null || !Number.isFinite(amount)) {
      return steps;
    }
    return steps.filter(
      (s) => s.minAmount === undefined || amount >= s.minAmount,
    );
  }

  async resolveStepAssignee(
    companyId: string,
    step: WorkflowStepDef,
    subjectEmployeeId: string,
  ): Promise<{ userId: string; role: string }> {
    const role = step.role;
    let resolved: { userId: string; role: string };

    if (MANAGER_ALIASES.has(role)) {
      const employee = await this.prisma.employee.findFirst({
        where: { id: subjectEmployeeId, companyId, deletedAt: null },
        include: {
          manager: { select: { userId: true } },
        },
      });
      if (!employee) {
        throw new BadRequestException('Subject employee not found');
      }
      if (employee.manager?.userId) {
        resolved = { userId: employee.manager.userId, role };
      } else {
        const fallback = await this.prisma.companyMembership.findFirst({
          where: {
            companyId,
            status: 'ACTIVE',
            role: { code: { in: [...HR_ROLE_FALLBACK] } },
          },
          orderBy: { assignedAt: 'asc' },
        });
        if (fallback) {
          resolved = { userId: fallback.userId, role };
        } else {
          throw new BadRequestException(
            'No manager or HR fallback assignee for workflow step',
          );
        }
      }
    } else if (role === 'FINANCE') {
      const m = await this.firstMembershipWithPermission(
        companyId,
        'finance.approve',
      );
      if (!m) {
        throw new BadRequestException(
          'No user with finance.approve for FINANCE step',
        );
      }
      resolved = { userId: m.userId, role };
    } else if (role === 'HR' || role === 'HR_MANAGER' || role === 'HR_HEAD') {
      const m = await this.firstHrStepAssignee(companyId);
      if (!m) {
        throw new BadRequestException('No HR assignee for workflow step');
      }
      resolved = { userId: m.userId, role: 'HR' };
    } else if (role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'CEO') {
      const m = await this.prisma.companyMembership.findFirst({
        where: {
          companyId,
          status: 'ACTIVE',
          role: { code: { in: ['ADMIN', 'CEO', 'SUPER_ADMIN', 'HR_HEAD'] } },
        },
        orderBy: { assignedAt: 'asc' },
      });
      if (!m) {
        throw new BadRequestException('No admin assignee for workflow step');
      }
      resolved = { userId: m.userId, role };
    } else {
      throw new BadRequestException(`Unsupported workflow step role: ${role}`);
    }

    const delegatedUserId = await this.activeDelegateUserId(
      companyId,
      resolved.userId,
    );
    if (delegatedUserId) {
      return { userId: delegatedUserId, role: resolved.role };
    }
    return resolved;
  }

  private async activeDelegateUserId(companyId: string, fromUserId: string) {
    const now = new Date();
    const row = await this.prisma.workflowDelegation.findFirst({
      where: {
        companyId,
        fromUserId,
        isActive: true,
        startsAt: { lte: now },
        endsAt: { gte: now },
      },
      orderBy: { createdAt: 'desc' },
    });
    return row?.toUserId ?? null;
  }

  listDelegations(user: AuthUser) {
    if (
      !user.permissions.includes('settings.write') &&
      !user.permissions.includes('workflows.act') &&
      !user.permissions.includes('companies.update')
    ) {
      throw new ForbiddenException('Missing permission for workflow delegations');
    }
    return this.prisma.workflowDelegation.findMany({
      where: { companyId: user.companyId! },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createDelegation(
    user: AuthUser,
    body: {
      fromUserId?: string;
      toUserId: string;
      startsAt: string;
      endsAt: string;
      reason?: string;
    },
  ) {
    if (
      !user.permissions.includes('settings.write') &&
      !user.permissions.includes('companies.update') &&
      body.fromUserId &&
      body.fromUserId !== user.userId
    ) {
      throw new ForbiddenException('Cannot create delegation for another user');
    }
    const companyId = user.companyId;
    if (!companyId) throw new ForbiddenException('Active company required');
    const fromUserId = body.fromUserId ?? user.userId;
    if (!body.toUserId || body.toUserId === fromUserId) {
      throw new BadRequestException('Invalid delegation target');
    }
    const startsAt = new Date(body.startsAt);
    const endsAt = new Date(body.endsAt);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      throw new BadRequestException('Invalid delegation window');
    }
    return this.prisma.workflowDelegation.create({
      data: {
        companyId,
        fromUserId,
        toUserId: body.toUserId,
        startsAt,
        endsAt,
        reason: body.reason,
        isActive: true,
      },
    });
  }

  async endDelegation(user: AuthUser, id: string) {
    const companyId = user.companyId;
    if (!companyId) throw new ForbiddenException('Active company required');
    const row = await this.prisma.workflowDelegation.findFirst({
      where: { id, companyId },
    });
    if (!row) throw new BadRequestException('Delegation not found');
    if (
      row.fromUserId !== user.userId &&
      !user.permissions.includes('settings.write') &&
      !user.permissions.includes('companies.update')
    ) {
      throw new ForbiddenException('Not allowed to end this delegation');
    }
    return this.prisma.workflowDelegation.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async spawn(input: WorkflowSpawnInput) {
    const def = await this.prisma.workflowDefinition.findFirst({
      where: {
        id: input.definitionId,
        companyId: input.companyId,
        isActive: true,
      },
    });
    if (!def) {
      throw new BadRequestException('Workflow definition not found');
    }

    const steps = this.filterStepsForAmount(
      this.parseSteps(def.steps as Prisma.JsonValue),
      input.amount,
    );
    if (steps.length === 0) {
      throw new BadRequestException('No workflow steps match this amount');
    }

    const assignee = await this.resolveStepAssignee(
      input.companyId,
      steps[0]!,
      input.subjectEmployeeId,
    );

    const base =
      input.payload !== undefined &&
      typeof input.payload === 'object' &&
      input.payload !== null &&
      !Array.isArray(input.payload)
        ? (input.payload as Record<string, unknown>)
        : {};

    const payload: Prisma.InputJsonValue = {
      ...base,
      subjectEmployeeId: input.subjectEmployeeId,
      steps,
    } as Prisma.InputJsonValue;

    const instance = await this.prisma.workflowInstance.create({
      data: {
        companyId: input.companyId,
        definitionId: def.id,
        entityType: input.entityType,
        entityId: input.entityId,
        currentStep: 0,
        status: 'PENDING',
        assigneeUserId: assignee.userId,
        assigneeRole: assignee.role,
        payload,
      },
    });

    const dedupeKey = `workflow:${instance.id}:step:0`;
    await this.notifications.notify({
      userId: assignee.userId,
      companyId: input.companyId,
      title: 'Approval assigned',
      body: 'You have a pending approval.',
      href: this.workflowHref(input.entityType, input.entityId),
      templateCode: 'APPROVAL_ASSIGNED',
      dedupeKey,
      channels: ['IN_APP', 'EMAIL', 'PUSH'],
    });

    return instance;
  }

  private workflowHref(entityType: string, entityId: string): string {
    if (entityType === 'LeaveRequest') return `/leave?request=${entityId}`;
    if (entityType === 'ServiceRequest')
      return `/services/requests/${entityId}`;
    return `/workflows?instance=${entityId}`;
  }

  async assertActorMayDecide(
    user: AuthUser,
    instance: {
      assigneeUserId: string | null;
      assigneeRole: string | null;
      companyId: string;
    },
    subjectUserId: string | null,
  ) {
    if (subjectUserId && subjectUserId === user.userId) {
      throw new ForbiddenException('Cannot decide your own workflow');
    }
    if (instance.assigneeUserId === user.userId) {
      return;
    }

    const role = (instance.assigneeRole ?? '').toUpperCase();

    if (role === 'FINANCE') {
      if (user.permissions.includes('finance.approve')) return;
      throw new ForbiddenException('Missing permission: finance.approve');
    }

    if (MANAGER_ALIASES.has(role)) {
      if (
        user.permissions.includes('leave.approve') ||
        user.permissions.includes('workflows.act')
      ) {
        return;
      }
      throw new ForbiddenException(
        'Missing permission for manager workflow step',
      );
    }

    if (role === 'HR') {
      if (
        user.permissions.includes('leave.approve') ||
        user.permissions.includes('services.request.approve') ||
        user.permissions.includes('workflows.act')
      ) {
        return;
      }
      throw new ForbiddenException('Missing permission for HR workflow step');
    }

    if (user.permissions.includes('workflows.act')) {
      return;
    }

    throw new ForbiddenException('Not the assignee for this workflow step');
  }

  private async resolveSubjectUserId(
    db: DbClient,
    companyId: string,
    entityType: string,
    entityId: string,
    payload: Prisma.JsonValue | null,
  ): Promise<string | null> {
    const fromPayload = (p: Prisma.JsonValue | null): string | null => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
      const o = p as Record<string, unknown>;
      const eid =
        (typeof o.subjectEmployeeId === 'string' && o.subjectEmployeeId) ||
        (typeof o.employeeId === 'string' && o.employeeId);
      return typeof eid === 'string' ? eid : null;
    };

    const employeeIdFromPayload = fromPayload(payload);
    if (employeeIdFromPayload) {
      const emp = await db.employee.findFirst({
        where: { id: employeeIdFromPayload, companyId, deletedAt: null },
        select: { userId: true },
      });
      return emp?.userId ?? null;
    }

    if (entityType === 'LeaveRequest') {
      const lr = await db.leaveRequest.findFirst({
        where: { id: entityId, companyId },
        include: { employee: { select: { userId: true } } },
      });
      return lr?.employee?.userId ?? null;
    }

    if (entityType === 'ServiceRequest') {
      const sr = await db.serviceRequest.findFirst({
        where: { id: entityId, companyId },
        include: { Employee: { select: { userId: true } } },
      });
      return sr?.Employee?.userId ?? null;
    }

    return null;
  }

  private resolveStepsForInstance(
    definitionSteps: Prisma.JsonValue,
    payload: Prisma.JsonValue | null,
    amount?: number,
  ): WorkflowStepDef[] {
    let raw: Prisma.JsonValue = definitionSteps;
    if (
      payload &&
      typeof payload === 'object' &&
      !Array.isArray(payload) &&
      Array.isArray((payload as Record<string, unknown>).steps)
    ) {
      raw = (payload as Record<string, unknown>).steps as Prisma.JsonValue;
    }
    return this.filterStepsForAmount(this.parseSteps(raw), amount);
  }

  async act(input: {
    user: AuthUser;
    companyId: string;
    instanceId: string;
    action: 'APPROVE' | 'REJECT' | 'RETURN';
    comment?: string;
  }): Promise<WorkflowActResult> {
    const { user, companyId, instanceId, action } = input;

    return this.prisma.$transaction(async (tx): Promise<WorkflowActResult> => {
      const inst = await tx.workflowInstance.findFirst({
        where: { id: instanceId, companyId, status: 'PENDING' },
        include: { definition: true },
      });
      if (!inst) {
        throw new BadRequestException(
          'Workflow instance not found or not pending',
        );
      }

      const subjectUserId = await this.resolveSubjectUserId(
        tx,
        companyId,
        inst.entityType,
        inst.entityId,
        inst.payload as Prisma.JsonValue | null,
      );

      await this.assertActorMayDecide(user, inst, subjectUserId);

      const amount = this.payloadAmount(inst.payload as Prisma.JsonValue | null);
      const steps = this.resolveStepsForInstance(
        inst.definition.steps as Prisma.JsonValue,
        inst.payload as Prisma.JsonValue | null,
        amount,
      );

      const stepIndex = inst.currentStep;
      if (stepIndex < 0 || stepIndex >= steps.length) {
        throw new BadRequestException('Workflow step out of range');
      }

      const isLast = stepIndex >= steps.length - 1;

      if (action === 'REJECT' || action === 'RETURN') {
        const newStatus: WorkflowStatus =
          action === 'REJECT' ? 'REJECTED' : 'CANCELLED';

        const updated = await tx.workflowInstance.updateMany({
          where: {
            id: instanceId,
            companyId,
            status: 'PENDING',
            currentStep: stepIndex,
          },
          data: {
            status: newStatus,
            assigneeUserId: null,
            assigneeRole: null,
          },
        });
        if (updated.count === 0) {
          throw new BadRequestException('Workflow already updated');
        }

        await tx.workflowAction.create({
          data: {
            instanceId,
            stepIndex,
            actorId: user.userId,
            action,
            comment: input.comment,
          },
        });

        return { ok: true, status: newStatus, finalized: true };
      }

      // APPROVE
      await tx.workflowAction.create({
        data: {
          instanceId,
          stepIndex,
          actorId: user.userId,
          action: 'APPROVE',
          comment: input.comment,
        },
      });

      if (isLast) {
        const updated = await tx.workflowInstance.updateMany({
          where: {
            id: instanceId,
            companyId,
            status: 'PENDING',
            currentStep: stepIndex,
          },
          data: {
            status: 'APPROVED',
            assigneeUserId: null,
            assigneeRole: null,
          },
        });
        if (updated.count === 0) {
          throw new BadRequestException('Workflow already updated');
        }
        return { ok: true, status: 'APPROVED', finalized: true };
      }

      const nextIdx = stepIndex + 1;
      const subjectEmployeeId = await this.resolveSubjectEmployeeId(
        tx,
        companyId,
        inst.entityType,
        inst.entityId,
        inst.payload as Prisma.JsonValue | null,
      );
      const nextAssignee = await this.resolveStepAssignee(
        companyId,
        steps[nextIdx]!,
        subjectEmployeeId,
      );

      const updated = await tx.workflowInstance.updateMany({
        where: {
          id: instanceId,
          companyId,
          status: 'PENDING',
          currentStep: stepIndex,
        },
        data: {
          currentStep: nextIdx,
          assigneeUserId: nextAssignee.userId,
          assigneeRole: nextAssignee.role,
        },
      });
      if (updated.count === 0) {
        throw new BadRequestException('Workflow already updated');
      }

      return {
        ok: true,
        status: 'PENDING',
        finalized: false,
        nextAssigneeUserId: nextAssignee.userId,
      };
    }).then(async (result) => {
      if (
        result.ok &&
        result.status === 'PENDING' &&
        'nextAssigneeUserId' in result &&
        result.nextAssigneeUserId
      ) {
        const inst = await this.prisma.workflowInstance.findFirst({
          where: { id: instanceId, companyId },
        });
        const step = inst?.currentStep ?? 0;
        await this.notifications.notify({
          userId: result.nextAssigneeUserId,
          companyId,
          title: 'Approval assigned',
          body: 'You have a pending approval.',
          href: inst
            ? this.workflowHref(inst.entityType, inst.entityId)
            : undefined,
          templateCode: 'APPROVAL_ASSIGNED',
          dedupeKey: `workflow:${instanceId}:step:${step}`,
          channels: ['IN_APP', 'EMAIL', 'PUSH'],
        });
      }
      return result;
    });
  }

  private payloadAmount(payload: Prisma.JsonValue | null): number | undefined {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return undefined;
    }
    const a = (payload as Record<string, unknown>).amount;
    if (a === undefined || a === null) return undefined;
    const n = Number(a);
    return Number.isFinite(n) ? n : undefined;
  }

  private async resolveSubjectEmployeeId(
    tx: DbClient,
    companyId: string,
    entityType: string,
    entityId: string,
    payload: Prisma.JsonValue | null,
  ): Promise<string> {
    const fromPayload = (): string | null => {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return null;
      }
      const o = payload as Record<string, unknown>;
      if (typeof o.subjectEmployeeId === 'string') return o.subjectEmployeeId;
      if (typeof o.employeeId === 'string') return o.employeeId;
      return null;
    };

    const direct = fromPayload();
    if (direct) return direct;

    if (entityType === 'LeaveRequest') {
      const lr = await tx.leaveRequest.findFirst({
        where: { id: entityId, companyId },
        select: { employeeId: true },
      });
      if (lr) return lr.employeeId;
    }

    if (entityType === 'ServiceRequest') {
      const sr = await tx.serviceRequest.findFirst({
        where: { id: entityId, companyId },
        select: { employeeId: true },
      });
      if (sr?.employeeId) return sr.employeeId;
    }

    throw new BadRequestException(
      'Cannot resolve subject employee for workflow',
    );
  }

  private async firstMembershipWithPermission(
    companyId: string,
    permissionCode: string,
  ) {
    return this.prisma.companyMembership.findFirst({
      where: {
        companyId,
        status: 'ACTIVE',
        role: {
          permissions: { some: { permission: { code: permissionCode } } },
        },
      },
      orderBy: { assignedAt: 'asc' },
    });
  }

  /** First user matching HR step policy: leave.approve, services.request.approve, or HR_HEAD role. */
  private async firstHrStepAssignee(companyId: string) {
    const byLeave = await this.firstMembershipWithPermission(
      companyId,
      'leave.approve',
    );
    if (byLeave) return byLeave;

    const bySvc = await this.firstMembershipWithPermission(
      companyId,
      'services.request.approve',
    );
    if (bySvc) return bySvc;

    return this.prisma.companyMembership.findFirst({
      where: {
        companyId,
        status: 'ACTIVE',
        role: { code: 'HR_HEAD' },
      },
      orderBy: { assignedAt: 'asc' },
    });
  }
}
