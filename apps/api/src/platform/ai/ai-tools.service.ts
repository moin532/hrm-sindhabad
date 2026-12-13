import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { assertPermission, requireCompanyId } from '../../common/tenant';
import { EmployeesService, CreateEmployeeInput } from '../../employees/employees.service';
import { LeaveService } from '../leave/leave.service';
import { CatalogService } from '../catalog/catalog.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { findGuideTopics, GuideLink, renderGuide } from './ai-guide';

export type ToolKind = 'read' | 'write';

export type ToolDef = {
  name: string;
  kind: ToolKind;
  description: string;
  parameters: Record<string, unknown>;
  /** Any of these permissions makes the tool available. Empty = always. */
  anyPermission?: string[];
};

export type AiSource = { id: string; title: string; version?: number; folder?: string };

export type ToolRunResult = {
  data: unknown;
  links?: GuideLink[];
  sources?: AiSource[];
};

export type WritePreparation = {
  summary: string;
  details: Array<{ label: string; value: string }>;
  warnings?: string[];
  args: Record<string, unknown>;
};

export type WriteExecution = {
  message: string;
  links?: GuideLink[];
  data?: unknown;
};

/** Tool names that must never exist. Defence-in-depth against future edits. */
const FORBIDDEN_TOOL_FRAGMENTS = ['delete', 'remove', 'destroy', 'purge', 'terminate'];

const EMPLOYEE_REF_PROPS = {
  employeeId: { type: 'string', description: 'Employee internal id (from a previous tool result).' },
  employeeNumber: { type: 'string', description: 'Employee number, e.g. EMP-0004.' },
  query: { type: 'string', description: 'Employee name / email / phone to search for.' },
};

const EMPLOYEE_FIELD_PROPS = {
  firstNameEn: { type: 'string' },
  lastNameEn: { type: 'string' },
  firstNameAr: { type: 'string' },
  lastNameAr: { type: 'string' },
  email: { type: 'string', description: 'Work email.' },
  personalEmail: { type: 'string' },
  phone: { type: 'string' },
  nationality: { type: 'string' },
  workforceType: { type: 'string', enum: ['SAUDI', 'EXPAT'] },
  gender: { type: 'string' },
  dateOfBirth: { type: 'string', description: 'YYYY-MM-DD' },
  hireDate: { type: 'string', description: 'YYYY-MM-DD' },
  contractType: { type: 'string' },
  jobTitleEn: { type: 'string' },
  departmentName: { type: 'string', description: 'Existing department name (use list_departments_positions).' },
  positionTitle: { type: 'string', description: 'Existing position title (use list_departments_positions).' },
  nationalId: { type: 'string' },
  iqamaNumber: { type: 'string' },
  iqamaExpiry: { type: 'string', description: 'YYYY-MM-DD' },
  passportNumber: { type: 'string' },
  passportExpiry: { type: 'string', description: 'YYYY-MM-DD' },
  visaType: { type: 'string' },
  visaExpiry: { type: 'string', description: 'YYYY-MM-DD' },
  basicSalary: { type: 'number' },
  housingAllowance: { type: 'number' },
  transportAllowance: { type: 'number' },
  otherAllowances: { type: 'number' },
  notes: { type: 'string' },
};

const DOCUMENT_TYPES = [
  'EXPERIENCE_LETTER',
  'EMPLOYMENT_CERT',
  'SALARY_CERT',
  'OFFER_LETTER',
  'JOINING_LETTER',
] as const;

const SALARY_FIELDS = ['basicSalary', 'housingAllowance', 'transportAllowance', 'otherAllowances'];
const DATE_FIELDS = [
  'dateOfBirth',
  'hireDate',
  'iqamaExpiry',
  'passportExpiry',
  'visaExpiry',
];
const STRING_FIELDS = [
  'firstNameEn',
  'lastNameEn',
  'firstNameAr',
  'lastNameAr',
  'email',
  'personalEmail',
  'phone',
  'nationality',
  'gender',
  'contractType',
  'jobTitleEn',
  'nationalId',
  'iqamaNumber',
  'passportNumber',
  'visaType',
  'notes',
];
const NUMBER_FIELDS = [...SALARY_FIELDS];
const ALLOWED_STATUS = ['ACTIVE', 'PROBATION', 'ON_LEAVE', 'SUSPENDED'];

