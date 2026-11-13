import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { requireCompanyId } from '../common/tenant';

type NamedUnit = {
  code: string;
  nameEn: string;
  nameAr?: string;
  isActive?: boolean;
};

@Injectable()
export class OrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertAny(user: AuthUser, codes: string[]) {
    if (!codes.some((c) => user.permissions.includes(c))) {
      throw new ForbiddenException(`Missing permission: one of ${codes.join(', ')}`);
    }
  }

  private assertWrite(user: AuthUser) {
    this.assertAny(user, ['companies.update', 'settings.write', 'employees.update']);
  }

  private assertRead(user: AuthUser) {
    this.assertAny(user, ['companies.read', 'employees.read', 'settings.read']);
  }

  /** Pickers + org chart payload for employee forms and structure UI */
  async structure(user: AuthUser) {
    this.assertRead(user);
    const companyId = this.companyId(user);
    const [
      branches,
      departments,
      businessUnits,
      teams,
      jobGrades,
      costCenters,
      positions,
      managers,
    ] = await Promise.all([
      this.prisma.branch.findMany({
        where: { companyId, isActive: true },
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.department.findMany({
        where: { companyId, isActive: true },
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.businessUnit.findMany({
        where: { companyId, isActive: true },
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.team.findMany({
        where: { companyId, isActive: true },
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.jobGrade.findMany({
        where: { companyId, isActive: true },
        orderBy: { level: 'asc' },
      }),
      this.prisma.costCenter.findMany({
        where: { companyId, isActive: true },
        orderBy: { code: 'asc' },
      }),
      this.prisma.position.findMany({
        where: { companyId, isActive: true },
        include: {
          department: { select: { id: true, nameEn: true } },
          jobGrade: { select: { id: true, code: true, nameEn: true } },
        },
        orderBy: { titleEn: 'asc' },
      }),
      this.prisma.employee.findMany({
        where: { companyId, deletedAt: null, status: { in: ['ACTIVE', 'PROBATION'] } },
        select: {
          id: true,
          employeeNumber: true,
          firstNameEn: true,
          lastNameEn: true,
          jobTitleEn: true,
          departmentId: true,
          managerId: true,
        },
        orderBy: { firstNameEn: 'asc' },
        take: 500,
      }),
    ]);

    return {
      branches,
      departments,
      businessUnits,
      teams,
      jobGrades,
      costCenters,
      positions,
      managers,
    };
  }

  // ——— Branches ———
  listBranches(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.branch.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { nameEn: 'asc' },
    });
  }

  async upsertBranch(
    user: AuthUser,
    data: NamedUnit & { city?: string; timezone?: string; isHQ?: boolean; id?: string },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      const row = await this.prisma.branch.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr ?? data.nameEn,
          city: data.city,
          timezone: data.timezone,
          isHQ: data.isHQ,
          isActive: data.isActive ?? true,
        },
      });
      if (!row.count) throw new NotFoundException('Branch not found');
      return this.prisma.branch.findFirst({ where: { id: data.id, companyId } });
    }
    return this.prisma.branch.create({
      data: {
        companyId,
        code: data.code,
        nameEn: data.nameEn,
        nameAr: data.nameAr ?? data.nameEn,
        city: data.city,
        timezone: data.timezone ?? 'Asia/Riyadh',
        isHQ: data.isHQ ?? false,
        isActive: data.isActive ?? true,
      },
    });
  }

  async deleteBranch(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const used = await this.prisma.employee.count({
      where: { companyId, branchId: id, deletedAt: null },
    });
    if (used) {
      await this.prisma.branch.updateMany({
        where: { id, companyId },
        data: { isActive: false },
      });
      return { ok: true, soft: true };
    }
    await this.prisma.branch.deleteMany({ where: { id, companyId } });
    return { ok: true };
  }

  // ——— Departments ———
  listDepartments(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.department.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { nameEn: 'asc' },
    });
  }

  async upsertDepartment(
    user: AuthUser,
    data: NamedUnit & {
      id?: string;
      parentId?: string;
      businessUnitId?: string;
      costCenterId?: string;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      const row = await this.prisma.department.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr ?? data.nameEn,
          parentId: data.parentId,
          businessUnitId: data.businessUnitId,
          costCenterId: data.costCenterId,
          isActive: data.isActive ?? true,
        },
      });
      if (!row.count) throw new NotFoundException('Department not found');
      return this.prisma.department.findFirst({ where: { id: data.id, companyId } });
    }
    return this.prisma.department.create({
      data: {
        companyId,
        code: data.code,
        nameEn: data.nameEn,
        nameAr: data.nameAr ?? data.nameEn,
        parentId: data.parentId,
        businessUnitId: data.businessUnitId,
        costCenterId: data.costCenterId,
        isActive: data.isActive ?? true,
      },
    });
  }

  async deleteDepartment(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    const used = await this.prisma.employee.count({
      where: { companyId, departmentId: id, deletedAt: null },
    });
    if (used) {
      await this.prisma.department.updateMany({
        where: { id, companyId },
        data: { isActive: false },
      });
      return { ok: true, soft: true };
    }
    await this.prisma.department.deleteMany({ where: { id, companyId } });
    return { ok: true };
  }

  // ——— Generic named units ———
  listBusinessUnits(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.businessUnit.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { nameEn: 'asc' },
    });
  }

  async upsertBusinessUnit(user: AuthUser, data: NamedUnit & { id?: string }) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      await this.prisma.businessUnit.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          isActive: data.isActive ?? true,
        },
      });
      return this.prisma.businessUnit.findFirst({ where: { id: data.id, companyId } });
    }
    return this.prisma.businessUnit.create({
      data: {
        companyId,
        code: data.code,
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        isActive: data.isActive ?? true,
      },
    });
  }

  async deleteBusinessUnit(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    await this.prisma.businessUnit.updateMany({
      where: { id, companyId },
      data: { isActive: false },
    });
    return { ok: true, soft: true };
  }

  listTeams(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.team.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { nameEn: 'asc' },
    });
  }

  async deleteTeam(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    await this.prisma.team.updateMany({
      where: { id, companyId },
      data: { isActive: false },
    });
    return { ok: true, soft: true };
  }

  async upsertTeam(
    user: AuthUser,
    data: NamedUnit & {
      id?: string;
      departmentId?: string;
      businessUnitId?: string;
      leadEmployeeId?: string;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      await this.prisma.team.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          departmentId: data.departmentId,
          businessUnitId: data.businessUnitId,
          leadEmployeeId: data.leadEmployeeId,
          isActive: data.isActive ?? true,
        },
      });
      return this.prisma.team.findFirst({ where: { id: data.id, companyId } });
    }
    return this.prisma.team.create({
      data: {
        companyId,
        code: data.code,
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        departmentId: data.departmentId,
        businessUnitId: data.businessUnitId,
        leadEmployeeId: data.leadEmployeeId,
        isActive: data.isActive ?? true,
      },
    });
  }

  listJobGrades(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.jobGrade.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { level: 'asc' },
    });
  }

  async upsertJobGrade(
    user: AuthUser,
    data: NamedUnit & {
      id?: string;
      level?: number;
      minSalary?: number;
      maxSalary?: number;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      await this.prisma.jobGrade.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          level: data.level ?? 1,
          minSalary: data.minSalary,
          maxSalary: data.maxSalary,
          isActive: data.isActive ?? true,
        },
      });
      return this.prisma.jobGrade.findFirst({ where: { id: data.id, companyId } });
    }
    return this.prisma.jobGrade.create({
      data: {
        companyId,
        code: data.code,
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        level: data.level ?? 1,
        minSalary: data.minSalary,
        maxSalary: data.maxSalary,
        isActive: data.isActive ?? true,
      },
    });
  }

  async deleteJobGrade(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    await this.prisma.jobGrade.updateMany({
      where: { id, companyId },
      data: { isActive: false },
    });
    return { ok: true, soft: true };
  }

  listCostCenters(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.costCenter.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { code: 'asc' },
    });
  }

  async deleteCostCenter(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    await this.prisma.costCenter.updateMany({
      where: { id, companyId },
      data: { isActive: false },
    });
    return { ok: true, soft: true };
  }

  async upsertCostCenter(user: AuthUser, data: NamedUnit & { id?: string }) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      await this.prisma.costCenter.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          isActive: data.isActive ?? true,
        },
      });
      return this.prisma.costCenter.findFirst({ where: { id: data.id, companyId } });
    }
    return this.prisma.costCenter.create({
      data: {
        companyId,
        code: data.code,
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        isActive: data.isActive ?? true,
      },
    });
  }

  listPositions(user: AuthUser) {
    this.assertRead(user);
    return this.prisma.position.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        department: true,
        jobGrade: true,
        costCenter: true,
      },
      orderBy: { titleEn: 'asc' },
    });
  }

  async upsertPosition(
    user: AuthUser,
    data: {
      id?: string;
      code: string;
      titleEn: string;
      titleAr?: string;
      departmentId?: string;
      jobGradeId?: string;
      costCenterId?: string;
      headcount?: number;
      isActive?: boolean;
    },
  ) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    if (data.id) {
      await this.prisma.position.updateMany({
        where: { id: data.id, companyId },
        data: {
          code: data.code,
          titleEn: data.titleEn,
          titleAr: data.titleAr,
          departmentId: data.departmentId,
          jobGradeId: data.jobGradeId,
          costCenterId: data.costCenterId,
          headcount: data.headcount ?? 1,
          isActive: data.isActive ?? true,
        },
      });
      return this.prisma.position.findFirst({
        where: { id: data.id, companyId },
        include: { department: true, jobGrade: true },
      });
    }
    return this.prisma.position.create({
      data: {
        companyId,
        code: data.code,
        titleEn: data.titleEn,
        titleAr: data.titleAr,
        departmentId: data.departmentId,
        jobGradeId: data.jobGradeId,
        costCenterId: data.costCenterId,
        headcount: data.headcount ?? 1,
        isActive: data.isActive ?? true,
      },
      include: { department: true, jobGrade: true },
    });
  }

  async deletePosition(user: AuthUser, id: string) {
    this.assertWrite(user);
    const companyId = this.companyId(user);
    await this.prisma.position.updateMany({
      where: { id, companyId },
      data: { isActive: false },
    });
    return { ok: true, soft: true };
  }

  // ——— Transfers ———
  listTransfers(user: AuthUser, employeeId?: string) {
    this.assertAny(user, ['employees.read']);
    const companyId = this.companyId(user);
    return this.prisma.employeeTransfer.findMany({
      where: {
        companyId,
        ...(employeeId ? { employeeId } : {}),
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
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createTransfer(
    user: AuthUser,
    data: {
      employeeId: string;
      effectiveDate: string;
      toDepartmentId?: string;
      toBranchId?: string;
      toManagerId?: string;
      toPositionId?: string;
      toGrade?: string;
      toCostCenter?: string;
      reason?: string;
      applyImmediately?: boolean;
    },
  ) {
    this.assertAny(user, ['employees.update', 'employees.write']);
    const companyId = this.companyId(user);
    const emp = await this.prisma.employee.findFirst({
      where: { id: data.employeeId, companyId, deletedAt: null },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const transfer = await this.prisma.employeeTransfer.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        status: data.applyImmediately ? 'APPROVED' : 'PENDING',
        effectiveDate: new Date(data.effectiveDate),
        fromDepartmentId: emp.departmentId,
        toDepartmentId: data.toDepartmentId,
        fromBranchId: emp.branchId,
        toBranchId: data.toBranchId,
        fromManagerId: emp.managerId,
        toManagerId: data.toManagerId,
        fromPositionId: emp.positionId,
        toPositionId: data.toPositionId,
        fromGrade: emp.grade,
        toGrade: data.toGrade,
        fromCostCenter: emp.costCenter,
        toCostCenter: data.toCostCenter,
        reason: data.reason,
        requestedById: user.userId,
        approvedById: data.applyImmediately ? user.userId : undefined,
        decidedAt: data.applyImmediately ? new Date() : undefined,
      },
    });

    if (data.applyImmediately) {
      await this.applyTransfer(user, transfer.id);
    }

    return transfer;
  }

  async decideTransfer(user: AuthUser, id: string, approve: boolean) {
    this.assertAny(user, ['employees.update', 'employees.write']);
    const companyId = this.companyId(user);
    const transfer = await this.prisma.employeeTransfer.findFirst({
      where: { id, companyId, status: 'PENDING' },
    });
    if (!transfer) throw new NotFoundException('Transfer not found');

    if (!approve) {
      return this.prisma.employeeTransfer.update({
        where: { id },
        data: {
          status: 'REJECTED',
          approvedById: user.userId,
          decidedAt: new Date(),
        },
      });
    }

    await this.prisma.employeeTransfer.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedById: user.userId,
        decidedAt: new Date(),
      },
    });
    return this.applyTransfer(user, id);
  }

  private async applyTransfer(user: AuthUser, id: string) {
    const companyId = this.companyId(user);
    const transfer = await this.prisma.employeeTransfer.findFirst({
      where: { id, companyId },
    });
    if (!transfer) throw new NotFoundException('Transfer not found');
    if (transfer.status !== 'APPROVED') {
      throw new BadRequestException('Transfer must be approved before apply');
    }

    const emp = await this.prisma.employee.update({
      where: { id: transfer.employeeId },
      data: {
        ...(transfer.toDepartmentId !== undefined && transfer.toDepartmentId !== null
          ? { departmentId: transfer.toDepartmentId }
          : {}),
        ...(transfer.toBranchId !== undefined && transfer.toBranchId !== null
          ? { branchId: transfer.toBranchId }
          : {}),
        ...(transfer.toManagerId !== undefined && transfer.toManagerId !== null
          ? { managerId: transfer.toManagerId }
          : {}),
        ...(transfer.toPositionId !== undefined && transfer.toPositionId !== null
          ? { positionId: transfer.toPositionId }
          : {}),
        ...(transfer.toGrade !== undefined && transfer.toGrade !== null
          ? { grade: transfer.toGrade }
          : {}),
        ...(transfer.toCostCenter !== undefined && transfer.toCostCenter !== null
          ? { costCenter: transfer.toCostCenter }
          : {}),
      },
    });

    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId: transfer.employeeId,
        eventType: 'TRANSFER',
        summary: transfer.reason || 'Employee transfer applied',
        actorUserId: user.userId,
        metadata: {
          transferId: transfer.id,
          fromDepartmentId: transfer.fromDepartmentId,
          toDepartmentId: transfer.toDepartmentId,
          fromBranchId: transfer.fromBranchId,
          toBranchId: transfer.toBranchId,
        },
      },
    });

    await this.prisma.employeeTransfer.update({
      where: { id },
      data: { status: 'APPLIED' },
    });

    return emp;
  }
}
