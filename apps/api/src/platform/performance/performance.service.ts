import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import {
  goalProgressFromKeyResults,
  keyResultProgress,
  ratingLabel,
  weightedOverall,
} from './performance-scoring';

@Injectable()
export class PerformanceMgmtService {
  constructor(private readonly prisma: PrismaService) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertRead(user: AuthUser) {
    assertPermission(user, 'performance.read');
  }

  private assertWrite(user: AuthUser) {
    assertPermission(user, 'performance.write');
  }

  private async myEmployee(user: AuthUser) {
    return this.prisma.employee.findFirst({
      where: {
        companyId: this.companyId(user),
        userId: user.userId,
        deletedAt: null,
      },
    });
  }

  // ——— Dashboard / analytics ———
  async dashboard(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [
      cyclesOpen,
      goalsActive,
      reviewsPending,
      reviewsFinal,
      pipsActive,
      comps,
      goalCompletion,
      scoreDist,
    ] = await Promise.all([
      this.prisma.performanceCycle.count({
        where: { companyId, status: { in: ['OPEN', 'ACTIVE', 'IN_PROGRESS'] } },
      }),
      this.prisma.performanceGoal.count({
        where: { companyId, status: 'ACTIVE' },
      }),
      this.prisma.performanceReview.count({
        where: {
          companyId,
          status: {
            in: [
              'DRAFT',
              'SELF_IN_PROGRESS',
              'MANAGER_IN_PROGRESS',
              'PEER_IN_PROGRESS',
              'HR_REVIEW',
            ],
          },
        },
      }),
      this.prisma.performanceReview.count({
        where: { companyId, status: 'FINALIZED' },
      }),
      this.prisma.performanceImprovementPlan.count({
        where: { companyId, status: { in: ['ACTIVE', 'EXTENDED'] } },
      }),
      this.prisma.competency.count({ where: { companyId, isActive: true } }),
      this.prisma.performanceGoal.findMany({
        where: { companyId },
        select: { progress: true, status: true, level: true },
      }),
      this.prisma.performanceReview.findMany({
        where: { companyId, status: 'FINALIZED' },
        select: { overallScore: true, calibratedScore: true, ratingLabel: true },
      }),
    ]);

    const avgProgress =
      goalCompletion.length === 0
        ? 0
        : Math.round(
            goalCompletion.reduce((s, g) => s + g.progress, 0) /
              goalCompletion.length,
          );

    const distribution: Record<string, number> = {};
    for (const r of scoreDist) {
      const label =
        r.ratingLabel ||
        ratingLabel(r.calibratedScore ?? r.overallScore) ||
        'UNRATED';
      distribution[label] = (distribution[label] ?? 0) + 1;
    }

    return {
      cyclesOpen,
      goalsActive,
      reviewsPending,
      reviewsFinalized: reviewsFinal,
      pipsActive,
      competencies: comps,
      avgGoalProgress: avgProgress,
      completedGoals: goalCompletion.filter((g) => g.status === 'COMPLETED')
        .length,
      ratingDistribution: distribution,
    };
  }

  // ——— Cycles ———
  listCycles(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.performanceCycle.findMany({
      where: { companyId: this.companyId(user) },
      include: { _count: { select: { reviews: true, goals: true } } },
      orderBy: [{ year: 'desc' }, { startDate: 'desc' }],
    });
  }

