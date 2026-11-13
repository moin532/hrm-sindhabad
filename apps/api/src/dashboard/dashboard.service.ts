import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(user: AuthUser) {
    const companyId = user.companyId;
    if (!companyId) {
      throw new ForbiddenException('Active company context required');
    }

    const today = new Date(new Date().toISOString().slice(0, 10));
    const [
      total,
      active,
      probation,
      saudi,
      expat,
      leavePending,
      complianceOpen,
      attendanceToday,
      openTickets,
    ] = await Promise.all([
      this.prisma.employee.count({
        where: { companyId, deletedAt: null },
      }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, status: 'ACTIVE' },
      }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, status: 'PROBATION' },
      }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, workforceType: 'SAUDI' },
      }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, workforceType: 'EXPAT' },
      }),
      this.prisma.leaveRequest.count({
        where: { companyId, status: 'PENDING' },
      }),
      this.prisma.complianceTask.count({
        where: { companyId, status: 'OPEN' },
      }),
      this.prisma.attendanceRecord.count({
        where: { companyId, workDate: today, status: 'PRESENT' },
      }),
      this.prisma.supportTicket.count({
        where: { companyId, status: { in: ['Open', 'In Progress'] } },
      }),
    ]);

    const employees = await this.prisma.employee.findMany({
      where: { companyId, deletedAt: null },
      select: {
        departmentId: true,
        workforceType: true,
        department: { select: { id: true, nameEn: true, nameAr: true } },
      },
    });

    const deptMap = new Map<
      string,
      { departmentId: string | null; nameEn: string; nameAr: string; saudi: number; expat: number; count: number }
    >();

    for (const emp of employees) {
      const key = emp.departmentId ?? 'unassigned';
      const existing = deptMap.get(key) ?? {
        departmentId: emp.departmentId,
        nameEn: emp.department?.nameEn ?? 'Unassigned',
        nameAr: emp.department?.nameAr ?? 'غير معيّن',
        saudi: 0,
        expat: 0,
        count: 0,
      };
      existing.count += 1;
      if (emp.workforceType === 'SAUDI') existing.saudi += 1;
      else existing.expat += 1;
      deptMap.set(key, existing);
    }

    const departmentDistribution = Array.from(deptMap.values()).sort(
      (a, b) => b.count - a.count,
    );

    const saudizationPct =
      total > 0 ? Math.round((saudi / total) * 1000) / 10 : 0;

    return {
      metrics: {
        totalEmployees: total,
        activeEmployees: active,
        probationaryEmployees: probation,
        saudiEmployees: saudi,
        nonSaudiEmployees: expat,
        expatEmployees: expat,
        saudizationPct,
        leavePending,
        complianceOpen,
        attendanceToday,
        openTickets,
      },
      departmentDistribution,
    };
  }
}