@Injectable()
export class AiToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly employees: EmployeesService,
    private readonly leave: LeaveService,
    private readonly catalog: CatalogService,
    private readonly analytics: AnalyticsService,
  ) {
    for (const t of this.allDefinitions()) {
      const lower = t.name.toLowerCase();
      if (FORBIDDEN_TOOL_FRAGMENTS.some((f) => lower.includes(f))) {
        throw new Error(`AI tool "${t.name}" is forbidden: the assistant must never delete or terminate.`);
      }
    }
  }

  // ───────────────────────── definitions ─────────────────────────

  private allDefinitions(): ToolDef[] {
    const analyticsDomains = [
      'executive',
      'workforce',
      'payroll',
      'performance',
      'learning',
      'engagement',
      'recruitment',
      'forecasting',
    ];
    return [
      {
        name: 'company_snapshot',
        kind: 'read',
        description:
          'Live company overview: headcount (Saudi/Expat/probation), leave today + pending, open jobs, open tickets. Use for general "how are we doing" questions.',
        parameters: { type: 'object', properties: {} },
      },
      {
        name: 'search_employees',
        kind: 'read',
        description: 'Search/list employees by name, number, email, phone, status or workforce type.',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string' },
            status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'PROBATION', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'] },
            workforceType: { type: 'string', enum: ['SAUDI', 'EXPAT'] },
            limit: { type: 'number', description: 'Default 15, max 40.' },
          },
        },
        anyPermission: ['employees.read'],
      },
      {
        name: 'get_employee',
        kind: 'read',
        description:
          'Full profile of ONE employee (employment, contact, compliance dates, manager, documents). Salary is only included if the user may see it.',
        parameters: { type: 'object', properties: EMPLOYEE_REF_PROPS },
        anyPermission: ['employees.read'],
      },
      {
        name: 'employee_documents',
        kind: 'read',
        description: 'Documents uploaded on an employee (resume, passport, iqama, visa, experience letter…) with expiry dates.',
        parameters: { type: 'object', properties: EMPLOYEE_REF_PROPS },
        anyPermission: ['employees.read', 'documents.read'],
      },
      {
        name: 'list_departments_positions',
        kind: 'read',
        description: 'List departments and positions so names can be used when creating/editing employees.',
        parameters: { type: 'object', properties: {} },
        anyPermission: ['employees.read', 'settings.read'],
      },
      {
        name: 'list_leave_requests',
        kind: 'read',
        description: 'Leave requests (optionally filtered by status). Returns ids needed for decide_leave.',
        parameters: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] },
            limit: { type: 'number' },
          },
        },
        anyPermission: ['leave.read', 'leave.approve', 'self_service.read'],
      },
      {
        name: 'attendance_day',
        kind: 'read',
        description: 'Attendance for one date (default today): counts by status and who is absent/late.',
        parameters: {
          type: 'object',
          properties: { date: { type: 'string', description: 'YYYY-MM-DD, default today' } },
        },
        anyPermission: ['attendance.read'],
      },
      {
        name: 'compliance_expiring',
        kind: 'read',
        description: 'Employees whose iqama / passport / visa / insurance / documents expire within N days.',
        parameters: {
          type: 'object',
          properties: { withinDays: { type: 'number', description: 'Default 60.' } },
        },
        anyPermission: ['compliance.read'],
      },
      {
        name: 'analytics_overview',
        kind: 'read',
        description:
          'Dashboard / analytics data for a domain: executive KPIs, workforce, payroll, performance, learning, engagement, recruitment, forecasting.',
        parameters: {
          type: 'object',
          properties: { domain: { type: 'string', enum: analyticsDomains } },
          required: ['domain'],
        },
        anyPermission: ['analytics.read', 'dashboard.read', 'payroll.read', 'reports.read'],
      },
      {
        name: 'search_policies',
        kind: 'read',
        description: 'Search company policies / knowledge base documents. Quote the document title when answering.',
        parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
        anyPermission: ['knowledge.read'],
      },
      {
        name: 'list_document_templates',
        kind: 'read',
        description: 'Document Studio templates available for release (experience letter, certificates, offer letter…).',
        parameters: { type: 'object', properties: {} },
        anyPermission: ['documents.read'],
      },
      {
        name: 'list_issued_documents',
        kind: 'read',
        description: 'Recently generated/issued Document Studio documents, optionally for one employee.',
        parameters: {
          type: 'object',
          properties: { ...EMPLOYEE_REF_PROPS, limit: { type: 'number' } },
        },
        anyPermission: ['documents.read'],
      },
      {
        name: 'app_guide',
        kind: 'read',
        description:
          'How to do something MANUALLY in the app: which page to open and the exact steps (release a letter, add an employee, approve leave, attendance, payroll, analytics…). Always use this for "where / how do I…" questions.',
        parameters: {
          type: 'object',
          properties: { topic: { type: 'string', description: 'Free text, e.g. "release experience letter manually".' } },
          required: ['topic'],
        },
      },
      // ───────── write tools (always staged for explicit user confirmation) ─────────
      {
        name: 'create_employee',
        kind: 'write',
        description:
          'Create a new employee record. Requires at least firstNameEn and lastNameEn. employeeNumber is auto-generated if omitted. Staged for user confirmation first.',
        parameters: {
          type: 'object',
          properties: {
            ...EMPLOYEE_FIELD_PROPS,
            employeeNumber: { type: 'string' },
            createLogin: {
              type: 'boolean',
              description: 'Also create a portal login (EMPLOYEE role) and email a welcome message. Needs a work email.',
            },
          },
          required: ['firstNameEn', 'lastNameEn'],
        },
        anyPermission: ['employees.create'],
      },
      {
        name: 'update_employee',
        kind: 'write',
        description:
          'Edit fields on an existing employee. Provide the employee reference and ONLY the fields that change. Cannot delete or terminate. Staged for user confirmation first.',
        parameters: {
          type: 'object',
          properties: {
            ...EMPLOYEE_REF_PROPS,
            changes: {
              type: 'object',
              properties: {
                ...EMPLOYEE_FIELD_PROPS,
                status: { type: 'string', enum: ALLOWED_STATUS },
              },
            },
          },
          required: ['changes'],
        },
        anyPermission: ['employees.update', 'employees.write', 'employees.create'],
      },
      {
        name: 'release_document',
        kind: 'write',
        description:
          'Release (generate + issue the official PDF of) a letter/certificate for an employee via Document Studio, e.g. an EXPERIENCE_LETTER. Optionally email it to the employee. Staged for user confirmation first.',
        parameters: {
          type: 'object',
          properties: {
            ...EMPLOYEE_REF_PROPS,
            documentType: { type: 'string', enum: [...DOCUMENT_TYPES] },
            sendEmail: { type: 'boolean', description: 'Email the issued letter to the employee.' },
          },
          required: ['documentType'],
        },
        anyPermission: ['documents.write', 'documents.issue'],
      },
      {
        name: 'decide_leave',
        kind: 'write',
        description:
          'Approve or reject a PENDING leave request (id from list_leave_requests). Staged for user confirmation first.',
        parameters: {
          type: 'object',
          properties: {
            requestId: { type: 'string' },
            action: { type: 'string', enum: ['APPROVE', 'REJECT'] },
            note: { type: 'string' },
          },
          required: ['requestId', 'action'],
        },
        anyPermission: ['leave.approve'],
      },
    ];
  }

  /** Tool list visible to this user (filtered by RBAC). */
  definitionsFor(user: AuthUser): ToolDef[] {
    return this.allDefinitions().filter(
      (t) => !t.anyPermission?.length || t.anyPermission.some((p) => user.permissions.includes(p)),
    );
  }

  isWrite(name: string): boolean {
    return this.allDefinitions().find((t) => t.name === name)?.kind === 'write';
  }

  isKnown(name: string): boolean {
    return this.allDefinitions().some((t) => t.name === name);
  }

  // ───────────────────────── helpers ─────────────────────────

  private assertToolAllowed(user: AuthUser, name: string) {
    const def = this.allDefinitions().find((t) => t.name === name);
    if (!def) throw new BadRequestException(`Unknown tool ${name}`);
    if (def.anyPermission?.length && !def.anyPermission.some((p) => user.permissions.includes(p))) {
      throw new BadRequestException(`You do not have permission for this (${def.anyPermission.join(' or ')}).`);
    }
  }

  private fullName(e: { firstNameEn?: string | null; lastNameEn?: string | null }) {
    return `${e.firstNameEn ?? ''} ${e.lastNameEn ?? ''}`.trim();
  }

  private iso(d?: Date | string | null) {
    if (!d) return null;
    const date = typeof d === 'string' ? new Date(d) : d;
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }

  private async findEmployees(
    companyId: string,
    ref: { employeeId?: string; employeeNumber?: string; query?: string },
    take = 6,
  ) {
    const select = {
      id: true,
      employeeNumber: true,
      firstNameEn: true,
      lastNameEn: true,
      email: true,
      jobTitleEn: true,
      hireDate: true,
      status: true,
      department: { select: { nameEn: true } },
    } as const;
    if (ref.employeeId) {
      return this.prisma.employee.findMany({
        where: { id: ref.employeeId, companyId, deletedAt: null },
        select,
        take: 1,
      });
    }
    if (ref.employeeNumber) {
      return this.prisma.employee.findMany({
        where: { companyId, deletedAt: null, employeeNumber: { equals: ref.employeeNumber.trim(), mode: 'insensitive' } },
        select,
        take: 1,
      });
    }
    const q = (ref.query ?? '').trim();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean).slice(0, 4);
    return this.prisma.employee.findMany({
      where: {
        companyId,
        deletedAt: null,
        AND: tokens.map((tok) => ({
          OR: [
            { firstNameEn: { contains: tok, mode: 'insensitive' as const } },
            { lastNameEn: { contains: tok, mode: 'insensitive' as const } },
            { firstNameAr: { contains: tok, mode: 'insensitive' as const } },
            { lastNameAr: { contains: tok, mode: 'insensitive' as const } },
            { employeeNumber: { contains: tok, mode: 'insensitive' as const } },
            { email: { contains: tok, mode: 'insensitive' as const } },
            { phone: { contains: tok, mode: 'insensitive' as const } },
          ],
        })),
      },
      select,
      orderBy: [{ firstNameEn: 'asc' }],
      take,
    });
  }

  private async resolveOneEmployee(user: AuthUser, args: Record<string, unknown>) {
    const companyId = requireCompanyId(user);
    const ref = {
      employeeId: typeof args.employeeId === 'string' ? args.employeeId : undefined,
      employeeNumber: typeof args.employeeNumber === 'string' ? args.employeeNumber : undefined,
      query: typeof args.query === 'string' ? args.query : undefined,
    };
    if (!ref.employeeId && !ref.employeeNumber && !ref.query) {
      throw new BadRequestException('Which employee? Provide a name, employee number or id.');
    }
    const found = await this.findEmployees(companyId, ref, 6);
    if (found.length === 0) {
      throw new BadRequestException(
        `No employee found for "${ref.employeeNumber ?? ref.query ?? ref.employeeId}". Ask the user to check the name or employee number.`,
      );
    }
    if (found.length > 1) {
      const list = found
        .map((e) => `${e.employeeNumber} – ${this.fullName(e)}${e.jobTitleEn ? ` (${e.jobTitleEn})` : ''}`)
        .join('; ');
      throw new BadRequestException(
        `Multiple employees match: ${list}. Ask the user which one (by employee number).`,
      );
    }
    return found[0];
  }

  private cleanDate(field: string, v: unknown): string {
    const s = String(v ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(s).getTime())) {
      throw new BadRequestException(`${field} must be a valid date in YYYY-MM-DD format.`);
    }
    return s;
  }

  /** Normalise an AI-provided field bag into a CreateEmployeeInput subset (whitelist only). */
  private async sanitizeEmployeeFields(
    user: AuthUser,
    raw: Record<string, unknown>,
  ): Promise<Partial<CreateEmployeeInput>> {
    const companyId = requireCompanyId(user);
    const out: Record<string, unknown> = {};
    for (const f of STRING_FIELDS) {
      const v = raw[f];
      if (v === undefined || v === null || v === '') continue;
      out[f] = String(v).trim();
    }
    for (const f of DATE_FIELDS) {
      if (raw[f] === undefined || raw[f] === null || raw[f] === '') continue;
      out[f] = this.cleanDate(f, raw[f]);
    }
    for (const f of NUMBER_FIELDS) {
      if (raw[f] === undefined || raw[f] === null || raw[f] === '') continue;
      const n = Number(raw[f]);
      if (!Number.isFinite(n) || n < 0) throw new BadRequestException(`${f} must be a non-negative number.`);
      out[f] = n;
    }
    if (raw.workforceType === 'SAUDI' || raw.workforceType === 'EXPAT') out.workforceType = raw.workforceType;
    if (typeof raw.status === 'string' && raw.status) {
      if (!ALLOWED_STATUS.includes(raw.status)) {
        throw new BadRequestException(
          `Status "${raw.status}" cannot be set by the assistant. Allowed: ${ALLOWED_STATUS.join(', ')}.`,
        );
      }
      out.status = raw.status;
    }
    if (SALARY_FIELDS.some((f) => out[f] !== undefined) && !user.permissions.includes('employees.salary.read')) {
      throw new BadRequestException('You do not have permission to view or change salary fields.');
    }
    if (typeof raw.departmentName === 'string' && raw.departmentName.trim()) {
      const name = raw.departmentName.trim();
      const dept = await this.prisma.department.findFirst({
        where: { companyId, nameEn: { equals: name, mode: 'insensitive' } },
        select: { id: true, nameEn: true },
      });
      if (!dept) {
        const all = await this.prisma.department.findMany({ where: { companyId }, select: { nameEn: true }, take: 30 });
        throw new BadRequestException(
          `Department "${name}" does not exist. Available: ${all.map((d) => d.nameEn).join(', ') || 'none'}.`,
        );
      }
      out.departmentId = dept.id;
    }
    if (typeof raw.positionTitle === 'string' && raw.positionTitle.trim()) {
      const title = raw.positionTitle.trim();
      const pos = await this.prisma.position.findFirst({
        where: { companyId, titleEn: { equals: title, mode: 'insensitive' } },
        select: { id: true, titleEn: true },
      });
      if (!pos) {
        const all = await this.prisma.position.findMany({ where: { companyId }, select: { titleEn: true }, take: 30 });
        throw new BadRequestException(
          `Position "${title}" does not exist. Available: ${all.map((p) => p.titleEn).join(', ') || 'none'}.`,
        );
      }
      out.positionId = pos.id;
      if (!out.jobTitleEn) out.jobTitleEn = pos.titleEn;
    }
    return out as Partial<CreateEmployeeInput>;
  }

  private async nextEmployeeNumber(companyId: string): Promise<string> {
    const last = await this.prisma.employee.findFirst({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
      select: { employeeNumber: true },
    });
    let prefix = 'EMP-';
    let n = 0;
    let width = 4;
    const m = last?.employeeNumber?.match(/^(.*?)(\d+)$/);
    if (m) {
      prefix = m[1];
      n = parseInt(m[2], 10);
      width = m[2].length;
    }
    for (let i = 0; i < 200; i++) {
      n += 1;
      const candidate = `${prefix}${String(n).padStart(width, '0')}`;
      const taken = await this.prisma.employee.findFirst({
        where: { companyId, employeeNumber: candidate },
        select: { id: true },
      });
      if (!taken) return candidate;
    }
    return `EMP-${Date.now()}`;
  }

  private describeFields(fields: Record<string, unknown>, user: AuthUser) {
    const labels: Record<string, string> = {
      firstNameEn: 'First name',
      lastNameEn: 'Last name',
      firstNameAr: 'First name (AR)',
      lastNameAr: 'Last name (AR)',
      email: 'Work email',
      personalEmail: 'Personal email',
      phone: 'Phone',
      nationality: 'Nationality',
      workforceType: 'Workforce type',
      gender: 'Gender',
      dateOfBirth: 'Date of birth',
      hireDate: 'Hire date',
      contractType: 'Contract type',
      jobTitleEn: 'Job title',
      departmentId: 'Department',
      positionId: 'Position',
      nationalId: 'National ID',
      iqamaNumber: 'Iqama number',
      iqamaExpiry: 'Iqama expiry',
      passportNumber: 'Passport number',
      passportExpiry: 'Passport expiry',
      visaType: 'Visa type',
      visaExpiry: 'Visa expiry',
      basicSalary: 'Basic salary',
      housingAllowance: 'Housing allowance',
      transportAllowance: 'Transport allowance',
      otherAllowances: 'Other allowances',
      status: 'Status',
      notes: 'Notes',
    };
    void user;
    return Object.entries(fields)
      .filter(([k]) => labels[k])
      .map(([k, v]) => ({ label: labels[k], value: String(v) }));
  }

  // ───────────────────────── READ tools ─────────────────────────

  async runRead(user: AuthUser, name: string, args: Record<string, unknown>): Promise<ToolRunResult> {
    this.assertToolAllowed(user, name);
    const companyId = requireCompanyId(user);

    switch (name) {
      case 'company_snapshot':
        return this.companySnapshot(user, companyId);

      case 'search_employees': {
        assertPermission(user, 'employees.read');
        const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
        const tokens =
          typeof args.query === 'string' ? args.query.trim().split(/\s+/).filter(Boolean).slice(0, 4) : [];
        const rows = await this.prisma.employee.findMany({
          where: {
            companyId,
            deletedAt: null,
            ...(typeof args.status === 'string' && args.status ? { status: args.status as never } : {}),
            ...(args.workforceType === 'SAUDI' || args.workforceType === 'EXPAT'
              ? { workforceType: args.workforceType as 'SAUDI' | 'EXPAT' }
              : {}),
            ...(tokens.length
              ? {
                  AND: tokens.map((tok) => ({
                    OR: [
                      { firstNameEn: { contains: tok, mode: 'insensitive' as const } },
                      { lastNameEn: { contains: tok, mode: 'insensitive' as const } },
                      { firstNameAr: { contains: tok, mode: 'insensitive' as const } },
                      { lastNameAr: { contains: tok, mode: 'insensitive' as const } },
                      { employeeNumber: { contains: tok, mode: 'insensitive' as const } },
                      { email: { contains: tok, mode: 'insensitive' as const } },
                      { phone: { contains: tok, mode: 'insensitive' as const } },
                    ],
                  })),
                }
              : {}),
          },
          orderBy: [{ firstNameEn: 'asc' }],
          take: limit,
          select: {
            id: true,
            employeeNumber: true,
            firstNameEn: true,
            lastNameEn: true,
            email: true,
            phone: true,
            jobTitleEn: true,
            nationality: true,
            workforceType: true,
            status: true,
            hireDate: true,
            department: { select: { nameEn: true } },
          },
        });
        return {
          data: {
            count: rows.length,
            employees: rows.map((e) => ({
              id: e.id,
              employeeNumber: e.employeeNumber,
              name: this.fullName(e),
              jobTitle: e.jobTitleEn,
              department: e.department?.nameEn,
              status: e.status,
              email: e.email,
              phone: e.phone,
              nationality: e.nationality,
              workforceType: e.workforceType,
              hireDate: this.iso(e.hireDate),
            })),
          },
          links: [{ label: 'Open Employees', href: '/employees' }],
        };
      }

      case 'get_employee': {
        assertPermission(user, 'employees.read');
        const emp = await this.resolveOneEmployee(user, args);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const full: any = await this.employees.get(user, emp.id);
        const pick = (keys: string[]) =>
          Object.fromEntries(keys.filter((k) => full[k] !== undefined && full[k] !== null).map((k) => [k, full[k]]));
        const data = {
          ...pick([
            'id',
            'employeeNumber',
            'firstNameEn',
            'lastNameEn',
            'firstNameAr',
            'lastNameAr',
            'email',
            'personalEmail',
            'phone',
            'nationality',
            'workforceType',
            'gender',
            'dateOfBirth',
            'hireDate',
            'status',
            'contractType',
            'jobTitleEn',
            'nationalId',
            'iqamaNumber',
            'iqamaExpiry',
            'passportNumber',
            'passportExpiry',
            'visaType',
            'visaExpiry',
            'gosiNumber',
            'medicalInsuranceExpiry',
            'basicSalary',
            'housingAllowance',
            'transportAllowance',
            'otherAllowances',
          ]),
          department: full.department?.nameEn,
          branch: full.branch?.nameEn,
          position: full.position?.titleEn,
          manager: full.manager ? `${full.manager.firstNameEn} ${full.manager.lastNameEn}` : undefined,
        };
        return {
          data,
          links: [{ label: `Open ${this.fullName(emp)}`, href: `/employees/${emp.id}` }],
        };
      }

      case 'employee_documents': {
        const emp = await this.resolveOneEmployee(user, args);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const docs: any[] = await this.employees.listDocuments(user, emp.id);
        return {
          data: {
            employee: this.fullName(emp),
            documents: docs.slice(0, 40).map((d) => ({
              id: d.id,
              title: d.title,
              category: d.category,
              expiresAt: this.iso(d.expiresAt ?? d.expiryDate),
              hasFile: Boolean(d.fileUrl),
            })),
          },
          links: [{ label: `${this.fullName(emp)} – documents`, href: `/employees/${emp.id}` }],
        };
      }

      case 'list_departments_positions': {
        const [departments, positions] = await Promise.all([
          this.prisma.department.findMany({ where: { companyId }, select: { nameEn: true }, orderBy: { nameEn: 'asc' }, take: 60 }),
          this.prisma.position.findMany({ where: { companyId }, select: { titleEn: true }, orderBy: { titleEn: 'asc' }, take: 80 }),
        ]);
        return { data: { departments: departments.map((d) => d.nameEn), positions: positions.map((p) => p.titleEn) } };
      }

      case 'list_leave_requests': {
        const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
        const status = typeof args.status === 'string' && args.status ? args.status : undefined;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rows: any[] = await this.leave.requests(user, status);
        return {
          data: {
            count: rows.length,
            requests: rows.slice(0, limit).map((r) => ({
              id: r.id,
              employee: this.fullName(r.employee),
              employeeNumber: r.employee?.employeeNumber,
              type: r.leaveType?.nameEn,
              from: this.iso(r.startDate),
              to: this.iso(r.endDate),
              days: r.days,
              status: r.status,
              reason: r.reason,
            })),
          },
          links: [{ label: 'Open Leave', href: '/leave' }],
        };
      }

      case 'attendance_day': {
        assertPermission(user, 'attendance.read');
        const dateStr =
          typeof args.date === 'string' && args.date ? this.cleanDate('date', args.date) : new Date().toISOString().slice(0, 10);
        const day = new Date(`${dateStr}T00:00:00.000Z`);
        const [records, total] = await Promise.all([
          this.prisma.attendanceRecord.findMany({
            where: { companyId, workDate: day },
            select: {
              status: true,
              lateMinutes: true,
              employee: { select: { employeeNumber: true, firstNameEn: true, lastNameEn: true } },
            },
          }),
          this.prisma.employee.count({ where: { companyId, deletedAt: null, status: { in: ['ACTIVE', 'PROBATION'] } } }),
        ]);
        const byStatus: Record<string, number> = {};
        for (const r of records) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
        return {
          data: {
            date: dateStr,
            activeEmployees: total,
            recorded: records.length,
            byStatus,
            absent: records
              .filter((r) => /ABSENT/i.test(r.status))
              .slice(0, 25)
              .map((r) => `${r.employee.employeeNumber} ${this.fullName(r.employee)}`),
            late: records
              .filter((r) => r.lateMinutes > 0)
              .slice(0, 25)
              .map((r) => `${r.employee.employeeNumber} ${this.fullName(r.employee)} (${r.lateMinutes} min)`),
          },
          links: [{ label: 'Open Attendance', href: '/attendance' }],
        };
      }

      case 'compliance_expiring': {
        const days = Math.min(Math.max(Number(args.withinDays) || 60, 1), 365);
        const data = await this.employees.peopleComplianceQueue(user, days);
        return { data, links: [{ label: 'Open Compliance', href: '/compliance' }] };
      }

      case 'analytics_overview': {
        const domain = String(args.domain ?? 'executive');
        let data: unknown;
        switch (domain) {
          case 'executive':
            data = await this.analytics.executive(user, {});
            break;
          case 'workforce':
            data = await this.analytics.workforce(user, {});
            break;
          case 'payroll':
            data = await this.analytics.payrollAnalytics(user, {});
            break;
          case 'performance':
            data = await this.analytics.performanceAnalytics(user);
            break;
          case 'learning':
            data = await this.analytics.learningAnalytics(user);
            break;
          case 'engagement':
            data = await this.analytics.engagementAnalytics(user);
            break;
          case 'recruitment':
            data = await this.analytics.recruitmentAnalytics(user);
            break;
          case 'forecasting':
            data = await this.analytics.forecasting(user);
            break;
          default:
            throw new BadRequestException(`Unknown analytics domain ${domain}`);
        }
        return { data, links: [{ label: 'Open Analytics', href: '/analytics' }] };
      }

      case 'search_policies': {
        assertPermission(user, 'knowledge.read');
        const terms = String(args.query ?? '')
          .split(/\W+/)
          .map((w) => w.trim())
          .filter((w) => w.length > 2)
          .slice(0, 6);
        const hits = terms.length
          ? await this.prisma.knowledgeDocument.findMany({
              where: {
                companyId,
                OR: terms.flatMap((term) => [
                  { title: { contains: term, mode: 'insensitive' as const } },
                  { contentText: { contains: term, mode: 'insensitive' as const } },
                ]),
              },
              take: 4,
            })
          : [];
        return {
          data: hits.length
            ? hits.map((h) => ({ title: h.title, folder: h.folder, version: h.version, excerpt: (h.contentText ?? '').slice(0, 700) }))
            : { message: 'No matching policy documents found.' },
          sources: hits.map((h) => ({ id: h.id, title: h.title, version: h.version, folder: h.folder })),
          links: [{ label: 'Open Knowledge', href: '/knowledge' }],
        };
      }

      case 'list_document_templates': {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rows: any[] = await this.catalog.templates(user);
        return {
          data: rows.map((t) => ({ code: t.code, name: t.nameEn, category: t.category, status: t.status })),
          links: [{ label: 'Documents & Studio', href: '/documents' }],
        };
      }

      case 'list_issued_documents': {
        const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
        let employeeId: string | undefined;
        if (args.employeeId || args.employeeNumber || args.query) {
          employeeId = (await this.resolveOneEmployee(user, args)).id;
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rows: any[] = await this.catalog.documents(user);
        const filtered = rows.filter((d) => !employeeId || d.employeeId === employeeId).slice(0, limit);
        return {
          data: filtered.map((d) => ({
            id: d.id,
            title: d.title,
            status: d.status,
            employee: d.employee ? `${d.employee.employeeNumber} ${this.fullName(d.employee)}` : null,
            template: d.template?.code,
            verificationRef: d.verificationRef,
            issuedAt: this.iso(d.issuedAt),
          })),
          links: filtered.slice(0, 5).map((d) => ({ label: d.title as string, href: `/documents/studio/${d.id}` })),
        };
      }

      case 'app_guide': {
        const topics = findGuideTopics(String(args.topic ?? ''), 2);
        if (!topics.length) {
          return {
            data: { message: 'No exact guide found. Main areas: Employees, Leave, Attendance, Payroll, Documents, Analytics, Compliance, Recruitment, Settings.' },
            links: [
              { label: 'Dashboard', href: '/dashboard' },
              { label: 'Employees', href: '/employees' },
              { label: 'Documents', href: '/documents' },
            ],
          };
        }
        return {
          data: topics.map((t) => ({ guide: renderGuide(t), requiredPermissions: t.permissions ?? [], youHaveAccess: !t.permissions || t.permissions.some((p) => user.permissions.includes(p)) })),
          links: topics.flatMap((t) => t.links).slice(0, 5),
        };
      }

      default:
        throw new BadRequestException(`Unknown read tool ${name}`);
    }
  }

  private async companySnapshot(user: AuthUser, companyId: string): Promise<ToolRunResult> {
    const can = (c: string) => user.permissions.includes(c);
    const out: Record<string, unknown> = {};
    const now = new Date();
    if (can('employees.read')) {
      const [total, saudi, expat, probation, active] = await Promise.all([
        this.prisma.employee.count({ where: { companyId, deletedAt: null } }),
        this.prisma.employee.count({ where: { companyId, deletedAt: null, workforceType: 'SAUDI' } }),
        this.prisma.employee.count({ where: { companyId, deletedAt: null, workforceType: 'EXPAT' } }),
        this.prisma.employee.count({ where: { companyId, deletedAt: null, status: 'PROBATION' } }),
        this.prisma.employee.count({ where: { companyId, deletedAt: null, status: 'ACTIVE' } }),
      ]);
      out.headcount = { total, active, probation, saudi, expat };
    }
    if (can('leave.read')) {
      const [onLeave, pending] = await Promise.all([
        this.prisma.leaveRequest.count({ where: { companyId, status: 'APPROVED', startDate: { lte: now }, endDate: { gte: now } } }),
        this.prisma.leaveRequest.count({ where: { companyId, status: 'PENDING' } }),
      ]);
      out.leave = { onLeaveToday: onLeave, pendingRequests: pending };
    }
    if (can('recruitment.read')) {
      out.recruitment = { openJobs: await this.prisma.jobOpening.count({ where: { companyId, status: 'OPEN' } }) };
    }
    if (can('tickets.read') || can('settings.read')) {
      out.tickets = {
        open: await this.prisma.supportTicket
          .count({ where: { companyId, status: { in: ['Open', 'In Progress'] } } })
          .catch(() => 0),
      };
    }
    return {
      data: Object.keys(out).length ? out : { message: 'Your role has no read access to company summary data.' },
      links: [{ label: 'Dashboard', href: '/dashboard' }],
    };
  }

  // ───────────────────────── WRITE tools: prepare ─────────────────────────

  async prepareWrite(user: AuthUser, name: string, args: Record<string, unknown>): Promise<WritePreparation> {
    this.assertToolAllowed(user, name);
    const companyId = requireCompanyId(user);

    switch (name) {
      case 'create_employee': {
        assertPermission(user, 'employees.create');
        const fields = await this.sanitizeEmployeeFields(user, args);
        if (!fields.firstNameEn || !fields.lastNameEn) {
          throw new BadRequestException('First and last name are required to create an employee.');
        }
        const createLogin = args.createLogin === true;
        if (createLogin && !fields.email) {
          throw new BadRequestException('A work email is required to create a portal login.');
        }
        if (fields.email) {
          const dup = await this.prisma.employee.findFirst({
            where: { companyId, deletedAt: null, email: { equals: fields.email, mode: 'insensitive' } },
            select: { employeeNumber: true },
          });
          if (dup) throw new BadRequestException(`An employee with email ${fields.email} already exists (${dup.employeeNumber}).`);
        }
        const employeeNumber =
          typeof args.employeeNumber === 'string' && args.employeeNumber.trim()
            ? args.employeeNumber.trim()
            : await this.nextEmployeeNumber(companyId);
        const taken = await this.prisma.employee.findFirst({ where: { companyId, employeeNumber }, select: { id: true } });
        if (taken) throw new BadRequestException(`Employee number ${employeeNumber} is already used.`);
        const details = [
          { label: 'Employee number', value: employeeNumber },
          ...this.describeFields(fields, user).map((d) =>
            d.label === 'Department' && typeof args.departmentName === 'string'
              ? { ...d, value: args.departmentName }
              : d.label === 'Position' && typeof args.positionTitle === 'string'
                ? { ...d, value: args.positionTitle }
                : d,
          ),
        ];
        if (createLogin) details.push({ label: 'Portal login', value: 'Yes – EMPLOYEE role, welcome email sent' });
        const warnings: string[] = [];
        if (!fields.hireDate) warnings.push('No hire date provided.');
        if (!fields.email) warnings.push('No work email – no welcome email can be sent.');
        return {
          summary: `Create employee ${fields.firstNameEn} ${fields.lastNameEn}`,
          details,
          warnings,
          args: { ...fields, employeeNumber, createLogin },
        };
      }

      case 'update_employee': {
        const emp = await this.resolveOneEmployee(user, args);
        const changesRaw = (args.changes && typeof args.changes === 'object' ? args.changes : {}) as Record<string, unknown>;
        const changes = await this.sanitizeEmployeeFields(user, changesRaw);
        if (Object.keys(changes).length === 0) throw new BadRequestException('No valid fields to change were provided.');
        return {
          summary: `Update ${this.fullName(emp)} (${emp.employeeNumber})`,
          details: this.describeFields(changes, user).map((d) =>
            d.label === 'Department' && typeof changesRaw.departmentName === 'string'
              ? { ...d, value: changesRaw.departmentName }
              : d.label === 'Position' && typeof changesRaw.positionTitle === 'string'
                ? { ...d, value: changesRaw.positionTitle }
                : d,
          ),
          args: { employeeId: emp.id, employeeNumber: emp.employeeNumber, employeeName: this.fullName(emp), changes },
        };
      }

      case 'release_document': {
        assertPermission(user, 'documents.write');
        assertPermission(user, 'documents.issue');
        const type = String(args.documentType ?? '');
        if (!(DOCUMENT_TYPES as readonly string[]).includes(type)) {
          throw new BadRequestException(`documentType must be one of ${DOCUMENT_TYPES.join(', ')}.`);
        }
        const emp = await this.resolveOneEmployee(user, args);
        await this.catalog.templates(user); // ensures default templates exist
        const template = await this.prisma.documentTemplate.findFirst({
          where: { companyId, code: type, status: 'APPROVED' },
          orderBy: { version: 'desc' },
        });
        if (!template) throw new BadRequestException(`No approved template with code ${type}. Ask an admin to publish it in Document Studio.`);
        if (!emp.jobTitleEn) {
          throw new BadRequestException(
            `${this.fullName(emp)} has no job title on file, so the letter would be incomplete. Update the employee’s job title first (I can do that for you).`,
          );
        }
        const warnings: string[] = [];
        if (!emp.hireDate) warnings.push('Employee has no hire date; the date field in the letter will be blank.');
        if (!emp.department) warnings.push('Employee has no department; the department field will be blank.');
        const sendEmail = args.sendEmail === true;
        if (sendEmail && !emp.email) warnings.push('Employee has no email on file – the email step may fail (PDF will still be issued).');
        const signatory = await this.prisma.authorizedSignatory.findFirst({
          where: {
            companyId,
            isActive: true,
            validFrom: { lte: new Date() },
            OR: [{ validTo: null }, { validTo: { gte: new Date() } }],
          },
          orderBy: { createdAt: 'asc' },
        });
        return {
          summary: `Release ${template.nameEn} for ${this.fullName(emp)}`,
          details: [
            { label: 'Document', value: template.nameEn },
            { label: 'Employee', value: `${emp.employeeNumber} – ${this.fullName(emp)}` },
            { label: 'Job title', value: emp.jobTitleEn },
            { label: 'Hire date', value: this.iso(emp.hireDate) ?? '—' },
            { label: 'Signatory', value: signatory ? (signatory as { nameEn?: string; name?: string }).nameEn ?? (signatory as { name?: string }).name ?? 'Default signatory' : 'None configured' },
            { label: 'Email to employee', value: sendEmail ? `Yes (${emp.email ?? 'no email'})` : 'No' },
          ],
          warnings,
          args: {
            employeeId: emp.id,
            employeeName: this.fullName(emp),
            documentType: type,
            templateId: template.id,
            templateName: template.nameEn,
            signatoryId: signatory?.id,
            sendEmail,
          },
        };
      }

      case 'decide_leave': {
        assertPermission(user, 'leave.approve');
        const action = String(args.action ?? '');
        if (action !== 'APPROVE' && action !== 'REJECT') throw new BadRequestException('action must be APPROVE or REJECT.');
        const req = await this.prisma.leaveRequest.findFirst({
          where: { id: String(args.requestId ?? ''), companyId },
          include: {
            employee: { select: { firstNameEn: true, lastNameEn: true, employeeNumber: true, userId: true } },
            leaveType: { select: { nameEn: true } },
          },
        });
        if (!req) throw new BadRequestException('Leave request not found.');
        if (req.status !== 'PENDING') throw new BadRequestException(`This request is already ${req.status}.`);
        if (req.employee.userId && req.employee.userId === user.userId) {
          throw new BadRequestException('You cannot approve or reject your own leave request.');
        }
        return {
          summary: `${action === 'APPROVE' ? 'Approve' : 'Reject'} ${req.leaveType.nameEn} for ${this.fullName(req.employee)}`,
          details: [
            { label: 'Employee', value: `${req.employee.employeeNumber} – ${this.fullName(req.employee)}` },
            { label: 'Leave type', value: req.leaveType.nameEn },
            { label: 'Dates', value: `${this.iso(req.startDate)} → ${this.iso(req.endDate)} (${req.days} days)` },
            { label: 'Decision', value: action },
            ...(typeof args.note === 'string' && args.note ? [{ label: 'Note', value: args.note }] : []),
          ],
          args: { requestId: req.id, action, note: typeof args.note === 'string' ? args.note : undefined },
        };
      }

      default:
        throw new BadRequestException(`Unknown write tool ${name}`);
    }
  }

  // ───────────────────────── WRITE tools: execute (after confirmation) ─────────────────────────

  async executeWrite(user: AuthUser, name: string, args: Record<string, unknown>): Promise<WriteExecution> {
    this.assertToolAllowed(user, name);
    const companyId = requireCompanyId(user);

    switch (name) {
      case 'create_employee': {
        const { createLogin, ...rest } = args as Record<string, unknown> & { createLogin?: boolean };
        const input = { ...rest } as unknown as CreateEmployeeInput;
        if (createLogin) {
          const role = await this.prisma.role.findFirst({
            where: { code: 'EMPLOYEE', OR: [{ companyId }, { companyId: null }] },
            orderBy: { companyId: 'desc' },
          });
          if (!role) throw new BadRequestException('EMPLOYEE role not found; create the employee without a login.');
          input.roleId = role.id;
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const created: any = await this.employees.create(user, input);
        const id = created?.id ?? created?.employee?.id;
        return {
          message: `Employee ${input.firstNameEn} ${input.lastNameEn} (${input.employeeNumber}) was created.`,
          links: id ? [{ label: 'Open employee', href: `/employees/${id}` }] : [{ label: 'Employees', href: '/employees' }],
          data: { id },
        };
      }

      case 'update_employee': {
        const employeeId = String(args.employeeId);
        await this.employees.update(user, employeeId, args.changes as Partial<CreateEmployeeInput>);
        return {
          message: `${String(args.employeeName ?? 'Employee')} was updated.`,
          links: [{ label: 'Open employee', href: `/employees/${employeeId}` }],
        };
      }

      case 'release_document': {
        const employeeId = String(args.employeeId);
        const employeeName = String(args.employeeName ?? '');
        const created = await this.catalog.createDocument(user, {
          templateId: String(args.templateId),
          employeeId,
          signatoryId: typeof args.signatoryId === 'string' ? args.signatoryId : undefined,
          title: `${args.templateName} – ${employeeName}`,
        });
        const issued = await this.catalog.transitionDocument(user, created.id, 'ISSUED');
        let emailNote = '';
        if (args.sendEmail === true) {
          try {
            await this.catalog.sendDocumentEmail(user, created.id, {});
            emailNote = ' It was emailed to the employee.';
          } catch (err) {
            emailNote = ` The PDF is issued, but emailing failed: ${err instanceof Error ? err.message : 'unknown error'}.`;
          }
        }
        return {
          message: `${args.templateName} for ${employeeName} was issued (reference ${issued.verificationRef}).${emailNote}`,
          links: [
            { label: 'Open in Document Studio', href: `/documents/studio/${created.id}` },
            { label: 'All documents', href: '/documents' },
          ],
          data: { documentId: created.id, verificationRef: issued.verificationRef },
        };
      }

      case 'decide_leave': {
        await this.leave.decide(user, String(args.requestId), {
          action: args.action as 'APPROVE' | 'REJECT',
          note: typeof args.note === 'string' ? args.note : undefined,
        });
        return {
          message: `Leave request ${args.action === 'APPROVE' ? 'approved' : 'rejected'}.`,
          links: [{ label: 'Open Leave', href: '/leave' }],
        };
      }

      default:
        throw new BadRequestException(`Unknown write tool ${name}`);
    }
  }
}
