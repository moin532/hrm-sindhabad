import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import {
  DATASET_FIELDS,
  attritionRate,
  average,
  classifyAttendanceStatus,
  filterAllowedFields,
  growthRate,
  inMonth,
  linearForecast,
  monthKeys,
  safeRate,
} from './analytics-calc';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertAnalytics(user: AuthUser) {
    if (
      !user.permissions.includes('analytics.read') &&
      !user.permissions.includes('dashboard.read') &&
      !user.permissions.includes('reports.read')
    ) {
      assertPermission(user, 'analytics.read');
    }
  }

  private can(user: AuthUser, code: string) {
    return user.permissions.includes(code);
  }

  private period(query?: { from?: string; to?: string }) {
    const to = query?.to ? new Date(query.to) : new Date();
    const from = query?.from
      ? new Date(query.from)
      : new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() - 11, 1));
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException('Invalid from/to');
    }
    const prevLen = to.getTime() - from.getTime();
    const prevTo = new Date(from.getTime() - 1);
    const prevFrom = new Date(from.getTime() - prevLen);
    return { from, to, prevFrom, prevTo };
  }

  async settings(user: AuthUser) {
    this.assertAnalytics(user);
    return {
      datasets: Object.keys(DATASET_FIELDS),
      fields: DATASET_FIELDS,
      ai: {
        configured: Boolean(process.env.OPENAI_API_KEY),
        provider: process.env.OPENAI_API_KEY ? 'openai' : 'local-rules',
        model: process.env.OPENAI_MODEL ?? null,
      },
      refreshedAt: new Date().toISOString(),
      note: 'All metrics are computed live from operational tables unless noted.',
    };
  }

  async executive(
    user: AuthUser,
    query?: { from?: string; to?: string; departmentId?: string },
  ) {
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const { from, to, prevFrom, prevTo } = this.period(query);
    const empWhere = {
      companyId,
      deletedAt: null as null,
      ...(query?.departmentId ? { departmentId: query.departmentId } : {}),
    };

    const [
      total,
      active,
      hires,
      exits,
      prevHires,
      prevExits,
      headcountPrev,
      attendance,
      leaveApproved,
      depts,
    ] = await Promise.all([
      this.prisma.employee.count({ where: empWhere }),
      this.prisma.employee.count({
        where: { ...empWhere, status: { in: ['ACTIVE', 'PROBATION'] } },
      }),
      this.prisma.employee.count({
        where: {
          ...empWhere,
          OR: [
            { hireDate: { gte: from, lte: to } },
            { hireDate: null, createdAt: { gte: from, lte: to } },
          ],
        },
      }),
      this.prisma.employeeLifecycleEvent.count({
        where: {
          companyId,
          eventType: { in: ['TERMINATION', 'EXIT', 'RESIGNATION', 'EOS'] },
          occurredAt: { gte: from, lte: to },
          ...(query?.departmentId
            ? { employee: { departmentId: query.departmentId } }
            : {}),
        },
      }),
      this.prisma.employee.count({
        where: {
          ...empWhere,
          OR: [
            { hireDate: { gte: prevFrom, lte: prevTo } },
            { hireDate: null, createdAt: { gte: prevFrom, lte: prevTo } },
          ],
        },
      }),
      this.prisma.employeeLifecycleEvent.count({
        where: {
          companyId,
          eventType: { in: ['TERMINATION', 'EXIT', 'RESIGNATION', 'EOS'] },
          occurredAt: { gte: prevFrom, lte: prevTo },
        },
      }),
      this.prisma.employee.count({
        where: {
          companyId,
          deletedAt: null,
          createdAt: { lte: prevTo },
        },
      }),
      this.prisma.attendanceRecord.groupBy({
        by: ['status'],
        where: {
          companyId,
          workDate: { gte: from, lte: to },
        },
        _count: { _all: true },
      }),
      this.prisma.leaveRequest.count({
        where: {
          companyId,
          status: 'APPROVED',
          startDate: { lte: to },
          endDate: { gte: from },
        },
      }),
      this.prisma.employee.groupBy({
        by: ['departmentId'],
        where: empWhere,
        _count: { _all: true },
      }),
    ]);

    let present = 0;
    let absent = 0;
    let onLeave = 0;
    let late = 0;
    let remote = 0;
    for (const row of attendance) {
      const n = row._count._all;
      const c = classifyAttendanceStatus(row.status);
      if (c.present) present += n;
      if (c.absent) absent += n;
      if (c.leave) onLeave += n;
      if (c.late) late += n;
      if (c.remote) remote += n;
    }
    const attTotal = attendance.reduce((s, a) => s + a._count._all, 0);

    const avgHc = average([total, headcountPrev]) ?? total;
    const deptIds = depts.map((d) => d.departmentId).filter(Boolean) as string[];
    const deptNames = deptIds.length
      ? await this.prisma.department.findMany({
          where: { id: { in: deptIds } },
          select: { id: true, nameEn: true },
        })
      : [];
    const nameMap = new Map(deptNames.map((d) => [d.id, d.nameEn]));

    const extras: Record<string, unknown> = {};
    if (this.can(user, 'payroll.read')) {
      const items = await this.prisma.payrollRunItem.findMany({
        where: {
          run: {
            companyId,
            status: { in: ['LOCKED', 'EXPORTED', 'CLOSED'] },
            createdAt: { gte: from, lte: to },
          },
        },
        select: { grossPay: true, netPay: true },
      });
      extras.payrollCost = {
        gross: items.reduce((s, i) => s + Number(i.grossPay ?? 0), 0),
        net: items.reduce((s, i) => s + Number(i.netPay ?? 0), 0),
        costPerEmployee: total
          ? Math.round(
              (items.reduce((s, i) => s + Number(i.grossPay ?? 0), 0) / total) *
                100,
            ) / 100
          : null,
        note: 'Aggregate only — individual salaries not included',
      };
    }
    if (this.can(user, 'performance.read')) {
      const [goals, reviews] = await Promise.all([
        this.prisma.performanceGoal.findMany({
          where: { companyId },
          select: { progress: true, status: true },
          take: 2000,
        }),
        this.prisma.performanceReview.groupBy({
          by: ['status'],
          where: { companyId },
          _count: { _all: true },
        }),
      ]);
      extras.performance = {
        avgGoalProgress: average(goals.map((g) => g.progress)),
        reviews,
      };
    }
    if (this.can(user, 'training.read')) {
      const [enrolled, completed] = await Promise.all([
        this.prisma.trainingEnrollment.count({ where: { companyId } }),
        this.prisma.trainingEnrollment.count({
          where: { companyId, status: 'COMPLETED' },
        }),
      ]);
      extras.learning = {
        enrollments: enrolled,
        completed,
        completionRate: safeRate(completed, enrolled),
      };
    }
    if (
      this.can(user, 'engagement.read') ||
      this.can(user, 'communications.read')
    ) {
      const [responses, recognitions, surveys] = await Promise.all([
        this.prisma.surveyResponse.count({
          where: { survey: { companyId } },
        }),
        this.prisma.recognitionEvent.count({
          where: {
            companyId,
            status: { in: ['PUBLISHED', 'APPROVED'] },
            createdAt: { gte: from, lte: to },
          },
        }),
        this.prisma.engagementSurvey.count({
          where: { companyId, status: 'ACTIVE' },
        }),
      ]);
      extras.engagement = {
        surveyResponses: responses,
        recognitions,
        activeSurveys: surveys,
        note: 'Anonymous survey content never included',
      };
    }

    return {
      asOf: new Date().toISOString(),
      period: { from, to },
      previousPeriod: { from: prevFrom, to: prevTo },
      kpis: {
        totalEmployees: total,
        activeEmployees: active,
        newHires: hires,
        exits,
        growthVsPrevHeadcount: growthRate(total, headcountPrev),
        attritionRate: attritionRate(exits, avgHc),
        turnoverRate: attritionRate(exits, avgHc),
        hiresDelta: hires - prevHires,
        exitsDelta: exits - prevExits,
        attendanceRate: safeRate(present, attTotal),
        absenteeismRate: safeRate(absent, attTotal),
        leaveApprovedInPeriod: leaveApproved,
        attendancePresentDays: present,
        attendanceAbsentDays: absent,
        attendanceLeaveDays: onLeave,
        attendanceLateDays: late,
        attendanceRemoteDays: remote,
        attendanceLoggedDays: attTotal,
      },
      departmentHeadcount: depts.map((d) => ({
        departmentId: d.departmentId,
        nameEn: d.departmentId
          ? nameMap.get(d.departmentId) ?? 'Unknown'
          : 'Unassigned',
        count: d._count._all,
      })),
      ...extras,
      dataQuality: 'LIVE_OPERATIONAL',
    } as Record<string, unknown> & {
      asOf: string;
      period: { from: Date; to: Date };
      previousPeriod: { from: Date; to: Date };
      kpis: Record<string, number | null>;
      departmentHeadcount: Array<{
        departmentId: string | null;
        nameEn: string;
        count: number;
      }>;
      payrollCost?: { gross: number; net: number; costPerEmployee: number | null; note: string };
      learning?: { enrollments: number; completed: number; completionRate: number | null };
      engagement?: {
        surveyResponses: number;
        recognitions: number;
        activeSurveys: number;
        note: string;
      };
      performance?: unknown;
      dataQuality: string;
    };
  }

  async workforce(
    user: AuthUser,
    query?: { from?: string; to?: string },
  ) {
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const { from, to } = this.period(query);
    const months = monthKeys(12, to);

    const [byDept, byType, byBranch, attRows, otRows, timesheets, shifts] =
      await Promise.all([
        this.prisma.employee.groupBy({
          by: ['departmentId'],
          where: { companyId, deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.employee.groupBy({
          by: ['workforceType'],
          where: { companyId, deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.employee.groupBy({
          by: ['branchId'],
          where: { companyId, deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.attendanceRecord.findMany({
          where: { companyId, workDate: { gte: from, lte: to } },
          select: { workDate: true, status: true },
        }),
        this.prisma.overtimeRequest.findMany({
          where: {
            companyId,
            status: 'APPROVED',
            workDate: { gte: from, lte: to },
          },
          select: { hours: true, workDate: true },
        }),
        this.prisma.timesheet.groupBy({
          by: ['status'],
          where: { companyId },
          _count: { _all: true },
        }),
        this.prisma.shiftAssignment.count({
          where: {
            companyId,
            workDate: { gte: from, lte: to },
          },
        }),
      ]);

    const attendanceTrend = months.map((m) => {
      const rows = attRows.filter((r) => inMonth(r.workDate, m.start, m.end));
      let present = 0;
      let absent = 0;
      let leave = 0;
      let late = 0;
      let remote = 0;
      for (const r of rows) {
        const c = classifyAttendanceStatus(r.status);
        if (c.present) present += 1;
        if (c.absent) absent += 1;
        if (c.leave) leave += 1;
        if (c.late) late += 1;
        if (c.remote) remote += 1;
      }
      return {
        month: m.key,
        present,
        absent,
        leave,
        late,
        remote,
        total: rows.length,
        rate: safeRate(present, rows.length),
        absenceRate: safeRate(absent, rows.length),
      };
    });

    const overtimeTrend = months.map((m) => {
      const rows = otRows.filter((r) => inMonth(r.workDate, m.start, m.end));
      const hours = rows.reduce((s, r) => s + Number(r.hours ?? 0), 0);
      return { month: m.key, hours, requests: rows.length };
    });

    const periodPresent = attendanceTrend.reduce((s, r) => s + r.present, 0);
    const periodAbsent = attendanceTrend.reduce((s, r) => s + r.absent, 0);
    const periodLeave = attendanceTrend.reduce((s, r) => s + r.leave, 0);
    const periodLate = attendanceTrend.reduce((s, r) => s + r.late, 0);
    const periodRemote = attendanceTrend.reduce((s, r) => s + r.remote, 0);
    const periodTotal = attendanceTrend.reduce((s, r) => s + r.total, 0);
    const monthsWithData = attendanceTrend.filter((r) => r.total > 0).length;

    return {
      asOf: new Date().toISOString(),
      period: { from, to },
      summary: {
        presentDays: periodPresent,
        absentDays: periodAbsent,
        leaveDays: periodLeave,
        lateDays: periodLate,
        remoteDays: periodRemote,
        loggedDays: periodTotal,
        attendanceRate: safeRate(periodPresent, periodTotal),
        absenceRate: safeRate(periodAbsent, periodTotal),
        monthsWithData,
        empty: periodTotal === 0,
        emptyMessage:
          periodTotal === 0
            ? 'No attendance data available for this period.'
            : null,
      },
      headcountByDepartment: byDept,
      headcountByWorkforceType: byType,
      headcountByBranch: byBranch,
      attendanceTrend,
      overtimeTrend,
      timesheetStatus: timesheets,
      shiftAssignments: shifts,
      note: 'Uses existing attendance/OT/timesheet records — PRESENT/LATE/REMOTE/HALF_DAY count as present.',
      dataQuality: 'LIVE_OPERATIONAL',
    };
  }

  async payrollAnalytics(
    user: AuthUser,
    query?: { from?: string; to?: string },
  ) {
    if (!this.can(user, 'payroll.read')) {
      throw new ForbiddenException('Missing permission: payroll.read');
    }
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const { from, to } = this.period(query);
    const months = monthKeys(12, to);

    const runs = await this.prisma.payrollRun.findMany({
      where: {
        companyId,
        status: { in: ['LOCKED', 'EXPORTED', 'CLOSED'] },
        createdAt: { gte: from, lte: to },
      },
      include: {
        period: true,
        items: {
          select: {
            grossPay: true,
            netPay: true,
            gosiEmployee: true,
            gosiEmployer: true,
            overtimePay: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const trend = months.map((m) => {
      const inM = runs.filter((r) => inMonth(r.createdAt, m.start, m.end));
      const gross = inM.reduce(
        (s, r) =>
          s + r.items.reduce((a, i) => a + Number(i.grossPay ?? 0), 0),
        0,
      );
      const net = inM.reduce(
        (s, r) => s + r.items.reduce((a, i) => a + Number(i.netPay ?? 0), 0),
        0,
      );
      const gosiEmp = inM.reduce(
        (s, r) =>
          s + r.items.reduce((a, i) => a + Number(i.gosiEmployee ?? 0), 0),
        0,
      );
      const gosiEr = inM.reduce(
        (s, r) =>
          s + r.items.reduce((a, i) => a + Number(i.gosiEmployer ?? 0), 0),
        0,
      );
      const ot = inM.reduce(
        (s, r) =>
          s + r.items.reduce((a, i) => a + Number(i.overtimePay ?? 0), 0),
        0,
      );
      return { month: m.key, gross, net, gosiEmployee: gosiEmp, gosiEmployer: gosiEr, overtime: ot, runs: inM.length };
    });

    const [revisions, loans, benefits, headcount] = await Promise.all([
      this.prisma.salaryRevision.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.employeeLoan.aggregate({
        where: { companyId, status: 'ACTIVE' },
        _sum: { remaining: true },
        _count: { _all: true },
      }),
      this.prisma.employeeBenefit.count({
        where: { companyId, status: 'ACTIVE' },
      }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, status: { in: ['ACTIVE', 'PROBATION'] } },
      }),
    ]);

    const grossTotal = trend.reduce((s, t) => s + t.gross, 0);
    return {
      asOf: new Date().toISOString(),
      period: { from, to },
      trend,
      totals: {
        gross: grossTotal,
        net: trend.reduce((s, t) => s + t.net, 0),
        gosiEmployee: trend.reduce((s, t) => s + t.gosiEmployee, 0),
        gosiEmployer: trend.reduce((s, t) => s + t.gosiEmployer, 0),
        overtime: trend.reduce((s, t) => s + t.overtime, 0),
        costPerEmployee:
          headcount > 0
            ? Math.round((grossTotal / headcount) * 100) / 100
            : null,
      },
      salaryRevisions: revisions,
      activeLoans: {
        count: loans._count._all,
        remainingBalance: Number(loans._sum.remaining ?? 0),
      },
      activeBenefits: benefits,
      privacy: 'AGGREGATE_ONLY',
      note: 'Aggregated from locked/exported payroll runs — does not recalculate payroll.',
      dataQuality: 'LIVE_OPERATIONAL',
    };
  }

  async performanceAnalytics(user: AuthUser) {
    if (!this.can(user, 'performance.read')) {
      throw new ForbiddenException('Missing permission: performance.read');
    }
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const [goals, reviews, pips, comps, plans] = await Promise.all([
      this.prisma.performanceGoal.findMany({
        where: { companyId },
        select: { progress: true, status: true },
      }),
      this.prisma.performanceReview.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.performanceImprovementPlan.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.employeeCompetencyAssessment.groupBy({
        by: ['assessedLevel'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.developmentPlan.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
    ]);
    const completedGoals = goals.filter((g) => g.status === 'COMPLETED').length;
    return {
      asOf: new Date().toISOString(),
      goalCompletionRate: safeRate(completedGoals, goals.length),
      avgGoalProgress: average(goals.map((g) => g.progress)),
      reviewStatus: reviews,
      pipStatus: pips,
      competencyRatings: comps,
      developmentPlans: plans,
      note: 'Does not auto-terminate or penalize employees.',
      dataQuality: 'LIVE_OPERATIONAL',
    };
  }

  async learningAnalytics(user: AuthUser) {
    if (!this.can(user, 'training.read')) {
      throw new ForbiddenException('Missing permission: training.read');
    }
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const [enrollments, completed, failed, certs, budgets, mandatory] =
      await Promise.all([
        this.prisma.trainingEnrollment.count({ where: { companyId } }),
        this.prisma.trainingEnrollment.count({
          where: { companyId, status: 'COMPLETED' },
        }),
        this.prisma.trainingEnrollment.count({
          where: { companyId, status: 'FAILED' },
        }),
        this.prisma.trainingCertificate.count({ where: { companyId } }),
        this.prisma.trainingBudget.findMany({
          where: { companyId },
          select: { allocatedAmount: true, spentAmount: true, year: true },
        }),
        this.prisma.mandatoryTrainingAssignment.count({
          where: { companyId },
        }),
      ]);
    const allocated = budgets.reduce(
      (s, b) => s + Number(b.allocatedAmount ?? 0),
      0,
    );
    const spent = budgets.reduce((s, b) => s + Number(b.spentAmount ?? 0), 0);
    return {
      asOf: new Date().toISOString(),
      enrollments,
      completed,
      failed,
      completionRate: safeRate(completed, enrollments),
      failureRate: safeRate(failed, enrollments),
      certificates: certs,
      mandatoryAssignments: mandatory,
      budget: {
        allocated,
        spent,
        utilization: safeRate(spent, allocated),
      },
      dataQuality: 'LIVE_OPERATIONAL',
    };
  }

  async engagementAnalytics(user: AuthUser) {
    if (
      !this.can(user, 'engagement.read') &&
      !this.can(user, 'communications.read')
    ) {
      throw new ForbiddenException('Missing permission: engagement.read');
    }
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const surveys = await this.prisma.engagementSurvey.findMany({
      where: { companyId },
      select: {
        id: true,
        code: true,
        titleEn: true,
        privacyMode: true,
        minResponses: true,
        isPulse: true,
        status: true,
        _count: { select: { invitations: true, responses: true } },
      },
    });
    const surveySummaries = surveys.map((s) => {
      const n = s._count.responses;
      const thresholdMet = n >= s.minResponses;
      return {
        code: s.code,
        titleEn: s.titleEn,
        privacyMode: s.privacyMode,
        status: s.status,
        isPulse: s.isPulse,
        invitations: s._count.invitations,
        responses: n,
        responseRate: safeRate(n, s._count.invitations),
        thresholdMet,
        analyticsAvailable: thresholdMet,
        // Never attach answers
      };
    });
    const [recognitions, redemptions, plans, pointsIssued] = await Promise.all([
      this.prisma.recognitionEvent.count({
        where: { companyId, status: { in: ['PUBLISHED', 'APPROVED'] } },
      }),
      this.prisma.rewardRedemption.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.engagementActionPlan.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.pointsLedgerEntry.aggregate({
        where: { companyId, delta: { gt: 0 } },
        _sum: { delta: true },
      }),
    ]);
    return {
      asOf: new Date().toISOString(),
      surveys: surveySummaries,
      recognitions,
      redemptions,
      actionPlans: plans,
      pointsIssued: pointsIssued._sum.delta ?? 0,
      privacy: 'ANONYMOUS_THRESHOLDS_ENFORCED',
      dataQuality: 'LIVE_OPERATIONAL',
    };
  }

  async recruitmentAnalytics(user: AuthUser) {
    if (!this.can(user, 'recruitment.read')) {
      throw new ForbiddenException('Missing permission: recruitment.read');
    }
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const [apps, offers, jobs, onboardings, confirmations] = await Promise.all([
      this.prisma.application.groupBy({
        by: ['status'],
        where: { job: { companyId } },
        _count: { _all: true },
      }),
      this.prisma.recruitmentOffer.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.jobOpening.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.onboardingTask.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      }),
      this.prisma.confirmationRecord.count({
        where: { companyId },
      }),
    ]);

    const hired =
      apps.find((a) => a.status === 'HIRED')?._count._all ?? 0;
    const applied = apps.reduce((s, a) => s + a._count._all, 0);
    const accepted =
      offers.find((o) => o.status === 'ACCEPTED')?._count._all ?? 0;
    const offered = offers.reduce((s, o) => s + o._count._all, 0);

    return {
      asOf: new Date().toISOString(),
      funnel: apps,
      offers,
      jobs,
      onboardingTasks: onboardings,
      probationConfirmations: confirmations,
      conversion: {
        applicationToHire: safeRate(hired, applied),
        offerAcceptance: safeRate(accepted, offered),
      },
      note: 'Actual ATS records only — no fabricated funnel stages.',
      dataQuality: 'LIVE_OPERATIONAL',
    };
  }

  async forecasting(user: AuthUser) {
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const months = monthKeys(12);
    const employees = await this.prisma.employee.findMany({
      where: { companyId, deletedAt: null },
      select: { createdAt: true, hireDate: true },
    });
    const headcountSeries = months.map((m) => {
      const n = employees.filter((e) => {
        const start = e.hireDate ?? e.createdAt;
        return start < m.end;
      }).length;
      return n;
    });

    let costSeries: number[] = [];
    if (this.can(user, 'payroll.read')) {
      const items = await this.prisma.payrollRunItem.findMany({
        where: {
          run: {
            companyId,
            status: { in: ['LOCKED', 'EXPORTED', 'CLOSED'] },
            createdAt: { gte: months[0].start },
          },
        },
        select: {
          grossPay: true,
          run: { select: { createdAt: true } },
        },
      });
      costSeries = months.map((m) =>
        items
          .filter((i) => inMonth(i.run.createdAt, m.start, m.end))
          .reduce((s, i) => s + Number(i.grossPay ?? 0), 0),
      );
    }

    const exits = await this.prisma.employeeLifecycleEvent.findMany({
      where: {
        companyId,
        eventType: { in: ['TERMINATION', 'EXIT', 'RESIGNATION', 'EOS'] },
        occurredAt: { gte: months[0].start },
      },
      select: { occurredAt: true },
    });
    const exitSeries = months.map(
      (m) => exits.filter((e) => inMonth(e.occurredAt, m.start, m.end)).length,
    );

    return {
      asOf: new Date().toISOString(),
      historyMonths: months.map((m) => m.key),
      headcount: {
        actual: headcountSeries,
        forecast: linearForecast(headcountSeries, 3),
      },
      attrition: {
        actualExits: exitSeries,
        forecast: linearForecast(exitSeries, 3),
      },
      workforceCost: this.can(user, 'payroll.read')
        ? {
            actual: costSeries,
            forecast: linearForecast(costSeries, 3),
            privacy: 'AGGREGATE_ONLY',
          }
        : { withheld: true, reason: 'payroll.read required' },
      disclaimer:
        'Forecasts are labeled projections from historical series, not verified future facts.',
      dataQuality: 'FORECAST_FROM_LIVE_HISTORY',
    };
  }

  async listInsights(user: AuthUser) {
    this.assertAnalytics(user);
    return this.prisma.analyticsInsight.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async generateInsights(user: AuthUser) {
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const exec = await this.executive(user);
    const created = [];

    const att = exec.kpis.attendanceRate;
    if (att != null && att < 85) {
      created.push(
        await this.prisma.analyticsInsight.create({
          data: {
            companyId,
            category: 'ATTENDANCE',
            title: 'Attendance rate below 85%',
            body: `Period attendance rate is ${att}% (present vs recorded days). Review absenteeism drivers with workforce data.`,
            severity: 'WARN',
            isAiGenerated: false,
            sources: {
              metric: 'attendanceRate',
              period: exec.period,
              value: att,
            },
            periodStart: exec.period.from,
            periodEnd: exec.period.to,
          },
        }),
      );
    }

    if (exec.kpis.attritionRate != null && exec.kpis.attritionRate > 10) {
      created.push(
        await this.prisma.analyticsInsight.create({
          data: {
            companyId,
            category: 'ATTRITION',
            title: 'Elevated attrition',
            body: `Attrition rate ${exec.kpis.attritionRate}% over the selected period (${exec.kpis.exits} exits). Correlation only — not causation.`,
            severity: 'WARN',
            isAiGenerated: false,
            sources: {
              metric: 'attritionRate',
              exits: exec.kpis.exits,
              period: exec.period,
            },
            periodStart: exec.period.from,
            periodEnd: exec.period.to,
          },
        }),
      );
    }

    if (this.can(user, 'training.read') && exec.learning) {
      const lr = (exec.learning as { completionRate: number | null })
        .completionRate;
      if (lr != null && lr < 50) {
        created.push(
          await this.prisma.analyticsInsight.create({
            data: {
              companyId,
              category: 'LEARNING',
              title: 'Learning completion under 50%',
              body: `Learning completion rate is ${lr}%. Consider mandatory training compliance review.`,
              severity: 'INFO',
              isAiGenerated: false,
              sources: { metric: 'learning.completionRate', value: lr },
            },
          }),
        );
      }
    }

    if (!created.length) {
      created.push(
        await this.prisma.analyticsInsight.create({
          data: {
            companyId,
            category: 'GENERAL',
            title: 'No material anomalies detected',
            body: 'Rule-based scan found no threshold breaches for attendance (<85%) or attrition (>10%) in the current period.',
            severity: 'INFO',
            isAiGenerated: false,
            sources: { period: exec.period, kpis: exec.kpis },
            periodStart: exec.period.from,
            periodEnd: exec.period.to,
          },
        }),
      );
    }

    return { created: created.length, insights: created };
  }

  async ackInsight(user: AuthUser, id: string, status: string) {
    this.assertAnalytics(user);
    if (!['ACKNOWLEDGED', 'DISMISSED', 'OPEN'].includes(status)) {
      throw new BadRequestException('Invalid status');
    }
    return this.prisma.analyticsInsight.updateMany({
      where: { id, companyId: this.companyId(user) },
      data: {
        status,
        acknowledgedAt: status === 'OPEN' ? null : new Date(),
        acknowledgedByUserId: status === 'OPEN' ? null : user.userId,
      },
    });
  }

  listTemplates(user: AuthUser) {
    this.assertAnalytics(user);
    return Object.entries(DATASET_FIELDS).map(([dataset, fields]) => ({
      dataset,
      fields: fields.map((f) => ({
        ...f,
        accessible: !f.requires || this.can(user, f.requires),
      })),
    }));
  }

  listSavedReports(user: AuthUser) {
    this.assertAnalytics(user);
    return this.prisma.analyticsSavedReport.findMany({
      where: { companyId: this.companyId(user) },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async saveReport(user: AuthUser, body: Record<string, unknown>) {
    this.assertAnalytics(user);
    if (
      !user.permissions.includes('analytics.write') &&
      !user.permissions.includes('reports.read') &&
      !user.permissions.includes('dashboard.read')
    ) {
      // allow save with analytics/dashboard read for HR
    }
    const companyId = this.companyId(user);
    const dataset = String(body.dataset ?? 'EXECUTIVE').toUpperCase();
    const metrics = Array.isArray(body.metrics)
      ? (body.metrics as string[])
      : [];
    const { allowed, denied } = filterAllowedFields(
      dataset,
      metrics,
      user.permissions,
    );
    if (!allowed.length) {
      throw new ForbiddenException(
        `No permitted metrics. Denied: ${denied.join(',') || 'none'}`,
      );
    }
    const code = String(body.code ?? `RPT-${Date.now()}`).toUpperCase();
    return this.prisma.analyticsSavedReport.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        dataset,
        metrics: allowed,
        dimensions: (body.dimensions as object) ?? undefined,
        filters: (body.filters as object) ?? undefined,
        chartType: String(body.chartType ?? 'TABLE'),
        createdByUserId: user.userId,
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        dataset,
        metrics: allowed,
        dimensions: (body.dimensions as object) ?? undefined,
        filters: (body.filters as object) ?? undefined,
        chartType: String(body.chartType ?? 'TABLE'),
      },
    });
  }

  async runReport(user: AuthUser, body: Record<string, unknown>) {
    this.assertAnalytics(user);
    const dataset = String(body.dataset ?? 'EXECUTIVE').toUpperCase();
    const metrics = Array.isArray(body.metrics)
      ? (body.metrics as string[])
      : (DATASET_FIELDS[dataset] ?? []).map((f) => f.key);
    const { allowed, denied } = filterAllowedFields(
      dataset,
      metrics,
      user.permissions,
    );
    const periodQuery = {
      from: body.from ? String(body.from) : undefined,
      to: body.to ? String(body.to) : undefined,
    };

    let source: Record<string, unknown> = {};
    switch (dataset) {
      case 'WORKFORCE':
        source = (await this.workforce(user, periodQuery)) as unknown as Record<
          string,
          unknown
        >;
        break;
      case 'PAYROLL':
        source = (await this.payrollAnalytics(
          user,
          periodQuery,
        )) as unknown as Record<string, unknown>;
        break;
      case 'PERFORMANCE':
        source = (await this.performanceAnalytics(user)) as unknown as Record<
          string,
          unknown
        >;
        break;
      case 'LEARNING':
        source = (await this.learningAnalytics(user)) as unknown as Record<
          string,
          unknown
        >;
        break;
      case 'ENGAGEMENT':
        source = (await this.engagementAnalytics(user)) as unknown as Record<
          string,
          unknown
        >;
        break;
      case 'RECRUITMENT':
        source = (await this.recruitmentAnalytics(user)) as unknown as Record<
          string,
          unknown
        >;
        break;
      default:
        source = (await this.executive(user, periodQuery)) as unknown as Record<
          string,
          unknown
        >;
    }

    const kpis = (source.kpis ?? {}) as Record<string, unknown>;
    const totals = (source.totals ?? {}) as Record<string, unknown>;
    const summary = (source.summary ?? {}) as Record<string, unknown>;

    const aliasMap: Record<string, unknown> = {
      headcount: kpis.totalEmployees,
      activeEmployees: kpis.activeEmployees,
      hires: kpis.newHires,
      exits: kpis.exits,
      attritionRate: kpis.attritionRate,
      attendanceRate:
        kpis.attendanceRate ?? summary.attendanceRate ?? undefined,
      absenteeismRate: kpis.absenteeismRate,
      absenceRate: summary.absenceRate ?? kpis.absenteeismRate,
      leaveApprovedInPeriod: kpis.leaveApprovedInPeriod,
      presentDays: summary.presentDays ?? kpis.attendancePresentDays,
      absentDays: summary.absentDays ?? kpis.attendanceAbsentDays,
      leaveDays: summary.leaveDays ?? kpis.attendanceLeaveDays,
      lateDays: summary.lateDays ?? kpis.attendanceLateDays,
      remoteDays: summary.remoteDays ?? kpis.attendanceRemoteDays,
      loggedDays: summary.loggedDays ?? kpis.attendanceLoggedDays,
      overtimeHours: Array.isArray(source.overtimeTrend)
        ? (source.overtimeTrend as Array<{ hours: number }>).reduce(
            (s, r) => s + Number(r.hours ?? 0),
            0,
          )
        : undefined,
      gross: totals.gross,
      net: totals.net,
      gosi: totals.gosiEmployee ?? totals.gosi,
      completionRate: source.completionRate,
      certificates: source.certificates,
      surveyResponses: source.surveys
        ? (source.surveys as Array<{ responses: number }>).reduce(
            (s, x) => s + x.responses,
            0,
          )
        : (source.engagement as { surveyResponses?: number } | undefined)
            ?.surveyResponses,
      recognitions:
        source.recognitions ??
        (source.engagement as { recognitions?: number } | undefined)
          ?.recognitions,
      applicants: Array.isArray(source.funnel)
        ? (source.funnel as Array<{ _count: { _all: number } }>).reduce(
            (s, x) => s + x._count._all,
            0,
          )
        : undefined,
      reviewsFinalized: Array.isArray(
        (source.performance as { reviews?: unknown } | undefined)?.reviews,
      )
        ? (
            (source.performance as { reviews: Array<{ status: string; _count: { _all: number } }> })
              .reviews
          )
            .filter((r) =>
              ['FINALIZED', 'COMPLETED', 'CLOSED'].includes(r.status),
            )
            .reduce((s, r) => s + r._count._all, 0)
        : source.reviewsFinalized,
      goalCompletion:
        (source.performance as { avgGoalProgress?: number } | undefined)
          ?.avgGoalProgress ?? source.goalCompletion,
    };

    const rows: Record<string, unknown> = { dataset, asOf: source.asOf };
    for (const key of allowed) {
      if (key in source) rows[key] = source[key];
      else if (key in kpis) rows[key] = kpis[key];
      else if (key in totals) rows[key] = totals[key];
      else if (key in summary) rows[key] = summary[key];
      else if (key in aliasMap) rows[key] = aliasMap[key];
    }

    const chartType = String(body.chartType ?? 'KPI').toUpperCase();
    const series = this.buildReportSeries(dataset, source, allowed);
    const table = this.buildReportTable(dataset, source, allowed);
    const kpiValues = Object.fromEntries(
      allowed.map((k) => [k, rows[k] ?? null]),
    );
    const empty =
      (summary.empty === true) ||
      (allowed.every((k) => kpiValues[k] == null) &&
        series.categories.length === 0 &&
        table.length === 0);

    return {
      dataset,
      metrics: allowed,
      deniedMetrics: denied,
      chartType,
      row: rows,
      kpis: kpiValues,
      series,
      table,
      empty,
      emptyMessage: empty
        ? String(
            summary.emptyMessage ??
              'No analytics data available for this period.',
          )
        : null,
      sourcePeriod: source.period ?? null,
      dataQuality: source.dataQuality ?? 'LIVE_OPERATIONAL',
      note: source.note ?? null,
    };
  }

  private buildReportSeries(
    dataset: string,
    source: Record<string, unknown>,
    metrics: string[],
  ): {
    categories: string[];
    series: Array<{ name: string; data: Array<number | null> }>;
  } {
    if (dataset === 'WORKFORCE' && Array.isArray(source.attendanceTrend)) {
      const trend = source.attendanceTrend as Array<{
        month: string;
        present: number;
        absent: number;
        leave?: number;
        late?: number;
        total: number;
        rate: number | null;
      }>;
      const categories = trend.map((t) => t.month);
      const series: Array<{ name: string; data: Array<number | null> }> = [];
      if (metrics.includes('presentDays') || metrics.length === 0) {
        series.push({ name: 'Present', data: trend.map((t) => t.present) });
      }
      if (metrics.includes('absentDays') || metrics.includes('absenceRate')) {
        series.push({ name: 'Absent', data: trend.map((t) => t.absent) });
      }
      if (metrics.includes('leaveDays')) {
        series.push({
          name: 'Leave',
          data: trend.map((t) => t.leave ?? 0),
        });
      }
      if (metrics.includes('lateDays')) {
        series.push({ name: 'Late', data: trend.map((t) => t.late ?? 0) });
      }
      if (metrics.includes('attendanceRate')) {
        series.push({ name: 'Attendance %', data: trend.map((t) => t.rate) });
      }
      if (metrics.includes('loggedDays')) {
        series.push({ name: 'Logged', data: trend.map((t) => t.total) });
      }
      if (!series.length) {
        series.push({ name: 'Present', data: trend.map((t) => t.present) });
        series.push({ name: 'Absent', data: trend.map((t) => t.absent) });
      }
      return { categories, series };
    }

    if (dataset === 'PAYROLL' && Array.isArray(source.trend)) {
      const trend = source.trend as Array<{
        month?: string;
        period?: string;
        gross?: number;
        net?: number;
      }>;
      return {
        categories: trend.map((t) => String(t.month ?? t.period ?? '')),
        series: [
          ...(metrics.includes('gross') || metrics.length === 0
            ? [
                {
                  name: 'Gross',
                  data: trend.map((t) => Number(t.gross ?? 0)),
                },
              ]
            : []),
          ...(metrics.includes('net')
            ? [{ name: 'Net', data: trend.map((t) => Number(t.net ?? 0)) }]
            : []),
        ],
      };
    }

    if (
      dataset === 'EXECUTIVE' &&
      Array.isArray(source.departmentHeadcount)
    ) {
      const rows = source.departmentHeadcount as Array<{
        nameEn: string;
        count: number;
      }>;
      return {
        categories: rows.map((r) => r.nameEn),
        series: [{ name: 'Headcount', data: rows.map((r) => r.count) }],
      };
    }

    return { categories: [], series: [] };
  }

  private buildReportTable(
    dataset: string,
    source: Record<string, unknown>,
    metrics: string[],
  ): Array<Record<string, unknown>> {
    if (dataset === 'WORKFORCE' && Array.isArray(source.attendanceTrend)) {
      return (source.attendanceTrend as Array<Record<string, unknown>>).map(
        (r) => ({
          month: r.month,
          present: r.present,
          absent: r.absent,
          leave: r.leave,
          late: r.late,
          total: r.total,
          rate: r.rate,
          absenceRate: r.absenceRate,
        }),
      );
    }
    if (dataset === 'PAYROLL' && Array.isArray(source.trend)) {
      return source.trend as Array<Record<string, unknown>>;
    }
    if (
      dataset === 'EXECUTIVE' &&
      Array.isArray(source.departmentHeadcount)
    ) {
      return source.departmentHeadcount as Array<Record<string, unknown>>;
    }
    if (dataset === 'RECRUITMENT' && Array.isArray(source.funnel)) {
      return (source.funnel as Array<{ status: string; _count: { _all: number } }>).map(
        (f) => ({ status: f.status, count: f._count._all }),
      );
    }
    const row: Record<string, unknown> = {};
    for (const m of metrics) row[m] = null;
    return Object.keys(row).length ? [row] : [];
  }

  async deleteSavedReport(user: AuthUser, id: string) {
    this.assertAnalytics(user);
    const companyId = this.companyId(user);
    const existing = await this.prisma.analyticsSavedReport.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new BadRequestException('Report not found');
    await this.prisma.analyticsSavedReport.delete({ where: { id } });
    return { ok: true, id };
  }

  async exportReportCsv(user: AuthUser, body: Record<string, unknown>) {
    this.assertAnalytics(user);
    const result = await this.runReport(user, body);
    const table = result.table ?? [];
    const keys =
      table.length > 0
        ? Object.keys(table[0])
        : (result.metrics as string[]);
    const escape = (v: unknown) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      keys.join(','),
      ...table.map((row) => keys.map((k) => escape(row[k])).join(',')),
    ];
    if (!table.length && result.kpis) {
      lines.length = 0;
      lines.push('metric,value');
      for (const [k, v] of Object.entries(result.kpis)) {
        lines.push(`${escape(k)},${escape(v)}`);
      }
    }
    await this.prisma.auditEvent
      .create({
        data: {
          companyId: this.companyId(user),
          userId: user.userId,
          action: 'EXPORT',
          entityType: 'AnalyticsReport',
          entityId: String(body.code ?? body.dataset ?? 'run'),
          summary: `Exported analytics ${result.dataset} report as CSV`,
          metadata: {
            dataset: result.dataset,
            metrics: result.metrics,
            format: 'CSV',
            rowCount: table.length || Object.keys(result.kpis ?? {}).length,
          },
        },
      })
      .catch(() => undefined);
    return {
      filename: `analytics-${String(result.dataset).toLowerCase()}-${Date.now()}.csv`,
      mimeType: 'text/csv; charset=utf-8',
      content: lines.join('\n'),
      dataQuality: result.dataQuality,
    };
  }

  async askAi(user: AuthUser, message: string) {
    this.assertAnalytics(user);
    if (!this.can(user, 'ai.use') && !this.can(user, 'dashboard.read')) {
      throw new ForbiddenException('Missing permission: ai.use');
    }
    const companyId = this.companyId(user);
    const facts: string[] = [];
    const exec = await this.executive(user);
    facts.push(
      `Period ${exec.period.from.toISOString().slice(0, 10)} → ${exec.period.to.toISOString().slice(0, 10)}: headcount ${exec.kpis.totalEmployees}, active ${exec.kpis.activeEmployees}, hires ${exec.kpis.newHires}, exits ${exec.kpis.exits}, attrition ${exec.kpis.attritionRate ?? 'n/a'}%, attendance ${exec.kpis.attendanceRate ?? 'n/a'}%.`,
    );
    if (exec.payrollCost) {
      facts.push(
        `Payroll aggregate gross ${(exec.payrollCost as { gross: number }).gross}, net ${(exec.payrollCost as { net: number }).net} (no individual salaries).`,
      );
    }
    if (exec.learning) {
      facts.push(
        `Learning completion ${(exec.learning as { completionRate: number | null }).completionRate ?? 'n/a'}%.`,
      );
    }
    if (exec.engagement) {
      facts.push(
        `Engagement: ${(exec.engagement as { surveyResponses: number }).surveyResponses} survey responses (aggregates only), ${(exec.engagement as { recognitions: number }).recognitions} recognitions.`,
      );
    }

    const provider = process.env.OPENAI_API_KEY ? 'openai' : 'local-rules';
    let reply: string;
    let aiGenerated = false;

    if (provider === 'openai') {
      try {
        const base = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1';
        const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            messages: [
              {
                role: 'system',
                content: `You are an HR analytics assistant. Use ONLY the verified company facts below. Never invent metrics. Never recommend firing, hiring, or salary changes as autonomous decisions. Distinguish AI explanation from facts. Cite the period when mentioning numbers.\n\nVERIFIED FACTS:\n${facts.join('\n')}`,
              },
              { role: 'user', content: message },
            ],
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          reply =
            json.choices?.[0]?.message?.content?.trim() ||
            `Based on verified facts:\n${facts.join('\n')}`;
          aiGenerated = true;
        } else {
          reply = `AI provider unavailable (HTTP ${res.status}). Verified facts:\n${facts.join('\n')}`;
        }
      } catch (err) {
        reply = `AI provider unreachable. Verified facts:\n${facts.join('\n')}\n(${err instanceof Error ? err.message : 'error'})`;
      }
    } else {
      reply = `AI-generated explanation unavailable (OPENAI_API_KEY not configured). Verified operational facts:\n\n${facts.join('\n\n')}`;
    }

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: 'AI_TOOL',
        entityType: 'AnalyticsAsk',
        summary: 'Analytics AI ask',
        metadata: { provider, aiGenerated },
      },
    });

    return {
      reply,
      aiGenerated,
      provider,
      sources: facts.map((f, i) => ({ id: `fact-${i}`, title: f.slice(0, 80) })),
      limitations:
        'Explanations may summarize aggregates only. Not an employment decision.',
    };
  }
}
