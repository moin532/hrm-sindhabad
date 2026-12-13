import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { basename, join } from 'path';
import { AuditAction, Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { requireCompanyId, assertPermission } from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';
import { MailService } from '../../common/mail.service';
import { resolveEmployeeForUser } from '../../common/employee-link';
import { WorkflowRuntimeService } from '../workflows/workflow-runtime.service';

const KNOWLEDGE_ATTACHMENT_MAX_BYTES = 15 * 1024 * 1024;
const KNOWLEDGE_ATTACHMENT_MAX_PER_DOC = 20;
const KNOWLEDGE_ATTACHMENT_SELECT = {
  select: {
    id: true,
    fileName: true,
    mimeType: true,
    byteSize: true,
    createdAt: true,
  },
  orderBy: { createdAt: 'asc' as const },
};
const KNOWLEDGE_ATTACHMENT_TYPES: Record<string, { mime: string; sig: string }> = {
  pdf: { mime: 'application/pdf', sig: 'pdf' },
  doc: { mime: 'application/msword', sig: 'ole' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', sig: 'zip' },
  xls: { mime: 'application/vnd.ms-excel', sig: 'ole' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', sig: 'zip' },
  ppt: { mime: 'application/vnd.ms-powerpoint', sig: 'ole' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', sig: 'zip' },
  odt: { mime: 'application/vnd.oasis.opendocument.text', sig: 'zip' },
  ods: { mime: 'application/vnd.oasis.opendocument.spreadsheet', sig: 'zip' },
  rtf: { mime: 'application/rtf', sig: 'rtf' },
  txt: { mime: 'text/plain; charset=utf-8', sig: 'text' },
  csv: { mime: 'text/csv; charset=utf-8', sig: 'text' },
  png: { mime: 'image/png', sig: 'png' },
  jpg: { mime: 'image/jpeg', sig: 'jpg' },
  jpeg: { mime: 'image/jpeg', sig: 'jpg' },
  webp: { mime: 'image/webp', sig: 'webp' },
};

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly workflowRuntime: WorkflowRuntimeService,
    private readonly mail: MailService,
  ) {}

  private async notifyAbsenceIfNeeded(
    companyId: string,
    employeeId: string,
    workDate: Date,
    status: string,
  ) {
    if (String(status).toUpperCase() !== 'ABSENT') return;
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
      select: {
        firstNameEn: true,
        lastNameEn: true,
        email: true,
        personalEmail: true,
        user: { select: { email: true } },
        company: { select: { nameEn: true } },
      },
    });
    if (!employee) return;
    const to =
      employee.user?.email || employee.email || employee.personalEmail || '';
    if (!to) return;
    void this.mail.sendAbsenceNotice({
      to,
      fullName: `${employee.firstNameEn} ${employee.lastNameEn}`.trim(),
      workDate: workDate.toISOString().slice(0, 10),
      companyName: employee.company?.nameEn,
    });
  }

  listNotifications(user: AuthUser) {
    return this.notifications.listForUser(user.userId, user.companyId);
  }

  markNotificationRead(user: AuthUser, id: string) {
    return this.notifications.markRead(user.userId, id);
  }

  markAllNotificationsRead(user: AuthUser) {
    return this.notifications.markAllRead(user.userId);
  }

  /**
   * HR broadcast / targeted notice — visible in Alerts (AppNotification) + EMAIL when SMTP is configured.
   * scope=COMPANY → all active company memberships; scope=EMPLOYEE → one employee (by employeeId).
   */
  async sendHrNotice(
    user: AuthUser,
    body: {
      title?: string;
      body?: string;
      href?: string;
      linkUrl?: string;
      attachmentUrls?: string[];
      scope?: string;
      employeeId?: string;
      channels?: Array<'IN_APP' | 'EMAIL' | 'PUSH'>;
    },
  ) {
    if (
      !user.permissions.includes('communications.write') &&
      !user.permissions.includes('employee_relations.write') &&
      !user.permissions.includes('training.write')
    ) {
      assertPermission(user, 'communications.write');
    }
    const companyId = requireCompanyId(user);
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, code: true, nameEn: true, nameAr: true },
    });
    const title = String(body.title ?? '').trim();
    let text = String(body.body ?? '').trim();
    if (!title) throw new BadRequestException('title required');
    if (!text) throw new BadRequestException('body required');
    const scope = String(body.scope ?? 'COMPANY').toUpperCase();
    const linkUrl = String(body.linkUrl ?? body.href ?? '').trim();
    const attachments = Array.isArray(body.attachmentUrls)
      ? body.attachmentUrls.map((u) => String(u).trim()).filter(Boolean)
      : [];
    if (linkUrl) {
      text += `\n\nLink: ${linkUrl}`;
    }
    if (attachments.length) {
      text +=
        `\n\nAttachments:\n` +
        attachments.map((u, i) => `${i + 1}. ${u}`).join('\n');
    }
    const href =
      linkUrl ||
      attachments[0] ||
      '/employee/notices';
    const channels = (body.channels?.length
      ? body.channels
      : (['IN_APP', 'EMAIL'] as const)) as Array<'IN_APP' | 'EMAIL' | 'PUSH'>;

    let userIds: string[] = [];
    if (scope === 'EMPLOYEE') {
      const employeeId = String(body.employeeId ?? '');
      if (!employeeId) throw new BadRequestException('employeeId required');
      const emp = await this.prisma.employee.findFirst({
        where: { id: employeeId, companyId, deletedAt: null },
        select: { userId: true, email: true, personalEmail: true },
      });
      if (!emp) throw new BadRequestException('Employee not found');
      if (emp.userId) userIds = [emp.userId];
      else {
        // Employee without linked user — create delivery email-only via MailService if possible
        const to = emp.email || emp.personalEmail;
        if (to) {
          await this.mail.sendNotification({
            to,
            subject: title,
            body: text,
            href,
            eyebrow: 'Company notice',
          });
          return {
            scope,
            notified: 0,
            emailedWithoutUser: 1,
            note: 'Employee has no login user; email attempted only.',
          };
        }
        throw new BadRequestException(
          'Employee has no linked user account or email',
        );
      }
    } else if (scope === 'COMPANY') {
      const memberships = await this.prisma.companyMembership.findMany({
        where: { companyId, status: 'ACTIVE' },
        select: { userId: true },
      });
      userIds = [...new Set(memberships.map((m) => m.userId).filter(Boolean))];
    } else {
      throw new BadRequestException('scope must be COMPANY or EMPLOYEE');
    }

    let notified = 0;
    for (const userId of userIds) {
      const res = await this.notifications.notify({
        userId,
        companyId,
        title,
        body: text,
        href,
        templateCode: 'HR_NOTICE',
        channels,
        dedupeKey: `hr-notice:${companyId}:${userId}:${Date.now()}:${notified}`,
      });
      if (res.notificationId) notified++;
    }

    return {
      scope,
      notified,
      channels,
      company: company
        ? {
            id: company.id,
            code: company.code,
            nameEn: company.nameEn,
            nameAr: company.nameAr,
          }
        : null,
      linkUrl: linkUrl || null,
      attachments,
      emailConfigured: this.notifications.configStatus().email.smtpConfigured,
    };
  }

  notificationConfig(user: AuthUser) {
    assertPermission(user, 'settings.read');
    return this.notifications.configStatus();
  }

  retryNotifications(user: AuthUser, limit?: number) {
    assertPermission(user, 'settings.write');
    return this.notifications.retryPending(limit ?? 25);
  }

  // ——— Attendance ———
  attendance(user: AuthUser, from?: string, to?: string) {
    assertPermission(user, 'attendance.read');
    const companyId = requireCompanyId(user);
    return this.prisma.attendanceRecord.findMany({
      where: {
        companyId,
        ...(from || to
          ? {
              workDate: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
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
      orderBy: [{ workDate: 'desc' }],
      take: 500,
    });
  }

  async dailyRoster(user: AuthUser, date?: string) {
    assertPermission(user, 'attendance.read');
    const companyId = requireCompanyId(user);
    const workDate = this.riyadhDateOnly(
      date ? new Date(`${date.slice(0, 10)}T12:00:00.000Z`) : new Date(),
    );
    const dayKey = workDate.toISOString().slice(0, 10);

    const [employees, records] = await Promise.all([
      this.prisma.employee.findMany({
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
          firstNameAr: true,
          lastNameAr: true,
          status: true,
          workforceType: true,
          photoUrl: true,
          jobTitleEn: true,
          department: { select: { nameEn: true, nameAr: true } },
        },
        orderBy: [{ employeeNumber: 'asc' }],
      }),
      this.prisma.attendanceRecord.findMany({
        where: { companyId, workDate },
      }),
    ]);

    const byEmployee = new Map(records.map((r) => [r.employeeId, r]));
    const rows = employees.map((employee) => {
      const record = byEmployee.get(employee.id) ?? null;
      return {
        employeeId: employee.id,
        employee,
        recordId: record?.id ?? null,
        status: record?.status ?? 'NOT_MARKED',
        checkInAt: record?.checkInAt ?? null,
        checkOutAt: record?.checkOutAt ?? null,
        lateMinutes: record?.lateMinutes ?? 0,
        notes: record?.notes ?? null,
      };
    });

    const summary = {
      total: rows.length,
      present: 0,
      absent: 0,
      leave: 0,
      remote: 0,
      late: 0,
      notMarked: 0,
    };
    for (const row of rows) {
      const s = String(row.status).toUpperCase();
      if (s === 'NOT_MARKED') summary.notMarked += 1;
      else if (s === 'ABSENT') summary.absent += 1;
      else if (s === 'LEAVE' || s.includes('LEAVE')) summary.leave += 1;
      else if (s === 'REMOTE') summary.remote += 1;
      else if (s === 'LATE') summary.late += 1;
      else if (s === 'PRESENT' || s === 'HALF_DAY') summary.present += 1;
      else summary.notMarked += 1;
    }

    return { workDate: dayKey, summary, rows };
  }

  async bulkUpsertAttendance(
    user: AuthUser,
    data: {
      workDate: string;
      items: Array<{
        employeeId: string;
        status: string;
        checkInAt?: string | null;
        checkOutAt?: string | null;
        notes?: string | null;
      }>;
      defaultCheckIn?: string | null;
    },
  ) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    if (!data.items?.length) {
      return { updated: 0, workDate: data.workDate };
    }
    if (data.items.length > 500) {
      throw new BadRequestException('Bulk attendance limited to 500 rows');
    }

    const workDate = this.riyadhDateOnly(
      new Date(`${data.workDate.slice(0, 10)}T12:00:00.000Z`),
    );
    const employeeIds = [...new Set(data.items.map((i) => i.employeeId))];
    const owned = await this.prisma.employee.findMany({
      where: {
        companyId,
        id: { in: employeeIds },
        deletedAt: null,
      },
      select: { id: true },
    });
    const ownedSet = new Set(owned.map((e) => e.id));
    const missing = employeeIds.filter((id) => !ownedSet.has(id));
    if (missing.length) {
      throw new BadRequestException(
        `Employees not in company: ${missing.slice(0, 5).join(', ')}`,
      );
    }

    const defaultIn = data.defaultCheckIn
      ? new Date(data.defaultCheckIn)
      : null;

    let updated = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const item of data.items) {
        const status = String(item.status || 'PRESENT').toUpperCase();
        const wantsPresence = ['PRESENT', 'LATE', 'REMOTE', 'HALF_DAY'].includes(
          status,
        );
        const checkInAt = item.checkInAt
          ? new Date(item.checkInAt)
          : wantsPresence
            ? defaultIn
            : null;
        const checkOutAt = item.checkOutAt ? new Date(item.checkOutAt) : null;

        const existing = await tx.attendanceRecord.findFirst({
          where: { companyId, employeeId: item.employeeId, workDate },
        });
        if (existing) {
          await tx.attendanceRecord.update({
            where: { id: existing.id },
            data: {
              status,
              checkInAt: checkInAt ?? undefined,
              checkOutAt: checkOutAt ?? undefined,
              notes: item.notes ?? undefined,
              source: 'MANUAL',
            },
          });
        } else {
          await tx.attendanceRecord.create({
            data: {
              companyId,
              employeeId: item.employeeId,
              workDate,
              status,
              checkInAt: checkInAt ?? undefined,
              checkOutAt: checkOutAt ?? undefined,
              notes: item.notes ?? undefined,
              source: 'MANUAL',
            },
          });
        }
        updated += 1;
        if (status === 'ABSENT') {
          void this.notifyAbsenceIfNeeded(
            companyId,
            item.employeeId,
            workDate,
            status,
          );
        }
      }
    });

    return { updated, workDate: workDate.toISOString().slice(0, 10) };
  }

  async monthlyRoster(
    user: AuthUser,
    year?: string,
    month?: string,
    employeeId?: string,
  ) {
    assertPermission(user, 'attendance.read');
    const companyId = requireCompanyId(user);
    const now = new Date();
    const y = Number(year) || now.getUTCFullYear();
    const m = Number(month) || now.getUTCMonth() + 1;
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
      throw new BadRequestException('Invalid year/month');
    }

    const from = new Date(Date.UTC(y, m - 1, 1));
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const to = new Date(Date.UTC(y, m - 1, daysInMonth));
    const dayKeys = Array.from({ length: daysInMonth }, (_, i) =>
      String(i + 1).padStart(2, '0'),
    );

    if (employeeId) {
      await this.assertEmployeeInCompany(companyId, employeeId);
    }

    const [employees, records] = await Promise.all([
      this.prisma.employee.findMany({
        where: {
          companyId,
          deletedAt: null,
          ...(employeeId
            ? { id: employeeId }
            : { status: { in: ['ACTIVE', 'PROBATION', 'ON_LEAVE'] } }),
        },
        select: {
          id: true,
          employeeNumber: true,
          firstNameEn: true,
          lastNameEn: true,
          firstNameAr: true,
          lastNameAr: true,
          status: true,
          workforceType: true,
          jobTitleEn: true,
          department: { select: { nameEn: true, nameAr: true } },
        },
        orderBy: [{ employeeNumber: 'asc' }],
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          companyId,
          workDate: { gte: from, lte: to },
          ...(employeeId ? { employeeId } : {}),
        },
        select: {
          employeeId: true,
          workDate: true,
          status: true,
          checkInAt: true,
          checkOutAt: true,
          lateMinutes: true,
        },
      }),
    ]);

    const byEmpDay = new Map<
      string,
      {
        status: string;
        checkInAt: Date | null;
        checkOutAt: Date | null;
        lateMinutes: number;
      }
    >();
    for (const r of records) {
      const d = r.workDate.toISOString().slice(8, 10);
      byEmpDay.set(`${r.employeeId}:${d}`, {
        status: r.status,
        checkInAt: r.checkInAt,
        checkOutAt: r.checkOutAt,
        lateMinutes: r.lateMinutes,
      });
    }

    const emptyTotals = () => ({
      present: 0,
      absent: 0,
      leave: 0,
      remote: 0,
      late: 0,
      notMarked: 0,
    });

    const bump = (
      totals: ReturnType<typeof emptyTotals>,
      status: string,
    ) => {
      const s = String(status).toUpperCase();
      if (s === 'ABSENT') totals.absent += 1;
      else if (s === 'LEAVE' || s.includes('LEAVE')) totals.leave += 1;
      else if (s === 'REMOTE') totals.remote += 1;
      else if (s === 'LATE') totals.late += 1;
      else if (s === 'PRESENT' || s === 'HALF_DAY') totals.present += 1;
      else totals.notMarked += 1;
    };

    const companyTotals = emptyTotals();
    const rows = employees.map((employee) => {
      const days: Record<
        string,
        {
          status: string;
          checkInAt: Date | null;
          checkOutAt: Date | null;
          lateMinutes: number;
        }
      > = {};
      const totals = emptyTotals();
      for (const day of dayKeys) {
        const hit = byEmpDay.get(`${employee.id}:${day}`);
        const status = hit?.status ?? 'NOT_MARKED';
        days[day] = {
          status,
          checkInAt: hit?.checkInAt ?? null,
          checkOutAt: hit?.checkOutAt ?? null,
          lateMinutes: hit?.lateMinutes ?? 0,
        };
        bump(totals, status);
        bump(companyTotals, status);
      }
      return { employeeId: employee.id, employee, days, totals };
    });

    return {
      year: y,
      month: m,
      days: dayKeys,
      summary: companyTotals,
      rows,
    };
  }

  private riyadhDateOnly(d = new Date()) {
    const ymd = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    return new Date(`${ymd}T00:00:00.000Z`);
  }

  private async ensureAttendanceDay(
    companyId: string,
    employeeId: string,
    workDate: Date,
    patch: {
      status?: string;
      checkInAt?: Date | null;
      checkOutAt?: Date | null;
      notes?: string | null;
    } = {},
  ) {
    const existing = await this.prisma.attendanceRecord.findFirst({
      where: { companyId, employeeId, workDate },
    });
    if (existing) {
      return this.prisma.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          ...(patch.status !== undefined ? { status: patch.status } : {}),
          ...(patch.checkInAt !== undefined ? { checkInAt: patch.checkInAt } : {}),
          ...(patch.checkOutAt !== undefined
            ? { checkOutAt: patch.checkOutAt }
            : {}),
          ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        },
      });
    }
    return this.prisma.attendanceRecord.create({
      data: {
        companyId,
        employeeId,
        workDate,
        status: patch.status ?? 'PRESENT',
        checkInAt: patch.checkInAt ?? undefined,
        checkOutAt: patch.checkOutAt ?? undefined,
        notes: patch.notes ?? undefined,
      },
    });
  }

  async upsertAttendance(
    user: AuthUser,
    data: {
      employeeId: string;
      workDate: string;
      status: string;
      checkInAt?: string;
      checkOutAt?: string;
      lateMinutes?: number;
      notes?: string;
    },
  ) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    const workDate = this.riyadhDateOnly(new Date(data.workDate));
    // Scope upsert to this tenant — never update another company's row via employeeId+date alone
    const existing = await this.prisma.attendanceRecord.findFirst({
      where: { employeeId: data.employeeId, workDate, companyId },
    });
    if (existing) {
      const updated = await this.prisma.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          checkInAt: data.checkInAt ? new Date(data.checkInAt) : undefined,
          checkOutAt: data.checkOutAt ? new Date(data.checkOutAt) : undefined,
          lateMinutes: data.lateMinutes ?? 0,
          notes: data.notes,
        },
      });
      void this.notifyAbsenceIfNeeded(
        companyId,
        data.employeeId,
        workDate,
        data.status,
      );
      return updated;
    }
    const created = await this.prisma.attendanceRecord.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        workDate,
        status: data.status,
        checkInAt: data.checkInAt ? new Date(data.checkInAt) : undefined,
        checkOutAt: data.checkOutAt ? new Date(data.checkOutAt) : undefined,
        lateMinutes: data.lateMinutes ?? 0,
        notes: data.notes,
      },
    });
    void this.notifyAbsenceIfNeeded(
      companyId,
      data.employeeId,
      workDate,
      data.status,
    );
    return created;
  }

  async listPunches(user: AuthUser, from?: string, to?: string) {
    assertPermission(user, 'attendance.read');
    const companyId = requireCompanyId(user);
    const rows = await this.prisma.attendancePunchEvent.findMany({
      where: {
        companyId,
        ...(from || to
          ? {
              punchedAtUtc: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      include: {
        Employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
      },
      orderBy: { punchedAtUtc: 'desc' },
      take: 500,
    });
    return rows.map((r) => ({
      ...r,
      employee: r.Employee,
    }));
  }

  async createPunch(
    user: AuthUser,
    data: {
      employeeId: string;
      eventType: string;
      punchedAt?: string;
      sourceSystem?: string;
      notes?: string;
      deviceId?: string;
    },
  ) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    return this.recordPunchEvent({
      companyId,
      employeeId: data.employeeId,
      eventType: data.eventType,
      punchedAt: data.punchedAt ? new Date(data.punchedAt) : new Date(),
      sourceSystem: data.sourceSystem ?? 'MANUAL',
      notes: data.notes,
      deviceId: data.deviceId,
      createdByUserId: user.userId,
    });
  }

  async selfServicePunch(
    user: AuthUser,
    data: { eventType: 'CLOCK_IN' | 'CLOCK_OUT' | string },
  ) {
    assertPermission(user, 'self_service.read');
    const companyId = requireCompanyId(user);
    const employee = await this.prisma.employee.findFirst({
      where: { companyId, userId: user.userId, deletedAt: null },
    });
    if (!employee) {
      throw new ForbiddenException(
        'No employee profile linked to this user. Self-service requires a user→employee mapping.',
      );
    }
    const eventType =
      data.eventType === 'CLOCK_OUT' || data.eventType === 'OUT'
        ? 'CLOCK_OUT'
        : 'CLOCK_IN';
    return this.recordPunchEvent({
      companyId,
      employeeId: employee.id,
      eventType,
      punchedAt: new Date(),
      sourceSystem: 'SELF_SERVICE',
      createdByUserId: user.userId,
    });
  }

  private async recordPunchEvent(input: {
    companyId: string;
    employeeId: string;
    eventType: string;
    punchedAt: Date;
    sourceSystem: string;
    notes?: string;
    deviceId?: string;
    createdByUserId?: string;
  }) {
    const workDate = this.riyadhDateOnly(input.punchedAt);
    const day = await this.ensureAttendanceDay(
      input.companyId,
      input.employeeId,
      workDate,
      { status: 'PRESENT' },
    );

    // Keep first clock-in / latest clock-out of the day
    if (input.eventType === 'CLOCK_IN' && !day.checkInAt) {
      await this.prisma.attendanceRecord.update({
        where: { id: day.id },
        data: { checkInAt: input.punchedAt, status: 'PRESENT' },
      });
    } else if (input.eventType === 'CLOCK_OUT') {
      await this.prisma.attendanceRecord.update({
        where: { id: day.id },
        data: { checkOutAt: input.punchedAt, status: 'PRESENT' },
      });
    }

    return this.prisma.attendancePunchEvent.create({
      data: {
        id: randomUUID(),
        companyId: input.companyId,
        employeeId: input.employeeId,
        attendanceRecordId: day.id,
        eventType: input.eventType,
        originalPunchedAt: input.punchedAt,
        punchedAtUtc: input.punchedAt,
        sourceSystem: input.sourceSystem,
        notes: input.notes,
        deviceId: input.deviceId,
        createdByUserId: input.createdByUserId,
        verificationStatus: 'RECORDED',
      },
    });
  }

  overtime(user: AuthUser) {
    assertPermission(user, 'attendance.read');
    return this.prisma.overtimeRequest.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async decideOvertime(user: AuthUser, id: string, approve: boolean) {
    assertPermission(user, 'attendance.approve');
    const companyId = requireCompanyId(user);
    const row = await this.prisma.overtimeRequest.findFirst({
      where: { id, companyId, status: 'PENDING' },
      include: { employee: { select: { userId: true } } },
    });
    if (!row) throw new BadRequestException('Overtime request not found');
    if (row.employee.userId && row.employee.userId === user.userId) {
      throw new ForbiddenException('Cannot approve your own overtime request');
    }
    return this.prisma.overtimeRequest.updateMany({
      where: { id, companyId, status: 'PENDING' },
      data: { status: approve ? 'APPROVED' : 'REJECTED' },
    });
  }

  async createOvertime(
    user: AuthUser,
    data: { employeeId: string; workDate: string; hours: number; reason?: string },
  ) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    const linked = await this.prisma.employee.findFirst({
      where: { companyId, userId: user.userId, deletedAt: null },
    });
    const canActForOthers =
      user.permissions.includes('employees.write') ||
      user.permissions.includes('employees.update') ||
      user.permissions.includes('attendance.approve');
    if (!canActForOthers && linked?.id !== data.employeeId) {
      throw new ForbiddenException('You may only create overtime for yourself');
    }
    const hours = Number(data.hours);
    if (!Number.isFinite(hours) || hours <= 0) {
      throw new BadRequestException('hours must be positive');
    }
    return this.prisma.overtimeRequest.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        workDate: new Date(data.workDate),
        hours,
        reason: data.reason,
        status: 'PENDING',
      },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
    });
  }

  // ——— Attendance shifts ———
  listShifts(user: AuthUser) {
    assertPermission(user, 'attendance.read');
    return this.prisma.shiftDefinition.findMany({
      where: { companyId: requireCompanyId(user) },
      orderBy: { name: 'asc' },
    });
  }

  async createShift(
    user: AuthUser,
    data: {
      name: string;
      startTime: string;
      endTime: string;
      breakMinutes?: number;
      isActive?: boolean;
    },
  ) {
    assertPermission(user, 'attendance.write');
    return this.prisma.shiftDefinition.create({
      data: {
        companyId: requireCompanyId(user),
        name: data.name,
        startTime: data.startTime,
        endTime: data.endTime,
        breakMinutes: data.breakMinutes ?? 60,
        isActive: data.isActive ?? true,
      },
    });
  }

  async updateShift(
    user: AuthUser,
    id: string,
    data: {
      name?: string;
      startTime?: string;
      endTime?: string;
      breakMinutes?: number;
      isActive?: boolean;
    },
  ) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.shiftDefinition.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Shift not found');
    return this.prisma.shiftDefinition.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.startTime !== undefined ? { startTime: data.startTime } : {}),
        ...(data.endTime !== undefined ? { endTime: data.endTime } : {}),
        ...(data.breakMinutes !== undefined ? { breakMinutes: data.breakMinutes } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });
  }

  async deleteShift(user: AuthUser, id: string) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.shiftDefinition.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Shift not found');
    await this.prisma.shiftDefinition.delete({ where: { id } });
    return { ok: true };
  }

  listShiftAssignments(user: AuthUser) {
    assertPermission(user, 'attendance.read');
    return this.prisma.shiftAssignment.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
          },
        },
        shift: true,
      },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async assignShift(
    user: AuthUser,
    data: {
      employeeId: string;
      shiftId: string;
      effectiveFrom: string;
      effectiveTo?: string | null;
    },
  ) {
    assertPermission(user, 'attendance.write');
    const companyId = requireCompanyId(user);
    const [employee, shift] = await Promise.all([
      this.prisma.employee.findFirst({
        where: { id: data.employeeId, companyId, deletedAt: null },
      }),
      this.prisma.shiftDefinition.findFirst({
        where: { id: data.shiftId, companyId },
      }),
    ]);
    if (!employee) throw new BadRequestException('Employee not found in company');
    if (!shift) throw new BadRequestException('Shift not found');

    return this.prisma.shiftAssignment.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        shiftId: data.shiftId,
        effectiveFrom: new Date(data.effectiveFrom),
        effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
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
        shift: true,
      },
    });
  }

  // ——— Compliance ———
  complianceDocs(user: AuthUser) {
    assertPermission(user, 'compliance.read');
    return this.prisma.complianceDocument.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
        tasks: true,
      },
      orderBy: { expiresAt: 'asc' },
    });
  }

  complianceTasks(user: AuthUser) {
    assertPermission(user, 'compliance.read');
    return this.prisma.complianceTask.findMany({
      where: { companyId: requireCompanyId(user) },
      include: { document: true },
      orderBy: { dueDate: 'asc' },
    });
  }

  async closeTask(user: AuthUser, id: string) {
    assertPermission(user, 'compliance.write');
    return this.prisma.complianceTask.updateMany({
      where: { id, companyId: requireCompanyId(user) },
      data: { status: 'CLOSED' },
    });
  }

  async renewComplianceDocument(
    user: AuthUser,
    id: string,
    data: { newExpiresAt: string; fileUrl?: string },
  ) {
    assertPermission(user, 'compliance.write');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.complianceDocument.findFirst({
      where: { id, companyId },
    });
    if (!doc) throw new BadRequestException('Document not found');

    const updated = await this.prisma.complianceDocument.update({
      where: { id },
      data: {
        expiresAt: new Date(data.newExpiresAt),
        status: 'VALID',
        ...(data.fileUrl
          ? {
              notes: [doc.notes, `Renewed file: ${data.fileUrl}`]
                .filter(Boolean)
                .join('\n'),
            }
          : {}),
      },
    });

    await this.prisma.complianceTask.updateMany({
      where: { documentId: id, companyId, status: 'OPEN' },
      data: { status: 'CLOSED' },
    });

    return updated;
  }

  complianceExpiring(user: AuthUser, withinDays = 90) {
    assertPermission(user, 'compliance.read');
    const companyId = requireCompanyId(user);
    const days = Math.min(Math.max(Number(withinDays) || 90, 1), 365);
    const until = new Date();
    until.setHours(23, 59, 59, 999);
    until.setDate(until.getDate() + days);
    return this.prisma.complianceDocument.findMany({
      where: {
        companyId,
        expiresAt: { not: null, lte: until },
      },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
      orderBy: { expiresAt: 'asc' },
    });
  }

  async complianceAlerts(user: AuthUser) {
    assertPermission(user, 'compliance.read');
    const companyId = requireCompanyId(user);
    const rows = await this.prisma.complianceExpiryAlert.findMany({
      where: { companyId },
      include: {
        ComplianceDocument: {
          select: {
            docType: true,
            documentNo: true,
            employee: {
              select: {
                firstNameEn: true,
                lastNameEn: true,
                employeeNumber: true,
              },
            },
          },
        },
      },
      orderBy: { sentAt: 'desc' },
      take: 200,
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      thresholdDays: r.thresholdDays,
      sentAt: r.sentAt,
      document: r.ComplianceDocument,
    }));
  }

  async scanComplianceAlerts(user: AuthUser) {
    assertPermission(user, 'compliance.write');
    const companyId = requireCompanyId(user);
    const thresholds = [90, 60, 30, 14, 7, 0];
    const docs = await this.prisma.complianceDocument.findMany({
      where: { companyId, expiresAt: { not: null } },
      include: {
        employee: {
          select: { firstNameEn: true, lastNameEn: true, employeeNumber: true },
        },
      },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let alertsCreated = 0;

    for (const doc of docs) {
      if (!doc.expiresAt) continue;
      const exp = new Date(doc.expiresAt);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.round((exp.getTime() - today.getTime()) / 86400000);
      for (const threshold of thresholds) {
        if (daysLeft > threshold) continue;
        const alertKey = `${doc.id}:${threshold}`;
        const existing = await this.prisma.complianceExpiryAlert.findFirst({
          where: { documentId: doc.id, thresholdDays: threshold, alertKey },
        });
        if (existing) continue;

        const who = doc.employee
          ? `${doc.employee.firstNameEn} ${doc.employee.lastNameEn} (${doc.employee.employeeNumber})`
          : 'Company';
        const title =
          daysLeft < 0
            ? `${doc.docType} expired`
            : daysLeft === 0
              ? `${doc.docType} expires today`
              : `${doc.docType} expires in ${daysLeft} day(s)`;

        await this.prisma.complianceExpiryAlert.create({
          data: {
            id: randomUUID(),
            companyId,
            documentId: doc.id,
            thresholdDays: threshold,
            alertKey,
            title,
            body: `${who} · ${doc.documentNo ?? doc.docType} · expiry ${exp.toISOString().slice(0, 10)}`,
            channel: 'IN_APP',
          },
        });

        // Open renewal task when within 30 days or overdue
        if (threshold <= 30) {
          const openTask = await this.prisma.complianceTask.findFirst({
            where: { companyId, documentId: doc.id, status: 'OPEN' },
          });
          if (!openTask) {
            await this.prisma.complianceTask.create({
              data: {
                companyId,
                documentId: doc.id,
                title: `Renew ${doc.docType}${doc.documentNo ? ` (${doc.documentNo})` : ''}`,
                dueDate: doc.expiresAt,
                status: 'OPEN',
              },
            });
          }
        }

        alertsCreated += 1;
      }
    }

    // Also mirror people master + employee attachment expiries into ComplianceDocument
    const people = await this.prisma.employee.findMany({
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
          where: { expiresAt: { not: null } },
          select: {
            id: true,
            category: true,
            title: true,
            expiresAt: true,
          },
        },
      },
    });

    const peopleSources: Array<{
      employeeId: string;
      employeeNumber: string;
      name: string;
      docType: string;
      documentNo: string;
      expiresAt: Date;
    }> = [];

    for (const emp of people) {
      const name = `${emp.firstNameEn} ${emp.lastNameEn}`;
      const push = (
        docType: string,
        expiresAt: Date | null | undefined,
        documentNo?: string,
      ) => {
        if (!expiresAt) return;
        peopleSources.push({
          employeeId: emp.id,
          employeeNumber: emp.employeeNumber,
          name,
          docType,
          documentNo: documentNo ?? `${emp.employeeNumber}-${docType}`,
          expiresAt,
        });
      };
      push('IQAMA', emp.iqamaExpiry);
      push('PASSPORT', emp.passportExpiry);
      push('VISA', emp.visaExpiry);
      push('MEDICAL_INSURANCE', emp.medicalInsuranceExpiry);
      push('CONTRACT', emp.contractEndDate);
      push('PROBATION', emp.probationEndDate);
      for (const att of emp.attachments) {
        push(`DOC:${att.category}`, att.expiresAt, att.id);
      }
    }

    let peopleDocsTouched = 0;
    for (const src of peopleSources) {
      let doc = await this.prisma.complianceDocument.findFirst({
        where: {
          companyId,
          employeeId: src.employeeId,
          docType: src.docType,
          documentNo: src.documentNo,
        },
      });
      if (!doc) {
        doc = await this.prisma.complianceDocument.create({
          data: {
            companyId,
            employeeId: src.employeeId,
            docType: src.docType,
            documentNo: src.documentNo,
            expiresAt: src.expiresAt,
            status: src.expiresAt < today ? 'EXPIRED' : 'VALID',
            notes: `Synced from people master / attachments for ${src.name}`,
          },
        });
        peopleDocsTouched += 1;
      } else if (
        !doc.expiresAt ||
        doc.expiresAt.getTime() !== src.expiresAt.getTime()
      ) {
        doc = await this.prisma.complianceDocument.update({
          where: { id: doc.id },
          data: {
            expiresAt: src.expiresAt,
            status: src.expiresAt < today ? 'EXPIRED' : 'VALID',
          },
        });
        peopleDocsTouched += 1;
      }

      const exp = new Date(src.expiresAt);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.round((exp.getTime() - today.getTime()) / 86400000);
      for (const threshold of thresholds) {
        if (daysLeft > threshold) continue;
        const alertKey = `people:${doc.id}:${threshold}`;
        const existing = await this.prisma.complianceExpiryAlert.findFirst({
          where: { documentId: doc.id, thresholdDays: threshold, alertKey },
        });
        if (existing) continue;
        const title =
          daysLeft < 0
            ? `${src.docType} expired`
            : daysLeft === 0
              ? `${src.docType} expires today`
              : `${src.docType} expires in ${daysLeft} day(s)`;
        await this.prisma.complianceExpiryAlert.create({
          data: {
            id: randomUUID(),
            companyId,
            documentId: doc.id,
            thresholdDays: threshold,
            alertKey,
            title,
            body: `${src.name} (${src.employeeNumber}) · expiry ${exp.toISOString().slice(0, 10)}`,
            channel: 'IN_APP',
          },
        });
        if (threshold <= 30) {
          const openTask = await this.prisma.complianceTask.findFirst({
            where: { companyId, documentId: doc.id, status: 'OPEN' },
          });
          if (!openTask) {
            await this.prisma.complianceTask.create({
              data: {
                companyId,
                documentId: doc.id,
                title: `Renew ${src.docType} for ${src.employeeNumber}`,
                dueDate: src.expiresAt,
                status: 'OPEN',
              },
            });
          }
        }
        alertsCreated += 1;
      }
    }

    return {
      scanned: docs.length + peopleSources.length,
      alertsCreated,
      peopleDocsTouched,
    };
  }

  // ——— Documents ———
  private defaultDocumentTemplates(): Array<{
    code: string;
    nameEn: string;
    nameAr: string;
    category: string;
    bodyHtml: string;
  }> {
    return [
      {
        code: 'OFFER_LETTER',
        nameEn: 'Offer Letter',
        nameAr: 'خطاب عرض عمل',
        category: 'OFFER',
        bodyHtml: `<h2>Offer of Employment</h2>
<p>Dear {{employee.full_name_en}},</p>
<p>We are pleased to offer you employment with <strong>{{company.name_en}}</strong> in the position of <strong>{{employee.job_title_en}}</strong> within the <strong>{{employee.department}}</strong> department.</p>
<p><strong>Compensation package (SAR)</strong></p>
<ul>
<li>Basic salary: {{salary.basic}}</li>
<li>Housing allowance: {{salary.housing}}</li>
<li>Transport allowance: {{salary.transport}}</li>
<li>Other allowances: {{salary.other}}</li>
</ul>
<p>Proposed join date: <strong>{{employee.hire_date}}</strong>.</p>
<p>Please confirm your acceptance of this offer. We look forward to welcoming you.</p>
<p>Date: {{document.issue_date}} · CR: {{company.cr_number}}</p>
<p><br/></p>
<p>Yours sincerely,</p>
<p>________________________</p>
<p>Authorized Signatory<br/>{{company.name_en}}</p>`,
      },
      {
        code: 'JOINING_LETTER',
        nameEn: 'Joining Letter',
        nameAr: 'خطاب مباشرة العمل',
        category: 'ONBOARDING',
        bodyHtml: `<h2>Joining Letter</h2>
<p>This is to confirm that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. <strong>{{employee.employee_number}}</strong> has joined <strong>{{company.name_en}}</strong> as <strong>{{employee.job_title_en}}</strong>.</p>
<p>Department: {{employee.department}}<br/>Effective join date: <strong>{{employee.hire_date}}</strong></p>
<p>We welcome {{employee.full_name_en}} to the team and wish them every success.</p>
<p>Date: {{document.issue_date}} · CR: {{company.cr_number}}</p>
<p><br/></p>
<p>________________________</p>
<p>HR Department<br/>{{company.name_en}}</p>`,
      },
      {
        code: 'EXPERIENCE_LETTER',
        nameEn: 'Experience Letter',
        nameAr: 'خطاب خبرة',
        category: 'EMPLOYMENT',
        bodyHtml: `<h2>Experience Letter / To Whom It May Concern</h2>
<p>This is to certify that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. <strong>{{employee.employee_number}}</strong> worked with <strong>{{company.name_en}}</strong> as <strong>{{employee.job_title_en}}</strong> in the <strong>{{employee.department}}</strong> department.</p>
<p>CR: {{company.cr_number}} · Date: {{document.issue_date}}</p>
<p><br/></p>
<p>________________________</p>
<p>Authorized Signatory<br/>{{company.name_en}}</p>`,
      },
      {
        code: 'EMPLOYMENT_CERT',
        nameEn: 'Employment Certificate',
        nameAr: 'شهادة عمل',
        category: 'EMPLOYMENT',
        bodyHtml: `<h2>Employment Certificate</h2>
<p>This is to certify that <strong>{{employee.full_name_en}}</strong> (employee no. {{employee.employee_number}}) is currently employed with <strong>{{company.name_en}}</strong> as <strong>{{employee.job_title_en}}</strong>.</p>
<p>Department: {{employee.department}} · Nationality: {{employee.nationality}} · Hire date: {{employee.hire_date}}</p>
<p>CR: {{company.cr_number}} · Date: {{document.issue_date}}</p>
<p><br/></p>
<p>________________________</p>
<p>HR Department<br/>{{company.name_en}}</p>`,
      },
      {
        code: 'SALARY_CERT',
        nameEn: 'Salary Certificate',
        nameAr: 'شهادة راتب',
        category: 'EMPLOYMENT',
        bodyHtml: `<h2>Salary Certificate / شهادة راتب</h2>
<p>This is to certify that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. {{employee.employee_number}} works at {{company.name_en}} / {{company.name_ar}} as {{employee.job_title_en}}.</p>
<p>Basic: {{salary.basic}} SAR · Housing: {{salary.housing}} SAR · Transport: {{salary.transport}} SAR</p>
<p>CR: {{company.cr_number}} · Date: {{document.issue_date}}</p>`,
      },
    ];
  }

  /** Ensure offer / joining / experience templates exist for the company (idempotent). */
  async ensureDefaultTemplates(companyId: string) {
    const defs = this.defaultDocumentTemplates();
    for (const t of defs) {
      const existing = await this.prisma.documentTemplate.findFirst({
        where: { companyId, code: t.code },
        orderBy: { version: 'desc' },
      });
      if (existing) continue;
      await this.prisma.documentTemplate.create({
        data: {
          companyId,
          code: t.code,
          nameEn: t.nameEn,
          nameAr: t.nameAr,
          category: t.category,
          language: 'BILINGUAL',
          bodyHtml: t.bodyHtml,
          letterhead: { layout: 'corporate', logoPosition: 'left' },
          status: 'APPROVED',
          version: 1,
        },
      });
    }
  }

  async templates(user: AuthUser) {
    assertPermission(user, 'documents.read');
    const companyId = requireCompanyId(user);
    await this.ensureDefaultTemplates(companyId);
    return this.prisma.documentTemplate.findMany({
      where: { companyId },
      orderBy: { nameEn: 'asc' },
    });
  }

  documents(user: AuthUser) {
    assertPermission(user, 'documents.read');
    return this.prisma.generatedDocument.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
        signatory: true,
        template: { select: { id: true, code: true, nameEn: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getDocument(user: AuthUser, id: string) {
    assertPermission(user, 'documents.read');
    const doc = await this.prisma.generatedDocument.findFirst({
      where: { id, companyId: requireCompanyId(user) },
      include: { employee: true, signatory: true, template: true },
    });
    if (!doc) throw new BadRequestException('Document not found');
    return doc;
  }

  signatories(user: AuthUser) {
    assertPermission(user, 'documents.read');
    return this.prisma.authorizedSignatory.findMany({
      where: { companyId: requireCompanyId(user), isActive: true },
    });
  }

  async createDocument(
    user: AuthUser,
    data: {
      templateId?: string;
      employeeId?: string;
      signatoryId?: string;
      title: string;
      bodyHtml?: string;
      language?: string;
    },
  ) {
    assertPermission(user, 'documents.write');
    const companyId = requireCompanyId(user);
    let bodyHtml = data.bodyHtml ?? '';
    let mergeSnapshot: Record<string, unknown> = {};

    if (data.templateId) {
      const template = await this.prisma.documentTemplate.findFirst({
        where: { id: data.templateId, companyId },
      });
      if (!template) throw new BadRequestException('Template not found');
      if (!bodyHtml) bodyHtml = template.bodyHtml;
    }

    if (data.employeeId) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: data.employeeId, companyId },
        include: { department: true, company: true },
      });
      if (!emp) throw new BadRequestException('Employee not found');
      const company = emp.company;
      // Keep {{tokens}} in bodyHtml so Document Studio can pick-and-drop;
      // values live in mergeSnapshot and are applied at issue/PDF time.
      mergeSnapshot = {
        'employee.full_name_en': `${emp.firstNameEn} ${emp.lastNameEn}`,
        'employee.full_name_ar': `${emp.firstNameAr ?? ''} ${emp.lastNameAr ?? ''}`.trim(),
        'employee.employee_number': emp.employeeNumber,
        'employee.job_title_en': emp.jobTitleEn,
        'employee.department': emp.department?.nameEn,
        'employee.nationality': emp.nationality,
        'employee.hire_date': emp.hireDate
          ? emp.hireDate.toISOString().slice(0, 10)
          : '',
        'employee.email': emp.email ?? '',
        'employee.phone': emp.phone ?? '',
        'company.name_en': company.nameEn,
        'company.name_ar': company.nameAr,
        'company.cr_number': company.crNumber,
        'salary.basic': emp.basicSalary,
        'salary.housing': emp.housingAllowance,
        'salary.transport': emp.transportAllowance,
        'salary.other': emp.otherAllowances,
        'document.issue_date': new Date().toISOString().slice(0, 10),
      };
    }

    return this.prisma.generatedDocument.create({
      data: {
        companyId,
        templateId: data.templateId,
        employeeId: data.employeeId,
        signatoryId: data.signatoryId,
        title: data.title,
        language: data.language ?? 'BILINGUAL',
        bodyHtml,
        mergeSnapshot: mergeSnapshot as object,
        status: 'DRAFT',
      },
    });
  }

  async saveDocument(
    user: AuthUser,
    id: string,
    bodyHtml: string,
    title?: string,
    extras?: { employeeId?: string | null; mergeSnapshot?: Record<string, unknown> },
  ) {
    assertPermission(user, 'documents.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.generatedDocument.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new BadRequestException('Document not found');
    if (['ISSUED', 'ARCHIVED'].includes(existing.status)) {
      throw new BadRequestException('Issued documents are immutable');
    }
    return this.prisma.generatedDocument.update({
      where: { id },
      data: {
        bodyHtml,
        ...(title ? { title } : {}),
        ...(extras?.employeeId !== undefined ? { employeeId: extras.employeeId } : {}),
        ...(extras?.mergeSnapshot
          ? { mergeSnapshot: extras.mergeSnapshot as object }
          : {}),
      },
    });
  }

  private applyMergeSnapshot(bodyHtml: string, snapshot: unknown): string {
    if (!snapshot || typeof snapshot !== 'object') return bodyHtml;
    let html = bodyHtml;
    for (const [key, value] of Object.entries(snapshot as Record<string, unknown>)) {
      html = html.replaceAll(`{{${key}}}`, String(value ?? ''));
    }
    return html;
  }

  async transitionDocument(user: AuthUser, id: string, status: string) {
    assertPermission(user, 'documents.write');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.generatedDocument.findFirst({
      where: { id, companyId },
    });
    if (!doc) throw new BadRequestException('Document not found');

    if (status === 'ISSUED') {
      assertPermission(user, 'documents.issue');
      const resolvedHtml = this.applyMergeSnapshot(doc.bodyHtml, doc.mergeSnapshot);
      const verificationRef = `ELECTI-${randomBytes(4).toString('hex').toUpperCase()}`;
      const contentHash = createHash('sha256').update(resolvedHtml).digest('hex');
      const pdfUrl = await this.writeDocumentPdf(id, doc.title, resolvedHtml, verificationRef);
      return this.prisma.generatedDocument.update({
        where: { id },
        data: {
          status: 'ISSUED',
          bodyHtml: resolvedHtml,
          issuedAt: new Date(),
          verificationRef,
          contentHash,
          pdfUrl,
        },
      });
    }

    return this.prisma.generatedDocument.update({
      where: { id },
      data: { status: status as never },
    });
  }

  /**
   * Email the letter (with merge fields applied) to the linked employee.
   * Optional overrideTo for testing; otherwise uses employee work/personal email.
   */
  async sendDocumentEmail(
    user: AuthUser,
    id: string,
    body?: { to?: string; note?: string },
  ) {
    assertPermission(user, 'documents.write');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.generatedDocument.findFirst({
      where: { id, companyId },
      include: {
        employee: {
          select: {
            id: true,
            firstNameEn: true,
            lastNameEn: true,
            email: true,
            personalEmail: true,
            user: { select: { email: true } },
          },
        },
        company: { select: { nameEn: true } },
      },
    });
    if (!doc) throw new BadRequestException('Document not found');
    if (!doc.employeeId || !doc.employee) {
      throw new BadRequestException(
        'Select an employee on the letter before sending',
      );
    }

    const to =
      (body?.to || '').trim() ||
      doc.employee.user?.email ||
      doc.employee.email ||
      doc.employee.personalEmail ||
      '';
    if (!to) {
      throw new BadRequestException(
        'Employee has no email address — add a work email first',
      );
    }

    const resolvedHtml = this.applyMergeSnapshot(
      doc.bodyHtml,
      doc.mergeSnapshot,
    );
    const fullName =
      `${doc.employee.firstNameEn} ${doc.employee.lastNameEn}`.trim();
    const result = await this.mail.sendDocumentLetter({
      to,
      fullName,
      title: doc.title,
      bodyHtml: resolvedHtml,
      companyName: doc.company?.nameEn,
      href: `/documents/studio/${doc.id}`,
    });

    if (!result.ok && !result.skipped) {
      throw new BadRequestException(result.error || 'Failed to send email');
    }

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: AuditAction.EXPORT,
        entityType: 'GeneratedDocument',
        entityId: doc.id,
        summary: `Emailed document "${doc.title}" to ${to}${
          result.skipped ? ' (SMTP skipped)' : ''
        }`,
        metadata: {
          to,
          skipped: Boolean(result.skipped),
          note: body?.note ?? null,
        },
      },
    });

    const recipientUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: to }, { employee: { id: doc.employeeId } }],
      },
      select: { id: true },
    });
    if (recipientUser) {
      await this.notifications.notify({
        userId: recipientUser.id,
        companyId,
        title: doc.title,
        body: `You received an official document: ${doc.title}`,
        href: '/employee/notices',
        channels: ['IN_APP'],
      });
    }

    return {
      ok: true,
      to,
      skipped: Boolean(result.skipped),
      message: result.skipped
        ? 'SMTP is not configured — email was logged but not sent'
        : `Letter emailed to ${to}`,
    };
  }

  // ——— Knowledge ———
  knowledge(user: AuthUser) {
    assertPermission(user, 'knowledge.read');
    return this.prisma.knowledgeDocument.findMany({
      where: { companyId: requireCompanyId(user) },
      orderBy: { updatedAt: 'desc' },
      include: { attachments: KNOWLEDGE_ATTACHMENT_SELECT },
    });
  }

  // ——— Knowledge / policy attachments (Word, Excel, PowerPoint, PDF, images, text…) ———

  private knowledgeAttachmentsDir(companyId: string) {
    return join(this.knowledgeStorageDir(), 'attachments', companyId);
  }

  /** Validate type by extension + file signature. Returns the canonical mime type. */
  private detectKnowledgeAttachment(buf: Buffer, originalName: string) {
    const name = String(originalName || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop()! : '';
    const spec = KNOWLEDGE_ATTACHMENT_TYPES[ext];
    if (!spec) {
      throw new BadRequestException(
        'File type not allowed. Use PDF, Word, Excel, PowerPoint, CSV/TXT, or an image (PNG/JPG/WebP).',
      );
    }
    const startsWith = (...bytes: number[]) =>
      buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);
    let ok = true;
    switch (spec.sig) {
      case 'pdf':
        ok = startsWith(0x25, 0x50, 0x44, 0x46);
        break;
      case 'zip':
        ok = startsWith(0x50, 0x4b);
        break;
      case 'ole':
        ok = startsWith(0xd0, 0xcf, 0x11, 0xe0);
        break;
      case 'png':
        ok = startsWith(0x89, 0x50, 0x4e, 0x47);
        break;
      case 'jpg':
        ok = startsWith(0xff, 0xd8, 0xff);
        break;
      case 'webp':
        ok = buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
        break;
      case 'text':
        ok = !buf.subarray(0, 4096).includes(0x00);
        break;
      case 'rtf':
        ok = buf.toString('ascii', 0, 5) === '{\\rtf';
        break;
    }
    if (!ok) throw new BadRequestException(`"${originalName}" does not look like a valid .${ext} file`);
    return { ext, mimeType: spec.mime };
  }

  async addKnowledgeAttachments(
    user: AuthUser,
    id: string,
    files: Express.Multer.File[] | undefined,
  ) {
    assertPermission(user, 'knowledge.write');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.knowledgeDocument.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!doc) throw new NotFoundException('Document not found');
    const list = (files ?? []).filter((f) => f?.buffer?.length);
    if (!list.length) throw new BadRequestException('Select at least one file to attach');

    const existing = await this.prisma.knowledgeAttachment.count({
      where: { knowledgeDocumentId: id, companyId },
    });
    if (existing + list.length > KNOWLEDGE_ATTACHMENT_MAX_PER_DOC) {
      throw new BadRequestException(
        `A policy can have at most ${KNOWLEDGE_ATTACHMENT_MAX_PER_DOC} attachments`,
      );
    }

    // Validate everything first so a bad file does not leave a half-saved batch.
    const prepared = list.map((file) => {
      if (file.buffer.length > KNOWLEDGE_ATTACHMENT_MAX_BYTES) {
        throw new BadRequestException(
          `"${file.originalname}" is larger than ${KNOWLEDGE_ATTACHMENT_MAX_BYTES / (1024 * 1024)} MB`,
        );
      }
      // multer decodes names as latin1; restore UTF-8 (Arabic file names)
      let originalName = file.originalname || 'attachment';
      try {
        const decoded = Buffer.from(originalName, 'latin1').toString('utf8');
        if (!decoded.includes('\uFFFD')) originalName = decoded;
      } catch {
        /* keep original */
      }
      const { ext, mimeType } = this.detectKnowledgeAttachment(file.buffer, originalName);
      return { file, originalName: originalName.replace(/[\\/\r\n"]/g, '_').slice(0, 200), ext, mimeType };
    });

    const dir = this.knowledgeAttachmentsDir(companyId);
    mkdirSync(dir, { recursive: true });
    const created = [];
    for (const item of prepared) {
      const storageKey = `${randomUUID().replace(/-/g, '')}.${item.ext}`;
      writeFileSync(join(dir, storageKey), item.file.buffer);
      created.push(
        await this.prisma.knowledgeAttachment.create({
          data: {
            knowledgeDocumentId: id,
            companyId,
            fileName: item.originalName,
            mimeType: item.mimeType,
            byteSize: item.file.buffer.length,
            storageKey,
            uploadedById: user.userId,
          },
          select: KNOWLEDGE_ATTACHMENT_SELECT.select,
        }),
      );
    }
    await this.prisma.knowledgeDocument.update({ where: { id }, data: { updatedAt: new Date() } });
    return created;
  }

  async resolveKnowledgeAttachment(user: AuthUser, id: string, attachmentId: string) {
    assertPermission(user, 'knowledge.read');
    const companyId = requireCompanyId(user);
    const att = await this.prisma.knowledgeAttachment.findFirst({
      where: { id: attachmentId, knowledgeDocumentId: id, companyId },
    });
    if (!att) throw new NotFoundException('Attachment not found');
    const full = join(this.knowledgeAttachmentsDir(companyId), basename(att.storageKey));
    if (!existsSync(full)) throw new NotFoundException('Attachment file is missing on the server');
    return { path: full, fileName: att.fileName, mimeType: att.mimeType, byteSize: att.byteSize };
  }

  async removeKnowledgeAttachment(user: AuthUser, id: string, attachmentId: string) {
    assertPermission(user, 'knowledge.write');
    const companyId = requireCompanyId(user);
    const att = await this.prisma.knowledgeAttachment.findFirst({
      where: { id: attachmentId, knowledgeDocumentId: id, companyId },
    });
    if (!att) throw new NotFoundException('Attachment not found');
    const full = join(this.knowledgeAttachmentsDir(companyId), basename(att.storageKey));
    if (existsSync(full)) {
      try {
        unlinkSync(full);
      } catch {
        /* DB row is removed regardless */
      }
    }
    await this.prisma.knowledgeAttachment.delete({ where: { id: att.id } });
    return { ok: true };
  }

  /** Split text into ~500-char chunks with ~50-char overlap. */
  private splitKnowledgeChunks(text: string, size = 500, overlap = 50): string[] {
    const content = text.trim();
    if (!content) return [];
    const chunks: string[] = [];
    let start = 0;
    while (start < content.length) {
      const end = Math.min(start + size, content.length);
      chunks.push(content.slice(start, end));
      if (end >= content.length) break;
      start = Math.max(0, end - overlap);
    }
    return chunks;
  }

  async indexKnowledge(user: AuthUser, id: string) {
    assertPermission(user, 'knowledge.write');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.knowledgeDocument.findFirst({
      where: { id, companyId },
    });
    if (!doc) throw new BadRequestException('Document not found');

    const pieces = this.splitKnowledgeChunks(doc.contentText ?? '');
    await this.prisma.knowledgeChunk.deleteMany({
      where: { knowledgeDocumentId: id, companyId },
    });
    if (pieces.length) {
      await this.prisma.knowledgeChunk.createMany({
        data: pieces.map((content, chunkIndex) => ({
          knowledgeDocumentId: id,
          companyId,
          chunkIndex,
          content,
        })),
      });
    }

    return { ok: true, documentId: id, chunkCount: pieces.length };
  }

  async createKnowledge(
    user: AuthUser,
    data: {
      folder: string;
      title: string;
      contentText?: string;
      language?: string;
      pdfBase64?: string;
      pdfFileName?: string;
      autoIndex?: boolean;
    },
  ) {
    assertPermission(user, 'knowledge.write');
    const created = await this.prisma.knowledgeDocument.create({
      data: {
        companyId: requireCompanyId(user),
        folder: data.folder,
        title: data.title,
        contentText: data.contentText,
        language: data.language ?? 'EN',
      },
    });
    let result = created;
    if (data.pdfBase64?.trim()) {
      this.writeKnowledgePdfFile(created.id, data.pdfBase64);
      result = await this.prisma.knowledgeDocument.update({
        where: { id: created.id },
        data: { fileUrl: `/api/knowledge/${created.id}/file` },
      });
    }
    if (data.autoIndex !== false && data.contentText != null) {
      await this.indexKnowledge(user, created.id);
    }
    return result;
  }

  async updateKnowledge(
    user: AuthUser,
    id: string,
    data: {
      folder?: string;
      title?: string;
      contentText?: string;
      language?: string;
      pdfBase64?: string;
      pdfFileName?: string;
      autoIndex?: boolean;
    },
  ) {
    assertPermission(user, 'knowledge.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.knowledgeDocument.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Document not found');

    let fileUrl: string | undefined;
    if (data.pdfBase64?.trim()) {
      this.writeKnowledgePdfFile(id, data.pdfBase64);
      fileUrl = `/api/knowledge/${id}/file`;
    }

    const updated = await this.prisma.knowledgeDocument.update({
      where: { id },
      data: {
        ...(data.folder !== undefined ? { folder: data.folder } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.contentText !== undefined ? { contentText: data.contentText } : {}),
        ...(data.language !== undefined ? { language: data.language } : {}),
        ...(fileUrl !== undefined ? { fileUrl } : {}),
      },
    });
    if (data.autoIndex !== false && data.contentText !== undefined) {
      await this.indexKnowledge(user, id);
    }
    return updated;
  }

  async deleteKnowledge(user: AuthUser, id: string) {
    assertPermission(user, 'knowledge.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.knowledgeDocument.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Document not found');
    const atts = await this.prisma.knowledgeAttachment.findMany({
      where: { knowledgeDocumentId: id, companyId },
      select: { storageKey: true },
    });
    await this.prisma.knowledgeDocument.delete({ where: { id } });
    for (const a of atts) {
      const full = join(this.knowledgeAttachmentsDir(companyId), basename(a.storageKey));
      if (existsSync(full)) {
        try {
          unlinkSync(full);
        } catch {
          /* ignore */
        }
      }
    }
    return { ok: true };
  }

  async searchKnowledge(user: AuthUser, q: string) {
    assertPermission(user, 'knowledge.read');
    const companyId = requireCompanyId(user);
    return this.prisma.knowledgeDocument.findMany({
      where: {
        companyId,
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { contentText: { contains: q, mode: 'insensitive' } },
          { folder: { contains: q, mode: 'insensitive' } },
          {
            chunks: {
              some: { content: { contains: q, mode: 'insensitive' } },
            },
          },
        ],
      },
      include: { attachments: KNOWLEDGE_ATTACHMENT_SELECT },
      take: 20,
    });
  }

  // ——— Workflows ———
  listWorkflowDelegations(user: AuthUser) {
    return this.workflowRuntime.listDelegations(user);
  }

  createWorkflowDelegation(
    user: AuthUser,
    body: {
      fromUserId?: string;
      toUserId: string;
      startsAt: string;
      endsAt: string;
      reason?: string;
    },
  ) {
    return this.workflowRuntime.createDelegation(user, body);
  }

  endWorkflowDelegation(user: AuthUser, id: string) {
    return this.workflowRuntime.endDelegation(user, id);
  }

  workflowInbox(user: AuthUser) {
    assertPermission(user, 'workflows.read');
    const companyId = requireCompanyId(user);
    const orFilter: Prisma.WorkflowInstanceWhereInput[] = [
      { assigneeUserId: user.userId },
    ];
    if (user.permissions.includes('finance.approve')) {
      orFilter.push({ assigneeRole: 'FINANCE' });
    }
    if (
      user.permissions.includes('leave.approve') ||
      user.permissions.includes('services.request.approve')
    ) {
      orFilter.push({ assigneeRole: 'HR' });
    }
    if (user.permissions.includes('leave.approve')) {
      orFilter.push({
        assigneeRole: { in: ['MANAGER', 'LINE_MANAGER', 'REPORTING_MANAGER'] },
      });
    }
    return this.prisma.workflowInstance.findMany({
      where: {
        companyId,
        status: 'PENDING',
        OR: orFilter,
      },
      include: { definition: true, actions: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  workflows(user: AuthUser) {
    assertPermission(user, 'workflows.read');
    return this.prisma.workflowDefinition.findMany({
      where: { companyId: requireCompanyId(user), isActive: true },
    });
  }

  async actWorkflow(
    user: AuthUser,
    id: string,
    action: 'APPROVE' | 'REJECT' | 'RETURN',
    comment?: string,
  ) {
    assertPermission(user, 'workflows.act');
    const companyId = requireCompanyId(user);
    const instance = await this.prisma.workflowInstance.findFirst({
      where: { id, companyId, status: 'PENDING' },
    });
    if (!instance) throw new BadRequestException('Workflow not found');

    const wfResult = await this.workflowRuntime.act({
      user,
      companyId,
      instanceId: id,
      action,
      comment,
    });

    if (!wfResult.finalized) {
      return { ok: true, pending: true, workflow: wfResult };
    }

    if (instance.entityType === 'LeaveRequest') {
      const lr = await this.prisma.leaveRequest.findFirst({
        where: { id: instance.entityId, companyId },
      });
      if (lr?.status === 'PENDING') {
        const year = lr.startDate.getUTCFullYear();
        const finalStatus =
          wfResult.status === 'APPROVED'
            ? 'APPROVED'
            : wfResult.status === 'CANCELLED'
              ? 'CANCELLED'
              : 'REJECTED';
        await this.prisma.$transaction(async (tx) => {
          await tx.leaveRequest.update({
            where: { id: lr.id },
            data: {
              status: finalStatus as never,
              reviewerNote: comment,
            },
          });
          const balance = await tx.leaveBalance.findFirst({
            where: {
              companyId,
              employeeId: lr.employeeId,
              leaveTypeId: lr.leaveTypeId,
              year,
            },
          });
          if (balance) {
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: {
                pending: { decrement: lr.days },
                ...(finalStatus === 'APPROVED'
                  ? { used: { increment: lr.days } }
                  : {}),
              },
            });
          }
          await tx.auditEvent.create({
            data: {
              userId: user.userId,
              companyId,
              action:
                finalStatus === 'APPROVED'
                  ? AuditAction.APPROVE
                  : AuditAction.REJECT,
              entityType: 'LeaveRequest',
              entityId: lr.id,
              summary: `Leave ${finalStatus.toLowerCase()} via workflow act`,
            },
          });
        });
        if (finalStatus === 'APPROVED') {
          await this.fireAutomationStub(companyId, 'LEAVE_APPROVED', {
            entityType: 'LeaveRequest',
            entityId: lr.id,
            summary: `leave approved (${lr.days} day(s))`,
          });
        }
        await this.notifyEmployeeLeaveDecisionFromWorkflow({
          companyId,
          employeeId: lr.employeeId,
          approved: finalStatus === 'APPROVED',
          cancelled: finalStatus === 'CANCELLED',
          days: Number(lr.days),
          startDate: lr.startDate,
          endDate: lr.endDate,
          leaveTypeId: lr.leaveTypeId,
          note: comment,
        });
      }
    }

    if (instance.entityType === 'ServiceRequest') {
      const sr = await this.prisma.serviceRequest.findFirst({
        where: { id: instance.entityId, companyId },
      });
      if (sr) {
        let next: string | null = null;
        if (wfResult.status === 'APPROVED') next = 'APPROVED';
        else if (wfResult.status === 'REJECTED') next = 'REJECTED';
        else if (wfResult.status === 'CANCELLED') next = 'CANCELED';
        if (next) {
          await this.prisma.serviceRequest.updateMany({
            where: {
              id: sr.id,
              companyId,
              status: { in: ['AWAITING_APPROVAL', 'SUBMITTED', 'UNDER_VALIDATION'] },
            },
            data: {
              status: next as never,
              updatedByUserId: user.userId,
              updatedAt: new Date(),
            },
          });
        }
      }
    }

    const updated = await this.prisma.workflowInstance.findFirst({
      where: { id, companyId },
      include: { definition: true },
    });
    return updated;
  }

  // ——— Recruitment ———
  jobs(user: AuthUser) {
    assertPermission(user, 'recruitment.read');
    return this.prisma.jobOpening.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        _count: { select: { applications: true } },
        campaignLinks: true,
        attachments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getJob(user: AuthUser, id: string) {
    assertPermission(user, 'recruitment.read');
    const job = await this.prisma.jobOpening.findFirst({
      where: { id, companyId: requireCompanyId(user) },
      include: {
        campaignLinks: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        attachments: { orderBy: { createdAt: 'desc' } },
        applications: {
          include: {
            candidate: {
              select: {
                id: true,
                fullNameEn: true,
                email: true,
                phone: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        _count: { select: { applications: true } },
      },
    });
    if (!job) throw new BadRequestException('Job / campaign not found');
    return job;
  }

  candidates(user: AuthUser) {
    assertPermission(user, 'recruitment.read');
    return this.prisma.candidate.findMany({
      where: { companyId: requireCompanyId(user) },
      include: { applications: { include: { job: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createJob(
    user: AuthUser,
    data: {
      titleEn: string;
      titleAr?: string;
      description: string;
      department?: string;
      requirements?: string;
      responsibilities?: string;
      benefits?: string;
      campaignCode?: string;
      campaignName?: string;
      location?: string;
      employmentType?: string;
      openingsCount?: number;
      offerSalaryMin?: number;
      offerSalaryMax?: number;
      offerCurrency?: string;
      offerHousing?: number;
      offerTransport?: number;
      offerNotes?: string;
      targetHireDate?: string;
      publishAt?: string;
      closeAt?: string;
      hiringManager?: string;
      status?: string;
      campaignLinks?: Array<{
        label: string;
        channel?: string;
        url: string;
        utmSource?: string;
        utmMedium?: string;
        utmCampaign?: string;
        isPrimary?: boolean;
        notes?: string;
      }>;
      attachments?: Array<{
        title: string;
        category: string;
        fileUrl?: string;
        notes?: string;
      }>;
    },
  ) {
    assertPermission(user, 'recruitment.write');
    const companyId = requireCompanyId(user);
    const {
      campaignLinks,
      attachments,
      targetHireDate,
      publishAt,
      closeAt,
      ...rest
    } = data;

    return this.prisma.jobOpening.create({
      data: {
        companyId,
        titleEn: rest.titleEn,
        titleAr: rest.titleAr,
        description: rest.description,
        department: rest.department,
        requirements: rest.requirements,
        responsibilities: rest.responsibilities,
        benefits: rest.benefits,
        campaignCode: rest.campaignCode,
        campaignName: rest.campaignName ?? rest.titleEn,
        location: rest.location,
        employmentType: rest.employmentType ?? 'FULL_TIME',
        openingsCount: rest.openingsCount ?? 1,
        offerSalaryMin: rest.offerSalaryMin,
        offerSalaryMax: rest.offerSalaryMax,
        offerCurrency: rest.offerCurrency ?? 'SAR',
        offerHousing: rest.offerHousing,
        offerTransport: rest.offerTransport,
        offerNotes: rest.offerNotes,
        hiringManager: rest.hiringManager,
        targetHireDate: targetHireDate ? new Date(targetHireDate) : undefined,
        publishAt: publishAt ? new Date(publishAt) : undefined,
        closeAt: closeAt ? new Date(closeAt) : undefined,
        status: rest.status ?? 'OPEN',
        campaignLinks: campaignLinks?.length
          ? {
              create: campaignLinks
                .filter((l) => l.label && l.url)
                .map((l) => ({
                  label: l.label,
                  channel: l.channel,
                  url: l.url,
                  utmSource: l.utmSource,
                  utmMedium: l.utmMedium,
                  utmCampaign: l.utmCampaign,
                  isPrimary: l.isPrimary ?? false,
                  notes: l.notes,
                })),
            }
          : undefined,
        attachments: attachments?.length
          ? {
              create: attachments
                .filter((a) => a.title)
                .map((a) => ({
                  title: a.title,
                  category: a.category || 'OTHER',
                  fileUrl: a.fileUrl,
                  notes: a.notes,
                })),
            }
          : undefined,
      },
      include: {
        campaignLinks: true,
        attachments: true,
        _count: { select: { applications: true } },
      },
    });
  }

  async updateJob(
    user: AuthUser,
    id: string,
    data: {
      titleEn?: string;
      titleAr?: string;
      description?: string;
      department?: string;
      status?: string;
      campaignName?: string;
      location?: string;
    },
  ) {
    assertPermission(user, 'recruitment.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.jobOpening.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Campaign not found');
    return this.prisma.jobOpening.update({
      where: { id },
      data: {
        ...(data.titleEn !== undefined ? { titleEn: data.titleEn } : {}),
        ...(data.titleAr !== undefined ? { titleAr: data.titleAr } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.status !== undefined ? { status: data.status as never } : {}),
        ...(data.campaignName !== undefined ? { campaignName: data.campaignName } : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
      },
    });
  }

  async deleteJob(user: AuthUser, id: string) {
    assertPermission(user, 'recruitment.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.jobOpening.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Campaign not found');
    await this.prisma.jobOpening.delete({ where: { id } });
    return { ok: true };
  }

  async updateCandidateResume(user: AuthUser, id: string, resumeText: string) {
    assertPermission(user, 'recruitment.write');
    const companyId = requireCompanyId(user);
    const candidate = await this.prisma.candidate.findFirst({
      where: { id, companyId },
    });
    if (!candidate) throw new BadRequestException('Candidate not found');
    return this.prisma.candidate.update({
      where: { id },
      data: { resumeText: resumeText ?? '' },
    });
  }

  async screenCandidate(
    user: AuthUser,
    data: { candidateId: string; jobId: string },
  ) {
    assertPermission(user, 'recruitment.write');
    const companyId = requireCompanyId(user);
    const [candidate, job] = await Promise.all([
      this.prisma.candidate.findFirst({ where: { id: data.candidateId, companyId } }),
      this.prisma.jobOpening.findFirst({ where: { id: data.jobId, companyId } }),
    ]);
    if (!candidate || !job) throw new BadRequestException('Candidate or job not found');

    const resumeRaw = candidate.resumeText ?? '';
    const resume = resumeRaw.toLowerCase();
    const reqWords = `${job.requirements ?? ''} ${job.description}`
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 4);
    const matched = [...new Set(reqWords.filter((w) => resume.includes(w)))].slice(0, 12);
    const missing = [...new Set(reqWords.filter((w) => !resume.includes(w)))].slice(0, 8);
    const score = Math.min(95, Math.round((matched.length / Math.max(reqWords.length, 1)) * 100));

    let aiReview: {
      summary: string;
      scoreRubric: { skillMatch: number; note: string };
      matchedSkills: string[];
      missingRequirements: string[];
      interviewQuestions: string[];
      requiresHumanDecision: boolean;
      provider: string;
    } = {
      summary: `Evidence-based review for ${candidate.fullNameEn} vs ${job.titleEn}`,
      scoreRubric: {
        skillMatch: score,
        note: 'Keyword match baseline; human decision required',
      },
      matchedSkills: matched,
      missingRequirements: missing,
      interviewQuestions: [
        `Describe your experience related to: ${matched[0] ?? job.titleEn}`,
        'Walk through a recent project outcome and metrics.',
      ],
      requiresHumanDecision: true,
      provider: 'local-rules',
    };

    if (process.env.OPENAI_API_KEY && resumeRaw.trim()) {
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
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'You are an ELECTI HR recruiting assistant. Return JSON only with keys: summary (string), skillMatch (0-100 number), matchedSkills (string[]), missingRequirements (string[]), interviewQuestions (string[2-4]). Do not invent experience not in the resume. Never auto-reject; requiresHumanDecision is always true.',
              },
              {
                role: 'user',
                content: `Job: ${job.titleEn}\nRequirements: ${job.requirements ?? ''}\nDescription: ${job.description}\n\nCandidate: ${candidate.fullNameEn}\nResume:\n${resumeRaw.slice(0, 8000)}`,
              },
            ],
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? '{}') as {
            summary?: string;
            skillMatch?: number;
            matchedSkills?: string[];
            missingRequirements?: string[];
            interviewQuestions?: string[];
          };
          aiReview = {
            summary: parsed.summary ?? aiReview.summary,
            scoreRubric: {
              skillMatch: Number(parsed.skillMatch ?? score),
              note: 'OpenAI review; does not auto-reject',
            },
            matchedSkills: parsed.matchedSkills ?? matched,
            missingRequirements: parsed.missingRequirements ?? missing,
            interviewQuestions: parsed.interviewQuestions ?? aiReview.interviewQuestions,
            requiresHumanDecision: true,
            provider: 'openai',
          };
        }
      } catch {
        // keep local-rules review
      }
    }

    return this.prisma.application.upsert({
      where: {
        jobId_candidateId: { jobId: data.jobId, candidateId: data.candidateId },
      },
      create: {
        jobId: data.jobId,
        candidateId: data.candidateId,
        status: 'SCREENED',
        aiReview,
      },
      update: { aiReview, status: 'SCREENED' },
    });
  }

  // ——— Simple list CRUD domains ———
  onboarding(user: AuthUser) {
    assertPermission(user, 'onboarding.read');
    return this.prisma.onboardingTask.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  async updateOnboarding(user: AuthUser, id: string, status: string) {
    assertPermission(user, 'onboarding.write');
    return this.prisma.onboardingTask.updateMany({
      where: { id, companyId: requireCompanyId(user) },
      data: { status },
    });
  }

  offboarding(user: AuthUser) {
    assertPermission(user, 'offboarding.read');
    return this.prisma.offboardingCase.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOffboarding(
    user: AuthUser,
    data: { employeeId: string; lastWorkingDay: string; reason?: string },
  ) {
    assertPermission(user, 'offboarding.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    return this.prisma.offboardingCase.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        lastWorkingDay: new Date(data.lastWorkingDay),
        reason: data.reason,
        status: 'IN_PROGRESS',
      },
    });
  }

  async updateOffboarding(
    user: AuthUser,
    id: string,
    data: { lastWorkingDay?: string; reason?: string; status?: string },
  ) {
    assertPermission(user, 'offboarding.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.offboardingCase.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Case not found');
    return this.prisma.offboardingCase.update({
      where: { id },
      data: {
        ...(data.lastWorkingDay ? { lastWorkingDay: new Date(data.lastWorkingDay) } : {}),
        ...(data.reason !== undefined ? { reason: data.reason } : {}),
        ...(data.status !== undefined ? { status: data.status as never } : {}),
      },
    });
  }

  async deleteOffboarding(user: AuthUser, id: string) {
    assertPermission(user, 'offboarding.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.offboardingCase.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Case not found');
    await this.prisma.offboardingCase.delete({ where: { id } });
    return { ok: true };
  }

  assets(user: AuthUser) {
    assertPermission(user, 'assets.read');
    return this.prisma.asset.findMany({
      where: { companyId: requireCompanyId(user) },
      include: { assignments: { where: { returnedAt: null }, include: { employee: true } } },
      orderBy: { assetTag: 'asc' },
    });
  }

  async createAsset(
    user: AuthUser,
    data: { assetTag: string; name: string; category: string },
  ) {
    assertPermission(user, 'assets.write');
    return this.prisma.asset.create({
      data: {
        companyId: requireCompanyId(user),
        assetTag: data.assetTag,
        name: data.name,
        category: data.category,
        status: 'AVAILABLE',
      },
    });
  }

  async updateAsset(
    user: AuthUser,
    id: string,
    data: { assetTag?: string; name?: string; category?: string; status?: string },
  ) {
    assertPermission(user, 'assets.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.asset.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Asset not found');
    return this.prisma.asset.update({
      where: { id },
      data: {
        ...(data.assetTag !== undefined ? { assetTag: data.assetTag } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.status !== undefined ? { status: data.status as never } : {}),
      },
    });
  }

  async deleteAsset(user: AuthUser, id: string) {
    assertPermission(user, 'assets.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.asset.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Asset not found');
    await this.prisma.assetAssignment.deleteMany({ where: { assetId: id } });
    await this.prisma.asset.delete({ where: { id } });
    return { ok: true };
  }

  training(user: AuthUser) {
    assertPermission(user, 'training.read');
    return this.prisma.trainingCourse.findMany({
      where: { companyId: requireCompanyId(user) },
      include: { records: true },
    });
  }

  async createTraining(
    user: AuthUser,
    data: { code: string; titleEn: string; titleAr?: string; mandatory?: boolean },
  ) {
    assertPermission(user, 'training.write');
    return this.prisma.trainingCourse.create({
      data: {
        companyId: requireCompanyId(user),
        code: data.code,
        titleEn: data.titleEn,
        titleAr: data.titleAr,
        mandatory: data.mandatory ?? false,
      },
    });
  }

  async updateTraining(
    user: AuthUser,
    id: string,
    data: { code?: string; titleEn?: string; titleAr?: string; mandatory?: boolean },
  ) {
    assertPermission(user, 'training.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.trainingCourse.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Course not found');
    return this.prisma.trainingCourse.update({
      where: { id },
      data: {
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.titleEn !== undefined ? { titleEn: data.titleEn } : {}),
        ...(data.titleAr !== undefined ? { titleAr: data.titleAr } : {}),
        ...(data.mandatory !== undefined ? { mandatory: data.mandatory } : {}),
      },
    });
  }

  async deleteTraining(user: AuthUser, id: string) {
    assertPermission(user, 'training.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.trainingCourse.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Course not found');
    await this.prisma.trainingRecord.deleteMany({ where: { courseId: id } });
    await this.prisma.trainingCourse.delete({ where: { id } });
    return { ok: true };
  }

  performance(user: AuthUser) {
    assertPermission(user, 'performance.read');
    return this.prisma.performanceGoal.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
    });
  }

  async createGoal(
    user: AuthUser,
    data: { employeeId: string; title: string; cycle: string },
  ) {
    assertPermission(user, 'performance.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    return this.prisma.performanceGoal.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        title: data.title,
        cycle: data.cycle,
        status: 'ACTIVE',
      },
    });
  }

  async updateGoal(
    user: AuthUser,
    id: string,
    data: { title?: string; cycle?: string; progress?: number; status?: string },
  ) {
    assertPermission(user, 'performance.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.performanceGoal.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Goal not found');
    return this.prisma.performanceGoal.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.cycle !== undefined ? { cycle: data.cycle } : {}),
        ...(data.progress !== undefined ? { progress: data.progress } : {}),
        ...(data.status !== undefined ? { status: data.status as never } : {}),
      },
    });
  }

  async deleteGoal(user: AuthUser, id: string) {
    assertPermission(user, 'performance.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.performanceGoal.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Goal not found');
    await this.prisma.performanceGoal.delete({ where: { id } });
    return { ok: true };
  }

  finance(user: AuthUser) {
    assertPermission(user, 'finance.read');
    return this.prisma.expenseClaim.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createExpense(
    user: AuthUser,
    data: { employeeId: string; title: string; amount: number; currency?: string },
  ) {
    assertPermission(user, 'finance.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    return this.prisma.expenseClaim.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        title: data.title,
        amount: data.amount,
        currency: data.currency ?? 'SAR',
        status: 'PENDING',
      },
    });
  }

  async decideExpense(user: AuthUser, id: string, approve: boolean) {
    assertPermission(user, 'finance.approve');
    return this.prisma.expenseClaim.updateMany({
      where: { id, companyId: requireCompanyId(user), status: 'PENDING' },
      data: { status: approve ? 'APPROVED' : 'REJECTED' },
    });
  }

  async updateExpense(
    user: AuthUser,
    id: string,
    data: { title?: string; amount?: number; currency?: string },
  ) {
    assertPermission(user, 'finance.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.expenseClaim.findFirst({
      where: { id, companyId, status: 'PENDING' },
    });
    if (!existing) throw new BadRequestException('Pending claim not found');
    return this.prisma.expenseClaim.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.amount !== undefined ? { amount: data.amount } : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
      },
    });
  }

  async deleteExpense(user: AuthUser, id: string) {
    assertPermission(user, 'finance.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.expenseClaim.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Claim not found');
    await this.prisma.expenseClaim.delete({ where: { id } });
    return { ok: true };
  }

  employeeRelations(user: AuthUser) {
    assertPermission(user, 'employee_relations.read');
    return this.prisma.employeeCase.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        employee: {
          select: { id: true, employeeNumber: true, firstNameEn: true, lastNameEn: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCase(
    user: AuthUser,
    data: { employeeId: string; caseType: string; title: string; severity?: string; notes?: string },
  ) {
    assertPermission(user, 'employee_relations.write');
    const companyId = requireCompanyId(user);
    await this.assertEmployeeInCompany(companyId, data.employeeId);
    const created = await this.prisma.employeeCase.create({
      data: {
        companyId,
        employeeId: data.employeeId,
        caseType: data.caseType,
        title: data.title,
        severity: data.severity ?? 'MEDIUM',
        notes: data.notes,
        status: 'OPEN',
      },
    });
    await this.notifyEmployeeOfCase(companyId, created.id, 'CREATED');
    return created;
  }

  async updateCase(
    user: AuthUser,
    id: string,
    data: {
      caseType?: string;
      title?: string;
      severity?: string;
      notes?: string;
      status?: string;
    },
  ) {
    assertPermission(user, 'employee_relations.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.employeeCase.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Case not found');
    const updated = await this.prisma.employeeCase.update({
      where: { id },
      data: {
        ...(data.caseType !== undefined ? { caseType: data.caseType } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.severity !== undefined ? { severity: data.severity } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.status !== undefined ? { status: data.status as never } : {}),
      },
    });
    if (
      data.status !== undefined &&
      data.status !== existing.status &&
      ['CLOSED', 'RESOLVED', 'OPEN'].includes(String(data.status).toUpperCase())
    ) {
      await this.notifyEmployeeOfCase(companyId, updated.id, 'UPDATED');
    }
    return updated;
  }

  private async notifyEmployeeOfCase(
    companyId: string,
    caseId: string,
    kind: 'CREATED' | 'UPDATED',
  ) {
    const row = await this.prisma.employeeCase.findFirst({
      where: { id: caseId, companyId },
      include: {
        employee: {
          select: {
            userId: true,
            firstNameEn: true,
            lastNameEn: true,
            email: true,
            personalEmail: true,
            user: { select: { email: true } },
          },
        },
      },
    });
    if (!row) return;

    const type = String(row.caseType || '').toUpperCase();
    const isNoticeLike = ['NOTICE', 'WARNING', 'MEMO', 'DECISION', 'VIOLATION'].some((t) =>
      type.includes(t),
    );
    if (!isNoticeLike && kind === 'CREATED') {
      // Still notify for any ER case that touches the employee
    }

    const href =
      type.includes('MEMO')
        ? '/employee/memos'
        : type.includes('VIOLATION') || type.includes('DISCIPLINARY')
          ? '/employee/violations'
          : type.includes('DECISION')
            ? '/employee/decisions'
            : '/employee/notices';
    const title =
      kind === 'CREATED'
        ? `HR ${row.caseType}: ${row.title}`
        : `HR update — ${row.caseType}: ${row.title}`;
    const body =
      row.notes?.trim() ||
      (kind === 'CREATED'
        ? `HR issued a ${row.caseType.toLowerCase()} for your record.`
        : `Your ${row.caseType.toLowerCase()} case was updated (${row.status}).`);

    if (row.employee.userId) {
      await this.notifications.notify({
        userId: row.employee.userId,
        companyId,
        title,
        body,
        href,
        templateCode: 'HR_CASE_NOTICE',
        channels: ['IN_APP', 'EMAIL'],
        dedupeKey: `case:${caseId}:${kind}:${row.status}`,
      });
    } else {
      const to =
        row.employee.user?.email ||
        row.employee.email ||
        row.employee.personalEmail;
      if (to) {
        void this.mail.sendNotification({
          to,
          subject: title,
          body,
          href,
          eyebrow: 'Employee relations',
          tone: 'warning',
        });
      }
    }
  }

  async deleteCase(user: AuthUser, id: string) {
    assertPermission(user, 'employee_relations.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.employeeCase.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Case not found');
    await this.prisma.employeeCase.delete({ where: { id } });
    return { ok: true };
  }

  async deleteDocument(user: AuthUser, id: string) {
    assertPermission(user, 'documents.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.generatedDocument.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Document not found');
    if (existing.status === 'ISSUED') {
      throw new BadRequestException('Issued documents cannot be deleted — archive instead');
    }
    await this.prisma.generatedDocument.delete({ where: { id } });
    return { ok: true };
  }

  async selfService(user: AuthUser) {
    assertPermission(user, 'self_service.read');
    const companyId = requireCompanyId(user);
    const employee = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    if (!employee) {
      throw new ForbiddenException(
        'No employee profile linked to this user. Self-service requires a user→employee mapping.',
      );
    }
    return this.selfServiceForEmployee(companyId, employee.id);
  }

  /** Wave 7 — employee may update non-sensitive personal fields only */
  async selfServiceUpdateProfile(
    user: AuthUser,
    data: {
      personalEmail?: string;
      phone?: string;
      phoneSecondary?: string;
      whatsapp?: string;
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      region?: string;
      postalCode?: string;
      emergencyName?: string;
      emergencyPhone?: string;
      emergencyRelation?: string;
    },
  ) {
    assertPermission(user, 'self_service.read');
    const companyId = requireCompanyId(user);
    const employee = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    if (!employee) {
      throw new ForbiddenException('No employee profile linked to this user');
    }

    await this.prisma.employee.update({
      where: { id: employee.id },
      data: {
        ...(data.personalEmail !== undefined
          ? { personalEmail: data.personalEmail }
          : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.phoneSecondary !== undefined
          ? { phoneSecondary: data.phoneSecondary }
          : {}),
        ...(data.whatsapp !== undefined ? { whatsapp: data.whatsapp } : {}),
        ...(data.addressLine1 !== undefined
          ? { addressLine1: data.addressLine1 }
          : {}),
        ...(data.addressLine2 !== undefined
          ? { addressLine2: data.addressLine2 }
          : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.region !== undefined ? { region: data.region } : {}),
        ...(data.postalCode !== undefined ? { postalCode: data.postalCode } : {}),
      },
    });

    if (data.emergencyName && data.emergencyPhone) {
      const primary = await this.prisma.employeeEmergencyContact.findFirst({
        where: { employeeId: employee.id, isPrimary: true },
      });
      if (primary) {
        await this.prisma.employeeEmergencyContact.update({
          where: { id: primary.id },
          data: {
            name: data.emergencyName,
            phone: data.emergencyPhone,
            relation: data.emergencyRelation,
          },
        });
      } else {
        await this.prisma.employeeEmergencyContact.create({
          data: {
            employeeId: employee.id,
            name: data.emergencyName,
            phone: data.emergencyPhone,
            relation: data.emergencyRelation,
            isPrimary: true,
          },
        });
      }
    }

    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId: employee.id,
        eventType: 'SELF_PROFILE_UPDATE',
        summary: 'Employee updated personal profile via self-service',
        actorUserId: user.userId,
      },
    });

    return this.selfServiceForEmployee(companyId, employee.id);
  }

  private async selfServiceForEmployee(companyId: string, employeeId: string) {
    const now = new Date();
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const today = this.riyadhDateOnly(now);

    const [
      employee,
      leaveBalances,
      leaveRequests,
      payslips,
      attendance,
      punches,
      serviceRequests,
      cases,
      yearRecords,
      monthRecords,
      todayRecord,
      shiftAssignments,
    ] = await Promise.all([
      this.prisma.employee.findFirst({
        where: { id: employeeId, companyId },
        include: {
          department: { select: { code: true, nameEn: true, nameAr: true } },
          branch: { select: { code: true, nameEn: true, nameAr: true } },
        },
      }),
      this.ensureEmployeeLeaveBalances(companyId, employeeId).then(() =>
        this.prisma.leaveBalance.findMany({
          where: { employeeId },
          include: { leaveType: true },
          orderBy: [{ year: 'desc' }, { leaveType: { nameEn: 'asc' } }],
        }),
      ),
      this.prisma.leaveRequest.findMany({
        where: { employeeId },
        include: { leaveType: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.payslip.findMany({
        where: { employeeId },
        orderBy: { issuedAt: 'desc' },
        take: 12,
      }),
      this.prisma.attendanceRecord.findMany({
        where: { employeeId, companyId },
        orderBy: { workDate: 'desc' },
        take: 62,
      }),
      this.prisma.attendancePunchEvent.findMany({
        where: { employeeId, companyId },
        orderBy: { punchedAtUtc: 'desc' },
        take: 40,
      }),
      this.prisma.serviceRequest.findMany({
        where: { employeeId, companyId },
        include: {
          ServiceDefinition: {
            select: { code: true, nameEn: true, nameAr: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.employeeCase.findMany({
        where: { companyId, employeeId },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      this.prisma.attendanceRecord.findMany({
        where: { employeeId, companyId, workDate: { gte: yearStart } },
        select: { status: true, workDate: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { employeeId, companyId, workDate: { gte: monthStart } },
        select: { status: true, workDate: true },
      }),
      this.prisma.attendanceRecord.findFirst({
        where: { employeeId, companyId, workDate: today },
      }),
      this.prisma.shiftAssignment.findMany({
        where: { employeeId },
        include: { shift: true },
        orderBy: { effectiveFrom: 'desc' },
        take: 10,
      }),
    ]);

    const summarize = (
      rows: Array<{ status: string }>,
    ): { present: number; absent: number; leave: number; other: number } => {
      let present = 0;
      let absent = 0;
      let leave = 0;
      let other = 0;
      for (const r of rows) {
        const s = String(r.status || '').toUpperCase();
        if (s === 'PRESENT' || s === 'LATE' || s === 'HALF_DAY') present += 1;
        else if (s === 'ABSENT') absent += 1;
        else if (s.includes('LEAVE')) leave += 1;
        else other += 1;
      }
      return { present, absent, leave, other };
    };

    const prevByType = new Map<string, { entitled: number; used: number; pending: number }>();
    for (const b of leaveBalances) {
      prevByType.set(`${b.leaveTypeId}:${b.year}`, {
        entitled: Number(b.entitled),
        used: Number(b.used),
        pending: Number(b.pending),
      });
    }

    return {
      employee,
      leaveBalances: leaveBalances.map((b) => {
        const prev = prevByType.get(`${b.leaveTypeId}:${b.year - 1}`);
        const carriedForward = prev
          ? Math.max(0, prev.entitled - prev.used - prev.pending)
          : 0;
        return {
          ...b,
          carriedForward,
        };
      }),
      leaveRequests,
      payslips,
      attendance,
      punches,
      shiftAssignments,
      cases,
      serviceRequests: serviceRequests.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber,
        status: r.status,
        fulfillmentStatus: r.fulfillmentStatus,
        serviceCode: r.serviceCode,
        createdAt: r.createdAt,
        definition: r.ServiceDefinition ?? {
          code: r.serviceCode,
          nameEn: r.serviceCode,
          nameAr: r.serviceCode,
        },
      })),
      attendanceSummary: {
        today: {
          date: today.toISOString().slice(0, 10),
          status: todayRecord?.status ?? 'NO_RECORD',
          checkInAt: todayRecord?.checkInAt ?? null,
          checkOutAt: todayRecord?.checkOutAt ?? null,
          present: todayRecord && /PRESENT|LATE|HALF/i.test(todayRecord.status) ? 1 : 0,
          absent: todayRecord && /ABSENT/i.test(todayRecord.status) ? 1 : 0,
        },
        month: {
          ...summarize(monthRecords),
          label: monthStart.toISOString().slice(0, 7),
        },
        year: {
          ...summarize(yearRecords),
          label: String(now.getUTCFullYear()),
        },
      },
    };
  }

  /** Ensure current-year LeaveBalance rows exist for every active leave type. */
  private async ensureEmployeeLeaveBalances(
    companyId: string,
    employeeId: string,
  ) {
    const year = new Date().getUTCFullYear();
    const [types, existing] = await Promise.all([
      this.prisma.leaveType.findMany({
        where: { companyId, isActive: true },
        select: { id: true, annualQuota: true },
      }),
      this.prisma.leaveBalance.findMany({
        where: { companyId, employeeId, year },
        select: { leaveTypeId: true },
      }),
    ]);
    const have = new Set(existing.map((b) => b.leaveTypeId));
    const missing = types.filter((t) => !have.has(t.id));
    if (missing.length === 0) return;
    await this.prisma.leaveBalance.createMany({
      data: missing.map((t) => ({
        companyId,
        employeeId,
        leaveTypeId: t.id,
        year,
        entitled: t.annualQuota != null ? Number(t.annualQuota) : 0,
        used: 0,
        pending: 0,
      })),
      skipDuplicates: true,
    });
  }

  whatsapp(user: AuthUser) {
    assertPermission(user, 'communications.read');
    return this.prisma.whatsappConversation.findMany({
      where: { companyId: requireCompanyId(user) },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  // ——— WhatsApp automation rules ———
  listAutomationRules(user: AuthUser) {
    assertPermission(user, 'communications.read');
    return this.prisma.automationRule.findMany({
      where: { companyId: requireCompanyId(user) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAutomationRule(
    user: AuthUser,
    data: {
      name: string;
      triggerType: string;
      channel?: string;
      templateKey: string;
      isActive?: boolean;
      config?: Record<string, unknown> | null;
    },
  ) {
    assertPermission(user, 'communications.write');
    return this.prisma.automationRule.create({
      data: {
        companyId: requireCompanyId(user),
        name: data.name,
        triggerType: data.triggerType,
        channel: data.channel ?? 'WHATSAPP',
        templateKey: data.templateKey,
        isActive: data.isActive ?? true,
        config: (data.config ?? undefined) as object | undefined,
      },
    });
  }

  async updateAutomationRule(
    user: AuthUser,
    id: string,
    data: {
      name?: string;
      triggerType?: string;
      channel?: string;
      templateKey?: string;
      isActive?: boolean;
      config?: Record<string, unknown> | null;
    },
  ) {
    assertPermission(user, 'communications.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.automationRule.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Automation rule not found');
    return this.prisma.automationRule.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.triggerType !== undefined ? { triggerType: data.triggerType } : {}),
        ...(data.channel !== undefined ? { channel: data.channel } : {}),
        ...(data.templateKey !== undefined ? { templateKey: data.templateKey } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.config !== undefined
          ? { config: (data.config ?? undefined) as object | undefined }
          : {}),
      },
    });
  }

  async deleteAutomationRule(user: AuthUser, id: string) {
    assertPermission(user, 'communications.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.automationRule.findFirst({ where: { id, companyId } });
    if (!existing) throw new BadRequestException('Automation rule not found');
    await this.prisma.automationRule.delete({ where: { id } });
    return { ok: true };
  }

  private async notifyEmployeeLeaveDecisionFromWorkflow(input: {
    companyId: string;
    employeeId: string;
    approved: boolean;
    cancelled?: boolean;
    days: number;
    startDate: Date;
    endDate: Date;
    leaveTypeId?: string;
    note?: string | null;
  }) {
    const emp = await this.prisma.employee.findFirst({
      where: { id: input.employeeId, companyId: input.companyId },
      select: {
        firstNameEn: true,
        lastNameEn: true,
        email: true,
        personalEmail: true,
        userId: true,
        user: { select: { email: true } },
      },
    });
    if (!emp) return;

    let leaveTypeName: string | undefined;
    if (input.leaveTypeId) {
      const lt = await this.prisma.leaveType.findFirst({
        where: { id: input.leaveTypeId },
        select: { nameEn: true },
      });
      leaveTypeName = lt?.nameEn;
    }

    const fullName = `${emp.firstNameEn} ${emp.lastNameEn}`.trim();
    const dateSummary = `${input.startDate.toISOString().slice(0, 10)} → ${input.endDate
      .toISOString()
      .slice(0, 10)}`;
    const title = input.cancelled
      ? 'Leave returned'
      : input.approved
        ? 'Leave approved'
        : 'Leave rejected';
    const body =
      input.note ||
      (input.cancelled
        ? 'Your leave request was returned'
        : input.approved
          ? 'Your leave was approved'
          : 'Your leave was rejected');

    if (emp.userId) {
      await this.notifications.notify({
        userId: emp.userId,
        companyId: input.companyId,
        title,
        body: `${body} (${dateSummary}, ${input.days} day(s))`,
        href: '/employee/leaves',
        templateCode: input.cancelled
          ? 'LEAVE_RETURNED'
          : input.approved
            ? 'LEAVE_APPROVED'
            : 'LEAVE_REJECTED',
        channels: ['IN_APP'],
      });
    }

    const to = emp.user?.email || emp.email || emp.personalEmail;
    if (to && !input.cancelled) {
      void this.mail.sendLeaveDecision({
        to,
        fullName,
        approved: input.approved,
        days: input.days,
        dateSummary,
        leaveTypeName,
        note: input.note ?? undefined,
        href: '/employee/leaves',
      });
    }
  }

  /** Stub: when a trigger fires, log + notify that WA automation would send */
  async fireAutomationStub(
    companyId: string,
    triggerType: string,
    context: { entityType?: string; entityId?: string; summary?: string },
  ) {
    const rules = await this.prisma.automationRule.findMany({
      where: { companyId, triggerType, isActive: true, channel: 'WHATSAPP' },
    });
    if (rules.length === 0) return;

    const memberships = await this.prisma.companyMembership.findMany({
      where: { companyId, status: 'ACTIVE' },
      select: { userId: true },
      take: 5,
    });

    for (const rule of rules) {
      // eslint-disable-next-line no-console
      console.log(
        `[automation] would send WA template=${rule.templateKey} trigger=${triggerType}`,
        context,
      );
      for (const m of memberships) {
        await this.notifications.notify({
          userId: m.userId,
          companyId,
          title: 'Automation would send WA',
          body: `${rule.name} (${rule.templateKey}) · ${context.summary ?? triggerType}`,
          href: '/communications',
        });
      }
    }
  }

  async sendWhatsapp(user: AuthUser, conversationId: string, body: string) {
    assertPermission(user, 'communications.write');
    const companyId = requireCompanyId(user);
    const convo = await this.prisma.whatsappConversation.findFirst({
      where: { id: conversationId, companyId },
    });
    if (!convo) throw new BadRequestException('Conversation not found');

    const connected = Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
    const status = connected ? 'SENT' : 'QUEUED_DEMO';
    const msg = await this.prisma.whatsappMessage.create({
      data: {
        conversationId,
        direction: 'OUT',
        body,
        status,
        providerId: connected ? `wa_${Date.now()}` : null,
      },
    });
    return {
      message: msg,
      integration: connected
        ? { status: 'Connected' }
        : { status: 'Not connected', detail: 'Set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID' },
    };
  }

  verifyWhatsappWebhook(query: {
    'hub.mode'?: string;
    'hub.verify_token'?: string;
    'hub.challenge'?: string;
  }) {
    const mode = query['hub.mode'];
    const token = query['hub.verify_token'];
    const challenge = query['hub.challenge'];
    const expected = process.env.WHATSAPP_VERIFY_TOKEN;
    if (!expected) {
      throw new BadRequestException(
        'WHATSAPP_VERIFY_TOKEN is not configured; webhook verification disabled',
      );
    }
    if (mode === 'subscribe' && token === expected && challenge) {
      return challenge;
    }
    throw new BadRequestException('Webhook verification failed');
  }

  async handleWhatsappWebhook(body: {
    object?: string;
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<{
            from?: string;
            id?: string;
            text?: { body?: string };
            type?: string;
          }>;
          contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        };
      }>;
    }>;
  }) {
    if (body?.object !== 'whatsapp_business_account' && body?.object !== 'whatsapp') {
      return { ok: true };
    }

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const message of change.value?.messages ?? []) {
          const phone = message.from;
          if (!phone) continue;
          const text =
            message.text?.body ??
            (message.type ? `[${message.type}]` : '[incoming]');
          const conversation = await this.prisma.whatsappConversation.findFirst({
            where: {
              OR: [
                { phone },
                { phone: { endsWith: phone.slice(-9) } },
                { phone: { contains: phone.replace(/\D/g, '').slice(-9) } },
              ],
            },
            orderBy: { updatedAt: 'desc' },
          });
          if (!conversation) continue;
          await this.prisma.whatsappMessage.create({
            data: {
              conversationId: conversation.id,
              direction: 'IN',
              body: text,
              status: 'RECEIVED',
              providerId: message.id ?? null,
            },
          });
          await this.prisma.whatsappConversation.update({
            where: { id: conversation.id },
            data: { updatedAt: new Date() },
          });
        }
      }
    }
    return { ok: true };
  }

  async verifyDocumentPublic(ref: string) {
    const doc = await this.prisma.generatedDocument.findFirst({
      where: { verificationRef: ref, status: 'ISSUED' },
      select: {
        title: true,
        issuedAt: true,
        contentHash: true,
        company: { select: { nameEn: true, nameAr: true } },
      },
    });
    if (!doc) throw new NotFoundException('Document not found');
    return {
      title: doc.title,
      issuedAt: doc.issuedAt,
      companyName: doc.company.nameEn,
      companyNameAr: doc.company.nameAr,
      contentHash: doc.contentHash,
    };
  }

  async analyticsOverview(user: AuthUser) {
    assertPermission(user, 'dashboard.read');
    const companyId = requireCompanyId(user);

    const months = this.last12MonthKeys();
    const monthStart = months[0].start;

    const [
      employees,
      saudi,
      expat,
      leavePending,
      openJobs,
      complianceOpen,
      payrollLocked,
      openTickets,
      attendanceToday,
      empRows,
      leaveRows,
      attendanceRows,
      applications,
      expenseRows,
      payrollItems,
    ] = await Promise.all([
      this.prisma.employee.count({ where: { companyId, deletedAt: null } }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, workforceType: 'SAUDI' },
      }),
      this.prisma.employee.count({
        where: { companyId, deletedAt: null, workforceType: 'EXPAT' },
      }),
      this.prisma.leaveRequest.count({
        where: { companyId, status: 'PENDING' },
      }),
      this.prisma.jobOpening.count({
        where: { companyId, status: 'OPEN' },
      }),
      this.prisma.complianceTask.count({
        where: { companyId, status: 'OPEN' },
      }),
      this.prisma.payrollRun.count({
        where: { companyId, status: 'LOCKED' },
      }),
      this.prisma.supportTicket.count({
        where: { companyId, status: { in: ['Open', 'In Progress'] } },
      }),
      this.prisma.attendanceRecord.count({
        where: {
          companyId,
          workDate: new Date(new Date().toISOString().slice(0, 10)),
          status: 'PRESENT',
        },
      }),
      this.prisma.employee.findMany({
        where: { companyId, deletedAt: null },
        select: {
          workforceType: true,
          departmentId: true,
          createdAt: true,
          department: { select: { id: true, nameEn: true, nameAr: true } },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: { companyId, createdAt: { gte: monthStart } },
        select: { createdAt: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { companyId, workDate: { gte: monthStart } },
        select: { workDate: true, status: true },
      }),
      this.prisma.application.findMany({
        where: { job: { companyId } },
        select: { status: true },
      }),
      this.prisma.expenseClaim.findMany({
        where: { companyId, createdAt: { gte: monthStart } },
        select: { createdAt: true, amount: true, status: true },
      }),
      this.prisma.payrollRunItem.findMany({
        where: {
          run: { companyId, createdAt: { gte: monthStart } },
        },
        select: { netPay: true, run: { select: { createdAt: true } } },
      }),
    ]);

    const deptMap = new Map<
      string,
      {
        departmentId: string | null;
        nameEn: string;
        nameAr: string;
        saudi: number;
        expat: number;
        count: number;
      }
    >();
    for (const emp of empRows) {
      const key = emp.departmentId ?? 'unassigned';
      const row = deptMap.get(key) ?? {
        departmentId: emp.departmentId,
        nameEn: emp.department?.nameEn ?? 'Unassigned',
        nameAr: emp.department?.nameAr ?? 'غير معيّن',
        saudi: 0,
        expat: 0,
        count: 0,
      };
      row.count += 1;
      if (emp.workforceType === 'SAUDI') row.saudi += 1;
      else row.expat += 1;
      deptMap.set(key, row);
    }

    const monthlyLeaveRequests = months.map(
      (m) =>
        leaveRows.filter((r) => r.createdAt >= m.start && r.createdAt < m.end)
          .length,
    );

    const monthlyHeadcount = months.map(
      (m) => empRows.filter((e) => e.createdAt < m.end).length,
    );

    const attendanceRate = months.map((m) => {
      const rows = attendanceRows.filter(
        (r) => r.workDate >= m.start && r.workDate < m.end,
      );
      if (!rows.length) return 0;
      const present = rows.filter((r) => r.status === 'PRESENT').length;
      return Math.round((present / rows.length) * 1000) / 10;
    });

    const monthlyPayrollCost = months.map((m) =>
      payrollItems
        .filter(
          (r) => r.run.createdAt >= m.start && r.run.createdAt < m.end,
        )
        .reduce((sum, r) => sum + Number(r.netPay), 0),
    );

    const monthlyExpenses = months.map((m) =>
      expenseRows
        .filter(
          (r) =>
            r.createdAt >= m.start &&
            r.createdAt < m.end &&
            r.status !== 'REJECTED',
        )
        .reduce((sum, r) => sum + Number(r.amount), 0),
    );

    const statusMap: Record<string, number> = {};
    for (const a of applications) {
      statusMap[a.status] = (statusMap[a.status] ?? 0) + 1;
    }
    const hiringFunnel = [
      { stage: 'Applied', count: statusMap['APPLIED'] ?? 0 },
      { stage: 'Screened', count: statusMap['SCREENED'] ?? 0 },
      { stage: 'Interview', count: statusMap['INTERVIEW'] ?? 0 },
      { stage: 'Offer', count: statusMap['OFFER'] ?? 0 },
      { stage: 'Hired', count: statusMap['HIRED'] ?? 0 },
    ];

    const payrollCostTotal = monthlyPayrollCost.reduce((a, b) => a + b, 0);
    const expenseTotal = monthlyExpenses.reduce((a, b) => a + b, 0);

    return {
      employees,
      saudi,
      expat,
      leavePending,
      openJobs,
      complianceOpen,
      payrollLocked,
      openTickets,
      attendanceToday,
      monthLabels: months.map((m) => m.label),
      monthlyLeaveRequests,
      monthlyHeadcount,
      attendanceRate,
      monthlyPayrollCost,
      monthlyExpenses,
      hiringFunnel,
      kpis: {
        payrollCostTotal,
        expenseTotal,
        monthlyPayrollCost: monthlyPayrollCost[monthlyPayrollCost.length - 1] ?? 0,
        openTickets,
        pendingApprovals: leavePending,
        attendanceToday,
      },
      departmentDistribution: Array.from(deptMap.values()).sort(
        (a, b) => b.count - a.count,
      ),
    };
  }

  private last12MonthKeys() {
    const out: Array<{ label: string; start: Date; end: Date }> = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      out.push({
        label: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
        start: d,
        end,
      });
    }
    return out;
  }

  listTickets(user: AuthUser) {
    assertPermission(user, 'tickets.read');
    return this.prisma.supportTicket.findMany({
      where: { companyId: requireCompanyId(user) },
      orderBy: { createdAt: 'desc' },
    });
  }

  createTicket(
    user: AuthUser,
    data: {
      subject: string;
      description?: string;
      category: string;
      priority?: string;
      department?: string;
      assignee?: string;
      sla?: string;
    },
  ) {
    assertPermission(user, 'tickets.write');
    return this.prisma.supportTicket.create({
      data: {
        companyId: requireCompanyId(user),
        subject: data.subject,
        description: data.description?.trim() || null,
        category: data.category,
        priority: data.priority ?? 'Medium',
        department: data.department,
        assignee: data.assignee ?? 'Unassigned',
        sla: data.sla ?? '8h',
        requester: user.email,
        status: 'Open',
      },
    });
  }

  async updateTicket(
    user: AuthUser,
    id: string,
    data: Partial<{
      subject: string;
      description: string;
      category: string;
      priority: string;
      department: string;
      assignee: string;
      status: string;
      sla: string;
    }>,
  ) {
    assertPermission(user, 'tickets.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new BadRequestException('Ticket not found');
    return this.prisma.supportTicket.update({
      where: { id },
      data: {
        ...(data.subject !== undefined ? { subject: data.subject } : {}),
        ...(data.description !== undefined
          ? { description: data.description.trim() || null }
          : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.assignee !== undefined ? { assignee: data.assignee } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.sla !== undefined ? { sla: data.sla } : {}),
      },
    });
  }

  async deleteTicket(user: AuthUser, id: string) {
    assertPermission(user, 'tickets.write');
    const companyId = requireCompanyId(user);
    await this.prisma.supportTicket.deleteMany({ where: { id, companyId } });
    return { ok: true };
  }

  integrationStatus() {
    return {
      openai: process.env.OPENAI_API_KEY ? 'Configured' : 'Not connected',
      whatsapp:
        process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
          ? 'Configured'
          : 'Not connected',
      s3: process.env.S3_BUCKET ? 'Configured' : 'Local / not connected',
      esign: process.env.ESIGN_PROVIDER_KEY ? 'Configured' : 'Not connected',
      government: {
        qiwa: 'Manual Tracking',
        gosi: 'Manual Tracking',
        mudad: 'Manual Tracking',
        muqeem: 'Manual Tracking',
      },
    };
  }

  async roles(user: AuthUser) {
    assertPermission(user, 'settings.read');
    return this.prisma.role.findMany({
      where: { companyId: requireCompanyId(user) },
      include: {
        permissions: { include: { permission: true } },
        department: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        _count: { select: { memberships: true } },
      },
      orderBy: [{ isSystem: 'desc' }, { nameEn: 'asc' }],
    });
  }

  async getRole(user: AuthUser, roleId: string) {
    assertPermission(user, 'settings.read');
    const companyId = requireCompanyId(user);
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, companyId },
      include: {
        permissions: { include: { permission: true } },
        department: true,
        memberships: {
          where: { status: 'ACTIVE' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                fullNameEn: true,
                fullNameAr: true,
                lastLoginAt: true,
                isActive: true,
              },
            },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });
    if (!role) throw new BadRequestException('Role not found');
    return role;
  }

  async createRole(
    user: AuthUser,
    data: {
      code: string;
      nameEn: string;
      nameAr?: string;
      description?: string;
      jobLevel?: string;
      imageUrl?: string;
      departmentId?: string;
      permissionCodes?: string[];
    },
  ) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const code = data.code.trim().toUpperCase().replace(/\s+/g, '_');

    const existing = await this.prisma.role.findFirst({
      where: { companyId, code },
    });
    if (existing) throw new BadRequestException('Role code already exists');

    const perms = data.permissionCodes?.length
      ? await this.prisma.permission.findMany({
          where: { code: { in: data.permissionCodes } },
        })
      : [];

    const role = await this.prisma.role.create({
      data: {
        companyId,
        code,
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        description: data.description,
        jobLevel: data.jobLevel ?? 'CUSTOM',
        imageUrl: data.imageUrl,
        departmentId: data.departmentId || null,
        permissions: {
          create: perms.map((p) => ({ permissionId: p.id })),
        },
      },
      include: {
        permissions: { include: { permission: true } },
        department: true,
        _count: { select: { memberships: true } },
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        companyId,
        userId: user.userId,
        action: 'CREATE',
        entityType: 'Role',
        entityId: role.id,
        summary: `Created access role ${role.code} (${role.nameEn})`,
        metadata: { permissionCount: perms.length, jobLevel: role.jobLevel },
      },
    });

    return role;
  }

  async updateRole(
    user: AuthUser,
    roleId: string,
    data: {
      nameEn?: string;
      nameAr?: string;
      description?: string;
      jobLevel?: string;
      imageUrl?: string;
      departmentId?: string | null;
      permissionCodes?: string[];
    },
  ) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const role = await this.prisma.role.findFirst({ where: { id: roleId, companyId } });
    if (!role) throw new BadRequestException('Role not found');
    if (role.isSystem && data.permissionCodes) {
      // Allow updating system role perms for demo flexibility, but keep code locked
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.role.update({
        where: { id: roleId },
        data: {
          nameEn: data.nameEn ?? undefined,
          nameAr: data.nameAr,
          description: data.description,
          jobLevel: data.jobLevel,
          imageUrl: data.imageUrl,
          departmentId:
            data.departmentId === undefined ? undefined : data.departmentId || null,
        },
      });

      if (data.permissionCodes) {
        const perms = await tx.permission.findMany({
          where: { code: { in: data.permissionCodes } },
        });
        await tx.rolePermission.deleteMany({ where: { roleId } });
        if (perms.length) {
          await tx.rolePermission.createMany({
            data: perms.map((p) => ({ roleId, permissionId: p.id })),
          });
        }
      }

      await tx.auditEvent.create({
        data: {
          companyId,
          userId: user.userId,
          action: 'UPDATE',
          entityType: 'Role',
          entityId: roleId,
          summary: `Updated access role ${role.code}`,
          metadata: { permissionCount: data.permissionCodes?.length },
        },
      });
    });

    return this.getRole(user, roleId);
  }

  async deleteRole(user: AuthUser, roleId: string) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, companyId },
      include: { _count: { select: { memberships: true } } },
    });
    if (!role) throw new BadRequestException('Role not found');
    if (role.isSystem) throw new BadRequestException('System roles cannot be deleted');
    if (role._count.memberships > 0) {
      throw new BadRequestException('Reassign people before deleting this role');
    }
    await this.prisma.rolePermission.deleteMany({ where: { roleId } });
    await this.prisma.role.delete({ where: { id: roleId } });
    await this.prisma.auditEvent.create({
      data: {
        companyId,
        userId: user.userId,
        action: 'DELETE',
        entityType: 'Role',
        entityId: roleId,
        summary: `Deleted access role ${role.code}`,
      },
    });
    return { ok: true };
  }

  async listAccessMembers(user: AuthUser) {
    assertPermission(user, 'settings.read');
    const companyId = requireCompanyId(user);
    return this.prisma.companyMembership.findMany({
      where: { companyId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullNameEn: true,
            fullNameAr: true,
            lastLoginAt: true,
            isActive: true,
          },
        },
        role: {
          select: {
            id: true,
            code: true,
            nameEn: true,
            nameAr: true,
            jobLevel: true,
            imageUrl: true,
          },
        },
      },
      orderBy: { assignedAt: 'desc' },
    });
  }

  async assignRole(
    user: AuthUser,
    data: { userId: string; roleId: string; notes?: string },
  ) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);

    const [targetUser, role, membership] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: data.userId } }),
      this.prisma.role.findFirst({ where: { id: data.roleId, companyId } }),
      this.prisma.companyMembership.findUnique({
        where: { userId_companyId: { userId: data.userId, companyId } },
      }),
    ]);
    if (!targetUser) throw new BadRequestException('User not found');
    if (!role) throw new BadRequestException('Role not found');

    const now = new Date();

    if (membership) {
      const previousRoleId = membership.roleId;
      await this.prisma.$transaction(async (tx) => {
        await tx.accessAssignmentLog.updateMany({
          where: {
            companyId,
            userId: data.userId,
            endedAt: null,
            action: { in: ['GRANTED', 'ROLE_CHANGED', 'REACTIVATED'] },
          },
          data: { endedAt: now },
        });

        await tx.companyMembership.update({
          where: { id: membership.id },
          data: {
            roleId: data.roleId,
            status: 'ACTIVE',
            assignedAt: now,
            revokedAt: null,
            assignedById: user.userId,
            accessNotes: data.notes,
          },
        });

        await tx.accessAssignmentLog.create({
          data: {
            companyId,
            userId: data.userId,
            roleId: data.roleId,
            action: previousRoleId === data.roleId ? 'REACTIVATED' : 'ROLE_CHANGED',
            assignedById: user.userId,
            startedAt: now,
            notes: data.notes,
            metadata: { previousRoleId },
          },
        });

        await tx.auditEvent.create({
          data: {
            companyId,
            userId: user.userId,
            action: 'UPDATE',
            entityType: 'CompanyMembership',
            entityId: membership.id,
            summary: `Assigned ${targetUser.email} to role ${role.code}`,
            metadata: { previousRoleId, roleId: data.roleId },
          },
        });
      });
    } else {
      await this.prisma.$transaction(async (tx) => {
        const created = await tx.companyMembership.create({
          data: {
            userId: data.userId,
            companyId,
            roleId: data.roleId,
            status: 'ACTIVE',
            assignedAt: now,
            assignedById: user.userId,
            accessNotes: data.notes,
          },
        });

        await tx.accessAssignmentLog.create({
          data: {
            companyId,
            userId: data.userId,
            roleId: data.roleId,
            action: 'GRANTED',
            assignedById: user.userId,
            startedAt: now,
            notes: data.notes,
          },
        });

        await tx.auditEvent.create({
          data: {
            companyId,
            userId: user.userId,
            action: 'CREATE',
            entityType: 'CompanyMembership',
            entityId: created.id,
            summary: `Granted ${targetUser.email} access as ${role.code}`,
          },
        });
      });
    }

    return this.listAccessMembers(user);
  }

  async revokeAccess(user: AuthUser, membershipId: string, notes?: string) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const membership = await this.prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId },
      include: { user: true, role: true },
    });
    if (!membership) throw new BadRequestException('Membership not found');

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.companyMembership.update({
        where: { id: membershipId },
        data: {
          status: 'SUSPENDED',
          revokedAt: now,
          accessNotes: notes ?? membership.accessNotes,
        },
      });

      await tx.accessAssignmentLog.updateMany({
        where: {
          companyId,
          userId: membership.userId,
          endedAt: null,
        },
        data: { endedAt: now },
      });

      await tx.accessAssignmentLog.create({
        data: {
          companyId,
          userId: membership.userId,
          roleId: membership.roleId,
          action: 'REVOKED',
          assignedById: user.userId,
          startedAt: membership.assignedAt,
          endedAt: now,
          notes,
        },
      });

      await tx.auditEvent.create({
        data: {
          companyId,
          userId: user.userId,
          action: 'UPDATE',
          entityType: 'CompanyMembership',
          entityId: membershipId,
          summary: `Revoked access for ${membership.user.email} (was ${membership.role.code})`,
        },
      });
    });

    return this.listAccessMembers(user);
  }

  async auditLog(
    user: AuthUser,
    query?: { limit?: number; entityType?: string },
  ) {
    assertPermission(user, 'settings.audit.read');
    const companyId = requireCompanyId(user);
    const limit = Math.min(query?.limit ?? 100, 500);

    const [events, accessLogs] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where: {
          companyId,
          ...(query?.entityType ? { entityType: query.entityType } : {}),
        },
        include: {
          user: {
            select: { id: true, email: true, fullNameEn: true, fullNameAr: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.accessAssignmentLog.findMany({
        where: { companyId },
        include: {
          role: {
            select: { id: true, code: true, nameEn: true, jobLevel: true, imageUrl: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);

    const userIds = [
      ...new Set([
        ...accessLogs.map((l) => l.userId),
        ...accessLogs.map((l) => l.assignedById).filter(Boolean) as string[],
      ]),
    ];
    const users = userIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, email: true, fullNameEn: true, fullNameAr: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return {
      events,
      accessAssignments: accessLogs.map((l) => ({
        ...l,
        user: userMap.get(l.userId) ?? null,
        assignedBy: l.assignedById ? userMap.get(l.assignedById) ?? null : null,
      })),
    };
  }

  async departmentsForSettings(user: AuthUser) {
    assertPermission(user, 'settings.read');
    return this.prisma.department.findMany({
      where: { companyId: requireCompanyId(user), isActive: true },
      orderBy: { nameEn: 'asc' },
    });
  }

  async permissions() {
    return this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] });
  }

  /** Reject cross-tenant employeeId on writes that set companyId from the JWT context. */
  private async assertEmployeeInCompany(companyId: string, employeeId: unknown) {
    if (typeof employeeId !== 'string' || !employeeId.trim()) {
      throw new BadRequestException('Employee not found in company');
    }
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!employee) {
      throw new BadRequestException('Employee not found in company');
    }
  }

  private writeKnowledgePdfFile(id: string, pdfBase64: string) {
    const dir = join(process.cwd(), 'storage', 'knowledge');
    mkdirSync(dir, { recursive: true });
    const raw = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64;
    const buf = Buffer.from(raw, 'base64');
    if (buf.length < 100) throw new BadRequestException('Invalid PDF upload');
    writeFileSync(join(dir, `${id}.pdf`), buf);
  }

  private knowledgeStorageDir() {
    return join(process.cwd(), 'storage', 'knowledge');
  }

  private documentsStorageDir() {
    return join(process.cwd(), 'storage', 'documents');
  }

  /** Resolve on-disk path for a knowledge PDF (supports legacy /api/storage/knowledge/… URLs). */
  async resolveKnowledgeFilePath(user: AuthUser, id: string): Promise<string> {
    assertPermission(user, 'knowledge.read');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.knowledgeDocument.findFirst({
      where: { id, companyId },
      select: { id: true, fileUrl: true, title: true },
    });
    if (!doc?.fileUrl) throw new NotFoundException('PDF not found');

    const dir = this.knowledgeStorageDir();
    const byId = join(dir, `${id}.pdf`);
    if (existsSync(byId)) return byId;

    const storageMatch = doc.fileUrl.match(/\/api\/storage\/knowledge\/([^/?#]+)$/);
    if (storageMatch) {
      const fileName = basename(storageMatch[1]);
      if (!fileName || fileName !== storageMatch[1]) {
        throw new BadRequestException('Invalid file path');
      }
      const full = join(dir, fileName);
      if (!existsSync(full)) throw new NotFoundException('PDF not found');
      return full;
    }

    throw new NotFoundException('PDF not found');
  }

  /** Serve legacy /api/storage/knowledge/:fileName links (auth required via controller). */
  resolveKnowledgeStorageFile(user: AuthUser, fileName: string): string {
    assertPermission(user, 'knowledge.read');
    const safe = basename(fileName);
    if (!safe || safe !== fileName || safe.includes('..')) {
      throw new BadRequestException('Invalid file name');
    }
    const full = join(this.knowledgeStorageDir(), safe);
    if (!existsSync(full)) throw new NotFoundException('PDF not found');
    return full;
  }

  private async writeDocumentPdf(
    id: string,
    title: string,
    bodyHtml: string,
    verificationRef: string,
  ): Promise<string> {
    const dir = this.documentsStorageDir();
    mkdirSync(dir, { recursive: true });
    const text = bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const htmlPath = join(dir, `${id}.html`);
    const pdfPath = join(dir, `${id}.pdf`);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title>
<style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;color:#071d27;line-height:1.6}
.meta{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#666;margin-bottom:24px}</style></head>
<body><p class="meta">Verification ${verificationRef}</p><h1>${title}</h1>${bodyHtml}</body></html>`;
    writeFileSync(htmlPath, html, 'utf8');
    // Minimal valid PDF (text snapshot) — printable HTML also retained for bilingual letterhead preview
    const escaped = text.slice(0, 1800).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const stream = `BT /F1 11 Tf 50 750 Td (${title.replace(/[()\\]/g, '')}) Tj 0 -24 Td (${verificationRef}) Tj 0 -36 Td (${escaped}) Tj ET`;
    const objects = [
      '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n',
      '2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n',
      '3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n',
      `4 0 obj<< /Length ${stream.length} >>stream\n${stream}\nendstream\nendobj\n`,
      '5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n',
    ];
    const parts: Buffer[] = [Buffer.from('%PDF-1.4\n', 'latin1')];
    const offsets = [0];
    let size = parts[0].length;
    for (const obj of objects) {
      offsets.push(size);
      const buf = Buffer.from(obj, 'latin1');
      parts.push(buf);
      size += buf.length;
    }
    let tail = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      tail += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    tail += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF`;
    parts.push(Buffer.from(tail, 'latin1'));
    writeFileSync(pdfPath, Buffer.concat(parts));
    return `/api/documents/${id}/pdf`;
  }

  async resolveDocumentPdfPath(user: AuthUser, id: string): Promise<string> {
    assertPermission(user, 'documents.read');
    const companyId = requireCompanyId(user);
    const doc = await this.prisma.generatedDocument.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!doc) throw new NotFoundException('Document not found');
    const pdfPath = join(this.documentsStorageDir(), `${id}.pdf`);
    if (!existsSync(pdfPath)) throw new NotFoundException('PDF not found');
    return pdfPath;
  }

  getDocumentPdfMeta(user: AuthUser, id: string) {
    assertPermission(user, 'documents.read');
    const companyId = requireCompanyId(user);
    return this.prisma.generatedDocument.findFirst({
      where: { id, companyId },
      select: { id: true, title: true, pdfUrl: true, status: true, verificationRef: true },
    });
  }

  // ——— Field customization (labels / select options) ———
  private static readonly FIELD_KIND = 'FIELD_CUSTOMIZATION';

  private defaultFieldCustomizations() {
    return [
      {
        module: 'assets',
        fieldKey: 'category',
        labelEn: 'Asset category',
        labelAr: 'فئة الأصل',
        options: [
          'IT',
          'Furniture',
          'Vehicle',
          'Equipment',
          'Mobile',
          'Access Card',
          'Other',
        ],
      },
      {
        module: 'requests',
        fieldKey: 'priority',
        labelEn: 'Request priority',
        labelAr: 'أولوية الطلب',
        options: ['LOW', 'NORMAL', 'HIGH', 'URGENT'],
      },
    ];
  }

  async listFieldCustomizations(user: AuthUser) {
    assertPermission(user, 'settings.read');
    const companyId = requireCompanyId(user);
    const rows = await this.prisma.companyBrandAsset.findMany({
      where: { companyId, kind: CatalogService.FIELD_KIND },
      orderBy: { createdAt: 'asc' },
    });
    if (rows.length === 0) {
      const seeded = [];
      for (const def of this.defaultFieldCustomizations()) {
        const created = await this.prisma.companyBrandAsset.create({
          data: {
            companyId,
            kind: CatalogService.FIELD_KIND,
            label: `${def.module}:${def.fieldKey}`,
            fileUrl: 'inline://field-customization',
            meta: {
              module: def.module,
              fieldKey: def.fieldKey,
              labelEn: def.labelEn,
              labelAr: def.labelAr,
              options: def.options,
              isActive: true,
            } as Prisma.InputJsonValue,
          },
        });
        seeded.push(created);
      }
      return seeded.map((r) => this.mapFieldCustomization(r));
    }
    return rows.map((r) => this.mapFieldCustomization(r));
  }

  private mapFieldCustomization(row: {
    id: string;
    label: string | null;
    meta: unknown;
  }) {
    const meta = (row.meta ?? {}) as Record<string, unknown>;
    return {
      id: row.id,
      module: String(meta.module ?? 'general'),
      fieldKey: String(meta.fieldKey ?? row.label ?? ''),
      labelEn: String(meta.labelEn ?? meta.fieldKey ?? ''),
      labelAr: meta.labelAr ? String(meta.labelAr) : null,
      options: Array.isArray(meta.options)
        ? meta.options.map((o) => String(o))
        : [],
      isActive: meta.isActive !== false,
    };
  }

  async createFieldCustomization(
    user: AuthUser,
    body: {
      module?: string;
      fieldKey?: string;
      labelEn?: string;
      labelAr?: string;
      options?: string[];
      isActive?: boolean;
    },
  ) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const module = String(body.module ?? 'general').trim() || 'general';
    const fieldKey = String(body.fieldKey ?? '').trim();
    if (!fieldKey) throw new BadRequestException('fieldKey is required');
    const labelEn = String(body.labelEn ?? fieldKey).trim();
    const created = await this.prisma.companyBrandAsset.create({
      data: {
        companyId,
        kind: CatalogService.FIELD_KIND,
        label: `${module}:${fieldKey}`,
        fileUrl: 'inline://field-customization',
        meta: {
          module,
          fieldKey,
          labelEn,
          labelAr: body.labelAr ?? null,
          options: Array.isArray(body.options) ? body.options : [],
          isActive: body.isActive !== false,
        } as Prisma.InputJsonValue,
      },
    });
    return this.mapFieldCustomization(created);
  }

  async updateFieldCustomization(
    user: AuthUser,
    id: string,
    body: {
      module?: string;
      fieldKey?: string;
      labelEn?: string;
      labelAr?: string | null;
      options?: string[];
      isActive?: boolean;
    },
  ) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.companyBrandAsset.findFirst({
      where: { id, companyId, kind: CatalogService.FIELD_KIND },
    });
    if (!existing) throw new NotFoundException('Field customization not found');
    const prev = (existing.meta ?? {}) as Record<string, unknown>;
    const module = String(body.module ?? prev.module ?? 'general');
    const fieldKey = String(body.fieldKey ?? prev.fieldKey ?? existing.label ?? '');
    const updated = await this.prisma.companyBrandAsset.update({
      where: { id },
      data: {
        label: `${module}:${fieldKey}`,
        meta: {
          module,
          fieldKey,
          labelEn: String(body.labelEn ?? prev.labelEn ?? fieldKey),
          labelAr:
            body.labelAr !== undefined
              ? body.labelAr
              : (prev.labelAr ?? null),
          options:
            body.options !== undefined
              ? body.options
              : Array.isArray(prev.options)
                ? prev.options
                : [],
          isActive:
            body.isActive !== undefined
              ? body.isActive
              : prev.isActive !== false,
        } as Prisma.InputJsonValue,
      },
    });
    return this.mapFieldCustomization(updated);
  }

  async deleteFieldCustomization(user: AuthUser, id: string) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.companyBrandAsset.findFirst({
      where: { id, companyId, kind: CatalogService.FIELD_KIND },
    });
    if (!existing) throw new NotFoundException('Field customization not found');
    await this.prisma.companyBrandAsset.delete({ where: { id } });
    return { ok: true };
  }
  /* ── Company theme (admin-configurable accent / palette) ───────────── */
  private static readonly THEME_KIND = 'THEME_CONFIG';
  private static readonly THEME_COLOR_KEYS = [
    'accent',
    'accentSoft',
    'accentDeep',
    'accentMuted',
    'primary',
    'background',
    'success',
    'warning',
    'danger',
  ] as const;

  private sanitizeTheme(body: any) {
    const hex = /^#[0-9a-fA-F]{6}$/;
    const out: Record<string, string> = {};
    for (const key of CatalogService.THEME_COLOR_KEYS) {
      const raw = body?.[key];
      if (raw == null || raw === '') continue;
      const v = String(raw).trim();
      if (!hex.test(v)) {
        throw new BadRequestException(`Invalid color for ${key}: use a #RRGGBB hex value`);
      }
      out[key] = v.toUpperCase();
    }
    if (!out.accent) throw new BadRequestException('accent color is required');
    const preset = String(body?.preset ?? 'custom')
      .trim()
      .slice(0, 32)
      .replace(/[^a-zA-Z0-9_-]/g, '');
    return { preset: preset || 'custom', ...out };
  }

  /** Any authenticated company user can read the theme (it styles the whole UI). */
  async getTheme(user: AuthUser) {
    const companyId = requireCompanyId(user);
    const row = await this.prisma.companyBrandAsset.findFirst({
      where: { companyId, kind: CatalogService.THEME_KIND },
      orderBy: { createdAt: 'desc' },
    });
    if (!row?.meta) return { configured: false, theme: null };
    return { configured: true, theme: row.meta as Record<string, string> };
  }

  async saveTheme(user: AuthUser, body: any) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    const theme = this.sanitizeTheme(body);
    const existing = await this.prisma.companyBrandAsset.findFirst({
      where: { companyId, kind: CatalogService.THEME_KIND },
    });
    if (existing) {
      await this.prisma.companyBrandAsset.update({
        where: { id: existing.id },
        data: { meta: theme as Prisma.InputJsonValue },
      });
    } else {
      await this.prisma.companyBrandAsset.create({
        data: {
          companyId,
          kind: CatalogService.THEME_KIND,
          label: 'theme',
          fileUrl: 'inline://theme',
          meta: theme as Prisma.InputJsonValue,
        },
      });
    }
    return { configured: true, theme };
  }

  async resetTheme(user: AuthUser) {
    assertPermission(user, 'settings.write');
    const companyId = requireCompanyId(user);
    await this.prisma.companyBrandAsset.deleteMany({
      where: { companyId, kind: CatalogService.THEME_KIND },
    });
    return { configured: false, theme: null };
  }
}
