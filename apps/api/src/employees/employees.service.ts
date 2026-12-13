import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { MailService } from '../common/mail.service';

type WorkExperienceInput = {
  companyName: string;
  jobTitle: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
  referenceLetterUrl?: string;
};

type EmergencyContactInput = {
  name: string;
  phone: string;
  relation?: string;
  email?: string;
  isPrimary?: boolean;
};

type AttachmentInput = {
  title: string;
  category: string;
  fileUrl?: string;
  notes?: string;
  issuedAt?: string;
};

export type CreateEmployeeInput = {
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  firstNameAr?: string;
  lastNameAr?: string;
  email?: string;
  personalEmail?: string;
  phone?: string;
  phoneSecondary?: string;
  whatsapp?: string;
  photoUrl?: string;
  linkedinUrl?: string;
  twitterUrl?: string;
  personalWebsite?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  workforceType?: 'SAUDI' | 'EXPAT';
  nationalId?: string;
  iqamaNumber?: string;
  passportNumber?: string;
  gender?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  dateOfBirth?: string;
  hireDate?: string;
  probationEndDate?: string;
  contractType?: string;
  status?: string;
  branchId?: string;
  departmentId?: string;
  jobTitleEn?: string;
  jobTitleAr?: string;
  positionId?: string;
  managerId?: string;
  hrManagerId?: string;
  iban?: string;
  basicSalary?: number;
  housingAllowance?: number;
  transportAllowance?: number;
  otherAllowances?: number;
  salaryCurrency?: string;
  salaryEffectiveDate?: string;
  payrollGroup?: string;
  paymentMethod?: string;
  bankName?: string;
  bankAccountNumber?: string;
  preferredName?: string;
  employeeCategory?: string;
  employeeType?: string;
  workLocation?: string;
  businessUnit?: string;
  grade?: string;
  costCenter?: string;
  probationStartDate?: string;
  confirmationDate?: string;
  contractStartDate?: string;
  contractEndDate?: string;
  noticePeriodDays?: number;
  workingSchedule?: string;
  iqamaExpiry?: string;
  passportExpiry?: string;
  visaType?: string;
  visaExpiry?: string;
  borderNumber?: string;
  gosiNumber?: string;
  gosiStatus?: string;
  qiwaContractStatus?: string;
  sponsorName?: string;
  professionTitle?: string;
  medicalInsuranceNo?: string;
  medicalInsuranceExpiry?: string;
  compensationChangeReason?: string;
  bio?: string;
  notes?: string;
  /** Optional login role for portal access (CompanyMembership). */
  roleId?: string;
  /** Optional initial password; defaults to ChangeMe123! when roleId is set. */
  loginPassword?: string;
  workExperiences?: WorkExperienceInput[];
  emergencyContacts?: EmergencyContactInput[];
  attachments?: AttachmentInput[];
};

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async list(
    user: AuthUser,
    query?: {
      search?: string;
      status?: string;
      workforceType?: string;
      page?: number;
      pageSize?: number;
    },
  ) {
    const companyId = this.requireCompany(user);

    const where: Prisma.EmployeeWhereInput = {
      companyId,
      deletedAt: null,
      ...(query?.status ? { status: query.status as never } : {}),
      ...(query?.workforceType === 'SAUDI' || query?.workforceType === 'EXPAT'
        ? { workforceType: query.workforceType }
        : {}),
      ...(query?.search
        ? {
            OR: [
              { firstNameEn: { contains: query.search, mode: 'insensitive' } },
              { lastNameEn: { contains: query.search, mode: 'insensitive' } },
              { firstNameAr: { contains: query.search, mode: 'insensitive' } },
              { lastNameAr: { contains: query.search, mode: 'insensitive' } },
              { employeeNumber: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const include = {
      department: { select: { id: true, nameEn: true, nameAr: true } },
      branch: { select: { id: true, nameEn: true, nameAr: true } },
    } as const;

    const orderBy = [{ lastNameEn: 'asc' as const }, { firstNameEn: 'asc' as const }];

    // Opt-in pagination: dropdowns/forms keep calling without page and get a full array.
    const paginate =
      query?.page != null &&
      Number.isFinite(query.page) &&
      query.page > 0;

    if (!paginate) {
      return this.prisma.employee.findMany({ where, orderBy, include });
    }

    const pageSizeRaw = query?.pageSize != null ? Number(query.pageSize) : 20;
    const pageSize = Math.min(100, Math.max(1, Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20));
    const page = Math.max(1, Math.floor(query!.page!));
    const skip = (page - 1) * pageSize;

    const [total, items] = await this.prisma.$transaction([
      this.prisma.employee.count({ where }),
      this.prisma.employee.findMany({
        where,
        orderBy,
        include,
        skip,
        take: pageSize,
      }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async get(user: AuthUser, employeeId: string) {
    const companyId = this.requireCompany(user);
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: employeeId,
        companyId,
        OR: [{ deletedAt: null }, { status: 'TERMINATED' }],
      },
      include: {
        department: true,
        branch: true,
        position: { select: { id: true, code: true, titleEn: true } },
        manager: {
          select: {
            id: true,
            firstNameEn: true,
            lastNameEn: true,
            firstNameAr: true,
            lastNameAr: true,
            employeeNumber: true,
            jobTitleEn: true,
            email: true,
          },
        },
        hrManager: {
          select: {
            id: true,
            firstNameEn: true,
            lastNameEn: true,
            employeeNumber: true,
            jobTitleEn: true,
            email: true,
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            isActive: true,
            lastLoginAt: true,
            memberships: {
              where: { companyId },
              select: {
                id: true,
                status: true,
                role: { select: { id: true, code: true, nameEn: true } },
              },
            },
          },
        },
        workExperiences: { orderBy: { startDate: 'desc' } },
        emergencyContacts: { orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }] },
        attachments: { orderBy: { createdAt: 'desc' } },
        compensationHistory: { orderBy: { effectiveFrom: 'desc' }, take: 24 },
        lifecycleEvents: { orderBy: { occurredAt: 'desc' }, take: 50 },
        leaveBalances: {
          include: { leaveType: true },
          orderBy: { year: 'desc' },
        },
        leaveRequests: {
          include: { leaveType: true },
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        attendanceRecords: {
          orderBy: { workDate: 'desc' },
          take: 90,
        },
        complianceDocuments: {
          orderBy: { expiresAt: 'asc' },
        },
        generatedDocuments: {
          orderBy: { updatedAt: 'desc' },
          take: 20,
          include: {
            template: { select: { code: true, nameEn: true, nameAr: true } },
          },
        },
        payslips: {
          orderBy: { issuedAt: 'desc' },
          take: 24,
          select: {
            id: true,
            issuedAt: true,
            payload: true,
            run: { select: { id: true, status: true, period: { select: { year: true, month: true } } } },
          },
        },
        assetAssignments: {
          where: { returnedAt: null },
          include: { asset: true },
        },
        trainingRecords: {
          include: { course: true },
          orderBy: { completedAt: 'desc' },
        },
        performanceGoals: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        onboardingTasks: {
          orderBy: { dueDate: 'asc' },
        },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const [createdAudit, terminatedEvent] = await Promise.all([
      this.prisma.auditEvent.findFirst({
        where: {
          companyId,
          entityType: 'Employee',
          entityId: employeeId,
          action: 'CREATE',
        },
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: { id: true, fullNameEn: true, fullNameAr: true, email: true },
          },
        },
      }),
      this.prisma.employeeLifecycleEvent.findFirst({
        where: {
          companyId,
          employeeId,
          OR: [
            { eventType: 'TERMINATION' },
            { toStatus: 'TERMINATED' },
          ],
        },
        orderBy: { occurredAt: 'desc' },
      }),
    ]);

    let terminatedByName: string | null = null;
    if (terminatedEvent?.actorUserId) {
      const actor = await this.prisma.user.findUnique({
        where: { id: terminatedEvent.actorUserId },
        select: { fullNameEn: true, email: true },
      });
      terminatedByName = actor?.fullNameEn || actor?.email || null;
    }

    const people = {
      addedBy: createdAudit?.user
        ? {
            id: createdAudit.user.id,
            name: createdAudit.user.fullNameEn || createdAudit.user.email,
            email: createdAudit.user.email,
            at: createdAudit.createdAt,
          }
        : null,
      /** Line manager who approves leave / requests */
      approver: employee.manager
        ? {
            id: employee.manager.id,
            name: `${employee.manager.firstNameEn} ${employee.manager.lastNameEn}`.trim(),
            employeeNumber: employee.manager.employeeNumber,
            jobTitleEn: employee.manager.jobTitleEn,
            email: employee.manager.email,
          }
        : null,
      /** HR manager who sends notices / HR communications */
      noticeSender: employee.hrManager
        ? {
            id: employee.hrManager.id,
            name: `${employee.hrManager.firstNameEn} ${employee.hrManager.lastNameEn}`.trim(),
            employeeNumber: employee.hrManager.employeeNumber,
            jobTitleEn: employee.hrManager.jobTitleEn,
            email: employee.hrManager.email,
          }
        : null,
      terminatedBy: terminatedByName
        ? {
            name: terminatedByName,
            at: terminatedEvent?.occurredAt ?? null,
            summary: terminatedEvent?.summary ?? null,
          }
        : null,
    };

    const portal = {
      linked: Boolean(employee.userId && employee.user),
      canLogin:
        Boolean(employee.user?.isActive) &&
        !employee.deletedAt &&
        !['TERMINATED', 'SUSPENDED', 'ARCHIVED'].includes(employee.status) &&
        (employee.user?.memberships?.some((m) => m.status === 'ACTIVE') ?? false),
      email: employee.user?.email ?? employee.email,
      role: employee.user?.memberships?.[0]?.role ?? null,
      lastLoginAt: employee.user?.lastLoginAt ?? null,
    };

    const enriched = { ...employee, people, portal };

    // Strip salary fields without permission
    if (!user.permissions.includes('employees.salary.read')) {
      const {
        basicSalary: _b,
        housingAllowance: _h,
        transportAllowance: _t,
        otherAllowances: _o,
        iban: _i,
        bankAccountNumber: _ba,
        bankName: _bn,
        payslips: _p,
        compensationHistory: _ch,
        ...safe
      } = enriched as typeof enriched & {
        basicSalary?: unknown;
        housingAllowance?: unknown;
        transportAllowance?: unknown;
        otherAllowances?: unknown;
        iban?: unknown;
        bankAccountNumber?: unknown;
        bankName?: unknown;
        payslips?: unknown;
        compensationHistory?: unknown;
      };
      return { ...safe, payslips: [], compensationHistory: [] };
    }

    return enriched;
  }

  /** Revoke portal membership + deactivate login for terminated/suspended staff. */
  private async revokeEmployeePortalAccess(
    companyId: string,
    employee: { id: string; userId: string | null },
  ) {
    if (!employee.userId) return;
    const membership = await this.prisma.companyMembership.findUnique({
      where: {
        userId_companyId: { userId: employee.userId, companyId },
      },
    });
    if (membership && membership.status !== 'SUSPENDED') {
      await this.prisma.companyMembership.update({
        where: { id: membership.id },
        data: { status: 'SUSPENDED', revokedAt: new Date() },
      });
    }
    const otherActive = await this.prisma.companyMembership.count({
      where: {
        userId: employee.userId,
        status: 'ACTIVE',
        NOT: { companyId },
      },
    });
    if (otherActive === 0) {
      await this.prisma.user.update({
        where: { id: employee.userId },
        data: { isActive: false },
      });
    }
  }

  async terminate(
    user: AuthUser,
    employeeId: string,
    body: { reason?: string; effectiveDate?: string } = {},
  ) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('employees.create')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const existing = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Employee not found');
    if (existing.status === 'TERMINATED') {
      return this.get(user, employeeId);
    }

    const effective = body.effectiveDate
      ? new Date(body.effectiveDate)
      : new Date();
    const reason = (body.reason || 'Employment terminated').trim();

    await this.prisma.employee.update({
      where: { id: employeeId },
      data: {
        status: 'TERMINATED',
        notes: existing.notes
          ? `${existing.notes}\n[Terminated] ${reason}`
          : `[Terminated] ${reason}`,
      },
    });

    await this.revokeEmployeePortalAccess(companyId, existing);

    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId,
        eventType: 'TERMINATION',
        fromStatus: existing.status,
        toStatus: 'TERMINATED',
        occurredAt: effective,
        summary: reason,
        actorUserId: user.userId,
        metadata: { reason, effectiveDate: effective.toISOString() },
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: 'UPDATE',
        entityType: 'Employee',
        entityId: employeeId,
        summary: `Terminated employee ${existing.employeeNumber}: ${reason}`,
      },
    });

    return this.get(user, employeeId);
  }

  async create(user: AuthUser, data: CreateEmployeeInput) {
    const companyId = this.requireCompany(user);
    if (!user.permissions.includes('employees.create')) {
      throw new ForbiddenException('Missing employees.create');
    }

    let linkedUserId: string | undefined;
    let welcomeCreds: { email: string; password: string; fullName: string } | null =
      null;
    if (data.roleId) {
      if (!data.email?.trim()) {
        throw new BadRequestException('Work email is required to assign a login role');
      }
      if (
        !user.permissions.includes('settings.write') &&
        !user.permissions.includes('employees.create')
      ) {
        throw new ForbiddenException('Missing permission to assign roles');
      }
      const role = await this.prisma.role.findFirst({
        where: { id: data.roleId, companyId },
      });
      if (!role) throw new BadRequestException('Role not found for this company');

      const email = data.email.trim().toLowerCase();
      const existingUser = await this.prisma.user.findUnique({
        where: { email },
        include: { employee: { select: { id: true } } },
      });
      if (existingUser?.employee) {
        throw new BadRequestException('This email is already linked to another employee');
      }

      const temporaryPassword =
        data.loginPassword?.trim() || 'ChangeMe123!';
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);
      const fullNameEn = `${data.firstNameEn} ${data.lastNameEn}`.trim();
      const fullNameAr =
        data.firstNameAr || data.lastNameAr
          ? `${data.firstNameAr ?? ''} ${data.lastNameAr ?? ''}`.trim()
          : null;

      if (existingUser) {
        linkedUserId = existingUser.id;
        await this.prisma.user.update({
          where: { id: existingUser.id },
          data: {
            passwordHash,
            fullNameEn,
            fullNameAr,
            isActive: true,
          },
        });
        const membership = await this.prisma.companyMembership.findUnique({
          where: { userId_companyId: { userId: existingUser.id, companyId } },
        });
        if (membership) {
          await this.prisma.companyMembership.update({
            where: { id: membership.id },
            data: {
              roleId: role.id,
              status: 'ACTIVE',
              revokedAt: null,
              assignedAt: new Date(),
              assignedById: user.userId,
            },
          });
        } else {
          await this.prisma.companyMembership.create({
            data: {
              userId: existingUser.id,
              companyId,
              roleId: role.id,
              status: 'ACTIVE',
              isDefault: true,
              assignedById: user.userId,
            },
          });
        }
      } else {
        const createdUser = await this.prisma.user.create({
          data: {
            email,
            passwordHash,
            fullNameEn,
            fullNameAr,
            isActive: true,
            memberships: {
              create: {
                companyId,
                roleId: role.id,
                status: 'ACTIVE',
                isDefault: true,
                assignedById: user.userId,
              },
            },
          },
        });
        linkedUserId = createdUser.id;
      }

      await this.prisma.accessAssignmentLog.create({
        data: {
          companyId,
          userId: linkedUserId,
          roleId: role.id,
          action: 'GRANTED',
          assignedById: user.userId,
          notes: `Employee ${data.employeeNumber} created with role ${role.code}`,
        },
      });

      welcomeCreds = {
        email,
        password: temporaryPassword,
        fullName: fullNameEn,
      };
    }

    const employee = await this.prisma.employee.create({
      data: {
        companyId,
        userId: linkedUserId,
        employeeNumber: data.employeeNumber,
        firstNameEn: data.firstNameEn,
        lastNameEn: data.lastNameEn,
        firstNameAr: data.firstNameAr,
        lastNameAr: data.lastNameAr,
        email: data.email,
        personalEmail: data.personalEmail,
        phone: data.phone,
        phoneSecondary: data.phoneSecondary,
        whatsapp: data.whatsapp,
        photoUrl: data.photoUrl,
        linkedinUrl: data.linkedinUrl,
        twitterUrl: data.twitterUrl,
        personalWebsite: data.personalWebsite,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2,
        city: data.city,
        region: data.region,
        postalCode: data.postalCode,
        country: data.country ?? 'Saudi Arabia',
        nationality: data.nationality,
        workforceType:
          data.workforceType ??
          (data.nationality?.toLowerCase() === 'saudi' ? 'SAUDI' : 'EXPAT'),
        nationalId: data.nationalId,
        iqamaNumber: data.iqamaNumber,
        passportNumber: data.passportNumber,
        gender: data.gender,
        maritalStatus: data.maritalStatus,
        bloodGroup: data.bloodGroup,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        hireDate: data.hireDate ? new Date(data.hireDate) : undefined,
        probationStartDate: data.probationStartDate
          ? new Date(data.probationStartDate)
          : undefined,
        probationEndDate: data.probationEndDate
          ? new Date(data.probationEndDate)
          : undefined,
        contractType: data.contractType,
        contractStartDate: data.contractStartDate
          ? new Date(data.contractStartDate)
          : undefined,
        contractEndDate: data.contractEndDate
          ? new Date(data.contractEndDate)
          : undefined,
        noticePeriodDays: data.noticePeriodDays,
        status: (data.status as never) ?? 'ACTIVE',
        branchId: data.branchId,
        departmentId: data.departmentId,
        jobTitleEn: data.jobTitleEn,
        jobTitleAr: data.jobTitleAr,
        positionId: data.positionId,
        managerId: data.managerId,
        iban: data.iban,
        bankName: data.bankName,
        bankAccountNumber: data.bankAccountNumber,
        paymentMethod: data.paymentMethod,
        salaryCurrency: data.salaryCurrency ?? 'SAR',
        basicSalary: data.basicSalary,
        housingAllowance: data.housingAllowance,
        transportAllowance: data.transportAllowance,
        otherAllowances: data.otherAllowances,
        bio: data.bio,
        notes: data.notes,
        workExperiences: data.workExperiences?.length
          ? {
              create: data.workExperiences.map((w) => ({
                companyName: w.companyName,
                jobTitle: w.jobTitle,
                location: w.location,
                startDate: w.startDate ? new Date(w.startDate) : undefined,
                endDate: w.endDate ? new Date(w.endDate) : undefined,
                isCurrent: w.isCurrent ?? false,
                description: w.description,
                referenceLetterUrl: w.referenceLetterUrl,
              })),
            }
          : undefined,
        emergencyContacts: data.emergencyContacts?.length
          ? {
              create: data.emergencyContacts.map((c) => ({
                name: c.name,
                phone: c.phone,
                relation: c.relation,
                email: c.email,
                isPrimary: c.isPrimary ?? false,
              })),
            }
          : undefined,
        attachments: data.attachments?.length
          ? {
              create: data.attachments.map((a) => ({
                title: a.title,
                category: a.category,
                fileUrl: a.fileUrl,
                notes: a.notes,
                issuedAt: a.issuedAt ? new Date(a.issuedAt) : undefined,
              })),
            }
          : undefined,
      },
      include: {
        workExperiences: true,
        emergencyContacts: true,
        attachments: true,
        department: true,
        branch: true,
        user: {
          select: {
            id: true,
            email: true,
            memberships: {
              where: { companyId },
              include: { role: { select: { id: true, code: true, nameEn: true } } },
            },
          },
        },
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: 'CREATE',
        entityType: 'Employee',
        entityId: employee.id,
        summary: `Created employee ${employee.employeeNumber}${
          data.roleId ? ' with login role' : ''
        }`,
      },
    });

    if (welcomeCreds) {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
        select: { nameEn: true },
      });
      void this.mail.sendWelcome({
        to: welcomeCreds.email,
        fullName: welcomeCreds.fullName,
        email: welcomeCreds.email,
        temporaryPassword: welcomeCreds.password,
        companyName: company?.nameEn,
      });
    }

    return employee;
  }

  async update(user: AuthUser, employeeId: string, data: Partial<CreateEmployeeInput>) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('employees.create')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const existing = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Employee not found');

    const salaryChanging =
      data.basicSalary !== undefined ||
      data.housingAllowance !== undefined ||
      data.transportAllowance !== undefined ||
      data.otherAllowances !== undefined;

    const canSeeSalary = user.permissions.includes('employees.salary.read');
    if (salaryChanging && !canSeeSalary) {
      throw new ForbiddenException('Missing employees.salary.read for compensation changes');
    }

    const parseDate = (v?: string) => (v ? new Date(v) : undefined);

    const employee = await this.prisma.employee.update({
      where: { id: employeeId },
      data: {
        ...(data.firstNameEn !== undefined ? { firstNameEn: data.firstNameEn } : {}),
        ...(data.lastNameEn !== undefined ? { lastNameEn: data.lastNameEn } : {}),
        ...(data.firstNameAr !== undefined ? { firstNameAr: data.firstNameAr } : {}),
        ...(data.lastNameAr !== undefined ? { lastNameAr: data.lastNameAr } : {}),
        ...(data.preferredName !== undefined ? { preferredName: data.preferredName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.personalEmail !== undefined ? { personalEmail: data.personalEmail } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.phoneSecondary !== undefined ? { phoneSecondary: data.phoneSecondary } : {}),
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {}),
        ...(data.jobTitleEn !== undefined ? { jobTitleEn: data.jobTitleEn } : {}),
        ...(data.jobTitleAr !== undefined ? { jobTitleAr: data.jobTitleAr } : {}),
        ...(data.nationality !== undefined ? { nationality: data.nationality } : {}),
        ...(data.nationalId !== undefined ? { nationalId: data.nationalId } : {}),
        ...(data.iqamaNumber !== undefined ? { iqamaNumber: data.iqamaNumber } : {}),
        ...(data.passportNumber !== undefined ? { passportNumber: data.passportNumber } : {}),
        ...(data.gender !== undefined ? { gender: data.gender } : {}),
        ...(data.maritalStatus !== undefined ? { maritalStatus: data.maritalStatus } : {}),
        ...(data.addressLine1 !== undefined ? { addressLine1: data.addressLine1 } : {}),
        ...(data.addressLine2 !== undefined ? { addressLine2: data.addressLine2 } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.region !== undefined ? { region: data.region } : {}),
        ...(data.postalCode !== undefined ? { postalCode: data.postalCode } : {}),
        ...(data.country !== undefined ? { country: data.country } : {}),
        ...(data.workforceType !== undefined
          ? { workforceType: data.workforceType as never }
          : {}),
        ...(data.status !== undefined ? { status: data.status as never } : {}),
        ...(data.departmentId !== undefined ? { departmentId: data.departmentId } : {}),
        ...(data.branchId !== undefined ? { branchId: data.branchId } : {}),
        ...(data.managerId !== undefined ? { managerId: data.managerId } : {}),
        ...(data.hrManagerId !== undefined ? { hrManagerId: data.hrManagerId } : {}),
        ...((data as { positionId?: string }).positionId !== undefined
          ? { positionId: (data as { positionId?: string }).positionId }
          : {}),
        ...((data as { teamId?: string | null }).teamId !== undefined
          ? { teamId: (data as { teamId?: string | null }).teamId }
          : {}),
        ...(data.employeeCategory !== undefined
          ? { employeeCategory: data.employeeCategory }
          : {}),
        ...(data.employeeType !== undefined ? { employeeType: data.employeeType } : {}),
        ...(data.workLocation !== undefined ? { workLocation: data.workLocation } : {}),
        ...(data.businessUnit !== undefined ? { businessUnit: data.businessUnit } : {}),
        ...(data.grade !== undefined ? { grade: data.grade } : {}),
        ...(data.costCenter !== undefined ? { costCenter: data.costCenter } : {}),
        ...(data.contractType !== undefined ? { contractType: data.contractType } : {}),
        ...(data.workingSchedule !== undefined
          ? { workingSchedule: data.workingSchedule }
          : {}),
        ...(data.noticePeriodDays !== undefined
          ? { noticePeriodDays: data.noticePeriodDays }
          : {}),
        ...(data.hireDate !== undefined ? { hireDate: parseDate(data.hireDate) } : {}),
        ...(data.probationStartDate !== undefined
          ? { probationStartDate: parseDate(data.probationStartDate) }
          : {}),
        ...(data.probationEndDate !== undefined
          ? { probationEndDate: parseDate(data.probationEndDate) }
          : {}),
        ...(data.confirmationDate !== undefined
          ? { confirmationDate: parseDate(data.confirmationDate) }
          : {}),
        ...(data.contractStartDate !== undefined
          ? { contractStartDate: parseDate(data.contractStartDate) }
          : {}),
        ...(data.contractEndDate !== undefined
          ? { contractEndDate: parseDate(data.contractEndDate) }
          : {}),
        ...(data.iqamaExpiry !== undefined
          ? { iqamaExpiry: parseDate(data.iqamaExpiry) }
          : {}),
        ...(data.passportExpiry !== undefined
          ? { passportExpiry: parseDate(data.passportExpiry) }
          : {}),
        ...(data.visaType !== undefined ? { visaType: data.visaType } : {}),
        ...(data.visaExpiry !== undefined ? { visaExpiry: parseDate(data.visaExpiry) } : {}),
        ...(data.borderNumber !== undefined ? { borderNumber: data.borderNumber } : {}),
        ...(data.gosiNumber !== undefined ? { gosiNumber: data.gosiNumber } : {}),
        ...(data.gosiStatus !== undefined ? { gosiStatus: data.gosiStatus } : {}),
        ...(data.qiwaContractStatus !== undefined
          ? { qiwaContractStatus: data.qiwaContractStatus }
          : {}),
        ...(data.sponsorName !== undefined ? { sponsorName: data.sponsorName } : {}),
        ...(data.professionTitle !== undefined
          ? { professionTitle: data.professionTitle }
          : {}),
        ...(data.medicalInsuranceNo !== undefined
          ? { medicalInsuranceNo: data.medicalInsuranceNo }
          : {}),
        ...(data.medicalInsuranceExpiry !== undefined
          ? { medicalInsuranceExpiry: parseDate(data.medicalInsuranceExpiry) }
          : {}),
        ...(data.iban !== undefined ? { iban: data.iban } : {}),
        ...(data.bankName !== undefined ? { bankName: data.bankName } : {}),
        ...(data.bankAccountNumber !== undefined
          ? { bankAccountNumber: data.bankAccountNumber }
          : {}),
        ...(data.payrollGroup !== undefined ? { payrollGroup: data.payrollGroup } : {}),
        ...(data.paymentMethod !== undefined ? { paymentMethod: data.paymentMethod } : {}),
        ...(data.salaryCurrency !== undefined ? { salaryCurrency: data.salaryCurrency } : {}),
        ...(canSeeSalary && data.basicSalary !== undefined
          ? { basicSalary: data.basicSalary }
          : {}),
        ...(canSeeSalary && data.housingAllowance !== undefined
          ? { housingAllowance: data.housingAllowance }
          : {}),
        ...(canSeeSalary && data.transportAllowance !== undefined
          ? { transportAllowance: data.transportAllowance }
          : {}),
        ...(canSeeSalary && data.otherAllowances !== undefined
          ? { otherAllowances: data.otherAllowances }
          : {}),
        ...(canSeeSalary && data.salaryEffectiveDate !== undefined
          ? { salaryEffectiveDate: parseDate(data.salaryEffectiveDate) }
          : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
      },
    });

    if (salaryChanging && canSeeSalary) {
      const open = await this.prisma.employeeCompensationHistory.findFirst({
        where: { employeeId, companyId, effectiveTo: null },
        orderBy: { effectiveFrom: 'desc' },
      });
      const effectiveFrom =
        parseDate(data.salaryEffectiveDate) ?? new Date();
      if (open) {
        await this.prisma.employeeCompensationHistory.update({
          where: { id: open.id },
          data: { effectiveTo: effectiveFrom },
        });
      }
      await this.prisma.employeeCompensationHistory.create({
        data: {
          companyId,
          employeeId,
          effectiveFrom,
          basicSalary: data.basicSalary ?? Number(existing.basicSalary ?? 0),
          housingAllowance:
            data.housingAllowance ??
            (existing.housingAllowance != null
              ? Number(existing.housingAllowance)
              : null),
          transportAllowance:
            data.transportAllowance ??
            (existing.transportAllowance != null
              ? Number(existing.transportAllowance)
              : null),
          otherAllowances:
            data.otherAllowances ??
            ((existing as { otherAllowances?: unknown }).otherAllowances != null
              ? Number((existing as { otherAllowances?: unknown }).otherAllowances)
              : null),
          currency: data.salaryCurrency ?? 'SAR',
          payrollGroup: data.payrollGroup,
          paymentMethod: data.paymentMethod,
          reason: data.compensationChangeReason ?? 'Compensation update',
          changedByUserId: user.userId,
        },
      });
    }

    if (data.status && data.status !== existing.status) {
      const isTerminating = ['TERMINATED', 'SUSPENDED', 'ARCHIVED'].includes(
        data.status,
      );
      await this.prisma.employeeLifecycleEvent.create({
        data: {
          companyId,
          employeeId,
          eventType: data.status === 'TERMINATED' ? 'TERMINATION' : 'STATUS_CHANGE',
          fromStatus: existing.status,
          toStatus: data.status,
          summary: `Status ${existing.status} → ${data.status}`,
          actorUserId: user.userId,
        },
      });
      if (isTerminating) {
        await this.revokeEmployeePortalAccess(companyId, existing);
      }
    }

    // Enable / refresh portal login when roleId is provided on update.
    if (data.roleId) {
      const email = (data.email ?? existing.email)?.trim().toLowerCase();
      if (!email) {
        throw new BadRequestException('Work email is required to assign a login role');
      }
      const role = await this.prisma.role.findFirst({
        where: { id: data.roleId, companyId },
      });
      if (!role) throw new BadRequestException('Role not found for this company');

      const existingUser = await this.prisma.user.findUnique({
        where: { email },
        include: { employee: { select: { id: true } } },
      });
      if (existingUser?.employee && existingUser.employee.id !== employeeId) {
        throw new BadRequestException('This email is already linked to another employee');
      }

      const temporaryPassword = data.loginPassword?.trim() || 'ChangeMe123!';
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);
      const fullNameEn =
        `${data.firstNameEn ?? existing.firstNameEn} ${data.lastNameEn ?? existing.lastNameEn}`.trim();
      const firstNameAr = data.firstNameAr ?? existing.firstNameAr;
      const lastNameAr = data.lastNameAr ?? existing.lastNameAr;
      const fullNameAr =
        firstNameAr || lastNameAr
          ? `${firstNameAr ?? ''} ${lastNameAr ?? ''}`.trim()
          : null;

      let linkedUserId = existing.userId ?? existingUser?.id;
      if (existingUser) {
        linkedUserId = existingUser.id;
        await this.prisma.user.update({
          where: { id: existingUser.id },
          data: {
            ...(data.loginPassword?.trim() ? { passwordHash } : {}),
            fullNameEn,
            fullNameAr,
            isActive: true,
          },
        });
        const membership = await this.prisma.companyMembership.findUnique({
          where: { userId_companyId: { userId: existingUser.id, companyId } },
        });
        if (membership) {
          await this.prisma.companyMembership.update({
            where: { id: membership.id },
            data: {
              roleId: role.id,
              status: 'ACTIVE',
              revokedAt: null,
              assignedAt: new Date(),
              assignedById: user.userId,
            },
          });
        } else {
          await this.prisma.companyMembership.create({
            data: {
              userId: existingUser.id,
              companyId,
              roleId: role.id,
              status: 'ACTIVE',
              isDefault: true,
              assignedById: user.userId,
            },
          });
        }
      } else {
        const createdUser = await this.prisma.user.create({
          data: {
            email,
            passwordHash,
            fullNameEn,
            fullNameAr,
            isActive: true,
            memberships: {
              create: {
                companyId,
                roleId: role.id,
                status: 'ACTIVE',
                isDefault: true,
                assignedById: user.userId,
              },
            },
          },
        });
        linkedUserId = createdUser.id;
      }

      if (linkedUserId && existing.userId !== linkedUserId) {
        await this.prisma.employee.update({
          where: { id: employeeId },
          data: { userId: linkedUserId },
        });
      }

      await this.prisma.accessAssignmentLog.create({
        data: {
          companyId,
          userId: linkedUserId!,
          roleId: role.id,
          action: 'GRANTED',
          assignedById: user.userId,
          notes: `Employee ${existing.employeeNumber} portal access via update (${role.code})`,
        },
      });

      if (!existing.userId || data.loginPassword?.trim()) {
        void this.mail.sendWelcome({
          to: email,
          fullName: fullNameEn,
          email,
          temporaryPassword,
        });
      }
    }

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: 'UPDATE',
        entityType: 'Employee',
        entityId: employee.id,
        summary: `Updated employee ${employee.employeeNumber}`,
      },
    });

    if (data.roleId) {
      return this.get(user, employeeId);
    }
    return employee;
  }

  async softDelete(user: AuthUser, employeeId: string) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('employees.write') &&
      !user.permissions.includes('employees.create')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const existing = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Employee not found');

    await this.prisma.employee.update({
      where: { id: employeeId },
      data: { deletedAt: new Date(), status: 'TERMINATED' as never },
    });

    await this.revokeEmployeePortalAccess(companyId, existing);

    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId,
        eventType: 'TERMINATION',
        fromStatus: existing.status,
        toStatus: 'TERMINATED',
        summary: `Soft-deleted / terminated employee ${existing.employeeNumber}`,
        actorUserId: user.userId,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: 'DELETE',
        entityType: 'Employee',
        entityId: employeeId,
        summary: `Soft-deleted employee ${existing.employeeNumber}`,
      },
    });

    return { ok: true };
  }

  async listDocuments(user: AuthUser, employeeId: string) {
    const companyId = this.requireCompany(user);
    if (!user.permissions.includes('employees.read') && !user.permissions.includes('documents.read')) {
      throw new ForbiddenException('Missing employees.read');
    }
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!emp) throw new NotFoundException('Employee not found');
    return this.prisma.employeeAttachment.findMany({
      where: { employeeId },
      orderBy: [{ expiresAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async addDocument(
    user: AuthUser,
    employeeId: string,
    data: {
      title: string;
      category: string;
      fileUrl?: string;
      notes?: string;
      issuedAt?: string;
      expiresAt?: string;
      verificationStatus?: string;
    },
  ) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('documents.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const emp = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const doc = await this.prisma.employeeAttachment.create({
      data: {
        employeeId,
        title: data.title,
        category: data.category,
        fileUrl: data.fileUrl,
        notes: data.notes,
        issuedAt: data.issuedAt ? new Date(data.issuedAt) : undefined,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
        verificationStatus: data.verificationStatus ?? 'UNVERIFIED',
        version: 1,
      },
    });

    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId,
        eventType: 'DOCUMENT_ADDED',
        summary: `Document added: ${data.title} (${data.category})`,
        actorUserId: user.userId,
        metadata: { documentId: doc.id, category: data.category },
      },
    });

    return doc;
  }

  async updateDocument(
    user: AuthUser,
    employeeId: string,
    documentId: string,
    data: {
      title?: string;
      category?: string;
      fileUrl?: string;
      notes?: string;
      issuedAt?: string;
      expiresAt?: string;
      verificationStatus?: string;
      bumpVersion?: boolean;
    },
  ) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('documents.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const existing = await this.prisma.employeeAttachment.findFirst({
      where: { id: documentId, employeeId, employee: { companyId } },
    });
    if (!existing) throw new NotFoundException('Document not found');

    return this.prisma.employeeAttachment.update({
      where: { id: documentId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.fileUrl !== undefined ? { fileUrl: data.fileUrl } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.issuedAt !== undefined
          ? { issuedAt: data.issuedAt ? new Date(data.issuedAt) : null }
          : {}),
        ...(data.expiresAt !== undefined
          ? { expiresAt: data.expiresAt ? new Date(data.expiresAt) : null }
          : {}),
        ...(data.verificationStatus !== undefined
          ? { verificationStatus: data.verificationStatus }
          : {}),
        ...(data.bumpVersion || data.fileUrl
          ? { version: existing.version + 1 }
          : {}),
      },
    });
  }

  async deleteDocument(user: AuthUser, employeeId: string, documentId: string) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('employees.update') &&
      !user.permissions.includes('documents.write')
    ) {
      throw new ForbiddenException('Missing employees.update');
    }
    const existing = await this.prisma.employeeAttachment.findFirst({
      where: { id: documentId, employeeId, employee: { companyId } },
    });
    if (!existing) throw new NotFoundException('Document not found');
    await this.prisma.employeeAttachment.delete({ where: { id: documentId } });
    return { ok: true };
  }

  /** Wave 4 — people compliance queue from employee master expiry fields + docs */
  async peopleComplianceQueue(user: AuthUser, withinDays = 60) {
    const companyId = this.requireCompany(user);
    if (
      !user.permissions.includes('compliance.read') &&
      !user.permissions.includes('employees.read')
    ) {
      throw new ForbiddenException('Missing compliance.read');
    }
    const horizon = new Date();
    horizon.setUTCDate(horizon.getUTCDate() + withinDays);
    const now = new Date();

    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'PROBATION', 'ON_LEAVE'] },
      },
      select: {
        id: true,
        employeeNumber: true,
        firstNameEn: true,
        lastNameEn: true,
        iqamaExpiry: true,
        passportExpiry: true,
        visaExpiry: true,
        medicalInsuranceExpiry: true,
        contractEndDate: true,
        probationEndDate: true,
        attachments: {
          where: {
            OR: [{ expiresAt: { lte: horizon } }, { expiresAt: { lt: now } }],
          },
          select: {
            id: true,
            title: true,
            category: true,
            expiresAt: true,
            verificationStatus: true,
          },
        },
      },
    });

    const items: Array<{
      employeeId: string;
      employeeNumber: string;
      name: string;
      kind: string;
      expiresAt: string;
      status: 'EXPIRED' | 'DUE_SOON';
      documentId?: string;
    }> = [];

    const push = (
      emp: (typeof employees)[0],
      kind: string,
      expiresAt: Date | null | undefined,
      documentId?: string,
    ) => {
      if (!expiresAt) return;
      const status = expiresAt < now ? 'EXPIRED' : expiresAt <= horizon ? 'DUE_SOON' : null;
      if (!status) return;
      items.push({
        employeeId: emp.id,
        employeeNumber: emp.employeeNumber,
        name: `${emp.firstNameEn} ${emp.lastNameEn}`,
        kind,
        expiresAt: expiresAt.toISOString(),
        status,
        documentId,
      });
    };

    for (const emp of employees) {
      push(emp, 'IQAMA', emp.iqamaExpiry);
      push(emp, 'PASSPORT', emp.passportExpiry);
      push(emp, 'VISA', emp.visaExpiry);
      push(emp, 'MEDICAL_INSURANCE', emp.medicalInsuranceExpiry);
      push(emp, 'CONTRACT', emp.contractEndDate);
      push(emp, 'PROBATION', emp.probationEndDate);
      for (const doc of emp.attachments) {
        push(emp, `DOC:${doc.category}`, doc.expiresAt, doc.id);
      }
    }

    items.sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
    return { withinDays, count: items.length, items };
  }

  private requireCompany(user: AuthUser): string {
    if (!user.companyId) {
      throw new ForbiddenException('Active company context required');
    }
    return user.companyId;
  }
}
