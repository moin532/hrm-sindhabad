import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import {
  AuditAction,
  Prisma,
  ServiceRequestStatus,
} from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import { NotificationsService } from '../../common/notifications.service';
import { MailService } from '../../common/mail.service';
import { resolveEmployeeForUser } from '../../common/employee-link';
import { WorkflowRuntimeService } from '../workflows/workflow-runtime.service';
import { assertTransition } from './service-lifecycle';
import {
  DEFAULT_SERVICE_CATEGORIES,
  DEFAULT_SERVICE_DEFINITIONS,
} from './default-catalog';

type CreateRequestInput = {
  definitionId: string;
  employeeId?: string;
  description?: string;
  requestedEffectiveAt?: string;
  priority?: string;
  payload?: Record<string, unknown>;
  submit?: boolean;
};

const FINANCE_SERVICE_CODES = new Set([
  'SALARY_ADVANCE',
  'LOAN_REQUEST',
  'PAYMENT_REIMBURSEMENT',
]);

const APPROVER_QUEUE_STATUSES: ServiceRequestStatus[] = [
  'SUBMITTED',
  'UNDER_VALIDATION',
  'CLARIFICATION_REQUIRED',
  'AWAITING_APPROVAL',
  'ESCALATED',
];

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly workflowRuntime: WorkflowRuntimeService,
    private readonly mail: MailService,
  ) {}

  private canReadAll(user: AuthUser) {
    return user.permissions.includes('services.request.read_all');
  }

  /** HR / managers who may create requests for another employee. */
  private canAssignEmployee(user: AuthUser) {
    return (
      this.canReadAll(user) ||
      user.permissions.includes('services.request.approve') ||
      user.permissions.includes('services.request.assign') ||
      user.permissions.includes('services.catalog.write') ||
      user.permissions.includes('employees.update') ||
      user.permissions.includes('employees.create') ||
      user.permissions.includes('employee_relations.write')
    );
  }

  private policyNeedles(serviceCode: string, categoryCode: string): string[] {
    const code = `${serviceCode} ${categoryCode}`.toUpperCase();
    const needles: string[] = ['policy', 'سياسة', 'hr', 'لائحة', 'handbook'];
    if (/LEAVE|إجاز/.test(code)) needles.push('leave', 'إجاز', 'vacation', 'absence');
    if (/ADVANCE|LOAN|SALARY|PAY|FINANCE|سلف|راتب/.test(code))
      needles.push('payroll', 'salary', 'advance', 'loan', 'رواتب', 'سلف', 'finance');
    if (/ATTEND|OVERTIME|PERMISSION|استئذ|حضور/.test(code))
      needles.push('attendance', 'حضور', 'overtime', 'work hour');
    if (/NOTICE|WARNING|ENZAR|إنذار|إشعار/.test(code))
      needles.push('disciplin', 'conduct', 'notice', 'warning', 'إنذار', 'سلوك');
    if (/LETTER|CERTIFICATE|خطاب|شهادة/.test(code))
      needles.push('letter', 'certificate', 'خطاب', 'شهادة', 'document');
    if (/VISA|TRAVEL|TICKET|تأشير|سفر/.test(code))
      needles.push('travel', 'visa', 'سفر', 'تأشير');
    if (/ASSET|CUSTODY|عهد/.test(code)) needles.push('asset', 'custody', 'عهد', 'أصل');
    if (/EOS|OFFBOARD|END.?OF.?SERVICE|إنهاء/.test(code))
      needles.push('end of service', 'eos', 'termination', 'إنهاء', 'مكافأة');
    return needles;
  }

  private async resolveLinkedPolicies(
    companyId: string,
    serviceCode: string,
    categoryCode: string,
  ) {
    const docs = await this.prisma.knowledgeDocument.findMany({
      where: { companyId },
      select: {
        id: true,
        title: true,
        folder: true,
        language: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 300,
    });
    const needles = this.policyNeedles(serviceCode, categoryCode).map((n) =>
      n.toLowerCase(),
    );
    const scored = docs
      .map((d) => {
        const hay = `${d.folder} ${d.title}`.toLowerCase();
        const score = needles.reduce(
          (s, n) => s + (hay.includes(n) ? (n.length > 4 ? 2 : 1) : 0),
          0,
        );
        return { d, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    const matched = (scored.length ? scored : docs
      .filter((d) => /polic|سياسة|hr|handbook|لائحة/i.test(`${d.folder} ${d.title}`))
      .map((d) => ({ d, score: 1 }))
    )
      .slice(0, 5)
      .map(({ d }) => ({
        id: d.id,
        title: d.title,
        folder: d.folder,
        language: d.language,
      }));
    return matched;
  }

  private assertCreate(user: AuthUser) {
    if (
      !user.permissions.includes('services.request.create') &&
      !user.permissions.includes('self_service.read')
    ) {
      throw new ForbiddenException('Missing permission: services.request.create');
    }
  }

  private storageDir() {
    return join(process.cwd(), 'storage', 'service-attachments');
  }

  private ensureStorageDir() {
    const dir = this.storageDir();
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  /** Map introspected Prisma relation names to the camelCase shape the web client expects. */
  private normalizeServiceRequest<T extends Record<string, unknown>>(row: T) {
    const r = row as T & {
      Employee?: unknown;
      ServiceDefinition?: unknown;
      ServicePolicyVersion?: unknown;
      ServiceRequestAttachment?: unknown;
      ServiceRequestComment?: unknown;
      ServiceRequestEvent?: unknown;
      ServiceRequestAssignment?: unknown;
      ServiceRequestFulfillment?: unknown;
      ServiceRequestEscalation?: unknown;
      ServiceRequestSla?: unknown;
      ServiceRequestFeedback?: unknown;
      eligibilitySnapshot?: unknown;
      employee?: unknown;
      definition?: unknown;
      policyVersion?: unknown;
      attachments?: unknown;
      comments?: unknown;
      events?: unknown;
      assignments?: unknown;
      fulfillments?: unknown;
      escalations?: unknown;
      slas?: unknown;
      feedback?: unknown;
    };
    const snap =
      r.eligibilitySnapshot && typeof r.eligibilitySnapshot === 'object'
        ? (r.eligibilitySnapshot as Record<string, unknown>)
        : {};
    const linkedPolicies = Array.isArray(snap.linkedPolicies)
      ? snap.linkedPolicies
      : [];
    return {
      ...r,
      employee: r.employee ?? r.Employee ?? null,
      definition: r.definition ?? r.ServiceDefinition ?? null,
      policyVersion: r.policyVersion ?? r.ServicePolicyVersion ?? null,
      linkedPolicies,
      attachments: r.attachments ?? r.ServiceRequestAttachment ?? [],
      comments: r.comments ?? r.ServiceRequestComment ?? [],
      events: r.events ?? r.ServiceRequestEvent ?? [],
      assignments: r.assignments ?? r.ServiceRequestAssignment ?? [],
      fulfillments: r.fulfillments ?? r.ServiceRequestFulfillment ?? [],
      escalations: r.escalations ?? r.ServiceRequestEscalation ?? [],
      slas: r.slas ?? r.ServiceRequestSla ?? [],
      feedback: r.feedback ?? r.ServiceRequestFeedback ?? null,
    };
  }

  /**
   * Seed default categories, definitions, policy versions, and core workflow defs when missing.
   */
  private async ensureDefaultCatalog(companyId: string) {
    const now = new Date();

    for (const cat of DEFAULT_SERVICE_CATEGORIES) {
      const existing = await this.prisma.serviceCategory.findFirst({
        where: { companyId, code: cat.code },
      });
      if (!existing) {
        await this.prisma.serviceCategory.create({
          data: {
            id: randomUUID(),
            companyId,
            code: cat.code,
            nameEn: cat.nameEn,
            nameAr: cat.nameAr,
            sortOrder: cat.sortOrder,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          },
        });
      }
    }

    const categories = await this.prisma.serviceCategory.findMany({
      where: { companyId },
    });
    const catByCode = new Map(categories.map((c) => [c.code, c]));

    for (const def of DEFAULT_SERVICE_DEFINITIONS) {
      const category = catByCode.get(def.category);
      if (!category) continue;

      const existingDef = await this.prisma.serviceDefinition.findFirst({
        where: { companyId, code: def.code },
      });
      if (existingDef) {
        // Definitions edited by an administrator (Settings → Request forms) keep their
        // customised names, descriptions, SLA, visibility and form fields.
        const customized = Boolean(
          (existingDef.formSchema as { customized?: boolean } | null)?.customized,
        );
        await this.prisma.serviceDefinition.update({
          where: { id: existingDef.id },
          data: {
            ...(customized
              ? {}
              : {
                  nameEn: def.nameEn,
                  nameAr: def.nameAr,
                  descriptionEn: def.descriptionEn,
                  descriptionAr: def.descriptionAr,
                  formSchema: def.formSchema as unknown as Prisma.InputJsonValue,
                  defaultSlaHours: def.sla,
                  isActive: !def.retired,
                }),
            workflowCode: def.workflowCode,
            initialFulfillmentStatus: def.fulfillment,
            categoryId: category.id,
            updatedAt: now,
          },
        });
        const activePolicy = await this.prisma.servicePolicyVersion.findFirst({
          where: { definitionId: existingDef.id, isActive: true },
          orderBy: { version: 'desc' },
        });
        if (activePolicy) {
          await this.prisma.servicePolicyVersion.update({
            where: { id: activePolicy.id },
            data: { rules: def.rules as Prisma.InputJsonValue },
          });
        }
        continue;
      }

      const defId = randomUUID();
      await this.prisma.serviceDefinition.create({
        data: {
          id: defId,
          companyId,
          categoryId: category.id,
          code: def.code,
          nameEn: def.nameEn,
          nameAr: def.nameAr,
          descriptionEn: def.descriptionEn,
          descriptionAr: def.descriptionAr,
          formSchema: def.formSchema as unknown as Prisma.InputJsonValue,
          workflowCode: def.workflowCode,
          defaultSlaHours: def.sla,
          defaultPriority: 'NORMAL',
          requiresFulfillment: def.fulfillment !== 'PENDING',
          initialFulfillmentStatus: def.fulfillment,
          isActive: !def.retired,
          createdAt: now,
          updatedAt: now,
        },
      });

      const policyId = randomUUID();
      await this.prisma.servicePolicyVersion.create({
        data: {
          id: policyId,
          companyId,
          definitionId: defId,
          version: 1,
          nameEn: `${def.nameEn} — policy`,
          nameAr: def.nameAr,
          rules: def.rules as Prisma.InputJsonValue,
          effectiveFrom: now,
          isActive: true,
          createdAt: now,
        },
      });
    }

    for (const { code, nameEn, nameAr, steps } of [
      {
        code: 'SERVICE_APPROVAL',
        nameEn: 'Service request approval',
        nameAr: 'اعتماد طلب الخدمة',
        steps: [{ role: 'MANAGER' }, { role: 'HR' }],
      },
      {
        code: 'LEAVE_APPROVAL',
        nameEn: 'Leave approval',
        nameAr: 'اعتماد الإجازة',
        steps: [{ role: 'MANAGER' }, { role: 'HR' }],
      },
      {
        code: 'FINANCE_APPROVAL',
        nameEn: 'Finance approval',
        nameAr: 'اعتماد مالي',
        steps: [{ role: 'MANAGER' }, { role: 'HR' }, { role: 'FINANCE' }],
      },
    ] as const) {
      const wf = await this.prisma.workflowDefinition.findFirst({
        where: { companyId, code, isActive: true },
        orderBy: { version: 'desc' },
      });
      if (!wf) {
        await this.prisma.workflowDefinition.create({
          data: {
            companyId,
            code,
            nameEn,
            nameAr,
            steps: steps as unknown as Prisma.InputJsonValue,
            version: 1,
            isActive: true,
          },
        });
      } else {
        // Normalize legacy role aliases (e.g. HR_MANAGER) so paths stay active
        const raw = Array.isArray(wf.steps) ? wf.steps : [];
        const normalized = raw.map((s) => {
          const step = (s ?? {}) as { role?: string; minAmount?: number };
          const role = String(step.role ?? '')
            .trim()
            .toUpperCase()
            .replace(/[\s-]+/g, '_');
          const aliased =
            role === 'HR_MANAGER' || role === 'HR_HEAD' || role === 'HRMANAGER'
              ? 'HR'
              : role === 'LINE_MANAGER' ||
                  role === 'REPORTING_MANAGER' ||
                  role === 'DIRECT_MANAGER'
                ? 'MANAGER'
                : role;
          return { ...step, role: aliased };
        });
        const changed = JSON.stringify(raw) !== JSON.stringify(normalized);
        if (changed) {
          await this.prisma.workflowDefinition.update({
            where: { id: wf.id },
            data: { steps: normalized as unknown as Prisma.InputJsonValue },
          });
        }
      }
    }
  }

  // ——— Admin: customise existing request types / form fields ———

  private assertCatalogAdmin(user: AuthUser) {
    if (
      !user.permissions.includes('services.catalog.write') &&
      !user.permissions.includes('settings.write')
    ) {
      throw new ForbiddenException('Missing permission: services.catalog.write');
    }
  }

  private static readonly CUSTOM_FIELD_TYPES = ['text', 'textarea', 'number', 'date', 'select'];

  private cleanText(value: unknown, max: number): string | undefined {
    if (typeof value !== 'string') return undefined;
    const v = value.trim().slice(0, max);
    return v || undefined;
  }

  private cleanOptions(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) return undefined;
    const out = value
      .map((o) => String(o ?? '').trim().slice(0, 80))
      .filter(Boolean);
    return Array.from(new Set(out)).slice(0, 60);
  }

  /** Merge admin edits into a stored form schema without ever changing built-in keys / types. */
  private mergeFormFields(
    current: Array<Record<string, unknown>>,
    incoming: Array<Record<string, unknown>>,
  ) {
    const byKey = new Map(current.map((f) => [String(f.key), f]));
    const result: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();

    for (const raw of incoming) {
      const key = String(raw?.key ?? '').trim();
      if (!key || seen.has(key)) continue;
      const base = byKey.get(key);
      if (base) {
        const next: Record<string, unknown> = { ...base };
        if (typeof raw.required === 'boolean') next.required = raw.required;
        if (typeof raw.hidden === 'boolean') next.hidden = raw.hidden;
        const labelEn = this.cleanText(raw.labelEn, 120);
        const labelAr = this.cleanText(raw.labelAr, 120);
        if (raw.labelEn !== undefined) {
          if (labelEn) next.labelEn = labelEn;
          else delete next.labelEn;
        }
        if (raw.labelAr !== undefined) {
          if (labelAr) next.labelAr = labelAr;
          else delete next.labelAr;
        }
        const opts = this.cleanOptions(raw.options);
        if (
          opts &&
          !base.optionsSource &&
          ['select', 'radio'].includes(String(base.type)) &&
          opts.length > 0
        ) {
          next.options = opts;
        }
        if (next.hidden === true) next.required = false;
        result.push(next);
        seen.add(key);
        continue;
      }
      // New custom field
      if (raw.custom !== true) continue;
      if (!/^[a-z][a-zA-Z0-9_]{1,40}$/.test(key)) {
        throw new BadRequestException(
          `Invalid field key "${key}". Use letters, digits and underscores, starting with a lowercase letter.`,
        );
      }
      const type = String(raw.type ?? 'text');
      if (!ServicesService.CUSTOM_FIELD_TYPES.includes(type)) {
        throw new BadRequestException(`Unsupported field type "${type}"`);
      }
      const labelEn = this.cleanText(raw.labelEn, 120);
      if (!labelEn) throw new BadRequestException(`Label (EN) is required for new field "${key}"`);
      const field: Record<string, unknown> = {
        key,
        type,
        custom: true,
        required: raw.hidden === true ? false : raw.required === true,
        labelEn,
      };
      const labelAr = this.cleanText(raw.labelAr, 120);
      if (labelAr) field.labelAr = labelAr;
      if (raw.hidden === true) field.hidden = true;
      if (type === 'select') {
        const opts = this.cleanOptions(raw.options) ?? [];
        if (!opts.length) throw new BadRequestException(`Add at least one option for "${labelEn}"`);
        field.options = opts;
      }
      result.push(field);
      seen.add(key);
    }

    // Built-in fields can only be hidden, never removed.
    for (const f of current) {
      const key = String(f.key);
      if (!seen.has(key) && f.custom !== true) result.push(f);
    }
    if (result.length > 60) throw new BadRequestException('A request type can have at most 60 fields');
    return result;
  }

  private mapAdminDefinition(d: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    descriptionEn: string | null;
    descriptionAr: string | null;
    defaultSlaHours: number;
    isActive: boolean;
    formSchema: unknown;
  }) {
    const schema = (d.formSchema ?? {}) as { fields?: unknown; customized?: boolean };
    return {
      id: d.id,
      code: d.code,
      nameEn: d.nameEn,
      nameAr: d.nameAr,
      descriptionEn: d.descriptionEn,
      descriptionAr: d.descriptionAr,
      defaultSlaHours: d.defaultSlaHours,
      isActive: d.isActive,
      customized: Boolean(schema.customized),
      fields: Array.isArray(schema.fields) ? schema.fields : [],
    };
  }

  async adminDefinitions(user: AuthUser) {
    this.assertCatalogAdmin(user);
    const companyId = requireCompanyId(user);
    await this.ensureDefaultCatalog(companyId);
    const cats = await this.prisma.serviceCategory.findMany({
      where: { companyId },
      orderBy: { sortOrder: 'asc' },
      include: { ServiceDefinition: { orderBy: { nameEn: 'asc' } } },
    });
    return cats
      .map((c) => ({
        id: c.id,
        code: c.code,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        definitions: c.ServiceDefinition.map((d) => this.mapAdminDefinition(d)),
      }))
      .filter((c) => c.definitions.length > 0);
  }

  async updateDefinition(
    user: AuthUser,
    id: string,
    body: {
      nameEn?: string;
      nameAr?: string;
      descriptionEn?: string | null;
      descriptionAr?: string | null;
      defaultSlaHours?: number;
      isActive?: boolean;
      fields?: Array<Record<string, unknown>>;
    },
  ) {
    this.assertCatalogAdmin(user);
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.serviceDefinition.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Request type not found');

    const schema = (existing.formSchema ?? {}) as { fields?: Array<Record<string, unknown>> };
    const currentFields = Array.isArray(schema.fields) ? schema.fields : [];
    const fields = Array.isArray(body.fields)
      ? this.mergeFormFields(currentFields, body.fields)
      : currentFields;

    const nameEn = this.cleanText(body.nameEn, 160);
    const nameAr = this.cleanText(body.nameAr, 160);
    if (body.nameEn !== undefined && !nameEn) throw new BadRequestException('English name is required');
    if (body.nameAr !== undefined && !nameAr) throw new BadRequestException('Arabic name is required');
    let sla: number | undefined;
    if (body.defaultSlaHours !== undefined) {
      sla = Math.round(Number(body.defaultSlaHours));
      if (!Number.isFinite(sla) || sla < 1 || sla > 24 * 90) {
        throw new BadRequestException('SLA must be between 1 and 2160 hours');
      }
    }

    const updated = await this.prisma.serviceDefinition.update({
      where: { id },
      data: {
        ...(nameEn ? { nameEn } : {}),
        ...(nameAr ? { nameAr } : {}),
        ...(body.descriptionEn !== undefined
          ? { descriptionEn: this.cleanText(body.descriptionEn, 600) ?? null }
          : {}),
        ...(body.descriptionAr !== undefined
          ? { descriptionAr: this.cleanText(body.descriptionAr, 600) ?? null }
          : {}),
        ...(sla !== undefined ? { defaultSlaHours: sla } : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
        formSchema: {
          ...(existing.formSchema as object),
          fields,
          customized: true,
        } as unknown as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: AuditAction.UPDATE,
        entityType: 'ServiceDefinition',
        entityId: id,
        summary: `Request type "${updated.code}" customised from Settings`,
      },
    });
    return this.mapAdminDefinition(updated);
  }

  async resetDefinition(user: AuthUser, id: string) {
    this.assertCatalogAdmin(user);
    const companyId = requireCompanyId(user);
    const existing = await this.prisma.serviceDefinition.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Request type not found');
    const def = DEFAULT_SERVICE_DEFINITIONS.find((d) => d.code === existing.code);
    if (!def) throw new BadRequestException('This request type has no built-in defaults to restore');
    const updated = await this.prisma.serviceDefinition.update({
      where: { id },
      data: {
        nameEn: def.nameEn,
        nameAr: def.nameAr,
        descriptionEn: def.descriptionEn,
        descriptionAr: def.descriptionAr,
        formSchema: def.formSchema as unknown as Prisma.InputJsonValue,
        defaultSlaHours: def.sla,
        isActive: !def.retired,
        updatedAt: new Date(),
      },
    });
    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId,
        action: AuditAction.UPDATE,
        entityType: 'ServiceDefinition',
        entityId: id,
        summary: `Request type "${updated.code}" restored to defaults`,
      },
    });
    return this.mapAdminDefinition(updated);
  }

  async catalog(user: AuthUser) {
    if (
      !user.permissions.includes('services.catalog.read') &&
      !user.permissions.includes('self_service.read') &&
      !user.permissions.includes('services.request.create')
    ) {
      assertPermission(user, 'services.catalog.read');
    }
    const companyId = requireCompanyId(user);
    await this.ensureDefaultCatalog(companyId);

    const rows = await this.prisma.serviceCategory.findMany({
      where: { companyId, isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        ServiceDefinition: {
          where: { isActive: true },
          orderBy: { nameEn: 'asc' },
          include: {
            ServicePolicyVersion: {
              where: { isActive: true },
              orderBy: { version: 'desc' },
              take: 1,
            },
          },
        },
      },
    });

    const canSeeHrOnly =
      this.canReadAll(user) ||
      user.permissions.includes('services.catalog.write') ||
      user.permissions.includes('employee_relations.write');

    // Normalize Prisma relation names for the web client (definitions / policyVersions)
    return rows
      .map((c) => ({
        id: c.id,
        code: c.code,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        sortOrder: c.sortOrder,
        definitions: (c.ServiceDefinition ?? [])
          .filter((d) => {
            const rules = (d.ServicePolicyVersion?.[0]?.rules ?? {}) as Record<
              string,
              unknown
            >;
            if (rules.hrOnly && !canSeeHrOnly) return false;
            return true;
          })
          .map((d) => ({
            id: d.id,
            code: d.code,
            nameEn: d.nameEn,
            nameAr: d.nameAr,
            descriptionEn: d.descriptionEn,
            descriptionAr: d.descriptionAr,
            formSchema: d.formSchema,
            workflowCode: d.workflowCode,
            defaultSlaHours: d.defaultSlaHours,
            hrOnly: Boolean(
              ((d.ServicePolicyVersion?.[0]?.rules ?? {}) as Record<string, unknown>)
                .hrOnly,
            ),
            policyVersions: d.ServicePolicyVersion ?? [],
          })),
      }))
      .filter((c) => c.definitions.length > 0);
  }

  async eligibility(user: AuthUser, code: string) {
    this.assertCreate(user);
    const companyId = requireCompanyId(user);
    await this.ensureDefaultCatalog(companyId);

    const definition = await this.prisma.serviceDefinition.findFirst({
      where: { companyId, code, isActive: true },
      include: {
        ServiceCategory: { select: { code: true } },
        ServicePolicyVersion: {
          where: { isActive: true },
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });
    if (!definition) throw new NotFoundException('Service not found');

    const employee = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    const policy = definition.ServicePolicyVersion[0];
    const rules = (policy?.rules ?? {}) as Record<string, unknown>;
    const reasons: string[] = [];
    let eligible = true;

    if (!employee) {
      eligible = false;
      reasons.push('No employee profile linked to this user');
    } else if (employee.status !== 'ACTIVE' && employee.status !== 'PROBATION') {
      eligible = false;
      reasons.push(`Employment status ${employee.status} is not eligible`);
    }

    if (rules.requireActiveEmployment === true && employee?.status !== 'ACTIVE') {
      eligible = false;
      reasons.push('Policy requires ACTIVE employment');
    }

    if (typeof rules.minMonthsOfService === 'number' && employee?.hireDate) {
      const months =
        (Date.now() - employee.hireDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
      if (months < (rules.minMonthsOfService as number)) {
        eligible = false;
        reasons.push(
          `Requires at least ${rules.minMonthsOfService} months of service`,
        );
      }
    }

    const linkedPolicies = await this.resolveLinkedPolicies(
      companyId,
      definition.code,
      definition.ServiceCategory?.code ?? '',
    );

    return {
      serviceCode: definition.code,
      eligible,
      reasons,
      policyVersion: policy
        ? { id: policy.id, version: policy.version, nameEn: policy.nameEn }
        : null,
      rules,
      linkedPolicies,
      employee: employee
        ? {
            id: employee.id,
            employeeNumber: employee.employeeNumber,
            status: employee.status,
          }
        : null,
    };
  }

  private async nextRequestNumber(companyId: string): Promise<string> {
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { code: true },
    });
    const year = new Date().getFullYear();
    const prefix = 'REQ';
    const seq = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.requestNumberSequence.findUnique({
        where: {
          companyId_prefix_year: { companyId, prefix, year },
        },
      });
      if (!existing) {
        return tx.requestNumberSequence.create({
          data: {
            id: randomUUID(),
            companyId,
            prefix,
            year,
            lastValue: 1,
            updatedAt: new Date(),
          },
        });
      }
      return tx.requestNumberSequence.update({
        where: { id: existing.id },
        data: { lastValue: { increment: 1 }, updatedAt: new Date() },
      });
    });
    const n = String(seq.lastValue).padStart(6, '0');
    const short =
      company.code === 'MASTER_KEY'
        ? 'MK'
        : company.code === 'SINDABAD'
          ? 'SIN'
          : company.code.slice(0, 3).toUpperCase();
    return `${short}-${prefix}-${year}-${n}`;
  }

  private async recordEvent(
    requestId: string,
    actorUserId: string | undefined,
    eventType: string,
    summary: string,
    fromStatus?: string,
    toStatus?: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    await this.prisma.serviceRequestEvent.create({
      data: {
        id: randomUUID(),
        requestId,
        actorUserId,
        eventType,
        summary,
        fromStatus,
        toStatus,
        metadata,
      },
    });
    await this.prisma.auditEvent.create({
      data: {
        userId: actorUserId,
        action: AuditAction.UPDATE,
        entityType: 'ServiceRequest',
        entityId: requestId,
        summary,
        metadata: metadata ?? undefined,
      },
    });
  }

  async listRequests(
    user: AuthUser,
    query: {
      mine?: string;
      status?: string;
      serviceCode?: string;
      assignedToMe?: string;
    },
  ) {
    const companyId = requireCompanyId(user);
    const mine = query.mine === '1' || query.mine === 'true';
    const assignedToMe =
      query.assignedToMe === '1' || query.assignedToMe === 'true';

    if (!mine && !this.canReadAll(user)) {
      if (!user.permissions.includes('services.request.read')) {
        assertPermission(user, 'services.request.read');
      }
    }

    let employeeIdFilter: string | undefined;
    if (mine || !this.canReadAll(user)) {
      const emp = await resolveEmployeeForUser(
        this.prisma,
        companyId,
        user.userId,
      );
      if (!emp && !this.canReadAll(user)) {
        return [];
      }
      if (mine || !this.canReadAll(user)) {
        employeeIdFilter = emp?.id;
      }
    }

    const rows = await this.prisma.serviceRequest.findMany({
      where: {
        companyId,
        ...(employeeIdFilter ? { employeeId: employeeIdFilter } : {}),
        ...(assignedToMe ? { assignedOfficerId: user.userId } : {}),
        ...(query.status ? { status: query.status as never } : {}),
        ...(query.serviceCode ? { serviceCode: query.serviceCode } : {}),
      },
      include: {
        Employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            firstNameAr: true,
            lastNameAr: true,
            departmentId: true,
          },
        },
        ServiceDefinition: {
          select: { id: true, code: true, nameEn: true, nameAr: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map((r) => this.normalizeServiceRequest(r));
  }

  async approverQueue(user: AuthUser) {
    assertPermission(user, 'services.request.approve');
    const companyId = requireCompanyId(user);
    const rows = await this.prisma.serviceRequest.findMany({
      where: {
        companyId,
        status: { in: APPROVER_QUEUE_STATUSES },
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
        ServiceDefinition: {
          select: { code: true, nameEn: true, nameAr: true },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return rows.map((r) => this.normalizeServiceRequest(r));
  }

  async financeQueue(user: AuthUser) {
    assertPermission(user, 'finance.approve');
    const companyId = requireCompanyId(user);
    const rows = await this.prisma.serviceRequest.findMany({
      where: {
        companyId,
        serviceCode: { in: [...FINANCE_SERVICE_CODES] },
        status: {
          in: ['APPROVED', 'ASSIGNED_FOR_FULFILLMENT', 'IN_PROGRESS', 'FULFILLED'],
        },
        fulfillmentStatus: {
          in: ['AWAITING_DISBURSEMENT', 'PENDING', 'IN_PROGRESS'],
        },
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
        ServiceDefinition: {
          select: { code: true, nameEn: true, nameAr: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    return rows.map((r) => this.normalizeServiceRequest(r));
  }

  async getRequest(user: AuthUser, id: string) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
      include: {
        Employee: {
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            firstNameAr: true,
            lastNameAr: true,
            email: true,
            jobTitleEn: true,
            departmentId: true,
            branchId: true,
            status: true,
          },
        },
        ServiceDefinition: true,
        ServicePolicyVersion: true,
        ServiceRequestAttachment: { orderBy: { createdAt: 'desc' } },
        ServiceRequestComment: { orderBy: { createdAt: 'asc' } },
        ServiceRequestEvent: { orderBy: { createdAt: 'asc' } },
        ServiceRequestAssignment: { orderBy: { createdAt: 'desc' } },
        ServiceRequestFulfillment: { orderBy: { createdAt: 'desc' } },
        ServiceRequestEscalation: { orderBy: { createdAt: 'desc' } },
        ServiceRequestSla: { orderBy: { createdAt: 'desc' } },
        ServiceRequestFeedback: true,
      },
    });
    if (!request) throw new NotFoundException('Request not found');

    if (!this.canReadAll(user)) {
      const emp = await resolveEmployeeForUser(
        this.prisma,
        companyId,
        user.userId,
      );
      if (!emp || emp.id !== request.employeeId) {
        if (request.assignedOfficerId !== user.userId) {
          throw new ForbiddenException('Not allowed to view this request');
        }
      }
      request.ServiceRequestComment = request.ServiceRequestComment.filter(
        (c) => !c.isInternal,
      );
    }
    return this.normalizeServiceRequest(request);
  }

  async createRequest(user: AuthUser, input: CreateRequestInput) {
    this.assertCreate(user);
    const companyId = requireCompanyId(user);
    await this.ensureDefaultCatalog(companyId);

    const definition = await this.prisma.serviceDefinition.findFirst({
      where: { id: input.definitionId, companyId, isActive: true },
      include: {
        ServiceCategory: true,
        ServicePolicyVersion: {
          where: { isActive: true },
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });
    if (!definition) throw new BadRequestException('Invalid service definition');

    const policyRules = (definition.ServicePolicyVersion[0]?.rules ??
      {}) as Record<string, unknown>;
    if (policyRules.hrOnly) {
      const canIssue =
        this.canReadAll(user) ||
        user.permissions.includes('services.catalog.write') ||
        user.permissions.includes('employee_relations.write');
      if (!canIssue) {
        throw new BadRequestException(
          'This request type can only be created by HR or management',
        );
      }
      if (!input.employeeId) {
        throw new BadRequestException(
          'Select the employee this notice/request is for',
        );
      }
    }

    let employeeId = input.employeeId;
    if (employeeId && this.canAssignEmployee(user)) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: employeeId, companyId, deletedAt: null },
      });
      if (!emp) throw new BadRequestException('Employee not found in company');
    } else if (!employeeId || !this.canAssignEmployee(user)) {
      if (policyRules.hrOnly) {
        throw new BadRequestException(
          'HR/management must assign this request to an employee',
        );
      }
      const emp = await resolveEmployeeForUser(
        this.prisma,
        companyId,
        user.userId,
      );
      if (!emp) throw new BadRequestException('No employee profile linked to user');
      employeeId = emp.id;
    }

    const policy = definition.ServicePolicyVersion[0];
    const linkedPolicies = await this.resolveLinkedPolicies(
      companyId,
      definition.code,
      definition.ServiceCategory.code,
    );
    const requestNumber = await this.nextRequestNumber(companyId);
    const submit = Boolean(input.submit);
    const status: ServiceRequestStatus = submit ? 'SUBMITTED' : 'DRAFT';
    const slaHours = definition.defaultSlaHours;
    const slaDueAt = submit
      ? new Date(Date.now() + slaHours * 60 * 60 * 1000)
      : null;
    const reqId = randomUUID();
    const now = new Date();
    const assignedEmployee = await this.prisma.employee.findFirst({
      where: { id: employeeId!, companyId },
      select: {
        id: true,
        employeeNumber: true,
        firstNameEn: true,
        lastNameEn: true,
      },
    });
    const onBehalf =
      Boolean(input.employeeId) &&
      this.canAssignEmployee(user) &&
      assignedEmployee?.id === input.employeeId;

    const request = await this.prisma.serviceRequest.create({
      data: {
        id: reqId,
        companyId,
        employeeId: employeeId!,
        definitionId: definition.id,
        policyVersionId: policy?.id,
        requestNumber,
        categoryCode: definition.ServiceCategory.code,
        serviceCode: definition.code,
        status,
        fulfillmentStatus: definition.requiresFulfillment
          ? definition.initialFulfillmentStatus
          : 'NOT_REQUIRED',
        priority: input.priority ?? definition.defaultPriority,
        description: input.description,
        payload: (input.payload ?? {}) as Prisma.InputJsonValue,
        eligibilitySnapshot: {
          ...(typeof policy?.rules === 'object' && policy?.rules
            ? (policy.rules as Record<string, unknown>)
            : {}),
          linkedPolicies,
          policyVersion: policy
            ? { id: policy.id, version: policy.version, nameEn: policy.nameEn }
            : null,
          assignedOnBehalf: onBehalf,
          subjectEmployee: assignedEmployee,
        } as Prisma.InputJsonValue,
        submittedAt: submit ? now : null,
        requestedEffectiveAt: input.requestedEffectiveAt
          ? new Date(input.requestedEffectiveAt)
          : null,
        slaDueAt,
        createdByUserId: user.userId,
        updatedByUserId: user.userId,
        updatedAt: now,
      },
    });

    const subjectLabel = assignedEmployee
      ? `${assignedEmployee.employeeNumber} ${assignedEmployee.firstNameEn} ${assignedEmployee.lastNameEn}`
      : employeeId;
    await this.recordEvent(
      request.id,
      user.userId,
      submit ? 'SUBMITTED' : 'CREATED',
      onBehalf
        ? `${submit ? 'Submitted' : 'Created'} on behalf of ${subjectLabel} · policies linked: ${linkedPolicies.length}`
        : `${submit ? 'Request submitted' : 'Draft created'} · policies linked: ${linkedPolicies.length}`,
      undefined,
      status,
    );

    if (submit && slaDueAt) {
      await this.prisma.serviceRequestSla.create({
        data: {
          id: randomUUID(),
          requestId: request.id,
          targetHours: slaHours,
          dueAt: slaDueAt,
        },
      });
    }

    if (submit) {
      await this.spawnWorkflowIfConfigured(
        companyId,
        definition.workflowCode,
        definition.code,
        request.id,
        employeeId,
        request.payload as Record<string, unknown>,
        user.userId,
      );
      await this.notifyHrApprovers(
        companyId,
        `New service request ${requestNumber}`,
        `/services/requests/${request.id}`,
      );
    }

    return this.getRequest(user, request.id);
  }

  private resolveWorkflowCodeForService(
    workflowCode: string | null | undefined,
    serviceCode: string,
  ): string | undefined {
    if (!workflowCode) return undefined;
    if (FINANCE_SERVICE_CODES.has(serviceCode)) {
      return 'FINANCE_APPROVAL';
    }
    return workflowCode;
  }

  private async findWorkflowDefinition(
    companyId: string,
    codeHint: string,
  ) {
    const exact = await this.prisma.workflowDefinition.findFirst({
      where: { companyId, isActive: true, code: codeHint },
      orderBy: { version: 'desc' },
    });
    if (exact) return exact;
    return this.prisma.workflowDefinition.findFirst({
      where: {
        companyId,
        isActive: true,
        code: { contains: codeHint.replace(/_APPROVAL$/, ''), mode: 'insensitive' },
      },
      orderBy: { version: 'desc' },
    });
  }

  private async spawnWorkflowIfConfigured(
    companyId: string,
    workflowCode: string | null | undefined,
    serviceCode: string,
    requestId: string,
    employeeId: string,
    payload: Record<string, unknown>,
    actorUserId: string,
  ) {
    const resolved = this.resolveWorkflowCodeForService(workflowCode, serviceCode);
    if (!resolved) return;

    const def = await this.findWorkflowDefinition(companyId, resolved);
    if (!def) return;

    const amount =
      payload.amount !== undefined && payload.amount !== null
        ? Number(payload.amount)
        : undefined;

    const instance = await this.workflowRuntime.spawn({
      companyId,
      definitionId: def.id,
      entityType: 'ServiceRequest',
      entityId: requestId,
      subjectEmployeeId: employeeId,
      payload: {
        employeeId,
        amount,
        ...payload,
      } as Prisma.InputJsonValue,
      amount: Number.isFinite(amount) ? amount : undefined,
    });

    await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        workflowInstanceId: instance.id,
        status: 'AWAITING_APPROVAL',
        updatedByUserId: actorUserId,
        updatedAt: new Date(),
      },
    });

    await this.recordEvent(
      requestId,
      undefined,
      'WORKFLOW_STARTED',
      `Workflow ${def.code} started`,
      'SUBMITTED',
      'AWAITING_APPROVAL',
    );
  }

  private async notifyHrApprovers(companyId: string, title: string, href: string) {
    const memberships = await this.prisma.companyMembership.findMany({
      where: { companyId, status: 'ACTIVE' },
      include: {
        role: { include: { permissions: { include: { permission: true } } } },
        user: { select: { id: true, email: true, fullNameEn: true } },
      },
    });
    for (const m of memberships) {
      const codes = m.role.permissions.map((p) => p.permission.code);
      if (
        codes.includes('services.request.approve') ||
        codes.includes('services.request.read_all')
      ) {
        await this.notifications.notify({
          userId: m.userId,
          companyId,
          title,
          body: 'A service request requires attention — approve or reject in Pending requests.',
          href,
          templateCode: 'SERVICE_PENDING_APPROVAL',
          channels: ['IN_APP'],
          dedupeKey: `service-req:${href}:${m.userId}`,
        });
        if (m.user?.email) {
          void this.mail.sendNotification({
            to: m.user.email,
            subject: title,
            body: `Dear ${m.user.fullNameEn || 'HR'},\n\n${title}\n\nPlease review and approve or reject this request in Electi HR.`,
            href,
            eyebrow: 'Service approval',
            tone: 'warning',
          });
        }
      }
    }
  }

  async updateDraft(
    user: AuthUser,
    id: string,
    data: {
      description?: string;
      priority?: string;
      payload?: Record<string, unknown>;
      requestedEffectiveAt?: string | null;
    },
  ) {
    const request = await this.getOwnedDraft(user, id);
    return this.prisma.serviceRequest.update({
      where: { id: request.id },
      data: {
        description: data.description ?? request.description,
        priority: data.priority ?? request.priority,
        payload:
          data.payload !== undefined
            ? (data.payload as Prisma.InputJsonValue)
            : undefined,
        requestedEffectiveAt:
          data.requestedEffectiveAt === undefined
            ? undefined
            : data.requestedEffectiveAt
              ? new Date(data.requestedEffectiveAt)
              : null,
        updatedByUserId: user.userId,
        updatedAt: new Date(),
      },
    });
  }

  private async getOwnedDraft(user: AuthUser, id: string) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (request.status !== 'DRAFT') {
      throw new BadRequestException('Only drafts can be edited');
    }
    const emp = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    if (!this.canReadAll(user) && emp?.id !== request.employeeId) {
      throw new ForbiddenException('Not allowed to edit this draft');
    }
    return request;
  }

  async submit(user: AuthUser, id: string) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
      include: { ServiceDefinition: true },
    });
    if (!request) throw new NotFoundException('Request not found');
    assertTransition(request.status, 'SUBMITTED');

    const emp = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    if (!this.canReadAll(user) && emp?.id !== request.employeeId) {
      throw new ForbiddenException('Not allowed to submit this request');
    }

    const slaDueAt = new Date(
      Date.now() + request.ServiceDefinition.defaultSlaHours * 60 * 60 * 1000,
    );

    await this.prisma.serviceRequest.update({
      where: { id },
      data: {
        status: 'SUBMITTED',
        submittedAt: new Date(),
        slaDueAt,
        updatedByUserId: user.userId,
        updatedAt: new Date(),
      },
    });
    await this.prisma.serviceRequestSla.create({
      data: {
        id: randomUUID(),
        requestId: id,
        targetHours: request.ServiceDefinition.defaultSlaHours,
        dueAt: slaDueAt,
      },
    });
    await this.recordEvent(
      id,
      user.userId,
      'SUBMITTED',
      `Request ${request.requestNumber} submitted`,
      request.status,
      'SUBMITTED',
    );
    await this.spawnWorkflowIfConfigured(
      companyId,
      request.ServiceDefinition.workflowCode,
      request.serviceCode,
      id,
      request.employeeId,
      request.payload as Record<string, unknown>,
      user.userId,
    );
    await this.notifyHrApprovers(
      companyId,
      `Service request ${request.requestNumber} submitted`,
      `/services/requests/${id}`,
    );
    return this.getRequest(user, id);
  }

  async withdraw(user: AuthUser, id: string) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
    });
    if (!request) throw new NotFoundException('Request not found');
    assertTransition(request.status, 'WITHDRAWN');
    const emp = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    if (!this.canReadAll(user) && emp?.id !== request.employeeId) {
      throw new ForbiddenException('Not allowed to withdraw this request');
    }

    await this.prisma.$transaction([
      this.prisma.serviceRequest.update({
        where: { id },
        data: { status: 'WITHDRAWN', updatedByUserId: user.userId, updatedAt: new Date() },
      }),
      this.prisma.workflowInstance.updateMany({
        where: {
          companyId,
          entityType: 'ServiceRequest',
          entityId: id,
          status: 'PENDING',
        },
        data: { status: 'REJECTED', assigneeUserId: null, assigneeRole: null },
      }),
    ]);

    await this.recordEvent(
      id,
      user.userId,
      'WITHDRAWN',
      `Request ${request.requestNumber} withdrawn`,
      request.status,
      'WITHDRAWN',
    );
    return this.getRequest(user, id);
  }

  async transition(
    user: AuthUser,
    id: string,
    body: {
      toStatus: string;
      note?: string;
      assigneeId?: string;
      fulfillmentStatus?: string;
      fulfillment?: { kind: string; payload?: Record<string, unknown> };
    },
  ) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
      include: {
        Employee: { select: { userId: true, firstNameEn: true } },
      },
    });
    if (!request) throw new NotFoundException('Request not found');

    const toStatus = body.toStatus as ServiceRequestStatus;
    assertTransition(request.status, toStatus);

    const approveLike = ['APPROVED', 'REJECTED', 'CLARIFICATION_REQUIRED'].includes(
      body.toStatus,
    );
    const fulfillLike = [
      'ASSIGNED_FOR_FULFILLMENT',
      'IN_PROGRESS',
      'FULFILLED',
      'ACK_PENDING',
      'COMPLETED',
    ].includes(body.toStatus);
    const assignLike =
      body.toStatus === 'ASSIGNED_FOR_FULFILLMENT' || Boolean(body.assigneeId);

    if (approveLike) assertPermission(user, 'services.request.approve');
    else if (fulfillLike) assertPermission(user, 'services.request.fulfill');
    else if (assignLike) assertPermission(user, 'services.request.assign');
    else assertPermission(user, 'services.request.read_all');

    if (
      approveLike &&
      request.Employee.userId &&
      request.Employee.userId === user.userId
    ) {
      throw new ForbiddenException('Cannot approve your own service request');
    }

    let serviceStatusUpdate: ServiceRequestStatus = toStatus;

    if (approveLike) {
      const pendingWf = await this.prisma.workflowInstance.findFirst({
        where: {
          companyId,
          entityType: 'ServiceRequest',
          entityId: id,
          status: 'PENDING',
        },
      });
      if (
        pendingWf &&
        (toStatus === 'APPROVED' || toStatus === 'REJECTED')
      ) {
        const wfResult = await this.workflowRuntime.act({
          user,
          companyId,
          instanceId: pendingWf.id,
          action: toStatus === 'APPROVED' ? 'APPROVE' : 'REJECT',
          comment: body.note,
        });
        if (!wfResult.finalized && toStatus === 'APPROVED') {
          await this.recordEvent(
            id,
            user.userId,
            'WORKFLOW_ADVANCED',
            'Workflow pending further approval',
            request.status,
            request.status,
          );
          return this.getRequest(user, id);
        }
        if (wfResult.finalized) {
          if (wfResult.status === 'REJECTED') {
            serviceStatusUpdate = 'REJECTED';
          } else if (wfResult.status === 'CANCELLED') {
            serviceStatusUpdate = 'CANCELED';
          } else if (wfResult.status === 'APPROVED') {
            serviceStatusUpdate = 'APPROVED';
          }
        }
      }

      const res = await this.prisma.serviceRequest.updateMany({
        where: { id, companyId, status: request.status },
        data: {
          status: serviceStatusUpdate,
          updatedByUserId: user.userId,
          updatedAt: new Date(),
          ...(body.fulfillmentStatus
            ? { fulfillmentStatus: body.fulfillmentStatus as never }
            : {}),
        },
      });
      if (res.count === 0) {
        throw new BadRequestException('Request status changed; retry');
      }
    } else {
      const data: Prisma.ServiceRequestUpdateInput = {
        status: toStatus,
        updatedByUserId: user.userId,
        updatedAt: new Date(),
      };
      if (body.fulfillmentStatus) {
        data.fulfillmentStatus = body.fulfillmentStatus as never;
      }
      if (body.assigneeId) {
        data.assignedOfficerId = body.assigneeId;
        await this.prisma.serviceRequestAssignment.updateMany({
          where: { requestId: id, active: true },
          data: { active: false, endedAt: new Date() },
        });
        await this.prisma.serviceRequestAssignment.create({
          data: {
            id: randomUUID(),
            requestId: id,
            assigneeId: body.assigneeId,
            assignedById: user.userId,
            note: body.note,
          },
        });
      }
      await this.prisma.serviceRequest.update({ where: { id }, data });
    }

    const fresh = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
    });

    if (body.fulfillment?.kind) {
      await this.prisma.serviceRequestFulfillment.create({
        data: {
          id: randomUUID(),
          requestId: id,
          kind: body.fulfillment.kind,
          payload: (body.fulfillment.payload ?? {}) as Prisma.InputJsonValue,
          recordedById: user.userId,
        },
      });
    }

    if (body.note) {
      await this.prisma.serviceRequestComment.create({
        data: {
          id: randomUUID(),
          requestId: id,
          authorUserId: user.userId,
          body: body.note,
          isInternal: true,
        },
      });
    }

    await this.recordEvent(
      id,
      user.userId,
      'TRANSITION',
      body.note || `Status → ${serviceStatusUpdate}`,
      request.status,
      serviceStatusUpdate,
    );

    if (request.Employee.userId) {
      const decisionTitle = `Request ${request.requestNumber}: ${serviceStatusUpdate}`;
      const decisionBody =
        body.note ||
        `Your request ${request.requestNumber} is now ${serviceStatusUpdate}.`;
      await this.notifications.notify({
        userId: request.Employee.userId,
        companyId,
        title: decisionTitle,
        body: decisionBody,
        href: `/self-service/requests/${id}`,
        templateCode: 'SERVICE_REQUEST_DECISION',
        channels: ['IN_APP', 'EMAIL'],
      });
    }

    // Domain bridges: catalog rule flags → system-of-record modules
    if (serviceStatusUpdate === 'APPROVED' && fresh) {
      await this.applyDomainBridgesOnApprove(user, companyId, fresh.id);
    }

    return this.getRequest(user, fresh!.id);
  }

  /**
   * When a service request is finally APPROVED, honor catalog rules:
   * linksToLeaveModule / linksToAttendance (and offboarding later).
   * Prevents dual-engine drift (GAP-W1 / GAP-W2).
   */
  private async applyDomainBridgesOnApprove(
    user: AuthUser,
    companyId: string,
    requestId: string,
  ) {
    const full = await this.prisma.serviceRequest.findFirst({
      where: { id: requestId, companyId },
      include: {
        ServiceDefinition: {
          include: { ServicePolicyVersion: { orderBy: { version: 'desc' }, take: 1 } },
        },
        ServicePolicyVersion: true,
      },
    });
    if (!full) return;

    const rules = ((full.ServicePolicyVersion?.rules ??
      full.ServiceDefinition.ServicePolicyVersion[0]?.rules) ??
      {}) as Record<string, unknown>;
    const payload = (full.payload ?? {}) as Record<string, unknown>;

    if (rules.linksToLeaveModule) {
      await this.bridgeLeaveRequest(companyId, full.employeeId, full.serviceCode, payload, full.id);
    }
    if (rules.linksToAttendance) {
      await this.bridgeAttendance(companyId, full.employeeId, full.serviceCode, payload, full.id);
    }
    if (rules.linksToOffboarding) {
      await this.bridgeOffboarding(companyId, full.employeeId, full.serviceCode, payload, user.userId);
    }

    void user;
  }

  private async bridgeLeaveRequest(
    companyId: string,
    employeeId: string,
    serviceCode: string,
    payload: Record<string, unknown>,
    serviceRequestId: string,
  ) {
    const startRaw = String(
      payload.startDate ?? payload.fromDate ?? payload.departureDate ?? '',
    );
    const endRaw = String(
      payload.endDate ?? payload.toDate ?? payload.returnDate ?? startRaw,
    );
    const startDate = new Date(startRaw);
    const endDate = new Date(endRaw);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return;

    const codeMap: Record<string, string> = {
      ANNUAL_LEAVE: 'ANNUAL',
      SICK_LEAVE: 'SICK',
      EMERGENCY_LEAVE: 'EMERGENCY',
      UNPAID_LEAVE: 'UNPAID',
      LEAVE_REQUEST: 'ANNUAL',
      ANNUAL: 'ANNUAL',
      SICK: 'SICK',
      ADMINISTRATIVE: 'ADMINISTRATIVE',
      UNPAID: 'UNPAID',
      EID_FITR: 'EID_FITR',
      EID_ADHA: 'EID_ADHA',
      EMERGENCY: 'EMERGENCY',
    };
    const rawLeaveType = String(
      payload.leaveType ?? payload.leaveTypeCode ?? payload.leave_type ?? '',
    ).trim();
    const typeCode =
      codeMap[rawLeaveType] ??
      (rawLeaveType
        ? rawLeaveType.toUpperCase().replace(/\s+/g, '_')
        : codeMap[serviceCode] ?? 'ANNUAL');

    let leaveType = rawLeaveType
      ? await this.prisma.leaveType.findFirst({
          where: {
            companyId,
            isActive: true,
            OR: [{ id: rawLeaveType }, { code: typeCode }],
          },
        })
      : null;
    if (!leaveType) {
      leaveType = await this.prisma.leaveType.findFirst({
        where: { companyId, code: typeCode, isActive: true },
      });
    }
    if (!leaveType && rawLeaveType) {
      leaveType = await this.prisma.leaveType.findFirst({
        where: {
          companyId,
          isActive: true,
          OR: [
            { nameEn: { equals: rawLeaveType, mode: 'insensitive' } },
            { nameAr: rawLeaveType },
          ],
        },
      });
    }
    // Do not fall back to a random leave type when the employee picked one —
    // that would debit the wrong balance.
    if (!leaveType) {
      if (rawLeaveType) {
        throw new BadRequestException(
          `Leave type "${rawLeaveType}" was not found or is inactive`,
        );
      }
      return;
    }

    const days =
      Number(payload.days) ||
      Math.max(
        1,
        Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000) + 1,
      );

    const existing = await this.prisma.leaveRequest.findFirst({
      where: {
        companyId,
        employeeId,
        startDate,
        endDate,
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });
    if (existing) {
      if (existing.status === 'PENDING') {
        await this.prisma.leaveRequest.update({
          where: { id: existing.id },
          data: {
            status: 'APPROVED',
            reviewerNote: `Synced from service ${serviceRequestId}`,
          },
        });
        const yearExisting = startDate.getUTCFullYear();
        const bal = await this.prisma.leaveBalance.findFirst({
          where: {
            companyId,
            employeeId,
            leaveTypeId: existing.leaveTypeId,
            year: yearExisting,
          },
        });
        if (bal) {
          await this.prisma.leaveBalance.update({
            where: { id: bal.id },
            data: {
              used: Number(bal.used) + Number(existing.days),
              pending: Math.max(0, Number(bal.pending) - Number(existing.days)),
            },
          });
        }
        const periodKeyExisting = `svc-${serviceRequestId}`;
        const ledgerExists = await this.prisma.leaveLedgerEntry.findFirst({
          where: {
            companyId,
            employeeId,
            leaveTypeId: existing.leaveTypeId,
            entryType: 'USAGE',
            periodKey: periodKeyExisting,
          },
        });
        if (!ledgerExists) {
          await this.prisma.leaveLedgerEntry.create({
            data: {
              companyId,
              employeeId,
              leaveTypeId: existing.leaveTypeId,
              year: yearExisting,
              entryType: 'USAGE',
              amount: -Number(existing.days),
              effectiveDate: startDate,
              periodKey: periodKeyExisting,
              reason: `Service bridge approve existing leave ${existing.id}`,
              metadata: { serviceRequestId, leaveRequestId: existing.id },
            },
          });
        }
      }
      return;
    }

    const leaveRequest = await this.prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId,
        leaveTypeId: leaveType.id,
        startDate,
        endDate,
        days,
        reason: String(payload.reason ?? payload.leaveReason ?? `Service ${serviceCode}`),
        status: 'APPROVED',
        reviewerNote: `Auto-approved from service request ${serviceRequestId}`,
      },
    });

    const year = startDate.getUTCFullYear();
    const balance = await this.prisma.leaveBalance.findFirst({
      where: { companyId, employeeId, leaveTypeId: leaveType.id, year },
    });
    let balanceAfter: number | undefined;
    if (balance) {
      const updated = await this.prisma.leaveBalance.update({
        where: { id: balance.id },
        data: {
          used: Number(balance.used) + days,
          pending: Math.max(0, Number(balance.pending) - days),
        },
      });
      balanceAfter =
        Number(updated.entitled) -
        Number(updated.used) -
        Number(updated.pending);
    }

    const periodKey = `svc-${serviceRequestId}`;
    const existingLedger = await this.prisma.leaveLedgerEntry.findFirst({
      where: {
        companyId,
        employeeId,
        leaveTypeId: leaveType.id,
        entryType: 'USAGE',
        periodKey,
      },
    });
    if (!existingLedger) {
      await this.prisma.leaveLedgerEntry.create({
        data: {
          companyId,
          employeeId,
          leaveTypeId: leaveType.id,
          year,
          entryType: 'USAGE',
          amount: -days,
          balanceAfter,
          effectiveDate: startDate,
          periodKey,
          reason: `Service bridge ${serviceCode} → leave ${leaveRequest.id}`,
          metadata: {
            serviceRequestId,
            leaveRequestId: leaveRequest.id,
          },
        },
      });
    }
  }

  private async bridgeAttendance(
    companyId: string,
    employeeId: string,
    serviceCode: string,
    payload: Record<string, unknown>,
    serviceRequestId: string,
  ) {
    if (serviceCode === 'OVERTIME_REQUEST') {
      const workDate = new Date(String(payload.workDate ?? payload.date ?? ''));
      const hours = Number(payload.hours ?? payload.overtimeHours ?? 0);
      if (Number.isNaN(workDate.getTime()) || !(hours > 0)) return;
      const exists = await this.prisma.overtimeRequest.findFirst({
        where: { companyId, employeeId, workDate, hours, status: { in: ['PENDING', 'APPROVED'] } },
      });
      if (exists) {
        if (exists.status === 'PENDING') {
          await this.prisma.overtimeRequest.update({
            where: { id: exists.id },
            data: { status: 'APPROVED', reason: exists.reason ?? `Service ${serviceRequestId}` },
          });
        }
        return;
      }
      await this.prisma.overtimeRequest.create({
        data: {
          companyId,
          employeeId,
          workDate,
          hours,
          reason: String(payload.reason ?? `From service ${serviceRequestId}`),
          status: 'APPROVED',
        },
      });
      return;
    }

    if (serviceCode === 'ATTENDANCE_CORRECTION') {
      const workDate = new Date(String(payload.workDate ?? payload.date ?? ''));
      if (Number.isNaN(workDate.getTime())) return;
      const checkInAt = payload.checkInAt
        ? new Date(String(payload.checkInAt))
        : undefined;
      const checkOutAt = payload.checkOutAt
        ? new Date(String(payload.checkOutAt))
        : undefined;
      await this.prisma.attendanceRecord.upsert({
        where: {
          employeeId_workDate: { employeeId, workDate },
        },
        create: {
          companyId,
          employeeId,
          workDate,
          checkInAt: checkInAt && !Number.isNaN(checkInAt.getTime()) ? checkInAt : undefined,
          checkOutAt: checkOutAt && !Number.isNaN(checkOutAt.getTime()) ? checkOutAt : undefined,
          status: String(payload.status ?? 'PRESENT'),
          notes: String(payload.reason ?? `Correction from service ${serviceRequestId}`),
        },
        update: {
          ...(checkInAt && !Number.isNaN(checkInAt.getTime()) ? { checkInAt } : {}),
          ...(checkOutAt && !Number.isNaN(checkOutAt.getTime()) ? { checkOutAt } : {}),
          status: String(payload.status ?? 'PRESENT'),
          notes: String(payload.reason ?? `Correction from service ${serviceRequestId}`),
        },
      });
    }
  }

  private async bridgeOffboarding(
    companyId: string,
    employeeId: string,
    serviceCode: string,
    payload: Record<string, unknown>,
    actorUserId: string,
  ) {
    if (!['RESIGNATION_REQUEST', 'EXIT_CLEARANCE'].includes(serviceCode)) return;
    const open = await this.prisma.offboardingCase.findFirst({
      where: {
        companyId,
        employeeId,
        status: { notIn: ['CLOSED', 'CANCELLED', 'COMPLETED'] },
      },
    });
    if (open) return;
    await this.prisma.offboardingCase.create({
      data: {
        companyId,
        employeeId,
        reason: String(payload.reason ?? payload.resignationReason ?? serviceCode),
        status: 'IN_PROGRESS',
        lastWorkingDay: payload.lastWorkingDay
          ? new Date(String(payload.lastWorkingDay))
          : undefined,
      },
    });
    await this.prisma.employeeLifecycleEvent.create({
      data: {
        companyId,
        employeeId,
        eventType: 'RESIGNATION_APPROVED',
        summary: `Offboarding opened from ${serviceCode}`,
        actorUserId,
        metadata: payload as Prisma.InputJsonValue,
      },
    }).catch(() => undefined);
  }

  async recordPayment(
    user: AuthUser,
    id: string,
    body: { amount?: number; currency?: string; reference?: string; note?: string },
  ) {
    assertPermission(user, 'finance.approve');
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (!FINANCE_SERVICE_CODES.has(request.serviceCode)) {
      throw new BadRequestException('Not a finance service request');
    }

    await this.prisma.serviceRequestFulfillment.create({
      data: {
        id: randomUUID(),
        requestId: id,
        kind: 'PAYMENT_RECORDED',
        payload: {
          amount: body.amount,
          currency: body.currency ?? 'SAR',
          reference: body.reference,
          note: body.note,
        } as Prisma.InputJsonValue,
        recordedById: user.userId,
      },
    });

    await this.prisma.serviceRequest.update({
      where: { id },
      data: {
        fulfillmentStatus: 'DONE',
        updatedByUserId: user.userId,
        updatedAt: new Date(),
        relatedFinanceRef: body.reference ?? request.relatedFinanceRef,
      },
    });

    const financeRef =
      body.reference ||
      `PAY-${request.serviceCode}-${new Date().toISOString().slice(0, 10)}`;

    await this.prisma.serviceRequest.update({
      where: { id },
      data: {
        relatedFinanceRef: financeRef,
        fulfillmentStatus: 'DISBURSED' as never,
        updatedByUserId: user.userId,
      },
    });

    await this.recordEvent(
      id,
      user.userId,
      'PAYMENT',
      body.note || 'Payment recorded — linked for payroll recovery',
      request.status,
      request.status,
      {
        amount: body.amount,
        reference: financeRef,
        payrollRecovery: FINANCE_SERVICE_CODES.has(request.serviceCode),
      } as Prisma.InputJsonValue,
    );

    if (FINANCE_SERVICE_CODES.has(request.serviceCode)) {
      await this.prisma.employeeLifecycleEvent
        .create({
          data: {
            companyId,
            employeeId: request.employeeId,
            eventType: 'FINANCE_DISBURSEMENT',
            summary: `${request.serviceCode} disbursed (${financeRef})`,
            actorUserId: user.userId,
            metadata: {
              serviceRequestId: id,
              amount: body.amount,
              currency: body.currency ?? 'SAR',
              reference: financeRef,
            },
          },
        })
        .catch(() => undefined);

      await this.createLoanScheduleFromPayment(
        companyId,
        request.employeeId,
        id,
        request.serviceCode,
        (request.payload ?? {}) as Record<string, unknown>,
        body.amount,
        body.currency ?? 'SAR',
        financeRef,
      );
    }

    return this.getRequest(user, id);
  }

  /** Wave 6 — create payroll-recoverable loan/advance schedule after disbursement */
  private async createLoanScheduleFromPayment(
    companyId: string,
    employeeId: string,
    serviceRequestId: string,
    serviceCode: string,
    payload: Record<string, unknown>,
    amount: number | undefined,
    currency: string,
    reference: string,
  ) {
    const principal = Number(amount ?? payload.amount ?? 0);
    if (!(principal > 0)) return;

    const existing = await this.prisma.employeeLoan.findFirst({
      where: { companyId, serviceRequestId },
    });
    if (existing) return;

    const loanType =
      serviceCode === 'SALARY_ADVANCE'
        ? 'ADVANCE'
        : serviceCode.includes('LOAN')
          ? 'LOAN'
          : serviceCode.includes('REIMBURSE')
            ? 'REIMBURSEMENT'
            : 'ADVANCE';
    const installmentsTotal = Math.max(
      1,
      Number(payload.installments ?? payload.installmentCount ?? (loanType === 'ADVANCE' ? 1 : 3)),
    );
    const installmentAmount = Number((principal / installmentsTotal).toFixed(2));
    const startDate = new Date();

    const loan = await this.prisma.employeeLoan.create({
      data: {
        companyId,
        employeeId,
        serviceRequestId,
        loanType,
        principal,
        remaining: principal,
        installmentAmount,
        installmentsTotal,
        currency,
        status: 'ACTIVE',
        startDate,
        reference,
      },
    });

    for (let i = 1; i <= installmentsTotal; i++) {
      const dueDate = new Date(startDate);
      dueDate.setUTCMonth(dueDate.getUTCMonth() + i);
      const isLast = i === installmentsTotal;
      const amt = isLast
        ? Number((principal - installmentAmount * (installmentsTotal - 1)).toFixed(2))
        : installmentAmount;
      await this.prisma.loanInstallment.create({
        data: {
          loanId: loan.id,
          sequence: i,
          dueDate,
          amount: amt,
          status: 'PENDING',
        },
      });
    }
  }

  async escalate(
    user: AuthUser,
    id: string,
    body: { reason: string; escalateToUserId?: string },
  ) {
    const canEscalate =
      user.permissions.includes('services.request.approve') ||
      user.permissions.includes('services.request.fulfill') ||
      user.permissions.includes('services.request.assign') ||
      user.permissions.includes('services.request.read_all');
    if (!canEscalate) {
      assertPermission(user, 'services.request.approve');
    }
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (!body.reason?.trim()) {
      throw new BadRequestException('Escalation reason is required');
    }

    let escalateTo = body.escalateToUserId ?? null;
    if (!escalateTo) {
      const hr = await this.prisma.companyMembership.findFirst({
        where: {
          companyId,
          status: 'ACTIVE',
          role: { code: { in: ['HR_HEAD', 'HR_MANAGER', 'ADMIN', 'CEO'] } },
        },
        orderBy: { assignedAt: 'asc' },
      });
      escalateTo = hr?.userId ?? null;
    }

    await this.prisma.serviceRequestEscalation.create({
      data: {
        id: randomUUID(),
        requestId: id,
        reason: body.reason.trim(),
        escalatedTo: escalateTo ?? undefined,
        escalatedById: user.userId,
      },
    });

    if (escalateTo) {
      await this.prisma.serviceRequest.update({
        where: { id },
        data: {
          assignedOfficerId: escalateTo,
          status: 'ESCALATED' as never,
          updatedByUserId: user.userId,
          updatedAt: new Date(),
        },
      });
      await this.prisma.workflowInstance.updateMany({
        where: {
          companyId,
          entityType: 'SERVICE_REQUEST',
          entityId: id,
          status: 'PENDING',
        },
        data: { assigneeUserId: escalateTo },
      });
    }

    await this.recordEvent(
      id,
      user.userId,
      'ESCALATED',
      body.reason.trim(),
      request.status,
      escalateTo ? 'ESCALATED' : request.status,
      { escalateTo } as Prisma.InputJsonValue,
    );

    return this.getRequest(user, id);
  }

  async addAttachment(
    user: AuthUser,
    id: string,
    file: Express.Multer.File,
  ) {
    const companyId = requireCompanyId(user);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, companyId },
    });
    if (!request) throw new NotFoundException('Request not found');

    const emp = await resolveEmployeeForUser(
      this.prisma,
      companyId,
      user.userId,
    );
    const canReviewAttach =
      this.canReadAll(user) ||
      user.permissions.includes('services.request.approve') ||
      request.assignedOfficerId === user.userId;
    if (!canReviewAttach && emp?.id !== request.employeeId) {
      throw new ForbiddenException('Not allowed to attach to this request');
    }

    if (!file?.buffer?.length) {
      throw new BadRequestException('Empty file');
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new BadRequestException('Attachment exceeds 10MB limit');
    }

    const count = await this.prisma.serviceRequestAttachment.count({
      where: { requestId: id },
    });
    if (count >= 20) {
      throw new BadRequestException('Too many attachments on this request');
    }

    const dir = this.ensureStorageDir();
    const safeName = file.originalname.replace(/[^\w.\-]+/g, '_').slice(0, 200);
    const storageKey = `${id}/${randomUUID()}_${safeName}`;
    const full = join(dir, storageKey);
    mkdirSync(join(dir, id), { recursive: true });
    writeFileSync(full, file.buffer);

    const row = await this.prisma.serviceRequestAttachment.create({
      data: {
        id: randomUUID(),
        requestId: id,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey,
        uploadedById: user.userId,
      },
    });

    await this.recordEvent(
      id,
      user.userId,
      'ATTACHMENT',
      `Attachment uploaded: ${file.originalname}`,
    );

    return row;
  }

  async downloadAttachmentStream(
    user: AuthUser,
    requestId: string,
    attachmentId: string,
  ) {
    const att = await this.assertAttachmentReadable(user, requestId, attachmentId);
    const path = join(this.storageDir(), att.storageKey);
    return {
      stream: createReadStream(path),
      fileName: att.fileName,
      mimeType: att.mimeType ?? 'application/octet-stream',
    };
  }

  private async assertAttachmentReadable(
    user: AuthUser,
    requestId: string,
    attachmentId: string,
  ) {
    const companyId = requireCompanyId(user);
    const att = await this.prisma.serviceRequestAttachment.findFirst({
      where: { id: attachmentId, requestId },
    });
    if (!att) {
      throw new NotFoundException('Attachment not found');
    }
    const req = await this.prisma.serviceRequest.findFirst({
      where: { id: requestId, companyId },
    });
    if (!req) {
      throw new NotFoundException('Request not found');
    }
    await this.getRequest(user, requestId);
    return att;
  }

  async addComment(
    user: AuthUser,
    id: string,
    body: { body: string; isInternal?: boolean },
  ) {
    await this.getRequest(user, id);
    if (body.isInternal) {
      assertPermission(user, 'services.request.read_all');
    }
    const comment = await this.prisma.serviceRequestComment.create({
      data: {
        id: randomUUID(),
        requestId: id,
        authorUserId: user.userId,
        body: body.body,
        isInternal: Boolean(body.isInternal),
      },
    });
    await this.recordEvent(
      id,
      user.userId,
      'COMMENT',
      body.isInternal ? 'Internal note added' : 'Comment added',
    );
    return comment;
  }

  async overview(user: AuthUser) {
    assertPermission(user, 'services.request.read_all');
    const companyId = requireCompanyId(user);
    const grouped = await this.prisma.serviceRequest.groupBy({
      by: ['status'],
      where: { companyId },
      _count: true,
    });
    const open = await this.prisma.serviceRequest.count({
      where: {
        companyId,
        status: {
          notIn: ['COMPLETED', 'CANCELED', 'WITHDRAWN', 'REJECTED'],
        },
      },
    });
    const breached = await this.prisma.serviceRequest.count({
      where: {
        companyId,
        slaDueAt: { lt: new Date() },
        status: {
          notIn: ['COMPLETED', 'CANCELED', 'WITHDRAWN', 'REJECTED'],
        },
      },
    });
    return { byStatus: grouped, open, breached };
  }
}