  async upsertCycle(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code ?? '').trim();
    if (!code) throw new BadRequestException('code required');
    const data = {
      nameEn: String(body.nameEn ?? code),
      nameAr: (body.nameAr as string) || null,
      cycleType: String(body.cycleType ?? 'ANNUAL'),
      year: Number(body.year ?? new Date().getUTCFullYear()),
      startDate: new Date(String(body.startDate)),
      endDate: new Date(String(body.endDate)),
      selfDueAt: body.selfDueAt ? new Date(String(body.selfDueAt)) : null,
      managerDueAt: body.managerDueAt
        ? new Date(String(body.managerDueAt))
        : null,
      hrDueAt: body.hrDueAt ? new Date(String(body.hrDueAt)) : null,
      status: String(body.status ?? 'DRAFT'),
      template: (body.template as object) ?? {
        scaleMin: 1,
        scaleMax: 5,
        weights: { self: 0.2, manager: 0.5, peer: 0.2, hr: 0.1 },
        questions: [
          { id: 'q1', text: 'Goal achievement', weight: 1 },
          { id: 'q2', text: 'Competency demonstration', weight: 1 },
          { id: 'q3', text: 'Collaboration & values', weight: 1 },
        ],
      },
      notes: (body.notes as string) || null,
    };
    return this.prisma.performanceCycle.upsert({
      where: { companyId_code: { companyId, code } },
      create: { companyId, code, ...data },
      update: data,
    });
  }

  async openCycle(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const cycle = await this.prisma.performanceCycle.findFirst({
      where: { id, companyId },
    });
    if (!cycle) throw new BadRequestException('Cycle not found');
    return this.prisma.performanceCycle.update({
      where: { id },
      data: { status: 'OPEN' },
    });
  }

  async generateReviews(user: AuthUser, cycleId: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const cycle = await this.prisma.performanceCycle.findFirst({
      where: { id: cycleId, companyId },
    });
    if (!cycle) throw new BadRequestException('Cycle not found');
    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'PROBATION'] },
      },
      select: { id: true, managerId: true },
    });
    let created = 0;
    for (const emp of employees) {
      const existing = await this.prisma.performanceReview.findUnique({
        where: { cycleId_employeeId: { cycleId, employeeId: emp.id } },
      });
      if (existing) continue;
      await this.prisma.performanceReview.create({
        data: {
          companyId,
          cycleId,
          employeeId: emp.id,
          managerId: emp.managerId,
          status: 'DRAFT',
          feedback: {
            create: [
              { feedbackType: 'SELF', reviewerEmpId: emp.id, status: 'PENDING' },
              ...(emp.managerId
                ? [
                    {
                      feedbackType: 'MANAGER' as const,
                      reviewerEmpId: emp.managerId,
                      status: 'PENDING',
                    },
                  ]
                : []),
            ],
          },
        },
      });
      created++;
    }
    await this.prisma.performanceCycle.update({
      where: { id: cycleId },
      data: { status: 'IN_PROGRESS' },
    });
    return { created, totalEmployees: employees.length };
  }

  // ——— Goals / OKRs ———
  listGoals(
    user: AuthUser,
    query?: { employeeId?: string; level?: string; cycleId?: string },
  ) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    return this.prisma.performanceGoal.findMany({
      where: {
        companyId,
        ...(query?.employeeId ? { employeeId: query.employeeId } : {}),
        ...(query?.level ? { level: query.level } : {}),
        ...(query?.cycleId ? { cycleId: query.cycleId } : {}),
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
        keyResults: true,
        parent: { select: { id: true, title: true, level: true } },
        children: { select: { id: true, title: true, level: true, progress: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async upsertGoal(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const title = String(body.title ?? '').trim();
    if (!title) throw new BadRequestException('title required');

    const payload = {
      employeeId: (body.employeeId as string) || null,
      level: String(body.level ?? 'EMPLOYEE'),
      departmentId: (body.departmentId as string) || null,
      teamId: (body.teamId as string) || null,
      parentGoalId: (body.parentGoalId as string) || null,
      cycleId: (body.cycleId as string) || null,
      title,
      description: (body.description as string) || null,
      cycle: String(body.cycle ?? '2026'),
      goalType: String(body.goalType ?? 'GOAL'),
      targetValue: body.targetValue != null ? Number(body.targetValue) : null,
      currentValue: body.currentValue != null ? Number(body.currentValue) : null,
      unit: (body.unit as string) || null,
      weight: Number(body.weight ?? 1),
      progress: Number(body.progress ?? 0),
      dueDate: body.dueDate ? new Date(String(body.dueDate)) : null,
      status: String(body.status ?? 'ACTIVE'),
      approvalStatus: String(body.approvalStatus ?? 'APPROVED'),
    };

    let goal;
    if (body.id) {
      const existing = await this.prisma.performanceGoal.findFirst({
        where: { id: String(body.id), companyId },
      });
      if (!existing) throw new BadRequestException('Goal not found');
      goal = await this.prisma.performanceGoal.update({
        where: { id: existing.id },
        data: payload,
      });
    } else {
      goal = await this.prisma.performanceGoal.create({
        data: {
          companyId,
          ...payload,
          createdByUserId: user.userId,
        },
      });
    }

    if (Array.isArray(body.keyResults)) {
      await this.prisma.goalKeyResult.deleteMany({ where: { goalId: goal.id } });
      for (const kr of body.keyResults as Array<Record<string, unknown>>) {
        const target = Number(kr.targetValue ?? 100);
        const current = Number(kr.currentValue ?? 0);
        const progress = keyResultProgress(current, target);
        await this.prisma.goalKeyResult.create({
          data: {
            goalId: goal.id,
            title: String(kr.title),
            targetValue: target,
            currentValue: current,
            unit: (kr.unit as string) || null,
            progress,
            weight: Number(kr.weight ?? 1),
            status: String(kr.status ?? 'ACTIVE'),
            dueDate: kr.dueDate ? new Date(String(kr.dueDate)) : null,
          },
        });
      }
      const krs = await this.prisma.goalKeyResult.findMany({
        where: { goalId: goal.id },
      });
      const progress = goalProgressFromKeyResults(krs);
      goal = await this.prisma.performanceGoal.update({
        where: { id: goal.id },
        data: { progress },
        include: { keyResults: true, employee: true },
      });
    }

    return this.prisma.performanceGoal.findUnique({
      where: { id: goal.id },
      include: {
        keyResults: true,
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        parent: true,
        children: true,
      },
    });
  }

  async updateKeyResult(
    user: AuthUser,
    id: string,
    body: { currentValue?: number; progress?: number; status?: string },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const kr = await this.prisma.goalKeyResult.findFirst({
      where: { id, goal: { companyId } },
      include: { goal: true },
    });
    if (!kr) throw new BadRequestException('Key result not found');
    const currentValue =
      body.currentValue != null ? Number(body.currentValue) : kr.currentValue;
    const progress =
      body.progress != null
        ? Number(body.progress)
        : keyResultProgress(currentValue, kr.targetValue);
    await this.prisma.goalKeyResult.update({
      where: { id },
      data: {
        currentValue,
        progress,
        status: body.status ?? kr.status,
      },
    });
    const krs = await this.prisma.goalKeyResult.findMany({
      where: { goalId: kr.goalId },
    });
    return this.prisma.performanceGoal.update({
      where: { id: kr.goalId },
      data: { progress: goalProgressFromKeyResults(krs) },
      include: { keyResults: true },
    });
  }

  async myGoals(user: AuthUser) {
    if (
      !user.permissions.includes('performance.read') &&
      !user.permissions.includes('self_service.read')
    ) {
      assertPermission(user, 'self_service.read');
    }
    const me = await this.myEmployee(user);
    if (!me) return [];
    return this.prisma.performanceGoal.findMany({
      where: {
        companyId: this.companyId(user),
        OR: [{ employeeId: me.id }, { level: 'COMPANY' }],
      },
      include: { keyResults: true, parent: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ——— Reviews ———
  listReviews(user: AuthUser, status?: string) {
    this.assertRead(user);
    return this.prisma.performanceReview.findMany({
      where: {
        companyId: this.companyId(user),
        ...(status ? { status } : {}),
      },
      include: {
        cycle: { select: { id: true, code: true, nameEn: true } },
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            managerId: true,
          },
        },
        feedback: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getReview(user: AuthUser, id: string) {
    this.assertRead(user);
    const review = await this.prisma.performanceReview.findFirst({
      where: { id, companyId: this.companyId(user) },
      include: {
        cycle: true,
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            managerId: true,
            positionId: true,
          },
        },
        feedback: {
          include: {
            reviewer: {
              select: {
                employeeNumber: true,
                firstNameEn: true,
                lastNameEn: true,
              },
            },
          },
        },
      },
    });
    if (!review) throw new BadRequestException('Review not found');
    return review;
  }

  async submitFeedback(
    user: AuthUser,
    reviewId: string,
    body: {
      feedbackType: string;
      score: number;
      comments?: string;
      answers?: unknown;
      isConfidential?: boolean;
    },
  ) {
    const companyId = this.companyId(user);
    const review = await this.prisma.performanceReview.findFirst({
      where: { id: reviewId, companyId },
      include: { cycle: true, feedback: true },
    });
    if (!review) throw new BadRequestException('Review not found');
    if (review.status === 'FINALIZED') {
      throw new BadRequestException('Finalized review cannot be changed');
    }

    const me = await this.myEmployee(user);
    const type = String(body.feedbackType).toUpperCase();
    const canWrite =
      user.permissions.includes('performance.write') ||
      (type === 'SELF' && me?.id === review.employeeId) ||
      (type === 'MANAGER' && me?.id === review.managerId) ||
      (type === 'PEER' && me && me.id !== review.employeeId);

    if (!canWrite) throw new ForbiddenException('Not allowed to submit feedback');

    let fb = review.feedback.find((f) => f.feedbackType === type);
    if (!fb) {
      fb = await this.prisma.performanceFeedback.create({
        data: {
          reviewId,
          feedbackType: type,
          reviewerEmpId: me?.id,
          reviewerUserId: user.userId,
        },
      });
    }

    await this.prisma.performanceFeedback.update({
      where: { id: fb.id },
      data: {
        score: Number(body.score),
        comments: body.comments || null,
        answers: (body.answers as object) ?? undefined,
        isConfidential: Boolean(body.isConfidential),
        submittedAt: new Date(),
        status: 'SUBMITTED',
        reviewerEmpId: me?.id ?? fb.reviewerEmpId,
        reviewerUserId: user.userId,
      },
    });

    const all = await this.prisma.performanceFeedback.findMany({
      where: { reviewId, status: 'SUBMITTED' },
    });
    const self = all.find((f) => f.feedbackType === 'SELF')?.score ?? null;
    const manager =
      all.find((f) => f.feedbackType === 'MANAGER')?.score ?? null;
    const peers = all.filter((f) => f.feedbackType === 'PEER');
    const peer =
      peers.length > 0
        ? peers.reduce((s, p) => s + (p.score ?? 0), 0) / peers.length
        : null;
    const hr = all.find((f) => f.feedbackType === 'HR')?.score ?? null;
    const weights = (review.cycle.template as { weights?: typeof undefined } | null)
      ? ((review.cycle.template as { weights?: { self: number; manager: number; peer: number; hr: number } })
          .weights ?? undefined)
      : undefined;
    const overall = weightedOverall({ self, manager, peer, hr, weights });

    let status = review.status;
    if (type === 'SELF') status = 'SELF_IN_PROGRESS';
    if (type === 'MANAGER') status = 'MANAGER_IN_PROGRESS';
    if (type === 'PEER') status = 'PEER_IN_PROGRESS';
    if (type === 'HR') status = 'HR_REVIEW';
    if (self != null && manager != null) status = 'HR_REVIEW';

    return this.prisma.performanceReview.update({
      where: { id: reviewId },
      data: {
        selfScore: self,
        managerScore: manager,
        peerScore: peer,
        hrScore: hr,
        overallScore: overall,
        ratingLabel: ratingLabel(overall),
        selfComments:
          type === 'SELF' ? body.comments || review.selfComments : review.selfComments,
        managerComments:
          type === 'MANAGER'
            ? body.comments || review.managerComments
            : review.managerComments,
        hrComments:
          type === 'HR' ? body.comments || review.hrComments : review.hrComments,
        status,
      },
      include: { feedback: true, employee: true, cycle: true },
    });
  }

  async finalizeReview(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const review = await this.prisma.performanceReview.findFirst({
      where: { id, companyId },
    });
    if (!review) throw new BadRequestException('Review not found');
    if (review.status === 'FINALIZED') {
      throw new BadRequestException('Already finalized');
    }
    const score = review.calibratedScore ?? review.overallScore;
    return this.prisma.performanceReview.update({
      where: { id },
      data: {
        status: 'FINALIZED',
        overallScore: score,
        ratingLabel: ratingLabel(score),
        finalizedAt: new Date(),
        finalizedById: user.userId,
      },
    });
  }

  async acknowledgeReview(user: AuthUser, id: string) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    const review = await this.prisma.performanceReview.findFirst({
      where: { id, companyId },
    });
    if (!review) throw new BadRequestException('Review not found');
    if (!me || me.id !== review.employeeId) {
      throw new ForbiddenException('Only the employee can acknowledge');
    }
    return this.prisma.performanceReview.update({
      where: { id },
      data: { employeeAckAt: new Date() },
    });
  }

  async myReviews(user: AuthUser) {
    if (
      !user.permissions.includes('performance.read') &&
      !user.permissions.includes('self_service.read')
    ) {
      assertPermission(user, 'self_service.read');
    }
    const me = await this.myEmployee(user);
    if (!me) return { asEmployee: [], asManager: [] };
    const companyId = this.companyId(user);
    const [asEmployee, asManager] = await Promise.all([
      this.prisma.performanceReview.findMany({
        where: { companyId, employeeId: me.id },
        include: { cycle: true, feedback: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.performanceReview.findMany({
        where: { companyId, managerId: me.id },
        include: {
          cycle: true,
          employee: {
            select: {
              employeeNumber: true,
              firstNameEn: true,
              lastNameEn: true,
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);
    return { asEmployee, asManager };
  }

  // ——— Competencies ———
  listCompetencies(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.competency.findMany({
      where: { companyId: this.companyId(user) },
      include: { levels: { orderBy: { level: 'asc' } }, _count: { select: { assessments: true } } },
      orderBy: [{ category: 'asc' }, { code: 'asc' }],
    });
  }

  async upsertCompetency(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code);
    const comp = await this.prisma.competency.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'BEHAVIORAL'),
        description: (body.description as string) || null,
        maxLevel: Number(body.maxLevel ?? 5),
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'BEHAVIORAL'),
        description: (body.description as string) || null,
        maxLevel: Number(body.maxLevel ?? 5),
        isActive: body.isActive !== false,
      },
    });
    if (Array.isArray(body.levels)) {
      await this.prisma.competencyLevel.deleteMany({
        where: { competencyId: comp.id },
      });
      for (const lv of body.levels as Array<Record<string, unknown>>) {
        await this.prisma.competencyLevel.create({
          data: {
            competencyId: comp.id,
            level: Number(lv.level),
            nameEn: String(lv.nameEn ?? `Level ${lv.level}`),
            description: (lv.description as string) || null,
          },
        });
      }
    } else {
      const count = await this.prisma.competencyLevel.count({
        where: { competencyId: comp.id },
      });
      if (count === 0) {
        for (let i = 1; i <= comp.maxLevel; i++) {
          await this.prisma.competencyLevel.create({
            data: {
              competencyId: comp.id,
              level: i,
              nameEn: `Level ${i}`,
            },
          });
        }
      }
    }
    return this.prisma.competency.findUnique({
      where: { id: comp.id },
      include: { levels: { orderBy: { level: 'asc' } } },
    });
  }

  async assessCompetency(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    return this.prisma.employeeCompetencyAssessment.create({
      data: {
        companyId,
        employeeId: String(body.employeeId),
        competencyId: String(body.competencyId),
        assessedLevel: Number(body.assessedLevel),
        targetLevel:
          body.targetLevel != null ? Number(body.targetLevel) : null,
        assessedById: user.userId,
        notes: (body.notes as string) || null,
      },
      include: { competency: true },
    });
  }

  async competencyGaps(user: AuthUser, employeeId: string) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId },
      include: {
        position: { include: { competencies: { include: { competency: true } } } },
      },
    });
    if (!emp) throw new BadRequestException('Employee not found');
    const assessments = await this.prisma.employeeCompetencyAssessment.findMany({
      where: { employeeId, companyId },
      orderBy: { assessedAt: 'desc' },
    });
    const latest = new Map<string, (typeof assessments)[0]>();
    for (const a of assessments) {
      if (!latest.has(a.competencyId)) latest.set(a.competencyId, a);
    }
    const reqs = emp.position?.competencies ?? [];
    return reqs.map((r) => {
      const a = latest.get(r.competencyId);
      const assessed = a?.assessedLevel ?? 0;
      return {
        competency: r.competency,
        requiredLevel: r.requiredLevel,
        assessedLevel: assessed,
        gap: Math.max(0, r.requiredLevel - assessed),
      };
    });
  }

  // ——— Calibration ———
  listCalibrations(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.calibrationSession.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        cycle: true,
        adjustments: { include: { review: { include: { employee: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCalibration(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    return this.prisma.calibrationSession.create({
      data: {
        companyId,
        cycleId: String(body.cycleId),
        nameEn: String(body.nameEn ?? 'Calibration'),
        notes: (body.notes as string) || null,
        status: 'OPEN',
        heldAt: new Date(),
      },
    });
  }

  async calibrateReview(
    user: AuthUser,
    sessionId: string,
    body: { reviewId: string; adjustedScore: number; comments?: string },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const session = await this.prisma.calibrationSession.findFirst({
      where: { id: sessionId, companyId },
    });
    if (!session || session.status === 'CLOSED') {
      throw new BadRequestException('Calibration session not open');
    }
    const review = await this.prisma.performanceReview.findFirst({
      where: { id: body.reviewId, companyId },
    });
    if (!review) throw new BadRequestException('Review not found');
    if (review.status === 'FINALIZED') {
      throw new BadRequestException('Cannot calibrate finalized review');
    }
    const original = review.overallScore ?? 0;
    await this.prisma.calibrationAdjustment.upsert({
      where: {
        sessionId_reviewId: { sessionId, reviewId: body.reviewId },
      },
      create: {
        sessionId,
        reviewId: body.reviewId,
        originalScore: original,
        adjustedScore: Number(body.adjustedScore),
        comments: body.comments || null,
        adjustedByUserId: user.userId,
      },
      update: {
        adjustedScore: Number(body.adjustedScore),
        comments: body.comments || null,
        adjustedByUserId: user.userId,
      },
    });
    return this.prisma.performanceReview.update({
      where: { id: body.reviewId },
      data: {
        calibratedScore: Number(body.adjustedScore),
        ratingLabel: ratingLabel(Number(body.adjustedScore)),
        status: 'CALIBRATION',
      },
    });
  }

  // ——— PIP ———
  listPips(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.performanceImprovementPlan.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        checkpoints: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPip(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: String(body.employeeId), companyId },
    });
    if (!emp) throw new BadRequestException('Employee not found');
    return this.prisma.performanceImprovementPlan.create({
      data: {
        companyId,
        employeeId: emp.id,
        managerId: emp.managerId,
        title: String(body.title),
        issueSummary: String(body.issueSummary ?? ''),
        objectives: (body.objectives as object) ?? [],
        startDate: new Date(String(body.startDate ?? new Date())),
        endDate: new Date(String(body.endDate)),
        status: 'DRAFT',
        createdByUserId: user.userId,
        checkpoints: Array.isArray(body.checkpoints)
          ? {
              create: (body.checkpoints as Array<Record<string, unknown>>).map(
                (c) => ({
                  title: String(c.title),
                  dueDate: c.dueDate ? new Date(String(c.dueDate)) : null,
                }),
              ),
            }
          : undefined,
      },
      include: { checkpoints: true, employee: true },
    });
  }

  async transitionPip(
    user: AuthUser,
    id: string,
    action: 'activate' | 'extend' | 'complete_success' | 'complete_fail' | 'cancel' | 'ack',
  ) {
    const companyId = this.companyId(user);
    const pip = await this.prisma.performanceImprovementPlan.findFirst({
      where: { id, companyId },
    });
    if (!pip) throw new BadRequestException('PIP not found');

    if (action === 'ack') {
      const me = await this.myEmployee(user);
      if (!me || me.id !== pip.employeeId) {
        throw new ForbiddenException('Only employee can acknowledge');
      }
      return this.prisma.performanceImprovementPlan.update({
        where: { id },
        data: { employeeAckAt: new Date() },
      });
    }

    this.assertWrite(user);
    const map: Record<string, string> = {
      activate: 'ACTIVE',
      extend: 'EXTENDED',
      complete_success: 'COMPLETED_SUCCESS',
      complete_fail: 'COMPLETED_FAIL',
      cancel: 'CANCELLED',
    };
    // Never auto-terminate employment from PIP outcome
    return this.prisma.performanceImprovementPlan.update({
      where: { id },
      data: { status: map[action] },
      include: { checkpoints: true },
    });
  }

  // ——— Development ———
  listDevelopment(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.developmentPlan.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        activities: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertDevelopment(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const plan = body.id
      ? await this.prisma.developmentPlan.update({
          where: { id: String(body.id) },
          data: {
            title: String(body.title),
            careerGoal: (body.careerGoal as string) || null,
            targetRole: (body.targetRole as string) || null,
            promotionReady: Boolean(body.promotionReady),
            successionReady: Boolean(body.successionReady),
            notes: (body.notes as string) || null,
            status: String(body.status ?? 'ACTIVE'),
          },
        })
      : await this.prisma.developmentPlan.create({
          data: {
            companyId,
            employeeId: String(body.employeeId),
            title: String(body.title),
            careerGoal: (body.careerGoal as string) || null,
            targetRole: (body.targetRole as string) || null,
            promotionReady: Boolean(body.promotionReady),
            successionReady: Boolean(body.successionReady),
            notes: (body.notes as string) || null,
          },
        });

    if (Array.isArray(body.activities)) {
      await this.prisma.developmentActivity.deleteMany({
        where: { planId: plan.id },
      });
      for (const a of body.activities as Array<Record<string, unknown>>) {
        await this.prisma.developmentActivity.create({
          data: {
            planId: plan.id,
            title: String(a.title),
            activityType: String(a.activityType ?? 'TRAINING'),
            status: String(a.status ?? 'PLANNED'),
            dueDate: a.dueDate ? new Date(String(a.dueDate)) : null,
            notes: (a.notes as string) || null,
          },
        });
      }
    }
    return this.prisma.developmentPlan.findUnique({
      where: { id: plan.id },
      include: { activities: true, employee: true },
    });
  }

  // ——— Compensation recommendations (no auto salary change) ———
  listCompRecs(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.compensationRecommendation.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            basicSalary: true,
          },
        },
        review: { select: { id: true, overallScore: true, ratingLabel: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCompRec(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    return this.prisma.compensationRecommendation.create({
      data: {
        companyId,
        employeeId: String(body.employeeId),
        reviewId: (body.reviewId as string) || null,
        recType: String(body.recType ?? 'MERIT'),
        recommendedPct:
          body.recommendedPct != null ? Number(body.recommendedPct) : null,
        recommendedAmount:
          body.recommendedAmount != null
            ? Number(body.recommendedAmount)
            : null,
        rationale: (body.rationale as string) || null,
        status: 'DRAFT',
        createdByUserId: user.userId,
      },
    });
  }

  async convertCompRecToRevision(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const rec = await this.prisma.compensationRecommendation.findFirst({
      where: { id, companyId },
      include: { employee: true },
    });
    if (!rec) throw new BadRequestException('Recommendation not found');
    if (!['DRAFT', 'APPROVED'].includes(rec.status)) {
      throw new BadRequestException('Invalid status for conversion');
    }
    const emp = rec.employee;
    const basic = Number(emp.basicSalary ?? 0);
    let newBasic = basic;
    if (rec.recommendedPct != null) {
      newBasic = Math.round(basic * (1 + rec.recommendedPct / 100) * 100) / 100;
    } else if (rec.recommendedAmount != null) {
      newBasic = basic + Number(rec.recommendedAmount);
    }
    const revision = await this.prisma.salaryRevision.create({
      data: {
        companyId,
        employeeId: emp.id,
        status: 'DRAFT',
        reason: `From performance recommendation ${rec.id}: ${rec.rationale ?? rec.recType}`,
        effectiveFrom: new Date(),
        previousBasic: emp.basicSalary ?? 0,
        previousHousing: emp.housingAllowance ?? 0,
        previousTransport: emp.transportAllowance ?? 0,
        previousOther: emp.otherAllowances ?? 0,
        newBasic,
        newHousing: emp.housingAllowance ?? 0,
        newTransport: emp.transportAllowance ?? 0,
        newOther: emp.otherAllowances ?? 0,
        createdByUserId: user.userId,
      },
    });
    return this.prisma.compensationRecommendation.update({
      where: { id },
      data: {
        status: 'CONVERTED',
        salaryRevisionId: revision.id,
      },
      include: { employee: true },
    });
  }
}
