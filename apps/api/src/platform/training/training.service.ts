import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';

function storageDir() {
  const dir = join(process.cwd(), 'storage', 'training');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'program'
  );
}

function extractBearerOrQuery(
  authorization?: string,
  queryToken?: string,
): string | null {
  if (authorization?.startsWith('Bearer ')) {
    const t = authorization.slice(7).trim();
    if (t) return t;
  }
  const q = queryToken?.trim();
  return q || null;
}

@Injectable()
export class TrainingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // ——— Admin ———

  listPrograms(user: AuthUser) {
    assertPermission(user, 'training.read');
    return this.prisma.trainingProgram.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        modules: { orderBy: { sortOrder: 'asc' } },
        questions: { orderBy: [{ relatedModule: 'asc' }, { sortOrder: 'asc' }] },
        _count: { select: { accesses: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getProgram(user: AuthUser, id: string) {
    assertPermission(user, 'training.read');
    const companyId = requireCompanyId(user);
    const program = await this.prisma.trainingProgram.findFirst({
      where: { id, companyId },
      include: {
        modules: { orderBy: { sortOrder: 'asc' } },
        questions: { orderBy: [{ relatedModule: 'asc' }, { sortOrder: 'asc' }] },
        accesses: {
          include: { progress: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!program) throw new NotFoundException('Program not found');
    // Never expose legacy plaintext tempPassword (hash lives in passwordHash only)
    return {
      ...program,
      accesses: program.accesses.map(({ tempPassword: _tp, ...rest }) => ({
        ...rest,
        tempPassword: null,
      })),
    };
  }

  async createProgram(
    user: AuthUser,
    data: {
      code: string;
      titleEn: string;
      titleAr?: string;
      description?: string;
      passScore?: number;
      modules?: Array<{
        sortOrder: number;
        titleEn: string;
        titleAr?: string;
        summary?: string;
        pdfUrl?: string;
        pdfFileName?: string;
        pdfBase64?: string;
      }>;
      questions?: Array<{
        relatedModule: number;
        questionText: string;
        correctAnswer: string;
        sortOrder?: number;
      }>;
    },
  ) {
    assertPermission(user, 'training.write');
    const companyId = requireCompanyId(user);
    const code = data.code.trim().toUpperCase().replace(/\s+/g, '_');
    const baseSlug = `${slugify(data.titleEn)}-${randomBytes(3).toString('hex')}`;

    const modules = await Promise.all(
      (data.modules?.length
        ? data.modules
        : [1, 2, 3].map((n) => ({
            sortOrder: n,
            titleEn: `Course ${n}`,
            titleAr: undefined as string | undefined,
            summary: undefined as string | undefined,
            pdfUrl: undefined as string | undefined,
            pdfFileName: undefined as string | undefined,
            pdfBase64: undefined as string | undefined,
          }))
      ).map(async (m) => {
        const saved = await this.maybeSavePdf(m.pdfBase64, m.pdfFileName);
        return {
          sortOrder: m.sortOrder,
          titleEn: m.titleEn,
          titleAr: m.titleAr,
          summary: m.summary,
          pdfUrl: saved?.url ?? m.pdfUrl,
          pdfFileName: saved?.fileName ?? m.pdfFileName,
        };
      }),
    );

    return this.prisma.trainingProgram.create({
      data: {
        companyId,
        code,
        titleEn: data.titleEn,
        titleAr: data.titleAr,
        description: data.description,
        slug: baseSlug,
        passScore: data.passScore ?? 70,
        isPublished: false,
        modules: { create: modules },
        questions: data.questions?.length
          ? {
              create: data.questions.map((q, i) => ({
                relatedModule: q.relatedModule,
                questionText: q.questionText,
                correctAnswer: q.correctAnswer,
                sortOrder: q.sortOrder ?? i,
              })),
            }
          : undefined,
      },
      include: {
        modules: { orderBy: { sortOrder: 'asc' } },
        questions: true,
        _count: { select: { accesses: true } },
      },
    });
  }

  async updateProgram(
    user: AuthUser,
    id: string,
    data: {
      titleEn?: string;
      titleAr?: string;
      description?: string;
      passScore?: number;
      isPublished?: boolean;
      modules?: Array<{
        id?: string;
        sortOrder: number;
        titleEn: string;
        titleAr?: string;
        summary?: string;
        pdfUrl?: string;
        pdfFileName?: string;
        pdfBase64?: string;
      }>;
      questions?: Array<{
        id?: string;
        relatedModule: number;
        questionText: string;
        correctAnswer: string;
        sortOrder?: number;
      }>;
    },
  ) {
    assertPermission(user, 'training.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.trainingProgram.findFirst({
      where: { id, companyId },
      include: { modules: true },
    });
    if (!existing) throw new NotFoundException('Program not found');

    await this.prisma.trainingProgram.update({
      where: { id },
      data: {
        ...(data.titleEn !== undefined ? { titleEn: data.titleEn } : {}),
        ...(data.titleAr !== undefined ? { titleAr: data.titleAr } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.passScore !== undefined ? { passScore: data.passScore } : {}),
        ...(data.isPublished !== undefined ? { isPublished: data.isPublished } : {}),
      },
    });

    if (data.modules) {
      for (const m of data.modules) {
        const saved = await this.maybeSavePdf(m.pdfBase64, m.pdfFileName);
        const pdfUrl = saved?.url ?? m.pdfUrl;
        const pdfFileName = saved?.fileName ?? m.pdfFileName;
        const match =
          existing.modules.find((x) => x.id === m.id) ??
          existing.modules.find((x) => x.sortOrder === m.sortOrder);
        if (match) {
          await this.prisma.trainingModule.update({
            where: { id: match.id },
            data: {
              titleEn: m.titleEn,
              titleAr: m.titleAr,
              summary: m.summary,
              ...(pdfUrl !== undefined ? { pdfUrl } : {}),
              ...(pdfFileName !== undefined ? { pdfFileName } : {}),
              sortOrder: m.sortOrder,
            },
          });
        } else {
          await this.prisma.trainingModule.create({
            data: {
              programId: id,
              sortOrder: m.sortOrder,
              titleEn: m.titleEn,
              titleAr: m.titleAr,
              summary: m.summary,
              pdfUrl,
              pdfFileName,
            },
          });
        }
      }
    }

    if (data.questions) {
      await this.prisma.trainingQuizQuestion.deleteMany({ where: { programId: id } });
      if (data.questions.length) {
        await this.prisma.trainingQuizQuestion.createMany({
          data: data.questions.map((q, i) => ({
            programId: id,
            relatedModule: q.relatedModule,
            questionText: q.questionText,
            correctAnswer: q.correctAnswer,
            sortOrder: q.sortOrder ?? i,
          })),
        });
      }
    }

    return this.getProgram(user, id);
  }

  async deleteProgram(user: AuthUser, id: string) {
    assertPermission(user, 'training.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.trainingProgram.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Program not found');
    await this.prisma.trainingProgram.delete({ where: { id } });
    return { ok: true };
  }

  async createLearnerAccess(
    user: AuthUser,
    programId: string,
    data: { email: string; fullName?: string; expiresInDays?: number },
  ) {
    assertPermission(user, 'training.write');
    const companyId = requireCompanyId(user);
    const program = await this.prisma.trainingProgram.findFirst({
      where: { id: programId, companyId },
      include: { modules: true },
    });
    if (!program) throw new NotFoundException('Program not found');
    if (program.modules.filter((m) => m.pdfUrl).length < 3) {
      throw new BadRequestException('Attach PDF files to all 3 courses before issuing access');
    }
    const questionCount = await this.prisma.trainingQuizQuestion.count({
      where: { programId },
    });
    if (questionCount < 1) {
      throw new BadRequestException('Add at least one quiz question before issuing access');
    }

    const email = data.email.trim().toLowerCase();
    // Plaintext returned once in API response only — store bcrypt hash exclusively
    const tempPassword = `Learn-${randomBytes(3).toString('hex')}`;
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    const expiresAt =
      data.expiresInDays && data.expiresInDays > 0
        ? new Date(Date.now() + data.expiresInDays * 86400000)
        : null;

    const access = await this.prisma.trainingLearnerAccess.upsert({
      where: { programId_email: { programId, email } },
      create: {
        programId,
        email,
        fullName: data.fullName,
        passwordHash,
        tempPassword: null,
        expiresAt: expiresAt ?? undefined,
        progress: { create: { currentStep: 1 } },
      },
      update: {
        fullName: data.fullName,
        passwordHash,
        tempPassword: null,
        expiresAt: expiresAt ?? undefined,
        isActive: true,
      },
      include: { progress: true },
    });

    // Ensure progress exists after upsert update path
    if (!access.progress) {
      await this.prisma.trainingLearnerProgress.create({
        data: { accessId: access.id, currentStep: 1 },
      });
    }

    await this.prisma.trainingProgram.update({
      where: { id: programId },
      data: { isPublished: true },
    });

    return {
      accessId: access.id,
      email: access.email,
      tempPassword,
      fullName: access.fullName,
      expiresAt: access.expiresAt,
      learnUrlPath: `/learn/${program.slug}`,
      slug: program.slug,
    };
  }

  private async maybeSavePdf(base64?: string, fileName?: string) {
    if (!base64?.trim()) return null;
    const raw = base64.includes(',') ? base64.split(',')[1] : base64;
    const buf = Buffer.from(raw, 'base64');
    if (buf.length < 100) throw new BadRequestException('Invalid PDF upload');
    const safeName = (fileName ?? 'course.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    const stored = `${Date.now()}-${safeName}`;
    writeFileSync(join(storageDir(), stored), buf);
    return { url: `/api/learn/files/${stored}`, fileName: safeName };
  }

  // ——— Public learner ———

  async publicProgramMeta(slug: string) {
    const program = await this.prisma.trainingProgram.findFirst({
      where: { slug, isPublished: true },
      select: {
        id: true,
        titleEn: true,
        titleAr: true,
        description: true,
        slug: true,
        passScore: true,
        modules: {
          orderBy: { sortOrder: 'asc' },
          select: { sortOrder: true, titleEn: true, titleAr: true, summary: true },
        },
      },
    });
    if (!program) throw new NotFoundException('Training link not found or not published');
    return program;
  }

  async learnerLogin(slug: string, email: string, password: string) {
    const program = await this.prisma.trainingProgram.findFirst({
      where: { slug, isPublished: true },
    });
    if (!program) throw new NotFoundException('Training link not found');

    const access = await this.prisma.trainingLearnerAccess.findFirst({
      where: {
        programId: program.id,
        email: email.trim().toLowerCase(),
        isActive: true,
      },
      include: { progress: true },
    });
    if (!access) throw new UnauthorizedException('Invalid email or password');
    if (access.expiresAt && access.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('This temporary login has expired');
    }
    const ok = await bcrypt.compare(password, access.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid email or password');

    if (!access.progress) {
      await this.prisma.trainingLearnerProgress.create({
        data: { accessId: access.id, currentStep: 1 },
      });
    }

    const token = await this.jwt.signAsync(
      {
        typ: 'learn',
        accessId: access.id,
        programId: program.id,
        slug: program.slug,
      },
      { expiresIn: '12h' },
    );

    return {
      token,
      learner: { email: access.email, fullName: access.fullName },
      program: await this.learnerState(access.id),
    };
  }

  private async requireLearner(token: string) {
    try {
      const payload = await this.jwt.verifyAsync<{
        typ: string;
        accessId: string;
        programId: string;
      }>(token);
      if (payload.typ !== 'learn') throw new Error('bad typ');
      const access = await this.prisma.trainingLearnerAccess.findFirst({
        where: { id: payload.accessId, isActive: true },
        include: {
          progress: true,
          program: {
            include: {
              modules: { orderBy: { sortOrder: 'asc' } },
              questions: { orderBy: [{ relatedModule: 'asc' }, { sortOrder: 'asc' }] },
            },
          },
        },
      });
      if (!access) throw new UnauthorizedException('Session expired');
      if (access.expiresAt && access.expiresAt.getTime() < Date.now()) {
        throw new UnauthorizedException('Temporary login expired');
      }
      return access;
    } catch {
      throw new UnauthorizedException('Invalid or expired learner session');
    }
  }

  async learnerState(accessIdOrToken: string, isToken = false) {
    const access = isToken
      ? await this.requireLearner(accessIdOrToken)
      : await this.prisma.trainingLearnerAccess.findFirstOrThrow({
          where: { id: accessIdOrToken },
          include: {
            progress: true,
            program: {
              include: {
                modules: { orderBy: { sortOrder: 'asc' } },
                questions: { orderBy: [{ relatedModule: 'asc' }, { sortOrder: 'asc' }] },
              },
            },
          },
        });

    const progress = access.progress!;
    const modules = access.program.modules.map((m) => ({
      sortOrder: m.sortOrder,
      titleEn: m.titleEn,
      titleAr: m.titleAr,
      summary: m.summary,
      pdfUrl: m.pdfUrl,
      pdfFileName: m.pdfFileName,
      done:
        (m.sortOrder === 1 && !!progress.module1DoneAt) ||
        (m.sortOrder === 2 && !!progress.module2DoneAt) ||
        (m.sortOrder === 3 && !!progress.module3DoneAt),
    }));

    return {
      program: {
        titleEn: access.program.titleEn,
        titleAr: access.program.titleAr,
        description: access.program.description,
        passScore: access.program.passScore,
        slug: access.program.slug,
      },
      currentStep: progress.currentStep,
      modules,
      quizUnlocked: progress.currentStep >= 4,
      quizCompleted: progress.currentStep >= 5,
      quizScorePct: progress.quizScorePct,
      quizPassed: progress.quizPassed,
      questions:
        progress.currentStep >= 4
          ? access.program.questions.map((q) => ({
              id: q.id,
              relatedModule: q.relatedModule,
              questionText: q.questionText,
              // never send correctAnswer to learner before submit — after complete we can omit too
            }))
          : [],
      completedAt: progress.completedAt,
    };
  }

  async completeModule(token: string, sortOrder: number) {
    const access = await this.requireLearner(token);
    const progress = access.progress!;
    if (sortOrder < 1 || sortOrder > 3) throw new BadRequestException('Invalid course');
    if (progress.currentStep !== sortOrder) {
      throw new BadRequestException(`Finish course ${progress.currentStep} first`);
    }
    const module = access.program.modules.find((m) => m.sortOrder === sortOrder);
    if (!module?.pdfUrl) throw new BadRequestException('Course PDF is missing');

    const now = new Date();
    const nextStep = sortOrder === 3 ? 4 : sortOrder + 1;
    const updated = await this.prisma.trainingLearnerProgress.update({
      where: { accessId: access.id },
      data: {
        currentStep: nextStep,
        ...(sortOrder === 1 ? { module1DoneAt: now } : {}),
        ...(sortOrder === 2 ? { module2DoneAt: now } : {}),
        ...(sortOrder === 3 ? { module3DoneAt: now } : {}),
      },
    });
    return { currentStep: updated.currentStep, state: await this.learnerState(token, true) };
  }

  async submitQuiz(token: string, answers: Array<{ questionId: string; answer: string }>) {
    const access = await this.requireLearner(token);
    const progress = access.progress!;
    if (progress.currentStep < 4) {
      throw new BadRequestException('Complete all 3 courses before the quiz');
    }
    if (progress.currentStep >= 5) {
      return {
        alreadySubmitted: true,
        scorePct: progress.quizScorePct,
        passed: progress.quizPassed,
        state: await this.learnerState(token, true),
      };
    }

    const questions = access.program.questions;
    if (!questions.length) throw new BadRequestException('No quiz questions configured');

    let correct = 0;
    const detail = questions.map((q) => {
      const given = answers.find((a) => a.questionId === q.id)?.answer ?? '';
      const ok =
        given.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
      if (ok) correct += 1;
      return {
        questionId: q.id,
        relatedModule: q.relatedModule,
        correct: ok,
        expected: q.correctAnswer,
        given,
      };
    });

    const scorePct = Math.round((correct / questions.length) * 1000) / 10;
    const passed = scorePct >= access.program.passScore;

    await this.prisma.trainingLearnerProgress.update({
      where: { accessId: access.id },
      data: {
        currentStep: 5,
        quizScorePct: scorePct,
        quizPassed: passed,
        quizAnswers: detail,
        completedAt: new Date(),
      },
    });

    return {
      scorePct,
      passed,
      passScore: access.program.passScore,
      correct,
      total: questions.length,
      detail: detail.map((d) => ({
        questionId: d.questionId,
        relatedModule: d.relatedModule,
        correct: d.correct,
      })),
      state: await this.learnerState(token, true),
    };
  }

  resolveFilePath(fileName: string) {
    const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, '');
    const full = join(storageDir(), safe);
    if (!existsSync(full)) throw new NotFoundException('File not found');
    // light integrity: filename must exist under storage
    createHash('sha1').update(safe).digest('hex');
    return full;
  }

  /**
   * Serve training PDFs only with a valid learner JWT (Authorization Bearer or ?token=)
   * or a staff access JWT that has training.read for the company owning the file.
   */
  async resolveAuthorizedFilePath(
    fileName: string,
    authorization?: string,
    queryToken?: string,
  ) {
    const token = extractBearerOrQuery(authorization, queryToken);
    if (!token) {
      throw new UnauthorizedException(
        'Authorization Bearer learn token or query token required',
      );
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '');
    const expectedUrl = `/api/learn/files/${safeName}`;

    // 1) Learner JWT
    try {
      const access = await this.requireLearner(token);
      const allowed = access.program.modules.some(
        (m) => m.pdfUrl === expectedUrl || m.pdfUrl?.endsWith(`/${safeName}`),
      );
      if (!allowed) throw new NotFoundException('File not found');
      return this.resolveFilePath(fileName);
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      // fall through to staff JWT
    }

    // 2) Staff access JWT (admin preview of uploaded course PDFs)
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        companyId?: string;
      }>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
      if (!payload.sub) throw new UnauthorizedException('Invalid token');

      const mod = await this.prisma.trainingModule.findFirst({
        where: {
          OR: [{ pdfUrl: expectedUrl }, { pdfUrl: { endsWith: `/${safeName}` } }],
          program: {
            company: {
              memberships: {
                some: {
                  userId: payload.sub,
                  status: 'ACTIVE',
                },
              },
            },
          },
        },
        include: {
          program: {
            select: { companyId: true },
          },
        },
      });
      if (!mod) throw new NotFoundException('File not found');

      const membership = await this.prisma.companyMembership.findFirst({
        where: {
          userId: payload.sub,
          companyId: mod.program.companyId,
          status: 'ACTIVE',
        },
        include: {
          role: {
            include: {
              permissions: { include: { permission: true } },
            },
          },
        },
      });
      const codes =
        membership?.role.permissions.map((rp) => rp.permission.code) ?? [];
      if (
        !codes.includes('training.read') &&
        !codes.includes('training.write')
      ) {
        throw new UnauthorizedException('Missing training permission');
      }

      return this.resolveFilePath(fileName);
    } catch (err) {
      if (
        err instanceof NotFoundException ||
        err instanceof UnauthorizedException
      ) {
        throw err;
      }
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}
