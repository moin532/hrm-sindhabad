import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';
import { resolveEmployeeForUser } from '../../common/employee-link';

const PIPELINE = [
  'APPLIED',
  'SCREENED',
  'SHORTLISTED',
  'INTERVIEW',
  'ASSESSMENT',
  'FINAL_INTERVIEW',
  'OFFER',
  'HIRED',
] as const;

const TERMINAL = new Set(['REJECTED', 'WITHDRAWN', 'HOLD', 'HIRED']);

@Injectable()
export class RecruitmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertRead(user: AuthUser) {
    assertPermission(user, 'recruitment.read');
  }

  private assertWrite(user: AuthUser) {
    assertPermission(user, 'recruitment.write');
  }

  // ——— Dashboard / analytics ———
  async dashboard(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [
      requisitions,
      openVacancies,
      pendingApprovals,
      candidates,
      interviews,
      offers,
      hired,
      applications,
    ] = await Promise.all([
      this.prisma.jobOpening.count({ where: { companyId, deletedAt: null } }),
      this.prisma.jobOpening.count({
        where: { companyId, deletedAt: null, status: 'OPEN' },
      }),
      this.prisma.jobOpening.count({
        where: { companyId, deletedAt: null, status: 'PENDING_APPROVAL' },
      }),
      this.prisma.candidate.count({
        where: { companyId, archivedAt: null },
      }),
      this.prisma.interview.count({
        where: { companyId, status: 'SCHEDULED' },
      }),
      this.prisma.recruitmentOffer.groupBy({
        by: ['status'],
        where: { companyId },
        _count: true,
      }),
      this.prisma.application.count({
        where: { job: { companyId }, status: 'HIRED' },
      }),
      this.prisma.application.groupBy({
        by: ['status'],
        where: { job: { companyId } },
        _count: true,
      }),
    ]);

    const offerMap = Object.fromEntries(
      offers.map((o) => [o.status, o._count]),
    );
    const pipeline = Object.fromEntries(
      applications.map((a) => [a.status, a._count]),
    );

    return {
      totals: {
        requisitions,
        openVacancies,
        pendingApprovals,
        activeCandidates: candidates,
        interviewsScheduled: interviews,
        pendingOffers: offerMap.ISSUED ?? 0,
        acceptedOffers: offerMap.ACCEPTED ?? 0,
        hired,
      },
      pipeline,
      stages: PIPELINE.map((s) => ({ stage: s, count: pipeline[s] ?? 0 })),
    };
  }

  async analytics(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [apps, offers, sources, hiredApps] = await Promise.all([
      this.prisma.application.findMany({
        where: { job: { companyId } },
        select: {
          status: true,
          createdAt: true,
          hiredAt: true,
          rejectionReason: true,
          candidate: { select: { source: true } },
        },
      }),
      this.prisma.recruitmentOffer.findMany({
        where: { companyId },
        select: { status: true, issuedAt: true, respondedAt: true },
      }),
      this.prisma.candidate.groupBy({
        by: ['source'],
        where: { companyId, archivedAt: null },
        _count: true,
      }),
      this.prisma.application.findMany({
        where: { job: { companyId }, status: 'HIRED', hiredAt: { not: null } },
        select: { createdAt: true, hiredAt: true },
      }),
    ]);

    const issued = offers.filter((o) => o.status === 'ISSUED' || o.status === 'ACCEPTED' || o.status === 'REJECTED');
    const accepted = offers.filter((o) => o.status === 'ACCEPTED');
    const timeToHires = hiredApps
      .filter((a) => a.hiredAt)
      .map(
        (a) =>
          (a.hiredAt!.getTime() - a.createdAt.getTime()) / (1000 * 60 * 60 * 24),
      );
    const avgTimeToHire =
      timeToHires.length > 0
        ? Math.round(
            (timeToHires.reduce((s, n) => s + n, 0) / timeToHires.length) * 10,
          ) / 10
        : null;

    const rejectionReasons: Record<string, number> = {};
    for (const a of apps) {
      if (a.status === 'REJECTED' && a.rejectionReason) {
        rejectionReasons[a.rejectionReason] =
          (rejectionReasons[a.rejectionReason] ?? 0) + 1;
      }
    }

    return {
      conversion: {
        applied: apps.length,
        hired: apps.filter((a) => a.status === 'HIRED').length,
        offerAcceptanceRate:
          issued.length > 0
            ? Math.round((accepted.length / issued.length) * 1000) / 10
            : null,
      },
      avgTimeToHireDays: avgTimeToHire,
      sources: sources.map((s) => ({
        source: s.source ?? 'UNKNOWN',
        count: s._count,
      })),
      rejectionReasons,
      offerStatus: offers.reduce(
        (acc, o) => {
          acc[o.status] = (acc[o.status] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
    };
  }

  // ——— Jobs / requisitions ———
  listJobs(user: AuthUser, status?: string) {
    this.assertRead(user);
    return this.prisma.jobOpening.findMany({
      where: {
        companyId: this.companyId(user),
        deletedAt: null,
        ...(status ? { status } : {}),
      },
      include: {
        _count: { select: { applications: true, interviews: true, offers: true } },
        campaignLinks: true,
        attachments: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getJob(user: AuthUser, id: string) {
    this.assertRead(user);
    const job = await this.prisma.jobOpening.findFirst({
      where: { id, companyId: this.companyId(user), deletedAt: null },
      include: {
        applications: {
          include: {
            candidate: true,
            stageHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
            offers: { orderBy: { revision: 'desc' }, take: 3 },
            interviews: { orderBy: { scheduledAt: 'desc' }, take: 5 },
          },
          orderBy: { updatedAt: 'desc' },
        },
        campaignLinks: true,
        attachments: true,
        interviews: { orderBy: { scheduledAt: 'asc' }, take: 50 },
        offers: { orderBy: { updatedAt: 'desc' }, take: 50 },
      },
    });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async createJob(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const titleEn = String(body.titleEn ?? '').trim();
    const description = String(body.description ?? '').trim();
    if (!titleEn || !description) {
      throw new BadRequestException('titleEn and description are required');
    }
    const status = String(body.status ?? 'DRAFT');
    return this.prisma.jobOpening.create({
      data: {
        companyId,
        titleEn,
        titleAr: (body.titleAr as string) || null,
        department: (body.department as string) || null,
        description,
        requirements: (body.requirements as string) || null,
        responsibilities: (body.responsibilities as string) || null,
        status,
        campaignCode: (body.campaignCode as string) || null,
        campaignName: (body.campaignName as string) || titleEn,
        employmentType: (body.employmentType as string) || null,
        contractType: (body.contractType as string) || null,
        location: (body.location as string) || null,
        workMode: (body.workMode as string) || null,
        priority: (body.priority as string) || 'NORMAL',
        openingsCount: Number(body.openingsCount ?? 1),
        offerCurrency: (body.offerCurrency as string) || 'SAR',
        offerSalaryMin: body.offerSalaryMin != null ? Number(body.offerSalaryMin) : null,
        offerSalaryMax: body.offerSalaryMax != null ? Number(body.offerSalaryMax) : null,
        offerHousing: body.offerHousing != null ? Number(body.offerHousing) : null,
        offerTransport: body.offerTransport != null ? Number(body.offerTransport) : null,
        offerNotes: (body.offerNotes as string) || null,
        benefits: (body.benefits as string) || null,
        requiredSkills: Array.isArray(body.requiredSkills)
          ? (body.requiredSkills as string[])
          : [],
        requiredEducation: (body.requiredEducation as string) || null,
        requiredExperience: (body.requiredExperience as string) || null,
        certifications: (body.certifications as string) || null,
        recruitmentBudget:
          body.recruitmentBudget != null ? Number(body.recruitmentBudget) : null,
        probationDays: body.probationDays != null ? Number(body.probationDays) : null,
        noticePeriodDays:
          body.noticePeriodDays != null ? Number(body.noticePeriodDays) : null,
        publishAt: body.publishAt ? new Date(String(body.publishAt)) : null,
        closeAt: body.closeAt ? new Date(String(body.closeAt)) : null,
        targetHireDate: body.targetHireDate
          ? new Date(String(body.targetHireDate))
          : null,
        branchId: (body.branchId as string) || null,
        departmentId: (body.departmentId as string) || null,
        businessUnitId: (body.businessUnitId as string) || null,
        teamId: (body.teamId as string) || null,
        positionId: (body.positionId as string) || null,
        jobGradeId: (body.jobGradeId as string) || null,
        costCenterId: (body.costCenterId as string) || null,
        hiringManagerId: (body.hiringManagerId as string) || null,
        recruiterId: (body.recruiterId as string) || null,
        hiringManager: (body.hiringManager as string) || null,
      },
    });
  }

  async updateJob(user: AuthUser, id: string, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const existing = await this.prisma.jobOpening.findFirst({
      where: { id, companyId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Job not found');

    const data: Prisma.JobOpeningUpdateInput = {};
    const str = (k: string) => {
      if (body[k] !== undefined) (data as any)[k] = body[k] || null;
    };
    [
      'titleEn',
      'titleAr',
      'department',
      'description',
      'requirements',
      'responsibilities',
      'campaignName',
      'employmentType',
      'contractType',
      'location',
      'workMode',
      'priority',
      'offerCurrency',
      'offerNotes',
      'benefits',
      'requiredEducation',
      'requiredExperience',
      'certifications',
      'branchId',
      'departmentId',
      'businessUnitId',
      'teamId',
      'positionId',
      'jobGradeId',
      'costCenterId',
      'hiringManagerId',
      'recruiterId',
      'hiringManager',
      'rejectionReason',
    ].forEach(str);
    if (body.requiredSkills !== undefined) {
      data.requiredSkills = Array.isArray(body.requiredSkills)
        ? (body.requiredSkills as string[])
        : [];
    }
    if (body.openingsCount !== undefined)
      data.openingsCount = Number(body.openingsCount);
    if (body.offerSalaryMin !== undefined)
      data.offerSalaryMin = body.offerSalaryMin != null ? Number(body.offerSalaryMin) : null;
    if (body.offerSalaryMax !== undefined)
      data.offerSalaryMax = body.offerSalaryMax != null ? Number(body.offerSalaryMax) : null;
    if (body.offerHousing !== undefined)
      data.offerHousing = body.offerHousing != null ? Number(body.offerHousing) : null;
    if (body.offerTransport !== undefined)
      data.offerTransport = body.offerTransport != null ? Number(body.offerTransport) : null;
    if (body.recruitmentBudget !== undefined)
      data.recruitmentBudget =
        body.recruitmentBudget != null ? Number(body.recruitmentBudget) : null;
    if (body.probationDays !== undefined)
      data.probationDays = body.probationDays != null ? Number(body.probationDays) : null;
    if (body.noticePeriodDays !== undefined)
      data.noticePeriodDays =
        body.noticePeriodDays != null ? Number(body.noticePeriodDays) : null;
    if (body.publishAt !== undefined)
      data.publishAt = body.publishAt ? new Date(String(body.publishAt)) : null;
    if (body.closeAt !== undefined)
      data.closeAt = body.closeAt ? new Date(String(body.closeAt)) : null;
    if (body.targetHireDate !== undefined)
      data.targetHireDate = body.targetHireDate
        ? new Date(String(body.targetHireDate))
        : null;

    return this.prisma.jobOpening.update({ where: { id }, data });
  }

  async transitionJob(
    user: AuthUser,
    id: string,
    action: string,
    reason?: string,
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const job = await this.prisma.jobOpening.findFirst({
      where: { id, companyId, deletedAt: null },
    });
    if (!job) throw new NotFoundException('Job not found');

    const map: Record<string, { from: string[]; to: string }> = {
      submit: { from: ['DRAFT', 'REJECTED'], to: 'PENDING_APPROVAL' },
      approve: { from: ['PENDING_APPROVAL'], to: 'APPROVED' },
      reject: { from: ['PENDING_APPROVAL'], to: 'REJECTED' },
      return: { from: ['PENDING_APPROVAL'], to: 'DRAFT' },
      publish: { from: ['APPROVED', 'CLOSED'], to: 'OPEN' },
      close: { from: ['OPEN'], to: 'CLOSED' },
      reopen: { from: ['CLOSED'], to: 'OPEN' },
      cancel: {
        from: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'OPEN', 'CLOSED'],
        to: 'CANCELLED',
      },
      fill: { from: ['OPEN'], to: 'FILLED' },
    };
    const rule = map[action];
    if (!rule) throw new BadRequestException(`Unknown action: ${action}`);
    if (!rule.from.includes(job.status)) {
      throw new BadRequestException(
        `Cannot ${action} job in status ${job.status}`,
      );
    }

    return this.prisma.jobOpening.update({
      where: { id },
      data: {
        status: rule.to,
        rejectionReason: action === 'reject' ? reason || 'Rejected' : job.rejectionReason,
        publishAt:
          action === 'publish' ? job.publishAt ?? new Date() : job.publishAt,
        closeAt: action === 'close' ? new Date() : job.closeAt,
      },
    });
  }

  async deleteJob(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const job = await this.prisma.jobOpening.findFirst({
      where: { id, companyId, deletedAt: null },
    });
    if (!job) throw new NotFoundException('Job not found');
    if (!['DRAFT', 'CANCELLED', 'REJECTED'].includes(job.status)) {
      throw new BadRequestException('Only draft/cancelled/rejected jobs can be deleted');
    }
    return this.prisma.jobOpening.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ——— Candidates ———
  listCandidates(
    user: AuthUser,
    query?: { search?: string; archived?: string; tag?: string },
  ) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    return this.prisma.candidate.findMany({
      where: {
        companyId,
        archivedAt: query?.archived === '1' ? { not: null } : null,
        ...(query?.tag ? { tags: { has: query.tag } } : {}),
        ...(query?.search
          ? {
              OR: [
                { fullNameEn: { contains: query.search, mode: 'insensitive' } },
                { email: { contains: query.search, mode: 'insensitive' } },
                { phone: { contains: query.search, mode: 'insensitive' } },
                { currentEmployer: { contains: query.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        applications: {
          include: { job: { select: { id: true, titleEn: true, status: true } } },
          orderBy: { updatedAt: 'desc' },
        },
        _count: { select: { documents: true, notes: true, interviews: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
  }

  async getCandidate(user: AuthUser, id: string) {
    this.assertRead(user);
    const row = await this.prisma.candidate.findFirst({
      where: { id, companyId: this.companyId(user) },
      include: {
        applications: {
          include: {
            job: true,
            stageHistory: { orderBy: { createdAt: 'desc' } },
            interviews: { include: { evaluations: true } },
            offers: { orderBy: { revision: 'desc' } },
          },
        },
        documents: { orderBy: { createdAt: 'desc' } },
        notes: { orderBy: { createdAt: 'desc' } },
        interviews: { orderBy: { scheduledAt: 'desc' } },
        offers: { orderBy: { updatedAt: 'desc' } },
      },
    });
    if (!row) throw new NotFoundException('Candidate not found');
    return row;
  }

  async createCandidate(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const fullNameEn = String(body.fullNameEn ?? '').trim();
    if (!fullNameEn) throw new BadRequestException('fullNameEn is required');

    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    if (email) {
      const dup = await this.prisma.candidate.findFirst({
        where: { companyId, email, archivedAt: null },
      });
      if (dup) {
        throw new BadRequestException(
          `Duplicate candidate email already exists (${dup.id})`,
        );
      }
    }

    return this.prisma.candidate.create({
      data: {
        companyId,
        fullNameEn,
        fullNameAr: (body.fullNameAr as string) || null,
        email,
        phone: (body.phone as string) || null,
        nationality: (body.nationality as string) || null,
        location: (body.location as string) || null,
        currentEmployer: (body.currentEmployer as string) || null,
        currentTitle: (body.currentTitle as string) || null,
        yearsExperience:
          body.yearsExperience != null ? Number(body.yearsExperience) : null,
        education: (body.education as string) || null,
        certifications: (body.certifications as string) || null,
        languages: Array.isArray(body.languages) ? (body.languages as string[]) : [],
        expectedSalary:
          body.expectedSalary != null ? Number(body.expectedSalary) : null,
        currentSalary:
          body.currentSalary != null ? Number(body.currentSalary) : null,
        noticePeriodDays:
          body.noticePeriodDays != null ? Number(body.noticePeriodDays) : null,
        availability: (body.availability as string) || null,
        source: (body.source as string) || null,
        referralName: (body.referralName as string) || null,
        linkedinUrl: (body.linkedinUrl as string) || null,
        portfolioUrl: (body.portfolioUrl as string) || null,
        resumeText: (body.resumeText as string) || null,
        resumeUrl: (body.resumeUrl as string) || null,
        skills: Array.isArray(body.skills) ? (body.skills as string[]) : [],
        tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
        parsedResume: (body.parsedResume as Prisma.InputJsonValue) ?? undefined,
      },
    });
  }

  async updateCandidate(user: AuthUser, id: string, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const existing = await this.prisma.candidate.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Candidate not found');

    return this.prisma.candidate.update({
      where: { id },
      data: {
        ...(body.fullNameEn !== undefined ? { fullNameEn: String(body.fullNameEn) } : {}),
        ...(body.fullNameAr !== undefined ? { fullNameAr: body.fullNameAr as string } : {}),
        ...(body.email !== undefined
          ? { email: body.email ? String(body.email).toLowerCase() : null }
          : {}),
        ...(body.phone !== undefined ? { phone: body.phone as string } : {}),
        ...(body.nationality !== undefined ? { nationality: body.nationality as string } : {}),
        ...(body.location !== undefined ? { location: body.location as string } : {}),
        ...(body.currentEmployer !== undefined
          ? { currentEmployer: body.currentEmployer as string }
          : {}),
        ...(body.currentTitle !== undefined ? { currentTitle: body.currentTitle as string } : {}),
        ...(body.yearsExperience !== undefined
          ? { yearsExperience: body.yearsExperience != null ? Number(body.yearsExperience) : null }
          : {}),
        ...(body.education !== undefined ? { education: body.education as string } : {}),
        ...(body.certifications !== undefined
          ? { certifications: body.certifications as string }
          : {}),
        ...(body.languages !== undefined
          ? { languages: Array.isArray(body.languages) ? (body.languages as string[]) : [] }
          : {}),
        ...(body.expectedSalary !== undefined
          ? { expectedSalary: body.expectedSalary != null ? Number(body.expectedSalary) : null }
          : {}),
        ...(body.currentSalary !== undefined
          ? { currentSalary: body.currentSalary != null ? Number(body.currentSalary) : null }
          : {}),
        ...(body.noticePeriodDays !== undefined
          ? {
              noticePeriodDays:
                body.noticePeriodDays != null ? Number(body.noticePeriodDays) : null,
            }
          : {}),
        ...(body.availability !== undefined ? { availability: body.availability as string } : {}),
        ...(body.source !== undefined ? { source: body.source as string } : {}),
        ...(body.referralName !== undefined ? { referralName: body.referralName as string } : {}),
        ...(body.linkedinUrl !== undefined ? { linkedinUrl: body.linkedinUrl as string } : {}),
        ...(body.portfolioUrl !== undefined ? { portfolioUrl: body.portfolioUrl as string } : {}),
        ...(body.resumeText !== undefined ? { resumeText: body.resumeText as string } : {}),
        ...(body.resumeUrl !== undefined ? { resumeUrl: body.resumeUrl as string } : {}),
        ...(body.skills !== undefined
          ? { skills: Array.isArray(body.skills) ? (body.skills as string[]) : [] }
          : {}),
        ...(body.tags !== undefined
          ? { tags: Array.isArray(body.tags) ? (body.tags as string[]) : [] }
          : {}),
        ...(body.parsedResume !== undefined
          ? { parsedResume: body.parsedResume as Prisma.InputJsonValue }
          : {}),
        ...(body.archived === true
          ? { archivedAt: new Date() }
          : body.archived === false
            ? { archivedAt: null }
            : {}),
      },
    });
  }

  async parseResumePreview(user: AuthUser, resumeText: string) {
    this.assertWrite(user);
    const text = String(resumeText ?? '');
    if (!text.trim()) throw new BadRequestException('resumeText required');

    const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const phoneMatch = text.match(/(\+?\d[\d\s\-()]{7,}\d)/);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const nameGuess = lines[0]?.slice(0, 80) || null;
    const skillHints = [
      'javascript',
      'typescript',
      'react',
      'node',
      'python',
      'java',
      'sql',
      'aws',
      'azure',
      'hr',
      'payroll',
      'sap',
      'oracle',
    ].filter((s) => text.toLowerCase().includes(s));

    return {
      preview: true,
      extracted: {
        fullNameEn: nameGuess,
        email: emailMatch?.[0] ?? null,
        phone: phoneMatch?.[0]?.replace(/\s+/g, ' ') ?? null,
        skills: skillHints,
        education: /bachelor|master|phd|degree|university|كلية|جامعة/i.test(text)
          ? 'Detected education keywords — review manually'
          : null,
        experience: /years?|خبرة|experience/i.test(text)
          ? 'Detected experience keywords — review manually'
          : null,
      },
      note: 'Preview only — review before saving; does not overwrite candidate.',
    };
  }

  async addCandidateDocument(
    user: AuthUser,
    candidateId: string,
    body: { title: string; category: string; fileUrl?: string; notes?: string },
  ) {
    this.assertWrite(user);
    const cand = await this.prisma.candidate.findFirst({
      where: { id: candidateId, companyId: this.companyId(user) },
    });
    if (!cand) throw new NotFoundException('Candidate not found');
    return this.prisma.candidateDocument.create({
      data: {
        candidateId,
        title: body.title,
        category: body.category || 'RESUME',
        fileUrl: body.fileUrl,
        notes: body.notes,
      },
    });
  }

  async addCandidateNote(user: AuthUser, candidateId: string, body: string) {
    this.assertWrite(user);
    const cand = await this.prisma.candidate.findFirst({
      where: { id: candidateId, companyId: this.companyId(user) },
    });
    if (!cand) throw new NotFoundException('Candidate not found');
    return this.prisma.candidateNote.create({
      data: {
        candidateId,
        authorUserId: user.userId,
        body: body.trim(),
      },
    });
  }

  // ——— Applications / ATS ———
  async apply(
    user: AuthUser,
    body: { jobId: string; candidateId: string; notes?: string },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const [job, cand] = await Promise.all([
      this.prisma.jobOpening.findFirst({
        where: { id: body.jobId, companyId, deletedAt: null },
      }),
      this.prisma.candidate.findFirst({
        where: { id: body.candidateId, companyId, archivedAt: null },
      }),
    ]);
    if (!job) throw new NotFoundException('Job not found');
    if (!cand) throw new NotFoundException('Candidate not found');
    if (!['OPEN', 'APPROVED'].includes(job.status)) {
      throw new BadRequestException('Job is not open for applications');
    }

    const existing = await this.prisma.application.findFirst({
      where: { jobId: body.jobId, candidateId: body.candidateId },
    });
    if (existing) return existing;

    return this.prisma.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          jobId: body.jobId,
          candidateId: body.candidateId,
          status: 'APPLIED',
          notes: body.notes,
        },
      });
      await tx.applicationStageHistory.create({
        data: {
          applicationId: app.id,
          fromStatus: null,
          toStatus: 'APPLIED',
          actorUserId: user.userId,
          reason: 'Application created',
        },
      });
      return app;
    });
  }

  async pipeline(user: AuthUser, jobId?: string) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const apps = await this.prisma.application.findMany({
      where: {
        job: { companyId, deletedAt: null },
        ...(jobId ? { jobId } : {}),
        status: { notIn: ['WITHDRAWN'] },
      },
      include: {
        candidate: {
          select: {
            id: true,
            fullNameEn: true,
            email: true,
            phone: true,
            skills: true,
            source: true,
          },
        },
        job: { select: { id: true, titleEn: true, status: true } },
      },
      orderBy: [{ rank: 'asc' }, { updatedAt: 'desc' }],
    });

    const columns = [...PIPELINE, 'REJECTED', 'HOLD'].map((stage) => ({
      stage,
      items: apps.filter((a) => a.status === stage),
    }));
    return { columns, total: apps.length };
  }

  async transitionApplication(
    user: AuthUser,
    id: string,
    body: {
      toStatus: string;
      reason?: string;
      rank?: number;
      recruiterId?: string;
      hiringManagerId?: string;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const app = await this.prisma.application.findFirst({
      where: { id, job: { companyId } },
    });
    if (!app) throw new NotFoundException('Application not found');
    const toStatus = String(body.toStatus || '').toUpperCase();
    if (!toStatus) throw new BadRequestException('toStatus required');
    if (app.status === 'HIRED' && toStatus !== 'HIRED') {
      throw new BadRequestException('Hired applications cannot change stage');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id },
        data: {
          status: toStatus,
          rejectionReason:
            toStatus === 'REJECTED' ? body.reason || app.rejectionReason : app.rejectionReason,
          rank: body.rank ?? app.rank,
          recruiterId: body.recruiterId ?? app.recruiterId,
          hiringManagerId: body.hiringManagerId ?? app.hiringManagerId,
        },
      });
      await tx.applicationStageHistory.create({
        data: {
          applicationId: id,
          fromStatus: app.status,
          toStatus,
          reason: body.reason,
          actorUserId: user.userId,
        },
      });
      return updated;
    });
  }

  // ——— Interviews ———
  listInterviews(user: AuthUser, from?: string, to?: string) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    return this.prisma.interview.findMany({
      where: {
        companyId,
        ...(from || to
          ? {
              scheduledAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      include: {
        candidate: { select: { id: true, fullNameEn: true, email: true } },
        job: { select: { id: true, titleEn: true } },
        evaluations: true,
      },
      orderBy: { scheduledAt: 'asc' },
      take: 200,
    });
  }

  async scheduleInterview(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const applicationId = String(body.applicationId ?? '');
    const app = await this.prisma.application.findFirst({
      where: { id: applicationId, job: { companyId } },
      include: { job: true },
    });
    if (!app) throw new NotFoundException('Application not found');
    const scheduledAt = new Date(String(body.scheduledAt ?? ''));
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('scheduledAt required');
    }

    const interview = await this.prisma.interview.create({
      data: {
        companyId,
        applicationId,
        jobId: app.jobId,
        candidateId: app.candidateId,
        round: Number(body.round ?? 1),
        interviewType: String(body.interviewType ?? 'TECHNICAL'),
        scheduledAt,
        durationMinutes: Number(body.durationMinutes ?? 60),
        timezone: String(body.timezone ?? 'Asia/Riyadh'),
        location: (body.location as string) || null,
        meetingUrl: (body.meetingUrl as string) || null,
        panelUserIds: Array.isArray(body.panelUserIds)
          ? (body.panelUserIds as string[])
          : [],
        notes: (body.notes as string) || null,
        status: 'SCHEDULED',
      },
    });

    if (!TERMINAL.has(app.status) && app.status !== 'INTERVIEW' && app.status !== 'FINAL_INTERVIEW') {
      await this.transitionApplication(user, applicationId, {
        toStatus: Number(body.round ?? 1) >= 2 ? 'FINAL_INTERVIEW' : 'INTERVIEW',
        reason: 'Interview scheduled',
      });
    }

    return interview;
  }

  async evaluateInterview(
    user: AuthUser,
    interviewId: string,
    body: Record<string, unknown>,
  ) {
    this.assertWrite(user);
    const interview = await this.prisma.interview.findFirst({
      where: { id: interviewId, companyId: this.companyId(user) },
    });
    if (!interview) throw new NotFoundException('Interview not found');

    const evaluation = await this.prisma.interviewEvaluation.create({
      data: {
        interviewId,
        evaluatorUserId: user.userId,
        evaluatorRole: (body.evaluatorRole as string) || 'INTERVIEWER',
        technicalScore:
          body.technicalScore != null ? Number(body.technicalScore) : null,
        hrScore: body.hrScore != null ? Number(body.hrScore) : null,
        managerScore: body.managerScore != null ? Number(body.managerScore) : null,
        overallScore: body.overallScore != null ? Number(body.overallScore) : null,
        recommendation: (body.recommendation as string) || null,
        feedback: (body.feedback as string) || null,
        notes: (body.notes as string) || null,
      },
    });

    await this.prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'COMPLETED' },
    });

    return evaluation;
  }

  async cancelInterview(user: AuthUser, id: string, reason?: string) {
    this.assertWrite(user);
    const interview = await this.prisma.interview.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!interview) throw new NotFoundException('Interview not found');
    return this.prisma.interview.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        notes: reason
          ? `${interview.notes ? interview.notes + '\n' : ''}Cancelled: ${reason}`
          : interview.notes,
      },
    });
  }

  // ——— Offers ———
  listOffers(user: AuthUser, status?: string) {
    this.assertRead(user);
    return this.prisma.recruitmentOffer.findMany({
      where: {
        companyId: this.companyId(user),
        ...(status ? { status } : {}),
      },
      include: {
        candidate: { select: { id: true, fullNameEn: true, email: true } },
        job: { select: { id: true, titleEn: true } },
        application: { select: { id: true, status: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  }

  async createOffer(user: AuthUser, body: Record<string, unknown>) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const applicationId = String(body.applicationId ?? '');
    const app = await this.prisma.application.findFirst({
      where: { id: applicationId, job: { companyId } },
      include: { job: true },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (['REJECTED', 'WITHDRAWN', 'HIRED'].includes(app.status)) {
      throw new BadRequestException('Cannot offer for this application status');
    }

    const basicSalary = Number(body.basicSalary ?? app.job.offerSalaryMin ?? 0);
    if (!(basicSalary > 0)) throw new BadRequestException('basicSalary required');

    const last = await this.prisma.recruitmentOffer.findFirst({
      where: { applicationId },
      orderBy: { revision: 'desc' },
    });

    const offer = await this.prisma.recruitmentOffer.create({
      data: {
        companyId,
        applicationId,
        jobId: app.jobId,
        candidateId: app.candidateId,
        status: 'DRAFT',
        basicSalary,
        housingAllowance:
          body.housingAllowance != null
            ? Number(body.housingAllowance)
            : app.job.offerHousing,
        transportAllowance:
          body.transportAllowance != null
            ? Number(body.transportAllowance)
            : app.job.offerTransport,
        otherAllowances:
          body.otherAllowances != null ? Number(body.otherAllowances) : null,
        currency: String(body.currency ?? app.job.offerCurrency ?? 'SAR'),
        employmentType:
          (body.employmentType as string) || app.job.employmentType,
        contractType: (body.contractType as string) || app.job.contractType,
        joiningDate: body.joiningDate ? new Date(String(body.joiningDate)) : null,
        probationDays:
          body.probationDays != null
            ? Number(body.probationDays)
            : app.job.probationDays,
        noticePeriodDays:
          body.noticePeriodDays != null
            ? Number(body.noticePeriodDays)
            : app.job.noticePeriodDays,
        workLocation: (body.workLocation as string) || app.job.location,
        benefits: (body.benefits as string) || app.job.benefits,
        expiresAt: body.expiresAt ? new Date(String(body.expiresAt)) : null,
        createdById: user.userId,
        revision: (last?.revision ?? 0) + 1,
      },
    });

    await this.transitionApplication(user, applicationId, {
      toStatus: 'OFFER',
      reason: 'Offer drafted',
    });

    return offer;
  }

  async transitionOffer(
    user: AuthUser,
    id: string,
    action: string,
    note?: string,
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const offer = await this.prisma.recruitmentOffer.findFirst({
      where: { id, companyId },
    });
    if (!offer) throw new NotFoundException('Offer not found');

    const map: Record<string, { from: string[]; to: string; extra?: Prisma.RecruitmentOfferUpdateInput }> = {
      submit: { from: ['DRAFT', 'NEGOTIATION'], to: 'PENDING_APPROVAL' },
      approve: {
        from: ['PENDING_APPROVAL'],
        to: 'APPROVED',
        extra: { approvedById: user.userId },
      },
      reject: { from: ['PENDING_APPROVAL'], to: 'REJECTED' },
      return: { from: ['PENDING_APPROVAL'], to: 'DRAFT' },
      issue: {
        from: ['APPROVED'],
        to: 'ISSUED',
        extra: { issuedAt: new Date() },
      },
      accept: {
        from: ['ISSUED', 'NEGOTIATION'],
        to: 'ACCEPTED',
        extra: { respondedAt: new Date(), responseNote: note },
      },
      decline: {
        from: ['ISSUED', 'NEGOTIATION'],
        to: 'REJECTED',
        extra: { respondedAt: new Date(), responseNote: note },
      },
      negotiate: { from: ['ISSUED'], to: 'NEGOTIATION' },
      withdraw: {
        from: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'NEGOTIATION'],
        to: 'WITHDRAWN',
      },
      expire: { from: ['ISSUED'], to: 'EXPIRED' },
    };
    const rule = map[action];
    if (!rule) throw new BadRequestException(`Unknown offer action: ${action}`);
    if (!rule.from.includes(offer.status)) {
      throw new BadRequestException(
        `Cannot ${action} offer in status ${offer.status}`,
      );
    }

    const updated = await this.prisma.recruitmentOffer.update({
      where: { id },
      data: {
        status: rule.to,
        ...(rule.extra ?? {}),
        responseNote: note ?? offer.responseNote,
      },
    });

    // Acceptance is an explicit recorded event — do not auto-hire here
    if (action === 'accept') {
      await this.prisma.applicationStageHistory.create({
        data: {
          applicationId: offer.applicationId,
          fromStatus: 'OFFER',
          toStatus: 'OFFER',
          reason: `Offer ACCEPTED (offer ${offer.id})`,
          actorUserId: user.userId,
        },
      });
    }

    return updated;
  }

  // ——— Hire conversion ———
  async convertToEmployee(
    user: AuthUser,
    body: {
      offerId: string;
      employeeNumber?: string;
      firstNameEn?: string;
      lastNameEn?: string;
      email?: string;
      departmentId?: string;
      branchId?: string;
      managerId?: string;
      joiningDate?: string;
    },
  ) {
    this.assertWrite(user);
    if (
      !user.permissions.includes('employees.create') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('employees.update')
    ) {
      throw new ForbiddenException('Missing employees.create');
    }

    const companyId = this.companyId(user);
    const offer = await this.prisma.recruitmentOffer.findFirst({
      where: { id: body.offerId, companyId },
      include: {
        candidate: true,
        application: true,
        job: true,
      },
    });
    if (!offer) throw new NotFoundException('Offer not found');
    if (offer.status !== 'ACCEPTED') {
      throw new BadRequestException('Offer must be ACCEPTED before conversion');
    }
    if (offer.application.employeeId || offer.application.status === 'HIRED') {
      throw new BadRequestException('Application already converted to employee');
    }

    const cand = offer.candidate;
    if (cand.email) {
      const dupEmp = await this.prisma.employee.findFirst({
        where: {
          companyId,
          deletedAt: null,
          email: { equals: cand.email, mode: 'insensitive' },
        },
      });
      if (dupEmp) {
        throw new BadRequestException(
          `Employee with email already exists (${dupEmp.employeeNumber})`,
        );
      }
    }

    const nameParts = cand.fullNameEn.trim().split(/\s+/);
    const firstNameEn = body.firstNameEn || nameParts[0] || cand.fullNameEn;
    const lastNameEn =
      body.lastNameEn || nameParts.slice(1).join(' ') || firstNameEn;

    let employeeNumber = body.employeeNumber?.trim();
    if (!employeeNumber) {
      const count = await this.prisma.employee.count({ where: { companyId } });
      employeeNumber = `E${String(count + 1).padStart(5, '0')}`;
      const clash = await this.prisma.employee.findFirst({
        where: { companyId, employeeNumber },
      });
      if (clash) employeeNumber = `E${Date.now().toString().slice(-6)}`;
    } else {
      const clash = await this.prisma.employee.findFirst({
        where: { companyId, employeeNumber },
      });
      if (clash) throw new BadRequestException('employeeNumber already exists');
    }

    const hireDate = body.joiningDate
      ? new Date(body.joiningDate)
      : offer.joiningDate || new Date();
    const probationDays = offer.probationDays ?? offer.job.probationDays ?? 90;
    const probationEnd = new Date(hireDate);
    probationEnd.setUTCDate(probationEnd.getUTCDate() + probationDays);

    const employee = await this.prisma.$transaction(async (tx) => {
      const emp = await tx.employee.create({
        data: {
          companyId,
          employeeNumber,
          firstNameEn,
          lastNameEn,
          email: body.email || cand.email,
          phone: cand.phone,
          nationality: cand.nationality,
          status: 'PROBATION',
          hireDate,
          probationStartDate: hireDate,
          probationEndDate: probationEnd,
          departmentId: body.departmentId || offer.job.departmentId,
          branchId: body.branchId || offer.job.branchId,
          positionId: offer.job.positionId,
          managerId: body.managerId || offer.job.hiringManagerId,
          jobTitleEn: offer.job.titleEn,
          employeeType: offer.employmentType || offer.job.employmentType,
          contractType: offer.contractType || offer.job.contractType,
          workLocation: offer.workLocation || offer.job.location,
          basicSalary: offer.basicSalary,
          housingAllowance: offer.housingAllowance,
          transportAllowance: offer.transportAllowance,
          otherAllowances: offer.otherAllowances,
          salaryCurrency: offer.currency,
          salaryEffectiveDate: hireDate,
          noticePeriodDays: offer.noticePeriodDays,
          grade: undefined,
          costCenter: undefined,
        },
      });

      await tx.employeeCompensationHistory.create({
        data: {
          companyId,
          employeeId: emp.id,
          effectiveFrom: hireDate,
          basicSalary: offer.basicSalary,
          housingAllowance: offer.housingAllowance,
          transportAllowance: offer.transportAllowance,
          otherAllowances: offer.otherAllowances,
          currency: offer.currency,
          reason: `Hire from offer ${offer.id}`,
          changedByUserId: user.userId,
        },
      });

      await tx.employeeLifecycleEvent.create({
        data: {
          companyId,
          employeeId: emp.id,
          eventType: 'HIRED',
          summary: `Hired from candidate ${cand.fullNameEn} (offer ${offer.id})`,
          toStatus: 'PROBATION',
          actorUserId: user.userId,
          metadata: {
            offerId: offer.id,
            applicationId: offer.applicationId,
            candidateId: cand.id,
            jobId: offer.jobId,
            recruiterId: offer.application.recruiterId,
            hiringManagerId: offer.application.hiringManagerId,
          },
        },
      });

      await tx.application.update({
        where: { id: offer.applicationId },
        data: {
          status: 'HIRED',
          employeeId: emp.id,
          hiredAt: new Date(),
        },
      });
      await tx.applicationStageHistory.create({
        data: {
          applicationId: offer.applicationId,
          fromStatus: offer.application.status,
          toStatus: 'HIRED',
          reason: `Converted to employee ${emp.employeeNumber}`,
          actorUserId: user.userId,
        },
      });

      await tx.jobOpening.update({
        where: { id: offer.jobId },
        data: {
          filledCount: { increment: 1 },
        },
      });

      const job = await tx.jobOpening.findFirst({ where: { id: offer.jobId } });
      if (job && job.filledCount >= job.openingsCount) {
        await tx.jobOpening.update({
          where: { id: job.id },
          data: { status: 'FILLED' },
        });
      }

      // Spawn onboarding from default/active template
      let template = await tx.onboardingTemplate.findFirst({
        where: { companyId, isActive: true, code: 'DEFAULT' },
        include: { tasks: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!template) {
        template = await tx.onboardingTemplate.findFirst({
          where: { companyId, isActive: true },
          include: { tasks: { orderBy: { sortOrder: 'asc' } } },
        });
      }
      if (template && template.tasks.length) {
        for (const t of template.tasks) {
          const due = new Date(hireDate);
          due.setUTCDate(due.getUTCDate() + t.dayOffset);
          await tx.onboardingTask.create({
            data: {
              companyId,
              employeeId: emp.id,
              title: t.title,
              description: t.description,
              ownerRole: t.ownerRole,
              owner: t.ownerRole,
              dueDate: due,
              priority: t.priority,
              status: 'PENDING',
            },
          });
        }
      } else {
        const defaults = [
          'Collect identity documents',
          'Bank account details',
          'Sign employment contract',
          'IT account & access',
          'Asset assignment',
          'HR orientation',
          'Policy acknowledgments',
        ];
        for (const title of defaults) {
          await tx.onboardingTask.create({
            data: {
              companyId,
              employeeId: emp.id,
              title,
              owner: 'HR',
              ownerRole: 'HR',
              dueDate: new Date(hireDate.getTime() + 7 * 86400000),
              status: 'PENDING',
            },
          });
        }
      }

      return emp;
    });

    return {
      employee,
      offerId: offer.id,
      applicationId: offer.applicationId,
      candidateId: cand.id,
    };
  }

  // ——— Onboarding ———
  listOnboarding(user: AuthUser, employeeId?: string) {
    if (
      !user.permissions.includes('onboarding.read') &&
      !user.permissions.includes('recruitment.read')
    ) {
      assertPermission(user, 'onboarding.read');
    }
    return this.prisma.onboardingTask.findMany({
      where: {
        companyId: this.companyId(user),
        ...(employeeId ? { employeeId } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            status: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    });
  }

  async myOnboarding(user: AuthUser) {
    const companyId = this.companyId(user);
    const emp = await resolveEmployeeForUser(this.prisma, companyId, user.userId);
    if (!emp) return { employee: null, tasks: [], progress: 0 };

    let tasks = await this.prisma.onboardingTask.findMany({
      where: { companyId, employeeId: emp.id },
      orderBy: { dueDate: 'asc' },
    });

    // Employees created outside recruitment hire often have no tasks — seed defaults once.
    if (tasks.length === 0) {
      const hireDate = emp.hireDate ?? new Date();
      let template = await this.prisma.onboardingTemplate.findFirst({
        where: { companyId, isActive: true, code: 'DEFAULT' },
        include: { tasks: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!template) {
        template = await this.prisma.onboardingTemplate.findFirst({
          where: { companyId, isActive: true },
          include: { tasks: { orderBy: { sortOrder: 'asc' } } },
        });
      }
      if (template && template.tasks.length) {
        for (const t of template.tasks) {
          const due = new Date(hireDate);
          due.setUTCDate(due.getUTCDate() + t.dayOffset);
          await this.prisma.onboardingTask.create({
            data: {
              companyId,
              employeeId: emp.id,
              title: t.title,
              description: t.description,
              ownerRole: t.ownerRole,
              owner: t.ownerRole,
              dueDate: due,
              priority: t.priority,
              status: 'PENDING',
            },
          });
        }
      } else {
        const defaults = [
          'Collect identity documents',
          'Bank account details',
          'Sign employment contract',
          'IT account & access',
          'Asset assignment',
          'HR orientation',
          'Policy acknowledgments',
        ];
        for (const title of defaults) {
          await this.prisma.onboardingTask.create({
            data: {
              companyId,
              employeeId: emp.id,
              title,
              owner: 'HR',
              ownerRole: 'HR',
              dueDate: new Date(hireDate.getTime() + 7 * 86400000),
              status: 'PENDING',
            },
          });
        }
      }
      tasks = await this.prisma.onboardingTask.findMany({
        where: { companyId, employeeId: emp.id },
        orderBy: { dueDate: 'asc' },
      });
    }

    const done = tasks.filter((t) => t.status === 'DONE' || t.status === 'COMPLETED').length;
    return {
      employee: emp,
      tasks,
      progress: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    };
  }

  async updateOnboardingTask(
    user: AuthUser,
    id: string,
    body: { status?: string; evidenceUrl?: string; comments?: string },
  ) {
    const companyId = this.companyId(user);
    const task = await this.prisma.onboardingTask.findFirst({
      where: { id, companyId },
      include: { employee: true },
    });
    if (!task) throw new NotFoundException('Task not found');

    const isOwner = task.employee.userId === user.userId;
    const canManage =
      user.permissions.includes('onboarding.write') ||
      user.permissions.includes('recruitment.write');
    if (!isOwner && !canManage) {
      throw new ForbiddenException('Not allowed to update this task');
    }

    const status = body.status ?? task.status;
    return this.prisma.onboardingTask.update({
      where: { id },
      data: {
        status,
        evidenceUrl: body.evidenceUrl ?? task.evidenceUrl,
        comments: body.comments ?? task.comments,
        completedAt:
          status === 'DONE' || status === 'COMPLETED' ? new Date() : null,
      },
    });
  }

  async ensureDefaultOnboardingTemplate(user: AuthUser) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const existing = await this.prisma.onboardingTemplate.findFirst({
      where: { companyId, code: 'DEFAULT' },
      include: { tasks: true },
    });
    if (existing) return existing;

    return this.prisma.onboardingTemplate.create({
      data: {
        companyId,
        code: 'DEFAULT',
        nameEn: 'Default onboarding',
        nameAr: 'تهيئة افتراضية',
        isActive: true,
        tasks: {
          create: [
            { title: 'Identity verification', ownerRole: 'HR', dayOffset: 0, sortOrder: 1 },
            { title: 'National ID / Iqama collection', ownerRole: 'HR', dayOffset: 1, sortOrder: 2 },
            { title: 'Bank account information', ownerRole: 'EMPLOYEE', dayOffset: 2, sortOrder: 3 },
            { title: 'Employment contract', ownerRole: 'HR', dayOffset: 1, sortOrder: 4 },
            { title: 'Medical insurance enrollment', ownerRole: 'HR', dayOffset: 3, sortOrder: 5 },
            { title: 'IT account creation', ownerRole: 'IT', dayOffset: 1, sortOrder: 6 },
            { title: 'Laptop / asset assignment', ownerRole: 'IT', dayOffset: 2, sortOrder: 7 },
            { title: 'HR orientation', ownerRole: 'HR', dayOffset: 3, sortOrder: 8 },
            { title: 'Manager introduction', ownerRole: 'MANAGER', dayOffset: 3, sortOrder: 9 },
            { title: 'Policy acknowledgments', ownerRole: 'EMPLOYEE', dayOffset: 5, sortOrder: 10 },
          ],
        },
      },
      include: { tasks: true },
    });
  }

  listOnboardingTemplates(user: AuthUser) {
    if (!user.permissions.includes('onboarding.read')) {
      assertPermission(user, 'onboarding.read');
    }
    return this.prisma.onboardingTemplate.findMany({
      where: { companyId: this.companyId(user) },
      include: { tasks: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { nameEn: 'asc' },
    });
  }

  // ——— Probation / confirmation ———
  async listProbation(user: AuthUser) {
    if (
      !user.permissions.includes('employees.read') &&
      !user.permissions.includes('recruitment.read') &&
      !user.permissions.includes('onboarding.read')
    ) {
      assertPermission(user, 'employees.read');
    }
    const companyId = this.companyId(user);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const [company, rows] = await Promise.all([
      this.prisma.company.findUnique({
        where: { id: companyId },
        select: { id: true, code: true, nameEn: true, nameAr: true },
      }),
      this.prisma.employee.findMany({
        where: {
          companyId,
          deletedAt: null,
          OR: [
            { status: 'PROBATION' },
            { probationEndDate: { gte: today } },
          ],
        },
        include: {
          probationReviews: { orderBy: { createdAt: 'desc' } },
          department: { select: { nameEn: true } },
          manager: {
            select: {
              firstNameEn: true,
              lastNameEn: true,
              employeeNumber: true,
            },
          },
        },
        orderBy: { probationEndDate: 'asc' },
      }),
    ]);
    return {
      company,
      items: rows,
    };
  }

  async startProbation(
    user: AuthUser,
    body: {
      employeeId: string;
      probationStartDate?: string;
      probationEndDate?: string;
      probationDays?: number;
      notes?: string;
    },
  ) {
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('recruitment.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: body.employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const start = body.probationStartDate
      ? new Date(body.probationStartDate)
      : emp.hireDate ?? new Date();
    let end: Date;
    if (body.probationEndDate) {
      end = new Date(body.probationEndDate);
    } else {
      const days = Number(body.probationDays ?? 90);
      end = new Date(start);
      end.setUTCDate(end.getUTCDate() + (Number.isFinite(days) ? days : 90));
    }

    const updated = await this.prisma.employee.update({
      where: { id: emp.id },
      data: {
        status: 'PROBATION',
        probationStartDate: start,
        probationEndDate: end,
      },
    });
    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId: emp.id,
        eventType: 'PROBATION_START',
        fromStatus: emp.status,
        toStatus: 'PROBATION',
        summary: body.notes || 'Employee placed on probation',
        metadata: {
          probationStartDate: start.toISOString(),
          probationEndDate: end.toISOString(),
        } as Prisma.InputJsonValue,
        actorUserId: user.userId,
      },
    });
    return updated;
  }

  async submitProbationReview(
    user: AuthUser,
    body: {
      employeeId: string;
      reviewType?: string;
      rating?: number;
      recommendation?: string;
      decision?: string;
      feedback?: string;
      extensionDays?: number;
    },
  ) {
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('recruitment.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: body.employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    return this.prisma.probationReview.create({
      data: {
        companyId,
        employeeId: body.employeeId,
        reviewType: body.reviewType || 'MANAGER',
        rating: body.rating,
        recommendation: body.recommendation,
        decision: body.decision || 'PENDING',
        feedback: body.feedback,
        extensionDays: body.extensionDays,
        reviewerUserId: user.userId,
        reviewedAt: new Date(),
      },
    });
  }

  async confirmEmployee(
    user: AuthUser,
    body: { employeeId: string; notes?: string; letterUrl?: string },
  ) {
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: body.employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');
    if (emp.status !== 'PROBATION') {
      throw new BadRequestException('Employee is not on probation');
    }

    const review = await this.prisma.probationReview.findFirst({
      where: {
        companyId,
        employeeId: emp.id,
        decision: 'CONFIRM',
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!review) {
      throw new BadRequestException(
        'Confirmation requires a probation review with decision CONFIRM',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.employee.update({
        where: { id: emp.id },
        data: {
          status: 'ACTIVE',
          confirmationDate: new Date(),
        },
      });
      const record = await tx.confirmationRecord.create({
        data: {
          companyId,
          employeeId: emp.id,
          approvedById: user.userId,
          letterUrl: body.letterUrl,
          notes: body.notes,
        },
      });
      await tx.employeeLifecycleEvent.create({
        data: {
          companyId,
          employeeId: emp.id,
          eventType: 'CONFIRMED',
          summary: 'Employee confirmed after probation',
          fromStatus: 'PROBATION',
          toStatus: 'ACTIVE',
          actorUserId: user.userId,
          metadata: { confirmationId: record.id, reviewId: review.id },
        },
      });
      return { employee: updated, confirmation: record };
    });
  }

  async extendProbation(
    user: AuthUser,
    body: { employeeId: string; extensionDays: number; reason?: string },
  ) {
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: body.employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');
    if (!(body.extensionDays > 0)) {
      throw new BadRequestException('extensionDays required');
    }
    const base = emp.probationEndDate || new Date();
    const next = new Date(base);
    next.setUTCDate(next.getUTCDate() + body.extensionDays);

    await this.prisma.probationReview.create({
      data: {
        companyId,
        employeeId: emp.id,
        reviewType: 'HR',
        decision: 'EXTEND',
        extensionDays: body.extensionDays,
        feedback: body.reason,
        reviewerUserId: user.userId,
        reviewedAt: new Date(),
      },
    });

    return this.prisma.employee.update({
      where: { id: emp.id },
      data: { probationEndDate: next },
    });
  }
}
