import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';

function d(n: number | Prisma.Decimal | null | undefined) {
  return new Prisma.Decimal(n ?? 0);
}

type MaterialDoc = {
  id: string;
  mediaId?: string;
  url: string;
  originalName: string;
  mimeType?: string;
  title?: string;
  uploadedAt: string;
};

@Injectable()
export class LearningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertRead(user: AuthUser) {
    if (
      !user.permissions.includes('training.read') &&
      !user.permissions.includes('training.write')
    ) {
      assertPermission(user, 'training.read');
    }
  }

  private assertWrite(user: AuthUser) {
    assertPermission(user, 'training.write');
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

  // ——— Analytics ———
  async dashboard(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [
      coursesPublished,
      coursesDraft,
      coursesTotal,
      enrollments,
      completed,
      sessionsUpcoming,
      certificates,
      overdueMandatory,
      budgets,
    ] = await Promise.all([
      this.prisma.trainingCourse.count({
        where: { companyId, status: 'PUBLISHED' },
      }),
      this.prisma.trainingCourse.count({
        where: { companyId, status: 'DRAFT' },
      }),
      this.prisma.trainingCourse.count({ where: { companyId } }),
      this.prisma.trainingEnrollment.count({ where: { companyId } }),
      this.prisma.trainingEnrollment.count({
        where: { companyId, status: 'COMPLETED' },
      }),
      this.prisma.trainingSession.count({
        where: {
          companyId,
          status: 'SCHEDULED',
          startsAt: { gte: new Date() },
        },
      }),
      this.prisma.trainingCertificate.count({ where: { companyId } }),
      this.prisma.mandatoryTrainingAssignment.count({
        where: {
          companyId,
          dueDate: { lt: new Date() },
        },
      }),
      this.prisma.trainingBudget.findMany({
        where: { companyId, year: new Date().getUTCFullYear() },
      }),
    ]);
    const allocated = budgets.reduce(
      (s, b) => s + Number(b.allocatedAmount),
      0,
    );
    const spent = budgets.reduce((s, b) => s + Number(b.spentAmount), 0);
    return {
      coursesPublished,
      coursesDraft,
      coursesTotal,
      enrollments,
      completed,
      completionRate:
        enrollments === 0 ? 0 : Math.round((completed / enrollments) * 100),
      sessionsUpcoming,
      certificates,
      overdueMandatory,
      budgetAllocated: allocated,
      budgetSpent: spent,
      budgetRemaining: allocated - spent,
    };
  }

  // ——— Courses ———
  listCourses(user: AuthUser, status?: string) {
    this.assertRead(user);
    return this.prisma.trainingCourse.findMany({
      where: {
        companyId: this.companyId(user),
        ...(status ? { status } : {}),
      },
      include: {
        competencies: { include: { competency: true } },
        _count: {
          select: {
            enrollments: true,
            sessions: true,
            certificates: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getCourse(user: AuthUser, id: string) {
    this.assertRead(user);
    const course = await this.prisma.trainingCourse.findFirst({
      where: { id, companyId: this.companyId(user) },
      include: {
        competencies: { include: { competency: true } },
        sessions: { orderBy: { startsAt: 'desc' }, take: 20 },
        assessments: {
          include: { _count: { select: { questions: true, attempts: true } } },
        },
        _count: {
          select: { enrollments: true, sessions: true, certificates: true },
        },
        enrollments: {
          take: 50,
          orderBy: { requestedAt: 'desc' },
          include: {
            employee: {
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
    if (!course) throw new BadRequestException('Course not found');
    const completed = course.enrollments.filter(
      (e) => e.status === 'COMPLETED',
    ).length;
    return {
      ...course,
      stats: {
        enrollments: course._count.enrollments,
        completed,
        sessions: course._count.sessions,
        certificates: course._count.certificates,
      },
    };
  }

  async deleteDraftCourse(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const course = await this.prisma.trainingCourse.findFirst({
      where: { id, companyId },
      include: { _count: { select: { enrollments: true } } },
    });
    if (!course) throw new BadRequestException('Course not found');
    if (course.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT courses can be deleted');
    }
    if (course._count.enrollments > 0) {
      throw new BadRequestException('Course has enrollments — archive instead');
    }
    await this.prisma.trainingCourse.delete({ where: { id } });
    return { ok: true, deleted: id };
  }

  async attachCourseMaterial(
    user: AuthUser,
    courseId: string,
    body: {
      mediaId?: string;
      url?: string;
      originalName?: string;
      mimeType?: string;
      title?: string;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const course = await this.prisma.trainingCourse.findFirst({
      where: { id: courseId, companyId },
    });
    if (!course) throw new BadRequestException('Course not found');
    const url = String(body.url ?? '').trim();
    if (!url) throw new BadRequestException('url required (upload a PDF first)');
    const doc: MaterialDoc = {
      id: randomBytes(8).toString('hex'),
      mediaId: body.mediaId ? String(body.mediaId) : undefined,
      url,
      originalName: String(body.originalName ?? 'document.pdf'),
      mimeType: body.mimeType ? String(body.mimeType) : 'application/pdf',
      title: body.title ? String(body.title) : undefined,
      uploadedAt: new Date().toISOString(),
    };
    const prev =
      course.materials && typeof course.materials === 'object'
        ? (course.materials as Record<string, unknown>)
        : {};
    const docs = Array.isArray(prev.documents)
      ? ([...prev.documents] as MaterialDoc[])
      : [];
    docs.push(doc);
    const materials = { ...prev, documents: docs };
    return this.prisma.trainingCourse.update({
      where: { id: courseId },
      data: { materials: materials as Prisma.InputJsonValue },
    });
  }

  async removeCourseMaterial(
    user: AuthUser,
    courseId: string,
    materialId: string,
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const course = await this.prisma.trainingCourse.findFirst({
      where: { id: courseId, companyId },
    });
    if (!course) throw new BadRequestException('Course not found');
    const prev =
      course.materials && typeof course.materials === 'object'
        ? (course.materials as Record<string, unknown>)
        : {};
    const docs = Array.isArray(prev.documents)
      ? (prev.documents as MaterialDoc[]).filter((d) => d.id !== materialId)
      : [];
    return this.prisma.trainingCourse.update({
      where: { id: courseId },
      data: {
        materials: { ...prev, documents: docs } as Prisma.InputJsonValue,
      },
    });
  }

  async sendLearningNotice(
    user: AuthUser,
    body: {
      title?: string;
      body?: string;
      scope?: string;
      employeeId?: string;
      courseId?: string;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const title = String(body.title ?? '').trim() || 'Learning notice';
    const text = String(body.body ?? '').trim();
    if (!text) throw new BadRequestException('body required');
    const scope = String(body.scope ?? 'COMPANY').toUpperCase();
    let href = '/learning?tab=mine';
    if (body.courseId) {
      const course = await this.prisma.trainingCourse.findFirst({
        where: { id: String(body.courseId), companyId },
      });
      if (course) {
        href = `/learning?tab=courses`;
      }
    }

    let userIds: string[] = [];
    if (scope === 'EMPLOYEE') {
      const emp = await this.prisma.employee.findFirst({
        where: {
          id: String(body.employeeId ?? ''),
          companyId,
          deletedAt: null,
        },
        select: { userId: true },
      });
      if (!emp?.userId) {
        throw new BadRequestException('Employee not found or has no login');
      }
      userIds = [emp.userId];
    } else {
      const memberships = await this.prisma.companyMembership.findMany({
        where: { companyId, status: 'ACTIVE' },
        select: { userId: true },
      });
      userIds = [...new Set(memberships.map((m) => m.userId))];
    }

    let notified = 0;
    for (const userId of userIds) {
      const res = await this.notifications.notify({
        userId,
        companyId,
        title,
        body: text,
        href,
        templateCode: 'LEARNING_NOTICE',
        channels: ['IN_APP', 'EMAIL'],
      });
      if (res.notificationId) notified++;
    }
    return { scope, notified, href };
  }

  async upsertCourse(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code ?? '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '_');
    if (!code) throw new BadRequestException('code required');
    const data = {
      titleEn: String(body.titleEn ?? code),
      titleAr: (body.titleAr as string) || null,
      description: (body.description as string) || null,
      category: (body.category as string) || null,
      topics: (body.topics as string) || null,
      difficulty: String(body.difficulty ?? 'INTERMEDIATE'),
      durationHours: Number(body.durationHours ?? 1),
      language: String(body.language ?? 'en'),
      instructor: (body.instructor as string) || null,
      provider: (body.provider as string) || null,
      deliveryType: String(body.deliveryType ?? 'ONLINE'),
      status: String(body.status ?? 'DRAFT'),
      mandatory: Boolean(body.mandatory),
      capacity: body.capacity != null ? Number(body.capacity) : null,
      cost: d(body.cost as number),
      currency: String(body.currency ?? 'SAR'),
      passScore: Number(body.passScore ?? 70),
      prerequisites: (body.prerequisites as object) ?? undefined,
      materials: (body.materials as object) ?? undefined,
      externalUrl: (body.externalUrl as string) || null,
      learningObjectives: (body.learningObjectives as string) || null,
      publishedAt:
        String(body.status) === 'PUBLISHED' ? new Date() : undefined,
    };
    const course = await this.prisma.trainingCourse.upsert({
      where: { companyId_code: { companyId, code } },
      create: { companyId, code, ...data },
      update: data,
    });
    if (Array.isArray(body.competencyIds)) {
      await this.prisma.courseCompetency.deleteMany({
        where: { courseId: course.id },
      });
      for (const cid of body.competencyIds as string[]) {
        await this.prisma.courseCompetency.create({
          data: {
            courseId: course.id,
            competencyId: String(cid),
            targetLevel: Number(body.targetLevel ?? 3),
          },
        });
      }
    }
    return this.prisma.trainingCourse.findUnique({
      where: { id: course.id },
      include: { competencies: { include: { competency: true } } },
    });
  }

  async publishCourse(user: AuthUser, id: string, archive = false) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const course = await this.prisma.trainingCourse.findFirst({
      where: { id, companyId },
    });
    if (!course) throw new BadRequestException('Course not found');
    return this.prisma.trainingCourse.update({
      where: { id },
      data: archive
        ? { status: 'ARCHIVED' }
        : { status: 'PUBLISHED', publishedAt: new Date() },
    });
  }

  // ——— Paths ———
  listPaths(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.learningPath.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        items: {
          orderBy: { sortOrder: 'asc' },
          include: { course: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertPath(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code).toUpperCase();
    const path = await this.prisma.learningPath.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        description: (body.description as string) || null,
        pathType: String(body.pathType ?? 'GENERAL'),
        departmentId: (body.departmentId as string) || null,
        targetRole: (body.targetRole as string) || null,
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        description: (body.description as string) || null,
        pathType: String(body.pathType ?? 'GENERAL'),
        departmentId: (body.departmentId as string) || null,
        targetRole: (body.targetRole as string) || null,
        isActive: body.isActive !== false,
      },
    });
    if (Array.isArray(body.courseIds)) {
      await this.prisma.learningPathItem.deleteMany({
        where: { pathId: path.id },
      });
      let order = 0;
      for (const courseId of body.courseIds as string[]) {
        await this.prisma.learningPathItem.create({
          data: {
            pathId: path.id,
            courseId,
            sortOrder: order++,
            mandatory: true,
          },
        });
      }
    }
    return this.prisma.learningPath.findUnique({
      where: { id: path.id },
      include: { items: { include: { course: true }, orderBy: { sortOrder: 'asc' } } },
    });
  }

  // ——— Sessions ———
  listSessions(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.trainingSession.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        course: { select: { code: true, titleEn: true } },
        _count: { select: { enrollments: true } },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async cancelSession(user: AuthUser, id: string) {
    this.assertWrite(user);
    const row = await this.prisma.trainingSession.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!row) throw new BadRequestException('Session not found');
    return this.prisma.trainingSession.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  async createSession(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    return this.prisma.trainingSession.create({
      data: {
        companyId,
        courseId: String(body.courseId),
        titleEn: String(body.titleEn ?? 'Training session'),
        startsAt: new Date(String(body.startsAt)),
        endsAt: new Date(String(body.endsAt)),
        timezone: String(body.timezone ?? 'Asia/Riyadh'),
        venue: (body.venue as string) || null,
        room: (body.room as string) || null,
        meetingUrl: (body.meetingUrl as string) || null,
        instructor: (body.instructor as string) || null,
        capacity: Number(body.capacity ?? 20),
      },
      include: { course: true },
    });
  }

  // ——— Enrollments ———
  listEnrollments(user: AuthUser, status?: string) {
    this.assertRead(user);
    return this.prisma.trainingEnrollment.findMany({
      where: {
        companyId: this.companyId(user),
        ...(status ? { status } : {}),
      },
      include: {
        course: { select: { code: true, titleEn: true, cost: true } },
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            managerId: true,
          },
        },
        session: { select: { id: true, titleEn: true, startsAt: true } },
      },
      orderBy: { requestedAt: 'desc' },
    });
  }

  async requestEnrollment(
    user: AuthUser,
    body: {
      courseId: string;
      employeeId?: string;
      sessionId?: string;
    },
  ) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    let employeeId = body.employeeId;
    if (!employeeId) {
      if (!me) throw new BadRequestException('Employee mapping required');
      employeeId = me.id;
    } else if (
      !user.permissions.includes('training.write') &&
      me?.id !== employeeId
    ) {
      // managers can nominate reports
      const report = await this.prisma.employee.findFirst({
        where: { id: employeeId, companyId, managerId: me?.id },
      });
      if (!report) throw new ForbiddenException('Not allowed');
    }

    const course = await this.prisma.trainingCourse.findFirst({
      where: { id: body.courseId, companyId, status: 'PUBLISHED' },
    });
    if (!course) throw new BadRequestException('Published course required');

    const existing = await this.prisma.trainingEnrollment.findFirst({
      where: {
        courseId: body.courseId,
        employeeId,
        sessionId: body.sessionId ?? null,
        status: { notIn: ['CANCELLED', 'REJECTED'] },
      },
    });
    if (existing) throw new BadRequestException('Already enrolled/requested');

    let status = 'REQUESTED';
    let sessionId = body.sessionId ?? null;
    if (sessionId) {
      const session = await this.prisma.trainingSession.findFirst({
        where: { id: sessionId, companyId, courseId: body.courseId },
      });
      if (!session || session.status !== 'SCHEDULED') {
        throw new BadRequestException('Session not available');
      }
      if (session.enrolledCount >= session.capacity) {
        status = 'WAITLISTED';
        await this.prisma.trainingSession.update({
          where: { id: sessionId },
          data: { waitlistCount: { increment: 1 } },
        });
      }
    }

    // Auto-approve for L&D admins assigning, else request
    if (user.permissions.includes('training.write') && body.employeeId) {
      status = status === 'WAITLISTED' ? 'WAITLISTED' : 'ENROLLED';
    }

    const enrollment = await this.prisma.trainingEnrollment.create({
      data: {
        companyId,
        courseId: body.courseId,
        employeeId,
        sessionId,
        status,
        costAmount: course.cost,
        decidedAt: status === 'ENROLLED' ? new Date() : null,
        decidedByUserId: status === 'ENROLLED' ? user.userId : null,
      },
      include: { course: true, employee: true },
    });

    if (status === 'ENROLLED' && sessionId) {
      await this.prisma.trainingSession.update({
        where: { id: sessionId },
        data: { enrolledCount: { increment: 1 } },
      });
    }

    if (status === 'ENROLLED') {
      await this.recordBudgetSpend(
        companyId,
        enrollment.id,
        Number(course.cost ?? 0),
        course.code,
      );
    }

    await this.prisma.trainingRecord.upsert({
      where: {
        courseId_employeeId: { courseId: body.courseId, employeeId },
      },
      create: {
        courseId: body.courseId,
        employeeId,
        status: status === 'ENROLLED' ? 'ASSIGNED' : 'REQUESTED',
      },
      update: {},
    });

    return enrollment;
  }

  private async recordBudgetSpend(
    companyId: string,
    enrollmentId: string,
    cost: number,
    courseCode: string,
  ) {
    if (!(cost > 0)) return;
    const budget = await this.prisma.trainingBudget.findFirst({
      where: { companyId, year: new Date().getUTCFullYear() },
      orderBy: { createdAt: 'asc' },
    });
    if (!budget) return;
    await this.prisma.trainingBudgetSpend.create({
      data: {
        budgetId: budget.id,
        enrollmentId,
        amount: cost,
        description: `Enrollment ${courseCode}`,
      },
    });
    await this.prisma.trainingBudget.update({
      where: { id: budget.id },
      data: { spentAmount: { increment: cost } },
    });
  }

  async decideEnrollment(
    user: AuthUser,
    id: string,
    approve: boolean,
    note?: string,
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const row = await this.prisma.trainingEnrollment.findFirst({
      where: { id, companyId },
      include: { session: true, course: true },
    });
    if (!row || !['REQUESTED', 'WAITLISTED'].includes(row.status)) {
      throw new BadRequestException('Enrollment not decidable');
    }
    if (!approve) {
      return this.prisma.trainingEnrollment.update({
        where: { id },
        data: {
          status: 'REJECTED',
          decidedAt: new Date(),
          decidedByUserId: user.userId,
          decisionNote: note || null,
        },
      });
    }

    if (row.sessionId && row.session) {
      if (row.session.enrolledCount >= row.session.capacity) {
        throw new BadRequestException('Session at capacity');
      }
      await this.prisma.trainingSession.update({
        where: { id: row.sessionId },
        data: {
          enrolledCount: { increment: 1 },
          waitlistCount:
            row.status === 'WAITLISTED'
              ? { decrement: 1 }
              : row.session.waitlistCount,
        },
      });
    }

    const updated = await this.prisma.trainingEnrollment.update({
      where: { id },
      data: {
        status: 'ENROLLED',
        decidedAt: new Date(),
        decidedByUserId: user.userId,
        decisionNote: note || null,
      },
    });

    await this.recordBudgetSpend(
      companyId,
      row.id,
      Number(row.costAmount ?? row.course.cost ?? 0),
      row.course.code,
    );

    return updated;
  }

  async progressEnrollment(
    user: AuthUser,
    id: string,
    body: { progressPct?: number; complete?: boolean; scorePct?: number },
  ) {
    const companyId = this.companyId(user);
    const row = await this.prisma.trainingEnrollment.findFirst({
      where: { id, companyId },
      include: { course: { include: { competencies: true } } },
    });
    if (!row) throw new BadRequestException('Enrollment not found');
    const me = await this.myEmployee(user);
    const allowed =
      user.permissions.includes('training.write') || me?.id === row.employeeId;
    if (!allowed) throw new ForbiddenException();

    if (!['ENROLLED', 'IN_PROGRESS'].includes(row.status)) {
      throw new BadRequestException('Invalid status for progress');
    }

    const progressPct = Math.min(
      100,
      Math.max(0, Number(body.progressPct ?? row.progressPct)),
    );
    let status = progressPct > 0 ? 'IN_PROGRESS' : row.status;
    let completedAt = row.completedAt;
    let passed = row.passed;
    let scorePct = body.scorePct ?? row.scorePct;

    if (body.complete || progressPct >= 100) {
      status = 'COMPLETED';
      completedAt = new Date();
      passed = scorePct == null ? true : scorePct >= row.course.passScore;
      await this.prisma.trainingRecord.upsert({
        where: {
          courseId_employeeId: {
            courseId: row.courseId,
            employeeId: row.employeeId,
          },
        },
        create: {
          courseId: row.courseId,
          employeeId: row.employeeId,
          status: 'COMPLETED',
          completedAt,
        },
        update: { status: 'COMPLETED', completedAt },
      });

      // Issue certificate
      const certNo = `CERT-${row.course.code}-${randomBytes(3).toString('hex').toUpperCase()}`;
      await this.prisma.trainingCertificate.create({
        data: {
          companyId,
          employeeId: row.employeeId,
          courseId: row.courseId,
          certificateNo: certNo,
          titleEn: `${row.course.titleEn} Certificate`,
          verificationCode: randomBytes(8).toString('hex'),
          expiresAt: new Date(Date.now() + 365 * 86400000),
          payload: { scorePct, enrollmentId: row.id },
        },
      });

      // Update linked development activity if any
      if (row.developmentActivityId) {
        await this.prisma.developmentActivity.updateMany({
          where: { id: row.developmentActivityId },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      }
    }

    return this.prisma.trainingEnrollment.update({
      where: { id },
      data: {
        status,
        progressPct: body.complete ? 100 : progressPct,
        startedAt: row.startedAt ?? new Date(),
        completedAt,
        scorePct: scorePct ?? null,
        passed: passed ?? null,
      },
      include: { course: true },
    });
  }

  async markAttendance(
    user: AuthUser,
    sessionId: string,
    rows: Array<{ employeeId: string; status: string }>,
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const session = await this.prisma.trainingSession.findFirst({
      where: { id: sessionId, companyId },
    });
    if (!session) throw new BadRequestException('Session not found');
    for (const r of rows) {
      await this.prisma.trainingSessionAttendance.upsert({
        where: {
          sessionId_employeeId: {
            sessionId,
            employeeId: r.employeeId,
          },
        },
        create: {
          sessionId,
          employeeId: r.employeeId,
          status: r.status,
        },
        update: { status: r.status, markedAt: new Date() },
      });
    }
    return { marked: rows.length };
  }

  // ——— Assessments ———
  async upsertAssessment(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const assessment = body.id
      ? await this.prisma.learningAssessment.update({
          where: { id: String(body.id) },
          data: {
            titleEn: String(body.titleEn),
            passScore: Number(body.passScore ?? 70),
            maxAttempts: Number(body.maxAttempts ?? 3),
            durationMinutes:
              body.durationMinutes != null
                ? Number(body.durationMinutes)
                : null,
            randomize: Boolean(body.randomize),
          },
        })
      : await this.prisma.learningAssessment.create({
          data: {
            companyId,
            courseId: String(body.courseId),
            titleEn: String(body.titleEn ?? 'Course quiz'),
            passScore: Number(body.passScore ?? 70),
            maxAttempts: Number(body.maxAttempts ?? 3),
          },
        });

    if (Array.isArray(body.questions)) {
      await this.prisma.learningQuestion.deleteMany({
        where: { assessmentId: assessment.id },
      });
      let i = 0;
      for (const q of body.questions as Array<Record<string, unknown>>) {
        await this.prisma.learningQuestion.create({
          data: {
            assessmentId: assessment.id,
            questionType: String(q.questionType ?? 'SINGLE'),
            prompt: String(q.prompt),
            options: (q.options as object) ?? [],
            correctKeys: (q.correctKeys as object) ?? [],
            points: Number(q.points ?? 1),
            sortOrder: Number(q.sortOrder ?? i++),
          },
        });
      }
    }
    return this.prisma.learningAssessment.findUnique({
      where: { id: assessment.id },
      include: {
        questions: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            questionType: true,
            prompt: true,
            options: true,
            points: true,
            sortOrder: true,
            // correctKeys intentionally omitted for list safety; admin get includes them
          },
        },
      },
    });
  }

  async getAssessmentForLearner(user: AuthUser, id: string) {
    const companyId = this.companyId(user);
    const a = await this.prisma.learningAssessment.findFirst({
      where: { id, companyId, isActive: true },
      include: {
        questions: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            questionType: true,
            prompt: true,
            options: true,
            points: true,
            sortOrder: true,
          },
        },
      },
    });
    if (!a) throw new BadRequestException('Assessment not found');
    return a;
  }

  listAssessments(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.learningAssessment.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        course: { select: { code: true, titleEn: true } },
        _count: { select: { questions: true, attempts: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async submitAttempt(
    user: AuthUser,
    assessmentId: string,
    body: {
      answers: Array<{ questionId: string; keys: string[] }>;
      enrollmentId?: string;
    },
  ) {
    const companyId = this.companyId(user);
    const me = await this.myEmployee(user);
    if (!me) throw new BadRequestException('Employee mapping required');
    const assessment = await this.prisma.learningAssessment.findFirst({
      where: { id: assessmentId, companyId },
      include: { questions: true },
    });
    if (!assessment) throw new BadRequestException('Assessment not found');

    const prior = await this.prisma.learningAttempt.count({
      where: { assessmentId, employeeId: me.id },
    });
    if (prior >= assessment.maxAttempts) {
      throw new BadRequestException('Max attempts reached');
    }

    let earned = 0;
    let total = 0;
    for (const q of assessment.questions) {
      total += q.points;
      const ans = body.answers.find((a) => a.questionId === q.id);
      const correct = Array.isArray(q.correctKeys)
        ? (q.correctKeys as string[]).map(String).sort()
        : [];
      const given = (ans?.keys ?? []).map(String).sort();
      if (
        correct.length === given.length &&
        correct.every((c, i) => c === given[i])
      ) {
        earned += q.points;
      }
    }
    const scorePct = total === 0 ? 0 : Math.round((earned / total) * 100);
    const passed = scorePct >= assessment.passScore;

    const attempt = await this.prisma.learningAttempt.create({
      data: {
        assessmentId,
        enrollmentId: body.enrollmentId || null,
        employeeId: me.id,
        attemptNo: prior + 1,
        answers: body.answers,
        scorePct,
        passed,
      },
    });

    if (body.enrollmentId && passed) {
      await this.progressEnrollment(user, body.enrollmentId, {
        complete: true,
        scorePct,
        progressPct: 100,
      });
    }

    return {
      attemptId: attempt.id,
      scorePct,
      passed,
      attemptNo: attempt.attemptNo,
    };
  }

  // ——— Certificates / compliance ———
  listCertificates(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.trainingCertificate.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        employee: {
          select: {
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        course: { select: { code: true, titleEn: true } },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  listMandatory(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.mandatoryTrainingAssignment.findMany({
      where: { companyId: this.companyId(user) },
      include: { course: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async assignMandatory(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    return this.prisma.mandatoryTrainingAssignment.create({
      data: {
        companyId,
        courseId: String(body.courseId),
        scopeType: String(body.scopeType ?? 'COMPANY'),
        scopeId: (body.scopeId as string) || null,
        dueDate: body.dueDate ? new Date(String(body.dueDate)) : null,
      },
      include: { course: true },
    });
  }

  // ——— Budgets ———
  listBudgets(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.trainingBudget.findMany({
      where: { companyId: this.companyId(user) },
      include: { spends: true },
      orderBy: [{ year: 'desc' }, { nameEn: 'asc' }],
    });
  }

  async upsertBudget(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const year = Number(body.year ?? new Date().getUTCFullYear());
    const nameEn = String(body.nameEn ?? 'Annual L&D');
    const departmentId = (body.departmentId as string) || null;
    const existing = await this.prisma.trainingBudget.findFirst({
      where: { companyId, year, nameEn, departmentId },
    });
    if (existing) {
      return this.prisma.trainingBudget.update({
        where: { id: existing.id },
        data: { allocatedAmount: d(body.allocatedAmount as number) },
      });
    }
    return this.prisma.trainingBudget.create({
      data: {
        companyId,
        year,
        nameEn,
        departmentId,
        allocatedAmount: d(body.allocatedAmount as number),
      },
    });
  }

  // ——— Wave 11 competency integration ———
  async recommendFromGaps(user: AuthUser, employeeId: string) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId },
      include: {
        position: {
          include: { competencies: { include: { competency: true } } },
        },
      },
    });
    if (!emp) throw new BadRequestException('Employee not found');

    const assessments =
      await this.prisma.employeeCompetencyAssessment.findMany({
        where: { employeeId, companyId },
        orderBy: { assessedAt: 'desc' },
      });
    const latest = new Map<string, (typeof assessments)[0]>();
    for (const a of assessments) {
      if (!latest.has(a.competencyId)) latest.set(a.competencyId, a);
    }

    const gaps: Array<{ competencyId: string; gap: number; nameEn: string }> =
      [];
    for (const req of emp.position?.competencies ?? []) {
      const assessed = latest.get(req.competencyId)?.assessedLevel ?? 0;
      const gap = Math.max(0, req.requiredLevel - assessed);
      if (gap > 0) {
        gaps.push({
          competencyId: req.competencyId,
          gap,
          nameEn: req.competency.nameEn,
        });
      }
    }

    const recommendations = [];
    for (const g of gaps) {
      const links = await this.prisma.courseCompetency.findMany({
        where: {
          competencyId: g.competencyId,
          course: { companyId, status: 'PUBLISHED' },
        },
        include: { course: true },
      });
      for (const link of links) {
        recommendations.push({
          competencyId: g.competencyId,
          competencyName: g.nameEn,
          gap: g.gap,
          course: link.course,
          targetLevel: link.targetLevel,
        });
      }
    }
    return { gaps, recommendations };
  }

  async assignFromGaps(
    user: AuthUser,
    body: { employeeId: string; createDevelopmentPlan?: boolean },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const { recommendations } = await this.recommendFromGaps(
      user,
      body.employeeId,
    );
    const assigned = [];
    let planId: string | null = null;

    if (body.createDevelopmentPlan !== false && recommendations.length) {
      const plan = await this.prisma.developmentPlan.create({
        data: {
          companyId,
          employeeId: body.employeeId,
          title: 'Competency gap learning plan',
          careerGoal: 'Close competency gaps via L&D',
          status: 'ACTIVE',
        },
      });
      planId = plan.id;
    }

    const seen = new Set<string>();
    for (const rec of recommendations) {
      if (seen.has(rec.course.id)) continue;
      seen.add(rec.course.id);

      let activityId: string | undefined;
      if (planId) {
        const act = await this.prisma.developmentActivity.create({
          data: {
            planId,
            title: `Complete: ${rec.course.titleEn}`,
            activityType: 'TRAINING',
            status: 'PLANNED',
            notes: `Mapped to competency ${rec.competencyName}`,
          },
        });
        activityId = act.id;
      }

      const enrollment = await this.prisma.trainingEnrollment.create({
        data: {
          companyId,
          courseId: rec.course.id,
          employeeId: body.employeeId,
          status: 'ENROLLED',
          decidedAt: new Date(),
          decidedByUserId: user.userId,
          costAmount: rec.course.cost,
          developmentActivityId: activityId,
        },
      });
      assigned.push(enrollment);
    }

    return {
      planId,
      assigned: assigned.length,
      enrollments: assigned,
      note: 'Competency levels are NOT auto-increased on course assign/complete; assessment workflow required.',
    };
  }

  // ——— My learning ———
  async myLearning(user: AuthUser) {
    if (
      !user.permissions.includes('training.read') &&
      !user.permissions.includes('self_service.read')
    ) {
      assertPermission(user, 'self_service.read');
    }
    const me = await this.myEmployee(user);
    if (!me) {
      return {
        enrollments: [],
        certificates: [],
        catalog: [],
        teamPending: [],
      };
    }
    const companyId = this.companyId(user);
    const [enrollments, certificates, catalog, teamPending] = await Promise.all([
      this.prisma.trainingEnrollment.findMany({
        where: { companyId, employeeId: me.id },
        include: {
          course: true,
          session: true,
        },
        orderBy: { requestedAt: 'desc' },
      }),
      this.prisma.trainingCertificate.findMany({
        where: { companyId, employeeId: me.id },
        include: { course: true },
        orderBy: { issuedAt: 'desc' },
      }),
      this.prisma.trainingCourse.findMany({
        where: { companyId, status: 'PUBLISHED' },
        orderBy: { titleEn: 'asc' },
      }),
      this.prisma.trainingEnrollment.findMany({
        where: {
          companyId,
          status: 'REQUESTED',
          employee: { managerId: me.id },
        },
        include: {
          course: true,
          employee: {
            select: {
              employeeNumber: true,
              firstNameEn: true,
              lastNameEn: true,
            },
          },
        },
      }),
    ]);
    return { enrollments, certificates, catalog, teamPending };
  }
}
