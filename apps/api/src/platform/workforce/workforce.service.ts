import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EmploymentStatus, Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';

const ACTIVE_WORKFORCE: EmploymentStatus[] = [
  EmploymentStatus.ACTIVE,
  EmploymentStatus.PROBATION,
  EmploymentStatus.ON_LEAVE,
];

function parseHm(hm: string) {
  const [h, m] = hm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function riyadhDateOnly(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')!.value;
  const mo = parts.find((p) => p.type === 'month')!.value;
  const da = parts.find((p) => p.type === 'day')!.value;
  return new Date(`${y}-${mo}-${da}T00:00:00.000Z`);
}

function minutesBetween(a: Date, b: Date) {
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
}

@Injectable()
export class WorkforceService {
  constructor(private readonly prisma: PrismaService) {}

  private companyId(user: AuthUser) {
    return requireCompanyId(user);
  }

  private assertAttendRead(user: AuthUser) {
    if (
      !user.permissions.includes('attendance.read') &&
      !user.permissions.includes('self_service.read')
    ) {
      assertPermission(user, 'attendance.read');
    }
  }

  private assertAttendWrite(user: AuthUser) {
    assertPermission(user, 'attendance.write');
  }

  // ——— Dashboard ———
  async dashboard(
    user: AuthUser,
    query?: {
      departmentId?: string;
      branchId?: string;
      managerId?: string;
      date?: string;
    },
  ) {
    this.assertAttendRead(user);
    const companyId = this.companyId(user);
    const day = query?.date ? new Date(query.date) : riyadhDateOnly();
    const empWhere: Prisma.EmployeeWhereInput = {
      companyId,
      deletedAt: null,
      status: { in: ACTIVE_WORKFORCE },
      ...(query?.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query?.branchId ? { branchId: query.branchId } : {}),
      ...(query?.managerId ? { managerId: query.managerId } : {}),
    };

    const employees = await this.prisma.employee.findMany({
      where: empWhere,
      select: { id: true, status: true },
    });
    const empIds = employees.map((e) => e.id);

    const [records, leaveToday, pendingCorrections, pendingOt, missingPunches, shiftToday, exceptions] =
      await Promise.all([
        this.prisma.attendanceRecord.findMany({
          where: { companyId, workDate: day, employeeId: { in: empIds } },
        }),
        this.prisma.leaveRequest.findMany({
          where: {
            companyId,
            status: 'APPROVED',
            startDate: { lte: day },
            endDate: { gte: day },
            employeeId: { in: empIds },
          },
        }),
        this.prisma.serviceRequest.count({
          where: {
            companyId,
            serviceCode: 'ATTENDANCE_CORRECTION',
            status: { in: ['SUBMITTED', 'AWAITING_APPROVAL', 'UNDER_VALIDATION'] },
          },
        }),
        this.prisma.overtimeRequest.count({
          where: { companyId, status: 'PENDING', employeeId: { in: empIds } },
        }),
        this.prisma.attendanceException.count({
          where: {
            companyId,
            workDate: day,
            status: 'OPEN',
            exceptionType: { in: ['MISSING_PUNCH', 'ABSENT'] },
            employeeId: { in: empIds },
          },
        }),
        this.prisma.shiftAssignment.count({
          where: {
            companyId,
            employeeId: { in: empIds },
            OR: [
              { workDate: day },
              {
                workDate: null,
                effectiveFrom: { lte: day },
                OR: [{ effectiveTo: null }, { effectiveTo: { gte: day } }],
              },
            ],
          },
        }),
        this.prisma.attendanceException.findMany({
          where: { companyId, workDate: day, status: 'OPEN', employeeId: { in: empIds } },
          take: 50,
          include: {
            employee: {
              select: { employeeNumber: true, firstNameEn: true, lastNameEn: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

    const onLeaveIds = new Set(leaveToday.map((l) => l.employeeId));
    const present = records.filter((r) =>
      ['PRESENT', 'REMOTE', 'LATE'].includes(r.status),
    ).length;
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const late = records.filter((r) => r.lateMinutes > 0 || r.status === 'LATE').length;
    const early = records.filter((r) => r.earlyLeaveMinutes > 0).length;
    const remote = records.filter((r) => r.isRemote || r.status === 'REMOTE').length;
    const otHours = await this.prisma.overtimeRequest.aggregate({
      where: {
        companyId,
        status: 'APPROVED',
        workDate: day,
        employeeId: { in: empIds },
      },
      _sum: { hours: true },
    });

    return {
      date: day.toISOString().slice(0, 10),
      totals: {
        activeWorkforce: employees.filter((e) => e.status !== 'ON_LEAVE').length,
        presentToday: present,
        absentToday: absent + Math.max(0, empIds.length - records.length - onLeaveIds.size),
        lateArrivals: late,
        earlyDepartures: early,
        onLeave: onLeaveIds.size,
        remoteToday: remote,
        onShifts: shiftToday,
        overtimeHours: otHours._sum.hours ?? 0,
        attendanceExceptions: exceptions.length,
        pendingCorrections,
        pendingOvertimeApprovals: pendingOt,
        missingAttendance: missingPunches,
      },
      exceptions,
    };
  }

  // ——— Policies ———
  async listAttendancePolicies(user: AuthUser) {
    this.assertAttendRead(user);
    const companyId = this.companyId(user);
    await this.ensureDefaultAttendancePolicy(companyId);
    return this.prisma.attendancePolicy.findMany({
      where: { companyId },
      orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }],
    });
  }

  async upsertAttendancePolicy(user: AuthUser, body: Record<string, unknown>) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code ?? 'DEFAULT');
    if (body.id) {
      return this.prisma.attendancePolicy.update({
        where: { id: String(body.id) },
        data: {
          nameEn: String(body.nameEn ?? 'Default'),
          nameAr: (body.nameAr as string) || null,
          countryCode: String(body.countryCode ?? 'SA'),
          timezone: String(body.timezone ?? 'Asia/Riyadh'),
          weekendDays: Array.isArray(body.weekendDays)
            ? (body.weekendDays as number[])
            : [5, 6],
          workStart: String(body.workStart ?? '09:00'),
          workEnd: String(body.workEnd ?? '18:00'),
          breakMinutes: Number(body.breakMinutes ?? 60),
          graceInMinutes: Number(body.graceInMinutes ?? 15),
          graceOutMinutes: Number(body.graceOutMinutes ?? 15),
          roundToMinutes: Number(body.roundToMinutes ?? 0),
          weeklyHours: Number(body.weeklyHours ?? 48),
          flexible: Boolean(body.flexible),
          remoteAllowed: Boolean(body.remoteAllowed),
          ramadanWorkStart: (body.ramadanWorkStart as string) || null,
          ramadanWorkEnd: (body.ramadanWorkEnd as string) || null,
          isActive: body.isActive !== false,
        },
      });
    }
    const last = await this.prisma.attendancePolicy.findFirst({
      where: { companyId, code },
      orderBy: { version: 'desc' },
    });
    if (last?.isActive) {
      await this.prisma.attendancePolicy.update({
        where: { id: last.id },
        data: { isActive: false, effectiveTo: new Date() },
      });
    }
    return this.prisma.attendancePolicy.create({
      data: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? 'Default attendance policy'),
        nameAr: (body.nameAr as string) || null,
        countryCode: String(body.countryCode ?? 'SA'),
        timezone: String(body.timezone ?? 'Asia/Riyadh'),
        weekendDays: Array.isArray(body.weekendDays) ? (body.weekendDays as number[]) : [5, 6],
        workStart: String(body.workStart ?? '09:00'),
        workEnd: String(body.workEnd ?? '18:00'),
        breakMinutes: Number(body.breakMinutes ?? 60),
        graceInMinutes: Number(body.graceInMinutes ?? 15),
        graceOutMinutes: Number(body.graceOutMinutes ?? 15),
        roundToMinutes: Number(body.roundToMinutes ?? 0),
        weeklyHours: Number(body.weeklyHours ?? 48),
        flexible: Boolean(body.flexible),
        remoteAllowed: Boolean(body.remoteAllowed),
        ramadanWorkStart: (body.ramadanWorkStart as string) || null,
        ramadanWorkEnd: (body.ramadanWorkEnd as string) || null,
        version: (last?.version ?? 0) + 1,
        isActive: true,
      },
    });
  }

  async ensureDefaultAttendancePolicy(companyId: string) {
    const existing = await this.prisma.attendancePolicy.findFirst({
      where: { companyId, code: 'DEFAULT', isActive: true },
    });
    if (existing) return existing;
    return this.prisma.attendancePolicy.create({
      data: {
        companyId,
        code: 'DEFAULT',
        nameEn: 'Default SA attendance policy',
        nameAr: 'سياسة حضور افتراضية',
        countryCode: 'SA',
        weekendDays: [5, 6],
        workStart: '09:00',
        workEnd: '18:00',
        graceInMinutes: 15,
        weeklyHours: 48,
      },
    });
  }

  async ensureDefaultOvertimePolicy(companyId: string) {
    const existing = await this.prisma.overtimePolicy.findFirst({
      where: { companyId, code: 'DEFAULT', isActive: true },
    });
    if (existing) return existing;
    return this.prisma.overtimePolicy.create({
      data: {
        companyId,
        code: 'DEFAULT',
        nameEn: 'Default SA overtime policy',
        weekdayMultiplier: 1.5,
        weekendMultiplier: 2,
        holidayMultiplier: 2.5,
        nightMultiplier: 1.5,
        requiresPreApproval: true,
      },
    });
  }

  async listOvertimePolicies(user: AuthUser) {
    this.assertAttendRead(user);
    const companyId = this.companyId(user);
    await this.ensureDefaultOvertimePolicy(companyId);
    return this.prisma.overtimePolicy.findMany({
      where: { companyId },
      orderBy: { isActive: 'desc' },
    });
  }

  async upsertOvertimePolicy(user: AuthUser, body: Record<string, unknown>) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code ?? 'DEFAULT');
    return this.prisma.overtimePolicy.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? 'Default OT policy'),
        weekdayMultiplier: Number(body.weekdayMultiplier ?? 1.5),
        weekendMultiplier: Number(body.weekendMultiplier ?? 2),
        holidayMultiplier: Number(body.holidayMultiplier ?? 2.5),
        nightMultiplier: Number(body.nightMultiplier ?? 1.5),
        dailyCapHours: body.dailyCapHours != null ? Number(body.dailyCapHours) : null,
        monthlyCapHours: body.monthlyCapHours != null ? Number(body.monthlyCapHours) : null,
        requiresPreApproval: body.requiresPreApproval !== false,
      },
      update: {
        nameEn: String(body.nameEn ?? 'Default OT policy'),
        weekdayMultiplier: Number(body.weekdayMultiplier ?? 1.5),
        weekendMultiplier: Number(body.weekendMultiplier ?? 2),
        holidayMultiplier: Number(body.holidayMultiplier ?? 2.5),
        nightMultiplier: Number(body.nightMultiplier ?? 1.5),
        dailyCapHours: body.dailyCapHours != null ? Number(body.dailyCapHours) : null,
        monthlyCapHours: body.monthlyCapHours != null ? Number(body.monthlyCapHours) : null,
        requiresPreApproval: body.requiresPreApproval !== false,
        isActive: body.isActive !== false,
      },
    });
  }

  async activeOtMultiplier(companyId: string, workDate: Date) {
    const policy = await this.prisma.overtimePolicy.findFirst({
      where: { companyId, isActive: true },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!policy) return 1.5;
    const dow = workDate.getUTCDay(); // 0 Sun
    // SA weekend Fri=5 Sat=6 in policy.weekendDays typically
    const weekend = [5, 6].includes(dow);
    return weekend ? policy.weekendMultiplier : policy.weekdayMultiplier;
  }

  // ——— Clock / sessions ———
  async clock(
    user: AuthUser,
    body: {
      employeeId?: string;
      eventType: 'IN' | 'OUT' | 'BREAK_START' | 'BREAK_END';
      punchedAt?: string;
      source?: string;
      isRemote?: boolean;
      notes?: string;
    },
  ) {
    const companyId = this.companyId(user);
    let employeeId = body.employeeId;
    if (!employeeId) {
      const me = await this.prisma.employee.findFirst({
        where: { companyId, userId: user.userId, deletedAt: null },
      });
      if (!me) throw new BadRequestException('No employee linked to user');
      employeeId = me.id;
    } else if (
      !user.permissions.includes('attendance.write') &&
      !user.permissions.includes('attendance.approve')
    ) {
      const me = await this.prisma.employee.findFirst({
        where: { companyId, userId: user.userId, deletedAt: null },
      });
      if (!me || me.id !== employeeId) {
        throw new ForbiddenException('Can only clock for yourself');
      }
    }

    const punchedAt = body.punchedAt ? new Date(body.punchedAt) : new Date();
    const workDate = riyadhDateOnly(punchedAt);
    const policy = await this.ensureDefaultAttendancePolicy(companyId);

    let record = await this.prisma.attendanceRecord.findFirst({
      where: { employeeId, workDate },
    });
    if (!record) {
      record = await this.prisma.attendanceRecord.create({
        data: {
          companyId,
          employeeId,
          workDate,
          status: 'PRESENT',
          source: body.source ?? 'WEB',
          isRemote: Boolean(body.isRemote),
          notes: body.notes,
        },
      });
    }

    const eventType =
      body.eventType === 'IN'
        ? 'CHECK_IN'
        : body.eventType === 'OUT'
          ? 'CHECK_OUT'
          : body.eventType;

    await this.prisma.attendancePunchEvent.create({
      data: {
        id: randomUUID(),
        companyId,
        employeeId,
        attendanceRecordId: record.id,
        eventType,
        originalPunchedAt: punchedAt,
        punchedAtUtc: punchedAt,
        sourceSystem: body.source ?? 'WEB',
        createdByUserId: user.userId,
        notes: body.notes,
      },
    });

    if (body.eventType === 'IN' || body.eventType === 'BREAK_END') {
      const open = await this.prisma.attendanceSession.findFirst({
        where: { recordId: record.id, endAt: null },
      });
      if (!open) {
        const count = await this.prisma.attendanceSession.count({
          where: { recordId: record.id },
        });
        await this.prisma.attendanceSession.create({
          data: {
            companyId,
            employeeId,
            recordId: record.id,
            sessionNo: count + 1,
            startAt: punchedAt,
            kind: body.eventType === 'IN' ? 'WORK' : 'WORK',
            source: body.source ?? 'WEB',
          },
        });
      }
      const expectedStart = parseHm(
        body.isRemote && policy.flexible
          ? policy.workStart
          : policy.workStart,
      );
      const actualMin =
        punchedAt.getUTCHours() * 60 + punchedAt.getUTCMinutes();
      // Use Riyadh wall clock approximation via local components of punchedAt
      const localParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: policy.timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(punchedAt);
      const [lh, lm] = localParts.split(':').map(Number);
      const localMinutes = lh * 60 + lm;
      const late = Math.max(0, localMinutes - expectedStart - policy.graceInMinutes);
      await this.prisma.attendanceRecord.update({
        where: { id: record.id },
        data: {
          checkInAt: record.checkInAt ?? punchedAt,
          lateMinutes: late,
          status: late > 0 ? 'LATE' : body.isRemote ? 'REMOTE' : 'PRESENT',
          isRemote: Boolean(body.isRemote) || record.isRemote,
          source: body.source ?? record.source,
        },
      });
      if (late > 0) {
        await this.openException(companyId, employeeId, record.id, workDate, 'LATE', `Late by ${late} minutes`);
      }
    }

    if (body.eventType === 'OUT' || body.eventType === 'BREAK_START') {
      const open = await this.prisma.attendanceSession.findFirst({
        where: { recordId: record.id, endAt: null },
        orderBy: { sessionNo: 'desc' },
      });
      if (open) {
        await this.prisma.attendanceSession.update({
          where: { id: open.id },
          data: { endAt: punchedAt },
        });
      }
      if (body.eventType === 'OUT') {
        const expectedEnd = parseHm(policy.workEnd);
        const localParts = new Intl.DateTimeFormat('en-GB', {
          timeZone: policy.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(punchedAt);
        const [lh, lm] = localParts.split(':').map(Number);
        const localMinutes = lh * 60 + lm;
        const early = Math.max(0, expectedEnd - policy.graceOutMinutes - localMinutes);
        const worked = record.checkInAt
          ? minutesBetween(record.checkInAt, punchedAt) - policy.breakMinutes
          : 0;
        await this.prisma.attendanceRecord.update({
          where: { id: record.id },
          data: {
            checkOutAt: punchedAt,
            earlyLeaveMinutes: early,
            workedMinutes: Math.max(0, worked),
            breakMinutes: policy.breakMinutes,
          },
        });
        if (early > 0) {
          await this.openException(
            companyId,
            employeeId,
            record.id,
            workDate,
            'EARLY_LEAVE',
            `Early departure by ${early} minutes`,
          );
        }
      }
    }

    return this.prisma.attendanceRecord.findFirst({
      where: { id: record.id },
      include: { sessions: true, AttendancePunchEvent: true },
    });
  }

  private async openException(
    companyId: string,
    employeeId: string,
    recordId: string,
    workDate: Date,
    exceptionType: string,
    message: string,
  ) {
    const existing = await this.prisma.attendanceException.findFirst({
      where: { companyId, employeeId, workDate, exceptionType, status: 'OPEN' },
    });
    if (existing) return existing;
    return this.prisma.attendanceException.create({
      data: {
        companyId,
        employeeId,
        recordId,
        workDate,
        exceptionType,
        severity: exceptionType === 'ABSENT' ? 'HIGH' : 'MEDIUM',
        message,
        status: 'OPEN',
      },
    });
  }

  async runDailyCalculations(user: AuthUser, date?: string) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const day = date ? new Date(date) : riyadhDateOnly();
    await this.ensureDefaultAttendancePolicy(companyId);
    const policy = await this.prisma.attendancePolicy.findFirst({
      where: { companyId, isActive: true },
    });
    const weekend = policy?.weekendDays ?? [5, 6];
    if (weekend.includes(day.getUTCDay())) {
      return { skipped: true, reason: 'weekend', date: day };
    }

    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: {
          in: [EmploymentStatus.ACTIVE, EmploymentStatus.PROBATION],
        },
      },
      select: { id: true },
    });
    const onLeave = await this.prisma.leaveRequest.findMany({
      where: {
        companyId,
        status: 'APPROVED',
        startDate: { lte: day },
        endDate: { gte: day },
      },
      select: { employeeId: true },
    });
    const leaveSet = new Set(onLeave.map((l) => l.employeeId));
    let created = 0;
    for (const emp of employees) {
      if (leaveSet.has(emp.id)) continue;
      const record = await this.prisma.attendanceRecord.findFirst({
        where: { employeeId: emp.id, workDate: day },
      });
      if (!record) {
        await this.prisma.attendanceRecord.create({
          data: {
            companyId,
            employeeId: emp.id,
            workDate: day,
            status: 'ABSENT',
            source: 'SYSTEM',
          },
        });
        await this.openException(
          companyId,
          emp.id,
          (
            await this.prisma.attendanceRecord.findFirst({
              where: { employeeId: emp.id, workDate: day },
            })
          )!.id,
          day,
          'ABSENT',
          'No attendance recorded',
        );
        created += 1;
      } else if (record.checkInAt && !record.checkOutAt) {
        await this.openException(
          companyId,
          emp.id,
          record.id,
          day,
          'MISSING_PUNCH',
          'Missing check-out punch',
        );
      }
    }
    return { date: day, absentCreated: created };
  }

  listExceptions(user: AuthUser, status = 'OPEN') {
    this.assertAttendRead(user);
    return this.prisma.attendanceException.findMany({
      where: {
        companyId: this.companyId(user),
        ...(status ? { status } : {}),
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
      orderBy: { workDate: 'desc' },
      take: 200,
    });
  }

  async resolveException(user: AuthUser, id: string, note?: string) {
    this.assertAttendWrite(user);
    const row = await this.prisma.attendanceException.findFirst({
      where: { id, companyId: this.companyId(user) },
    });
    if (!row) throw new NotFoundException('Exception not found');
    return this.prisma.attendanceException.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolvedAt: new Date(),
        resolvedById: user.userId,
        message: note ? `${row.message} · ${note}` : row.message,
      },
    });
  }

  // ——— Availability ———
  async availability(user: AuthUser, date?: string) {
    this.assertAttendRead(user);
    const companyId = this.companyId(user);
    const day = date ? new Date(date) : riyadhDateOnly();
    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        status: { in: ACTIVE_WORKFORCE },
      },
      select: {
        id: true,
        employeeNumber: true,
        firstNameEn: true,
        lastNameEn: true,
        departmentId: true,
        status: true,
      },
    });
    const [records, leaves, shifts] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where: { companyId, workDate: day },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          companyId,
          status: 'APPROVED',
          startDate: { lte: day },
          endDate: { gte: day },
        },
      }),
      this.prisma.shiftAssignment.findMany({
        where: {
          companyId,
          OR: [
            { workDate: day },
            {
              workDate: null,
              effectiveFrom: { lte: day },
              OR: [{ effectiveTo: null }, { effectiveTo: { gte: day } }],
            },
          ],
        },
        include: { shift: true },
      }),
    ]);
    const recMap = new Map(records.map((r) => [r.employeeId, r]));
    const leaveSet = new Set(leaves.map((l) => l.employeeId));
    const shiftMap = new Map(shifts.map((s) => [s.employeeId, s]));

    return employees.map((e) => {
      const rec = recMap.get(e.id);
      let state = 'AVAILABLE';
      if (leaveSet.has(e.id) || e.status === 'ON_LEAVE') state = 'ON_LEAVE';
      else if (rec?.status === 'ABSENT') state = 'ABSENT';
      else if (rec?.isRemote || rec?.status === 'REMOTE') state = 'REMOTE';
      else if (rec?.checkInAt) state = 'PRESENT';
      else if (shiftMap.has(e.id)) state = 'ON_SHIFT';
      else state = 'UNSCHEDULED';
      return {
        ...e,
        state,
        attendance: rec ?? null,
        shift: shiftMap.get(e.id)?.shift ?? null,
      };
    });
  }

  // ——— Shift swaps ———
  listShiftSwaps(user: AuthUser) {
    this.assertAttendRead(user);
    return this.prisma.shiftSwapRequest.findMany({
      where: { companyId: this.companyId(user) },
      include: {
        requester: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
        counterpart: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
        fromShift: true,
        toShift: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async requestShiftSwap(user: AuthUser, body: Record<string, unknown>) {
    const companyId = this.companyId(user);
    const me = await this.prisma.employee.findFirst({
      where: { companyId, userId: user.userId, deletedAt: null },
    });
    const requesterId = (body.requesterId as string) || me?.id;
    if (!requesterId) throw new BadRequestException('requesterId required');
    if (
      me?.id !== requesterId &&
      !user.permissions.includes('attendance.write')
    ) {
      throw new ForbiddenException('Not allowed');
    }
    const workDate = new Date(String(body.workDate));
    if (Number.isNaN(workDate.getTime())) {
      throw new BadRequestException('workDate required');
    }
    return this.prisma.shiftSwapRequest.create({
      data: {
        companyId,
        requesterId,
        counterpartId: (body.counterpartId as string) || null,
        fromShiftId: String(body.fromShiftId),
        toShiftId: (body.toShiftId as string) || null,
        workDate,
        reason: (body.reason as string) || null,
        status: 'PENDING',
      },
    });
  }

  async decideShiftSwap(user: AuthUser, id: string, approve: boolean) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const swap = await this.prisma.shiftSwapRequest.findFirst({
      where: { id, companyId, status: 'PENDING' },
    });
    if (!swap) throw new NotFoundException('Swap not found');
    if (!approve) {
      return this.prisma.shiftSwapRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          decidedById: user.userId,
          decidedAt: new Date(),
        },
      });
    }

    return this.prisma.$transaction(async (tx) => {
      // Assign requester to toShift (or keep fromShift published change)
      if (swap.toShiftId) {
        const overlap = await tx.shiftAssignment.findFirst({
          where: {
            companyId,
            employeeId: swap.requesterId,
            workDate: swap.workDate,
          },
        });
        if (overlap) {
          await tx.shiftAssignment.update({
            where: { id: overlap.id },
            data: { shiftId: swap.toShiftId },
          });
        } else {
          await tx.shiftAssignment.create({
            data: {
              companyId,
              employeeId: swap.requesterId,
              shiftId: swap.toShiftId,
              workDate: swap.workDate,
              effectiveFrom: swap.workDate,
              effectiveTo: swap.workDate,
              status: 'PUBLISHED',
            },
          });
        }
      }
      return tx.shiftSwapRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          decidedById: user.userId,
          decidedAt: new Date(),
        },
      });
    });
  }

  async assignShiftBulk(
    user: AuthUser,
    body: {
      shiftId: string;
      employeeIds: string[];
      from: string;
      to: string;
      publish?: boolean;
    },
  ) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const shift = await this.prisma.shiftDefinition.findFirst({
      where: { id: body.shiftId, companyId, isActive: true },
    });
    if (!shift) throw new NotFoundException('Shift not found');
    const from = new Date(body.from);
    const to = new Date(body.to);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
      throw new BadRequestException('Invalid date range');
    }
    const created: string[] = [];
    for (const employeeId of body.employeeIds) {
      // overlap check against other shifts same day range assignment
      const overlap = await this.prisma.shiftAssignment.findFirst({
        where: {
          companyId,
          employeeId,
          effectiveFrom: { lte: to },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: from } }],
          shiftId: { not: body.shiftId },
        },
      });
      if (overlap) {
        throw new BadRequestException(
          `Overlapping shift for employee ${employeeId}`,
        );
      }
      const row = await this.prisma.shiftAssignment.create({
        data: {
          companyId,
          employeeId,
          shiftId: body.shiftId,
          effectiveFrom: from,
          effectiveTo: to,
          status: body.publish === false ? 'DRAFT' : 'PUBLISHED',
        },
      });
      created.push(row.id);
    }
    return { created: created.length, ids: created };
  }

  // ——— Overtime (policy-aware create) ———
  async createOvertime(user: AuthUser, body: Record<string, unknown>) {
    if (
      !user.permissions.includes('attendance.write') &&
      !user.permissions.includes('self_service.read')
    ) {
      assertPermission(user, 'attendance.write');
    }
    const companyId = this.companyId(user);
    let employeeId = body.employeeId as string | undefined;
    if (!employeeId) {
      const me = await this.prisma.employee.findFirst({
        where: { companyId, userId: user.userId, deletedAt: null },
      });
      employeeId = me?.id;
    }
    if (!employeeId) throw new BadRequestException('employeeId required');
    const workDate = new Date(String(body.workDate));
    const hours = Number(body.hours ?? body.plannedHours ?? 0);
    if (!(hours > 0) || Number.isNaN(workDate.getTime())) {
      throw new BadRequestException('workDate and hours required');
    }
    const policy = await this.prisma.overtimePolicy.findFirst({
      where: { companyId, isActive: true },
    });
    if (policy?.dailyCapHours && hours > policy.dailyCapHours) {
      throw new BadRequestException(
        `Exceeds daily OT cap of ${policy.dailyCapHours}h`,
      );
    }
    const multiplier = await this.activeOtMultiplier(companyId, workDate);
    return this.prisma.overtimeRequest.create({
      data: {
        companyId,
        employeeId,
        workDate,
        hours,
        plannedHours: body.plannedHours != null ? Number(body.plannedHours) : hours,
        actualHours: body.actualHours != null ? Number(body.actualHours) : null,
        otType: String(body.otType ?? 'REGULAR'),
        reason: (body.reason as string) || null,
        rateMultiplier: multiplier,
        status: 'PENDING',
      },
    });
  }

  // ——— Timesheets ———
  listTimesheets(user: AuthUser, status?: string) {
    this.assertAttendRead(user);
    return this.prisma.timesheet.findMany({
      where: {
        companyId: this.companyId(user),
        ...(status ? { status } : {}),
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
        entries: true,
      },
      orderBy: { periodStart: 'desc' },
      take: 100,
    });
  }

  async upsertTimesheet(user: AuthUser, body: Record<string, unknown>) {
    const companyId = this.companyId(user);
    let employeeId = body.employeeId as string | undefined;
    if (!employeeId) {
      const me = await this.prisma.employee.findFirst({
        where: { companyId, userId: user.userId, deletedAt: null },
      });
      employeeId = me?.id;
    }
    if (!employeeId) throw new BadRequestException('employeeId required');
    const periodStart = new Date(String(body.periodStart));
    const periodEnd = new Date(String(body.periodEnd));
    const entries = Array.isArray(body.entries)
      ? (body.entries as Array<{
          workDate: string;
          minutes: number;
          projectCode?: string;
          clientCode?: string;
          taskCode?: string;
          notes?: string;
        }>)
      : [];

    const totalMinutes = entries.reduce((s, e) => s + Number(e.minutes || 0), 0);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.timesheet.findFirst({
        where: { employeeId: employeeId!, periodStart, periodEnd },
      });
      if (existing && ['APPROVED', 'LOCKED'].includes(existing.status)) {
        throw new BadRequestException('Timesheet is locked');
      }
      const sheet = existing
        ? await tx.timesheet.update({
            where: { id: existing.id },
            data: { totalMinutes, status: 'DRAFT' },
          })
        : await tx.timesheet.create({
            data: {
              companyId,
              employeeId: employeeId!,
              periodStart,
              periodEnd,
              totalMinutes,
              status: 'DRAFT',
            },
          });
      await tx.timesheetEntry.deleteMany({ where: { timesheetId: sheet.id } });
      for (const e of entries) {
        await tx.timesheetEntry.create({
          data: {
            timesheetId: sheet.id,
            workDate: new Date(e.workDate),
            minutes: Number(e.minutes),
            projectCode: e.projectCode,
            clientCode: e.clientCode,
            taskCode: e.taskCode,
            notes: e.notes,
          },
        });
      }
      return tx.timesheet.findFirst({
        where: { id: sheet.id },
        include: { entries: true },
      });
    });
  }

  async transitionTimesheet(
    user: AuthUser,
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'lock',
    note?: string,
  ) {
    const companyId = this.companyId(user);
    const sheet = await this.prisma.timesheet.findFirst({
      where: { id, companyId },
    });
    if (!sheet) throw new NotFoundException('Timesheet not found');

    if (action === 'submit') {
      if (sheet.status !== 'DRAFT' && sheet.status !== 'REJECTED') {
        throw new BadRequestException('Cannot submit');
      }
      return this.prisma.timesheet.update({
        where: { id },
        data: { status: 'SUBMITTED', submittedAt: new Date() },
      });
    }
    this.assertAttendWrite(user);
    if (action === 'approve') {
      return this.prisma.timesheet.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedAt: new Date(),
          approvedById: user.userId,
        },
      });
    }
    if (action === 'reject') {
      return this.prisma.timesheet.update({
        where: { id },
        data: {
          status: 'REJECTED',
          rejectionNote: note,
        },
      });
    }
    if (action === 'lock') {
      if (sheet.status !== 'APPROVED') {
        throw new BadRequestException('Approve before lock');
      }
      return this.prisma.timesheet.update({
        where: { id },
        data: { status: 'LOCKED', lockedAt: new Date() },
      });
    }
    throw new BadRequestException('Unknown action');
  }

  // ——— Workforce planning ———
  listPlans(user: AuthUser) {
    this.assertAttendRead(user);
    return this.prisma.workforcePlan.findMany({
      where: { companyId: this.companyId(user) },
      include: { positions: true },
      orderBy: { year: 'desc' },
    });
  }

  async upsertPlan(user: AuthUser, body: Record<string, unknown>) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const code = String(body.code ?? `PLAN-${body.year ?? new Date().getFullYear()}`);
    const plan = await this.prisma.workforcePlan.upsert({
      where: { companyId_code: { companyId, code } },
      create: {
        companyId,
        code,
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        year: Number(body.year ?? new Date().getFullYear()),
        status: String(body.status ?? 'DRAFT'),
        notes: (body.notes as string) || null,
      },
      update: {
        nameEn: String(body.nameEn ?? code),
        nameAr: (body.nameAr as string) || null,
        status: String(body.status ?? 'DRAFT'),
        notes: (body.notes as string) || null,
      },
    });

    if (Array.isArray(body.positions)) {
      await this.prisma.workforcePlanPosition.deleteMany({
        where: { planId: plan.id },
      });
      for (const p of body.positions as Array<Record<string, unknown>>) {
        const current =
          p.departmentId
            ? await this.prisma.employee.count({
                where: {
                  companyId,
                  departmentId: String(p.departmentId),
                  deletedAt: null,
                  status: {
                    in: [EmploymentStatus.ACTIVE, EmploymentStatus.PROBATION],
                  },
                },
              })
            : Number(p.currentHeadcount ?? 0);
        await this.prisma.workforcePlanPosition.create({
          data: {
            planId: plan.id,
            departmentId: (p.departmentId as string) || null,
            positionId: (p.positionId as string) || null,
            jobTitle: String(p.jobTitle ?? 'Role'),
            approvedHeadcount: Number(p.approvedHeadcount ?? 0),
            currentHeadcount: current,
            plannedHires: Number(p.plannedHires ?? 0),
            budgetAmount: p.budgetAmount != null ? Number(p.budgetAmount) : null,
          },
        });
      }
    }

    return this.prisma.workforcePlan.findFirst({
      where: { id: plan.id },
      include: { positions: true },
    });
  }

  // ——— Devices (architecture) ———
  listDevices(user: AuthUser) {
    this.assertAttendRead(user);
    return this.prisma.attendanceDevice.findMany({
      where: { companyId: this.companyId(user) },
      include: { logs: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { name: 'asc' },
    });
  }

  async registerDevice(user: AuthUser, body: Record<string, unknown>) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    return this.prisma.attendanceDevice.create({
      data: {
        companyId,
        code: String(body.code),
        name: String(body.name),
        deviceType: String(body.deviceType ?? 'BIOMETRIC'),
        location: (body.location as string) || null,
        branchId: (body.branchId as string) || null,
        provider: (body.provider as string) || null,
        status: 'REGISTERED',
        config: (body.config as object) ?? undefined,
        isActive: true,
      },
    });
  }

  async importDeviceEvents(
    user: AuthUser,
    body: {
      deviceId: string;
      events: Array<{
        employeeNumber?: string;
        employeeId?: string;
        eventType: string;
        punchedAt: string;
        deviceEventRef?: string;
      }>;
    },
  ) {
    this.assertAttendWrite(user);
    const companyId = this.companyId(user);
    const device = await this.prisma.attendanceDevice.findFirst({
      where: { id: body.deviceId, companyId },
    });
    if (!device) throw new NotFoundException('Device not found');

    const batchRef = randomUUID();
    let ok = 0;
    let failed = 0;
    for (const ev of body.events ?? []) {
      try {
        let employeeId = ev.employeeId;
        if (!employeeId && ev.employeeNumber) {
          const emp = await this.prisma.employee.findFirst({
            where: { companyId, employeeNumber: ev.employeeNumber, deletedAt: null },
          });
          employeeId = emp?.id;
        }
        if (!employeeId) {
          failed += 1;
          continue;
        }
        if (ev.deviceEventRef) {
          const dup = await this.prisma.attendancePunchEvent.findFirst({
            where: { companyId, deviceEventRef: ev.deviceEventRef },
          });
          if (dup) {
            failed += 1;
            continue;
          }
        }
        await this.clock(user, {
          employeeId,
          eventType: ev.eventType === 'OUT' || ev.eventType === 'CHECK_OUT' ? 'OUT' : 'IN',
          punchedAt: ev.punchedAt,
          source: `DEVICE:${device.code}`,
        });
        ok += 1;
      } catch {
        failed += 1;
      }
    }

    await this.prisma.attendanceIntegrationLog.create({
      data: {
        companyId,
        deviceId: device.id,
        batchRef,
        eventCount: ok,
        status: failed ? 'PARTIAL' : 'OK',
        message: `Imported ${ok}, failed ${failed}`,
        payloadMeta: { received: body.events?.length ?? 0, failed },
      },
    });
    await this.prisma.attendanceDevice.update({
      where: { id: device.id },
      data: { lastSyncAt: new Date(), status: 'SYNCED' },
    });

    return { batchRef, imported: ok, failed };
  }

  // ——— Reports ———
  async reports(
    user: AuthUser,
    query: { from?: string; to?: string; type?: string },
  ) {
    this.assertAttendRead(user);
    const companyId = this.companyId(user);
    const from = query.from
      ? new Date(query.from)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = query.to ? new Date(query.to) : riyadhDateOnly();

    const [records, overtime, exceptions, timesheets] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where: { companyId, workDate: { gte: from, lte: to } },
        include: {
          employee: {
            select: {
              employeeNumber: true,
              firstNameEn: true,
              lastNameEn: true,
              departmentId: true,
            },
          },
        },
        orderBy: { workDate: 'asc' },
      }),
      this.prisma.overtimeRequest.findMany({
        where: { companyId, workDate: { gte: from, lte: to } },
        include: {
          employee: {
            select: { employeeNumber: true, firstNameEn: true, lastNameEn: true },
          },
        },
      }),
      this.prisma.attendanceException.findMany({
        where: { companyId, workDate: { gte: from, lte: to } },
      }),
      this.prisma.timesheet.findMany({
        where: {
          companyId,
          periodStart: { lte: to },
          periodEnd: { gte: from },
        },
        include: { entries: true, employee: { select: { employeeNumber: true, firstNameEn: true, lastNameEn: true } } },
      }),
    ]);

    const summary = {
      presentDays: records.filter((r) =>
        ['PRESENT', 'LATE', 'REMOTE'].includes(r.status),
      ).length,
      absentDays: records.filter((r) => r.status === 'ABSENT').length,
      lateEvents: records.filter((r) => r.lateMinutes > 0).length,
      earlyEvents: records.filter((r) => r.earlyLeaveMinutes > 0).length,
      otHoursApproved: overtime
        .filter((o) => o.status === 'APPROVED')
        .reduce((s, o) => s + o.hours, 0),
      openExceptions: exceptions.filter((e) => e.status === 'OPEN').length,
      timesheetsSubmitted: timesheets.filter((t) =>
        ['SUBMITTED', 'APPROVED', 'LOCKED'].includes(t.status),
      ).length,
    };

    return {
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
      summary,
      records: query.type === 'overtime' ? undefined : records,
      overtime,
      exceptions,
      timesheets,
    };
  }
}
