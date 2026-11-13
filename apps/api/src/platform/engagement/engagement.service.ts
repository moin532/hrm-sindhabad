import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';
import {
  analyticsThresholdMet,
  normalizePrivacyMode,
  notificationDedupeKey,
  responseEmployeeId,
  responseRate,
} from './engagement-rules';

@Injectable()
export class EngagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertRead(user: AuthUser) {
    if (
      !user.permissions.includes('engagement.read') &&
      !user.permissions.includes('communications.read') &&
      !user.permissions.includes('employees.read')
    ) {
      assertPermission(user, 'engagement.read');
    }
  }

  private assertWrite(user: AuthUser) {
    if (
      !user.permissions.includes('engagement.write') &&
      !user.permissions.includes('communications.write')
    ) {
      assertPermission(user, 'engagement.write');
    }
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

  private utcDay(d = new Date()) {
    return new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    );
  }

  // ——— Dashboard ———
  async dashboard(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [
      campaignsActive,
      surveysActive,
      responses,
      recognitions,
      pendingRedemptions,
      actionPlans,
      rewards,
    ] = await Promise.all([
      this.prisma.engagementCampaign.count({
        where: { companyId, status: 'ACTIVE' },
      }),
      this.prisma.engagementSurvey.count({
        where: { companyId, status: 'ACTIVE' },
      }),
      this.prisma.surveyResponse.count({
        where: { survey: { companyId } },
      }),
      this.prisma.recognitionEvent.count({
        where: { companyId, status: { in: ['PUBLISHED', 'APPROVED'] } },
      }),
      this.prisma.rewardRedemption.count({
        where: { companyId, status: 'PENDING' },
      }),
      this.prisma.engagementActionPlan.count({
        where: { companyId, status: { in: ['ACTIVE', 'APPROVED'] } },
      }),
      this.prisma.rewardCatalogItem.count({
        where: { companyId, isActive: true },
      }),
    ]);
    return {
      campaignsActive,
      surveysActive,
      responses,
      recognitions,
      pendingRedemptions,
      actionPlans,
      rewards,
    };
  }

  // ——— Campaigns ———
  listCampaigns(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.engagementCampaign.findMany({
      where: { companyId: this.companyId(user) },
      include: { _count: { select: { surveys: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertCampaign(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code).toUpperCase();
    return this.prisma.engagementCampaign.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'ENGAGEMENT'),
        objective: (body.objective as string) || null,
        ownerUserId: user.userId,
        audienceType: String(body.audienceType ?? 'COMPANY'),
        audienceRef: (body.audienceRef as string) || null,
        startDate: body.startDate ? new Date(String(body.startDate)) : null,
        endDate: body.endDate ? new Date(String(body.endDate)) : null,
        status: String(body.status ?? 'DRAFT'),
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'ENGAGEMENT'),
        objective: (body.objective as string) || null,
        audienceType: String(body.audienceType ?? 'COMPANY'),
        audienceRef: (body.audienceRef as string) || null,
        startDate: body.startDate ? new Date(String(body.startDate)) : null,
        endDate: body.endDate ? new Date(String(body.endDate)) : null,
        status: String(body.status ?? 'DRAFT'),
      },
    });
  }

  async transitionCampaign(
    user: AuthUser,
    id: string,
    status: string,
  ) {
    this.assertWrite(user);
    const row = await this.prisma.engagementCampaign.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!row) throw new BadRequestException('Campaign not found');
    return this.prisma.engagementCampaign.update({
      where: { id },
      data: { status },
    });
  }

  // ——— Surveys ———
  listSurveys(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.engagementSurvey.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        questions: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { invitations: true, responses: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertSurvey(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code).toUpperCase();
    const privacyMode = normalizePrivacyMode(body.privacyMode as string);
    const survey = await this.prisma.engagementSurvey.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        campaignId: (body.campaignId as string) || null,
        titleEn: String(body.titleEn ?? code),
        titleAr: (body.titleAr as string) || null,
        description: (body.description as string) || null,
        surveyType: String(body.surveyType ?? 'ENGAGEMENT'),
        privacyMode,
        minResponses: Number(body.minResponses ?? 5),
        instructions: (body.instructions as string) || null,
        startDate: body.startDate ? new Date(String(body.startDate)) : null,
        endDate: body.endDate ? new Date(String(body.endDate)) : null,
        status: String(body.status ?? 'DRAFT'),
        isPulse: Boolean(body.isPulse),
        pulseCadenceDays:
          body.pulseCadenceDays != null
            ? Number(body.pulseCadenceDays)
            : null,
      },
      update: {
        titleEn: String(body.titleEn ?? code),
        titleAr: (body.titleAr as string) || null,
        description: (body.description as string) || null,
        surveyType: String(body.surveyType ?? 'ENGAGEMENT'),
        privacyMode,
        minResponses: Number(body.minResponses ?? 5),
        instructions: (body.instructions as string) || null,
        startDate: body.startDate ? new Date(String(body.startDate)) : null,
        endDate: body.endDate ? new Date(String(body.endDate)) : null,
        status: String(body.status ?? 'DRAFT'),
        isPulse: Boolean(body.isPulse),
        pulseCadenceDays:
          body.pulseCadenceDays != null
            ? Number(body.pulseCadenceDays)
            : null,
        campaignId: (body.campaignId as string) || null,
      },
    });

    if (Array.isArray(body.questions)) {
      await this.prisma.surveyQuestion.deleteMany({
        where: { surveyId: survey.id },
      });
      let i = 0;
      for (const q of body.questions as Array<Record<string, unknown>>) {
        await this.prisma.surveyQuestion.create({
          data: {
            surveyId: survey.id,
            section: (q.section as string) || null,
            sortOrder: Number(q.sortOrder ?? i++),
            prompt: String(q.prompt),
            questionType: String(q.questionType ?? 'LIKERT'),
            options: (q.options as object) ?? undefined,
            required: q.required !== false,
            scaleMin: Number(q.scaleMin ?? 1),
            scaleMax: Number(q.scaleMax ?? 5),
          },
        });
      }
    }

    return this.prisma.engagementSurvey.findUnique({
      where: { id: survey.id },
      include: { questions: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async publishSurvey(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const survey = await this.prisma.engagementSurvey.findFirst({
      where: { id, companyId },
      include: { questions: true },
    });
    if (!survey) throw new BadRequestException('Survey not found');
    if (!survey.questions.length) {
      throw new BadRequestException('Add questions before publishing');
    }

    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'PROBATION'] },
      },
      select: { id: true, userId: true },
    });

    for (const emp of employees) {
      await this.prisma.surveyInvitation.upsert({
        where: {
          surveyId_employeeId: { surveyId: id, employeeId: emp.id },
        },
        create: { surveyId: id, employeeId: emp.id, status: 'PENDING' },
        update: {},
      });
      if (emp.userId) {
        await this.notifications.notify({
          userId: emp.userId,
          companyId,
          title: `Survey invitation: ${survey.titleEn}`,
          body:
            survey.privacyMode === 'ANONYMOUS'
              ? 'Your response will be anonymous.'
              : 'Please complete the survey.',
          href: '/employee/surveys',
          templateCode: 'SURVEY_INVITE',
          dedupeKey: notificationDedupeKey('survey-invite', id, emp.id),
          channels: ['IN_APP'],
        });
      }
    }

    return this.prisma.engagementSurvey.update({
      where: { id },
      data: { status: 'ACTIVE' },
      include: { _count: { select: { invitations: true } } },
    });
  }

  async closeSurvey(user: AuthUser, id: string) {
    this.assertWrite(user);
    return this.prisma.engagementSurvey.updateMany({
      where: { id, companyId: this.companyId(user) },
      data: { status: 'CLOSED' },
    });
  }

  /** Employee-facing: active invitations without other employees' data */
  async mySurveys(user: AuthUser) {
    if (
      !user.permissions.includes('self_service.read') &&
      !user.permissions.includes('engagement.read') &&
      !user.permissions.includes('communications.read')
    ) {
      assertPermission(user, 'self_service.read');
    }
    const me = await this.myEmployee(user);
    if (!me) return [];
    const invites = await this.prisma.surveyInvitation.findMany({
      where: {
        employeeId: me.id,
        survey: { companyId: this.companyId(user), status: 'ACTIVE' },
      },
      include: {
        survey: {
          select: {
            id: true,
            code: true,
            titleEn: true,
            titleAr: true,
            description: true,
            instructions: true,
            surveyType: true,
            privacyMode: true,
            endDate: true,
            questions: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                section: true,
                sortOrder: true,
                prompt: true,
                questionType: true,
                options: true,
                required: true,
                scaleMin: true,
                scaleMax: true,
              },
            },
          },
        },
      },
      orderBy: { invitedAt: 'desc' },
    });
    return invites.map((i) => ({
      invitationId: i.id,
      status: i.status,
      completedAt: i.completedAt,
      survey: i.survey,
    }));
  }

  async submitSurvey(
    user: AuthUser,
    surveyId: string,
    answers: Record<string, unknown>,
  ) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    if (!me) throw new BadRequestException('Employee mapping required');

    const survey = await this.prisma.engagementSurvey.findFirst({
      where: { id: surveyId, companyId, status: 'ACTIVE' },
      include: { questions: true },
    });
    if (!survey) throw new BadRequestException('Survey not active');

    const invite = await this.prisma.surveyInvitation.findUnique({
      where: {
        surveyId_employeeId: { surveyId, employeeId: me.id },
      },
    });
    if (!invite) throw new ForbiddenException('Not invited');
    if (invite.status === 'COMPLETED') {
      throw new BadRequestException('Already submitted');
    }

    for (const q of survey.questions) {
      if (q.required && (answers[q.id] === undefined || answers[q.id] === null)) {
        throw new BadRequestException(`Question required: ${q.prompt}`);
      }
    }

    const privacy = normalizePrivacyMode(survey.privacyMode);
    const isAnonymous = privacy === 'ANONYMOUS';
    const receipt = createHash('sha256')
      .update(`${surveyId}:${me.id}:${randomBytes(8).toString('hex')}`)
      .digest('hex');

    // Backend anonymity: never persist employeeId on SurveyResponse for ANONYMOUS
    await this.prisma.surveyResponse.create({
      data: {
        surveyId,
        employeeId: responseEmployeeId(privacy, me.id),
        answers: answers as Prisma.InputJsonValue,
        submittedDay: this.utcDay(),
      },
    });

    await this.prisma.surveyInvitation.update({
      where: { id: invite.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        // receiptHash proves completion without linking to response row
        receiptHash: isAnonymous ? receipt : null,
      },
    });

    if (me.userId) {
      await this.notifications.notify({
        userId: me.userId,
        companyId,
        title: 'Survey submitted',
        body: isAnonymous
          ? 'Anonymous response recorded.'
          : 'Thank you for completing the survey.',
        href: '/employee/surveys',
        templateCode: 'SURVEY_SUBMITTED',
        dedupeKey: notificationDedupeKey('survey-submit', surveyId, me.id),
        channels: ['IN_APP'],
      });
    }

    return {
      ok: true,
      privacyMode: privacy,
      receipt: isAnonymous ? receipt.slice(0, 12) : undefined,
      message: isAnonymous
        ? 'Anonymous response recorded. Identity is not linked to answers.'
        : 'Response recorded.',
    };
  }

  /**
   * Aggregate analytics with anonymity threshold.
   * Raw responses for ANONYMOUS are never returned.
   */
  async surveyAnalytics(user: AuthUser, surveyId: string) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const survey = await this.prisma.engagementSurvey.findFirst({
      where: { id: surveyId, companyId },
      include: { questions: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!survey) throw new BadRequestException('Survey not found');

    const responseCount = await this.prisma.surveyResponse.count({
      where: { surveyId },
    });
    const invited = await this.prisma.surveyInvitation.count({
      where: { surveyId },
    });
    const completed = await this.prisma.surveyInvitation.count({
      where: { surveyId, status: 'COMPLETED' },
    });

    const thresholdMet = analyticsThresholdMet(
      responseCount,
      survey.minResponses,
    );
    if (!thresholdMet) {
      return {
        surveyId,
        privacyMode: survey.privacyMode,
        responseCount,
        invited,
        completed,
        responseRate: responseRate(completed, invited),
        thresholdMet: false,
        minResponses: survey.minResponses,
        message: `Analytics suppressed until ${survey.minResponses} responses (have ${responseCount}).`,
        questionResults: [],
      };
    }

    const responses = await this.prisma.surveyResponse.findMany({
      where: { surveyId },
      select: {
        answers: true,
        // Never select employeeId for anonymous — and strip for all aggregates
      },
    });

    const questionResults = survey.questions.map((q) => {
      const values: number[] = [];
      const textSamples: string[] = [];
      const choiceCounts: Record<string, number> = {};
      for (const r of responses) {
        const ans = (r.answers as Record<string, unknown>)[q.id];
        if (ans == null) continue;
        if (q.questionType === 'TEXT') {
          // Never include free-text in anonymous analytics exports of individuals
          if (survey.privacyMode !== 'ANONYMOUS') {
            textSamples.push(String(ans).slice(0, 200));
          }
        } else if (
          q.questionType === 'RATING' ||
          q.questionType === 'LIKERT' ||
          q.questionType === 'NUMERIC'
        ) {
          const n = Number(ans);
          if (Number.isFinite(n)) values.push(n);
        } else {
          const keys = Array.isArray(ans) ? ans : [ans];
          for (const k of keys) {
            const key = String(k);
            choiceCounts[key] = (choiceCounts[key] ?? 0) + 1;
          }
        }
      }
      const avg =
        values.length === 0
          ? null
          : Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) /
            100;
      return {
        questionId: q.id,
        prompt: q.prompt,
        questionType: q.questionType,
        average: avg,
        n: values.length || Object.values(choiceCounts).reduce((a, b) => a + b, 0),
        choiceCounts,
        textSamples:
          survey.privacyMode === 'ANONYMOUS' ? [] : textSamples.slice(0, 20),
      };
    });

    return {
      surveyId,
      privacyMode: survey.privacyMode,
      responseCount,
      invited,
      completed,
      responseRate: responseRate(completed, invited),
      thresholdMet: true,
      minResponses: survey.minResponses,
      questionResults,
      // Explicit: raw rows never exposed for ANONYMOUS
      rawResponsesAvailable: survey.privacyMode !== 'ANONYMOUS',
    };
  }

  async reports(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [
      dash,
      surveys,
      recognitionByCategory,
      pointsIssued,
      pointsRedeemed,
      redemptions,
      plans,
    ] = await Promise.all([
      this.dashboard(user),
      this.prisma.engagementSurvey.findMany({
        where: { companyId },
        select: {
          id: true,
          code: true,
          titleEn: true,
          surveyType: true,
          privacyMode: true,
          status: true,
          isPulse: true,
          _count: { select: { invitations: true, responses: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
      this.prisma.recognitionEvent.groupBy({
        by: ['category'],
        where: {
          companyId,
          status: { in: ['PUBLISHED', 'APPROVED'] },
        },
        _count: { _all: true },
      }),
      this.prisma.pointsLedgerEntry.aggregate({
        where: { companyId, delta: { gt: 0 } },
        _sum: { delta: true },
      }),
      this.prisma.pointsLedgerEntry.aggregate({
        where: { companyId, delta: { lt: 0 } },
        _sum: { delta: true },
      }),
      this.prisma.rewardRedemption.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
        _sum: { pointsSpent: true },
      }),
      this.prisma.engagementActionPlan.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
    ]);
    return {
      dashboard: dash,
      surveys: surveys.map((s) => ({
        ...s,
        responseRate: responseRate(s._count.responses, s._count.invitations),
        analyticsAvailable: analyticsThresholdMet(
          s._count.responses,
          5,
        ),
      })),
      recognitionByCategory,
      pointsIssued: pointsIssued._sum.delta ?? 0,
      pointsRedeemed: Math.abs(pointsRedeemed._sum.delta ?? 0),
      redemptions,
      actionPlans: plans,
    };
  }

  /** Confidential/identified raw access only — blocked for anonymous */
  async listRawResponses(user: AuthUser, surveyId: string) {
    this.assertWrite(user);
    const survey = await this.prisma.engagementSurvey.findFirst({
      where: { id: surveyId, companyId: this.companyId(user) },
    });
    if (!survey) throw new BadRequestException('Survey not found');
    if (survey.privacyMode === 'ANONYMOUS') {
      throw new ForbiddenException(
        'Anonymous survey raw responses are not accessible by design',
      );
    }
    return this.prisma.surveyResponse.findMany({
      where: { surveyId },
      orderBy: { submittedAt: 'desc' },
      take: 500,
    });
  }

  async runPulseTick(user: AuthUser) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const pulses = await this.prisma.engagementSurvey.findMany({
      where: { companyId, isPulse: true, status: 'ACTIVE' },
    });
    const created = [];
    for (const p of pulses) {
      const days = p.pulseCadenceDays ?? 30;
      const due =
        !p.lastPulseAt ||
        Date.now() - p.lastPulseAt.getTime() >= days * 86400000;
      if (!due) continue;
      // Reset pending invitations for non-completers; do not duplicate completed
      const employees = await this.prisma.employee.findMany({
        where: {
          companyId,
          deletedAt: null,
          status: { in: ['ACTIVE', 'PROBATION'] },
        },
        select: { id: true },
      });
      for (const emp of employees) {
        const existing = await this.prisma.surveyInvitation.findUnique({
          where: {
            surveyId_employeeId: { surveyId: p.id, employeeId: emp.id },
          },
        });
        if (existing?.status === 'COMPLETED') {
          // New pulse cycle: reopen invitation without linking old anonymous answers
          await this.prisma.surveyInvitation.update({
            where: { id: existing.id },
            data: {
              status: 'PENDING',
              completedAt: null,
              receiptHash: null,
              invitedAt: new Date(),
            },
          });
        } else if (!existing) {
          await this.prisma.surveyInvitation.create({
            data: { surveyId: p.id, employeeId: emp.id },
          });
        }
      }
      await this.prisma.engagementSurvey.update({
        where: { id: p.id },
        data: { lastPulseAt: new Date() },
      });
      created.push(p.id);
    }
    return { pulsed: created.length, surveyIds: created };
  }

  // ——— Recognition ———
  listRecognition(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.recognitionEvent.findMany({
      where: {
        companyId: this.companyId(user),
        status: { in: ['PUBLISHED', 'APPROVED', 'PENDING'] },
      },
      include: {
        fromEmployee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        toEmployee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async giveRecognition(user: AuthUser, body: Record<string, unknown>) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    const toEmployeeId = String(body.toEmployeeId);
    if (me?.id === toEmployeeId) {
      throw new BadRequestException('Cannot recognize yourself');
    }
    const to = await this.prisma.employee.findFirst({
      where: { id: toEmployeeId, companyId },
    });
    if (!to) throw new BadRequestException('Recipient not found');

    const points = Math.max(0, Number(body.pointsAwarded ?? 0));
    const needsApproval = Boolean(body.requiresApproval);
    const recognition = await this.prisma.recognitionEvent.create({
      data: {
        companyId,
        fromEmployeeId: me?.id ?? null,
        toEmployeeId,
        sourceType: String(body.sourceType ?? 'PEER'),
        category: String(body.category ?? 'APPRECIATION'),
        valuesTags: Array.isArray(body.valuesTags)
          ? (body.valuesTags as string[])
          : [],
        message: String(body.message ?? ''),
        visibility: String(body.visibility ?? 'PUBLIC'),
        status: needsApproval ? 'PENDING' : 'PUBLISHED',
        pointsAwarded: points,
      },
    });

    if (!needsApproval && points > 0) {
      await this.creditPoints(
        companyId,
        toEmployeeId,
        points,
        'Recognition',
        'RECOGNITION',
        recognition.id,
        user.userId,
      );
    }

    if (to.userId) {
      await this.notifications.notify({
        userId: to.userId,
        companyId,
        title: 'You received recognition',
        body: String(body.message ?? '').slice(0, 200),
        href: '/engagement?tab=mine',
        templateCode: 'RECOGNITION_RECEIVED',
        dedupeKey: notificationDedupeKey('recog', recognition.id),
        channels: ['IN_APP'],
      });
    }

    return recognition;
  }

  async decideRecognition(user: AuthUser, id: string, approve: boolean) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const row = await this.prisma.recognitionEvent.findFirst({
      where: { id, companyId, status: 'PENDING' },
    });
    if (!row) throw new BadRequestException('Recognition not pending');
    const updated = await this.prisma.recognitionEvent.update({
      where: { id },
      data: { status: approve ? 'PUBLISHED' : 'REJECTED' },
    });
    if (approve && row.pointsAwarded > 0) {
      await this.creditPoints(
        companyId,
        row.toEmployeeId,
        row.pointsAwarded,
        'Recognition approved',
        'RECOGNITION',
        row.id,
        user.userId,
      );
    }
    return updated;
  }

  // ——— Points & Rewards ———
  private async creditPoints(
    companyId: string,
    employeeId: string,
    delta: number,
    reason: string,
    refType?: string,
    refId?: string,
    createdByUserId?: string,
  ) {
    if (delta === 0) return;
    // Idempotent: skip if same ref already posted
    if (refType && refId) {
      const existing = await this.prisma.pointsLedgerEntry.findFirst({
        where: { companyId, employeeId, refType, refId },
      });
      if (existing) return existing;
    }
    return this.prisma.pointsLedgerEntry.create({
      data: {
        companyId,
        employeeId,
        delta,
        reason,
        refType,
        refId,
        createdByUserId,
      },
    });
  }

  async grantPoints(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const employeeId = String(body.employeeId);
    const delta = Math.trunc(Number(body.delta ?? 0));
    if (!Number.isFinite(delta) || delta === 0) {
      throw new BadRequestException('Non-zero delta required');
    }
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId },
    });
    if (!emp) throw new BadRequestException('Employee not found');
    if (delta < 0) {
      const sum = await this.prisma.pointsLedgerEntry.aggregate({
        where: { companyId, employeeId },
        _sum: { delta: true },
      });
      const balance = sum._sum.delta ?? 0;
      if (balance + delta < 0) {
        throw new BadRequestException('Would create negative balance');
      }
    }
    const reason = String(body.reason ?? 'Admin adjustment');
    const refId = (body.refId as string) || `grant:${Date.now()}`;
    return this.creditPoints(
      companyId,
      employeeId,
      delta,
      reason,
      'ADMIN_GRANT',
      refId,
      user.userId,
    );
  }

  async pointsBalance(user: AuthUser, employeeId?: string) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    const target = employeeId || me?.id;
    if (!target) throw new BadRequestException('Employee required');
    if (
      employeeId &&
      employeeId !== me?.id &&
      !user.permissions.includes('engagement.write') &&
      !user.permissions.includes('communications.write')
    ) {
      throw new ForbiddenException();
    }
    const sum = await this.prisma.pointsLedgerEntry.aggregate({
      where: { companyId, employeeId: target },
      _sum: { delta: true },
    });
    return { employeeId: target, balance: sum._sum.delta ?? 0 };
  }

  listRewards(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.rewardCatalogItem.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { pointsCost: 'asc' },
    });
  }

  async upsertReward(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code).toUpperCase();
    return this.prisma.rewardCatalogItem.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'GENERAL'),
        description: (body.description as string) || null,
        pointsCost: Number(body.pointsCost ?? 0),
        inventory: body.inventory != null ? Number(body.inventory) : null,
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        category: String(body.category ?? 'GENERAL'),
        description: (body.description as string) || null,
        pointsCost: Number(body.pointsCost ?? 0),
        inventory: body.inventory != null ? Number(body.inventory) : null,
        isActive: body.isActive !== false,
      },
    });
  }

  async redeemReward(user: AuthUser, itemId: string) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    if (!me) throw new BadRequestException('Employee mapping required');

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.rewardCatalogItem.findFirst({
        where: { id: itemId, companyId, isActive: true },
      });
      if (!item) throw new BadRequestException('Reward not available');
      if (item.inventory != null && item.inventory <= 0) {
        throw new BadRequestException('Out of stock');
      }

      const sum = await tx.pointsLedgerEntry.aggregate({
        where: { companyId, employeeId: me.id },
        _sum: { delta: true },
      });
      const balance = sum._sum.delta ?? 0;
      if (balance < item.pointsCost) {
        throw new BadRequestException('Insufficient points');
      }

      const redemption = await tx.rewardRedemption.create({
        data: {
          companyId,
          employeeId: me.id,
          itemId: item.id,
          pointsSpent: item.pointsCost,
          status: 'PENDING',
        },
      });

      // Reserve points immediately (immutable debit)
      await tx.pointsLedgerEntry.create({
        data: {
          companyId,
          employeeId: me.id,
          delta: -item.pointsCost,
          reason: `Redeem ${item.code}`,
          refType: 'REDEMPTION',
          refId: redemption.id,
          createdByUserId: user.userId,
        },
      });

      if (item.inventory != null) {
        const updated = await tx.rewardCatalogItem.updateMany({
          where: { id: item.id, inventory: { gt: 0 } },
          data: { inventory: { decrement: 1 } },
        });
        if (updated.count === 0) {
          throw new BadRequestException('Inventory race — try again');
        }
      }

      return redemption;
    });
  }

  async decideRedemption(user: AuthUser, id: string, approve: boolean) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const row = await this.prisma.rewardRedemption.findFirst({
      where: { id, companyId, status: 'PENDING' },
      include: { item: true },
    });
    if (!row) throw new BadRequestException('Redemption not pending');

    if (!approve) {
      // Refund points
      await this.creditPoints(
        companyId,
        row.employeeId,
        row.pointsSpent,
        `Refund ${row.item.code}`,
        'REDEMPTION_REFUND',
        row.id,
        user.userId,
      );
      if (row.item.inventory != null) {
        await this.prisma.rewardCatalogItem.update({
          where: { id: row.itemId },
          data: { inventory: { increment: 1 } },
        });
      }
      return this.prisma.rewardRedemption.update({
        where: { id },
        data: {
          status: 'REJECTED',
          decidedAt: new Date(),
          decidedByUserId: user.userId,
        },
      });
    }

    const approved = await this.prisma.rewardRedemption.update({
      where: { id },
      data: {
        status: 'APPROVED',
        decidedAt: new Date(),
        decidedByUserId: user.userId,
      },
      include: { employee: { select: { userId: true } }, item: true },
    });
    if (approved.employee.userId) {
      await this.notifications.notify({
        userId: approved.employee.userId,
        companyId,
        title: 'Reward redemption approved',
        body: approved.item.nameEn,
        href: '/engagement?tab=mine',
        templateCode: 'REWARD_APPROVED',
        dedupeKey: notificationDedupeKey('redeem-ok', id),
        channels: ['IN_APP'],
      });
    }
    return approved;
  }

  listRedemptions(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.rewardRedemption.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        item: true,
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

  // ——— Action plans ———
  listActionPlans(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.engagementActionPlan.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertActionPlan(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    // Never store raw anonymous survey answers on action plans
    return this.prisma.engagementActionPlan.create({
      data: {
        companyId,
        surveyId: (body.surveyId as string) || null,
        titleEn: String(body.titleEn),
        findingSummary: String(body.findingSummary ?? ''),
        ownerUserId: user.userId,
        departmentId: (body.departmentId as string) || null,
        dueDate: body.dueDate ? new Date(String(body.dueDate)) : null,
        status: String(body.status ?? 'DRAFT'),
      },
    });
  }

  async transitionActionPlan(user: AuthUser, id: string, status: string) {
    this.assertWrite(user);
    return this.prisma.engagementActionPlan.updateMany({
      where: { id, companyId: this.companyId(user) },
      data: { status },
    });
  }

  // ——— Milestones ———
  listMilestoneRules(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.milestoneRule.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { code: 'asc' },
    });
  }

  async upsertMilestoneRule(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code).toUpperCase();
    return this.prisma.milestoneRule.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        triggerType: String(body.triggerType ?? 'CUSTOM'),
        yearsOfService:
          body.yearsOfService != null ? Number(body.yearsOfService) : null,
        pointsAward: Number(body.pointsAward ?? 0),
        templateMessage: (body.templateMessage as string) || null,
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        triggerType: String(body.triggerType ?? 'CUSTOM'),
        yearsOfService:
          body.yearsOfService != null ? Number(body.yearsOfService) : null,
        pointsAward: Number(body.pointsAward ?? 0),
        templateMessage: (body.templateMessage as string) || null,
        isActive: body.isActive !== false,
      },
    });
  }

  async runMilestones(user: AuthUser) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const rules = await this.prisma.milestoneRule.findMany({
      where: { companyId, isActive: true },
    });
    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'PROBATION'] },
      },
    });
    let created = 0;
    const now = new Date();
    for (const rule of rules) {
      for (const emp of employees) {
        if (rule.triggerType === 'WELCOME') {
          const hire = emp.hireDate ?? emp.createdAt;
          const days =
            (now.getTime() - hire.getTime()) / 86400000;
          if (days > 14) continue;
        } else if (rule.triggerType === 'ANNIVERSARY' && rule.yearsOfService) {
          const hire = emp.hireDate ?? emp.createdAt;
          const years =
            (now.getTime() - hire.getTime()) / (365.25 * 86400000);
          if (Math.floor(years) !== rule.yearsOfService) continue;
        } else if (rule.triggerType === 'LEARNING') {
          const cert = await this.prisma.trainingCertificate.findFirst({
            where: {
              companyId,
              employeeId: emp.id,
              issuedAt: { gte: new Date(Date.now() - 7 * 86400000) },
            },
          });
          if (!cert) continue;
        } else if (rule.triggerType !== 'CUSTOM') {
          continue;
        }

        const refId = `${rule.id}:${emp.id}:${now.toISOString().slice(0, 10)}`;
        const dup = await this.prisma.recognitionEvent.findFirst({
          where: {
            companyId,
            toEmployeeId: emp.id,
            category: `MILESTONE:${rule.code}`,
            createdAt: { gte: new Date(Date.now() - 2 * 86400000) },
          },
        });
        if (dup) continue;

        const rec = await this.prisma.recognitionEvent.create({
          data: {
            companyId,
            toEmployeeId: emp.id,
            sourceType: 'MILESTONE',
            category: `MILESTONE:${rule.code}`,
            message:
              rule.templateMessage ??
              `Congratulations on ${rule.nameEn}!`,
            visibility: 'PUBLIC',
            status: 'PUBLISHED',
            pointsAwarded: rule.pointsAward,
            valuesTags: ['MILESTONE'],
          },
        });
        if (rule.pointsAward > 0) {
          await this.creditPoints(
            companyId,
            emp.id,
            rule.pointsAward,
            rule.nameEn,
            'MILESTONE',
            refId,
            user.userId,
          );
        }
        created++;
        void rec;
      }
    }
    return { created };
  }

  async myEngagement(user: AuthUser) {
    if (
      !user.permissions.includes('self_service.read') &&
      !user.permissions.includes('engagement.read') &&
      !user.permissions.includes('communications.read')
    ) {
      assertPermission(user, 'self_service.read');
    }
    const me = await this.myEmployee(user);
    if (!me) {
      return {
        surveys: [],
        recognitions: [],
        points: 0,
        redemptions: [],
        feed: [],
      };
    }
    const companyId = this.companyId(user);
    const [surveys, recognitions, points, redemptions, feed] =
      await Promise.all([
        this.mySurveys(user),
        this.prisma.recognitionEvent.findMany({
          where: {
            companyId,
            toEmployeeId: me.id,
            status: { in: ['PUBLISHED', 'APPROVED'] },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        this.pointsBalance(user),
        this.prisma.rewardRedemption.findMany({
          where: { companyId, employeeId: me.id },
          include: { item: true },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.recognitionEvent.findMany({
          where: {
            companyId,
            visibility: 'PUBLIC',
            status: { in: ['PUBLISHED', 'APPROVED'] },
          },
          include: {
            fromEmployee: {
              select: { firstNameEn: true, lastNameEn: true },
            },
            toEmployee: {
              select: { firstNameEn: true, lastNameEn: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
      ]);
    return {
      surveys,
      recognitions,
      points: points.balance,
      redemptions,
      feed,
    };
  }
}
