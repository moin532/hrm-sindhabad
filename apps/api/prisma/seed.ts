import { PrismaClient } from '../src/generated/prisma';
import * as bcrypt from 'bcryptjs';
import { ensureDemoVolume } from './seed-demo-volume';

const prisma = new PrismaClient();

const PERMISSIONS = [
  ['dashboard.read', 'dashboard', 'View dashboards'],
  ['companies.read', 'companies', 'View companies'],
  ['companies.create', 'companies', 'Create companies'],
  ['companies.update', 'companies', 'Update companies'],
  ['employees.read', 'employees', 'View employees'],
  ['employees.create', 'employees', 'Create employees'],
  ['employees.update', 'employees', 'Update employees'],
  ['employees.write', 'employees', 'Alias of employees.update (legacy)'],
  ['employees.salary.read', 'employees', 'View salary fields'],
  ['leave.read', 'leave', 'View leave'],
  ['leave.create', 'leave', 'Create leave requests'],
  ['leave.approve', 'leave', 'Approve leave'],
  ['attendance.read', 'attendance', 'View attendance'],
  ['attendance.write', 'attendance', 'Edit attendance'],
  ['attendance.approve', 'attendance', 'Approve overtime'],
  ['payroll.read', 'payroll', 'View payroll'],
  ['payroll.run', 'payroll', 'Run payroll'],
  ['payroll.approve', 'payroll', 'Approve payroll'],
  ['compliance.read', 'compliance', 'View compliance'],
  ['compliance.write', 'compliance', 'Manage compliance'],
  ['documents.read', 'documents', 'View documents'],
  ['documents.write', 'documents', 'Edit documents'],
  ['documents.issue', 'documents', 'Issue documents'],
  ['knowledge.read', 'knowledge', 'View knowledge'],
  ['knowledge.write', 'knowledge', 'Manage knowledge'],
  ['workflows.read', 'workflows', 'View workflows'],
  ['workflows.act', 'workflows', 'Act on workflows'],
  ['recruitment.read', 'recruitment', 'View recruitment'],
  ['recruitment.write', 'recruitment', 'Manage recruitment'],
  ['onboarding.read', 'onboarding', 'View onboarding'],
  ['onboarding.write', 'onboarding', 'Manage onboarding'],
  ['offboarding.read', 'offboarding', 'View offboarding'],
  ['offboarding.write', 'offboarding', 'Manage offboarding'],
  ['assets.read', 'assets', 'View assets'],
  ['assets.write', 'assets', 'Manage assets'],
  ['training.read', 'training', 'View training'],
  ['training.write', 'training', 'Manage training'],
  ['performance.read', 'performance', 'View performance'],
  ['performance.write', 'performance', 'Manage performance'],
  ['finance.read', 'finance', 'View finance'],
  ['finance.write', 'finance', 'Create expenses'],
  ['finance.approve', 'finance', 'Approve expenses'],
  ['employee_relations.read', 'employee_relations', 'View ER cases'],
  ['employee_relations.write', 'employee_relations', 'Manage ER cases'],
  ['tickets.read', 'tickets', 'View support tickets'],
  ['tickets.write', 'tickets', 'Manage support tickets'],
  ['self_service.read', 'self_service', 'Employee self-service'],
  ['services.catalog.read', 'services', 'View service catalog'],
  ['services.catalog.write', 'services', 'Manage service catalog'],
  ['services.request.create', 'services', 'Create service requests'],
  ['services.request.read', 'services', 'View own service requests'],
  ['services.request.read_all', 'services', 'View all service requests'],
  ['services.request.approve', 'services', 'Approve service requests'],
  ['services.request.assign', 'services', 'Assign service requests'],
  ['services.request.fulfill', 'services', 'Fulfill service requests'],
  ['services.request.configure', 'services', 'Configure service definitions'],
  ['ai.use', 'ai', 'Use AI assistant'],
  ['communications.read', 'communications', 'View communications'],
  ['communications.write', 'communications', 'Send messages'],
  ['engagement.read', 'engagement', 'View engagement, surveys, recognition'],
  ['engagement.write', 'engagement', 'Manage engagement, surveys, rewards'],
  ['analytics.read', 'analytics', 'View HR analytics and workforce intelligence'],
  ['analytics.write', 'analytics', 'Manage saved analytics reports and insights'],
  ['reports.read', 'reports', 'View reports'],
  ['workforce.read', 'workforce', 'View workforce plans'],
  ['workforce.write', 'workforce', 'Manage workforce plans'],
  ['media.upload', 'media', 'Upload images and documents'],
  ['decisions.read', 'decisions', 'View HR administrative decisions'],
  ['decisions.write', 'decisions', 'Create and act on HR decisions'],
  ['settings.read', 'settings', 'View settings'],
  ['settings.write', 'settings', 'Manage settings and access roles'],
  ['settings.audit.read', 'settings', 'View access audit logs'],
] as const;

async function main() {
  for (const [code, module, description] of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      update: { module, description },
      create: { code, module, description },
    });
  }

  const org = await prisma.organization.upsert({
    where: { id: 'seed-org-master-group' },
    update: {},
    create: {
      id: 'seed-org-master-group',
      nameEn: 'Master Key Group',
      nameAr: 'مجموعة ماستر كي',
    },
  });

  const masterKey = await prisma.company.upsert({
    where: { code: 'MASTER_KEY' },
    update: { nameEn: 'Master Key', nameAr: 'ماستر كي', organizationId: org.id },
    create: {
      organizationId: org.id,
      code: 'MASTER_KEY',
      nameEn: 'Master Key',
      nameAr: 'ماستر كي',
      tradeNameEn: 'Master Key',
      tradeNameAr: 'ماستر كي',
      crNumber: '1010-000001',
      taxNumber: '300000000000003',
      email: 'hr@masterkey.example',
      phone: '+966110000001',
      nationalAddress: 'Riyadh, Kingdom of Saudi Arabia',
    },
  });

  const sindabad = await prisma.company.upsert({
    where: { code: 'SINDABAD' },
    update: { nameEn: 'Sindabad', nameAr: 'سندباد', organizationId: org.id },
    create: {
      organizationId: org.id,
      code: 'SINDABAD',
      nameEn: 'Sindabad',
      nameAr: 'سندباد',
      tradeNameEn: 'Sindabad',
      tradeNameAr: 'سندباد',
      crNumber: '1010-000002',
      taxNumber: '300000000000011',
      email: 'hr@sindabad.example',
      phone: '+966110000002',
      nationalAddress: 'Jeddah, Kingdom of Saudi Arabia',
    },
  });

  const allPerms = await prisma.permission.findMany();

  async function ensureAdminRole(companyId: string, code: string) {
    const role = await prisma.role.upsert({
      where: { companyId_code: { companyId, code } },
      update: {},
      create: {
        companyId,
        code,
        nameEn: 'Company Administrator',
        nameAr: 'مسؤول الشركة',
        isSystem: true,
      },
    });
    for (const permission of allPerms) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
    return role;
  }

  const mkRole = await ensureAdminRole(masterKey.id, 'ADMIN_MK');
  const sbRole = await ensureAdminRole(sindabad.id, 'ADMIN_SB');

  const mkBranch = await prisma.branch.upsert({
    where: { companyId_code: { companyId: masterKey.id, code: 'RYD' } },
    update: {},
    create: {
      companyId: masterKey.id,
      code: 'RYD',
      nameEn: 'Riyadh HQ',
      nameAr: 'الرياض - المقر',
      city: 'Riyadh',
      isHQ: true,
    },
  });

  const sbBranch = await prisma.branch.upsert({
    where: { companyId_code: { companyId: sindabad.id, code: 'JED' } },
    update: {},
    create: {
      companyId: sindabad.id,
      code: 'JED',
      nameEn: 'Jeddah HQ',
      nameAr: 'جدة - المقر',
      city: 'Jeddah',
      isHQ: true,
    },
  });

  const mkHr = await prisma.department.upsert({
    where: { companyId_code: { companyId: masterKey.id, code: 'HR' } },
    update: {},
    create: {
      companyId: masterKey.id,
      code: 'HR',
      nameEn: 'Human Resources',
      nameAr: 'الموارد البشرية',
    },
  });

  const sbSales = await prisma.department.upsert({
    where: { companyId_code: { companyId: sindabad.id, code: 'SALES' } },
    update: {},
    create: {
      companyId: sindabad.id,
      code: 'SALES',
      nameEn: 'Sales',
      nameAr: 'المبيعات',
    },
  });

  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@hr360.local' },
    update: {
      passwordHash,
      fullNameEn: 'ABDUAL RAHMAN',
      fullNameAr: 'عبد الرحمن',
    },
    create: {
      email: 'admin@hr360.local',
      passwordHash,
      fullNameEn: 'ABDUAL RAHMAN',
      fullNameAr: 'عبد الرحمن',
    },
  });

  await prisma.companyMembership.upsert({
    where: { userId_companyId: { userId: admin.id, companyId: masterKey.id } },
    update: { roleId: mkRole.id, isDefault: true, status: 'ACTIVE' },
    create: {
      userId: admin.id,
      companyId: masterKey.id,
      roleId: mkRole.id,
      isDefault: true,
      status: 'ACTIVE',
    },
  });

  await prisma.companyMembership.upsert({
    where: { userId_companyId: { userId: admin.id, companyId: sindabad.id } },
    update: { roleId: sbRole.id, isDefault: false, status: 'ACTIVE' },
    create: {
      userId: admin.id,
      companyId: sindabad.id,
      roleId: sbRole.id,
      isDefault: false,
      status: 'ACTIVE',
    },
  });

  const fahadProfile = {
    firstNameEn: 'Fahad',
    lastNameEn: 'Alqahtani',
    firstNameAr: 'فهد',
    lastNameAr: 'القحطاني',
    email: 'fahad.alqahtani@masterkey.example',
    personalEmail: 'fahad.personal@example.com',
    phone: '+966501234567',
    phoneSecondary: '+966112345678',
    whatsapp: '+966501234567',
    photoUrl: 'https://i.pravatar.cc/240?u=mk-1001',
    linkedinUrl: 'https://www.linkedin.com/in/fahad-alqahtani-demo',
    twitterUrl: 'https://x.com/fahad_demo',
    personalWebsite: 'https://fahad.example.com',
    addressLine1: 'Olaya Street, Building 12',
    addressLine2: 'Apt 4B',
    city: 'Riyadh',
    region: 'Riyadh Province',
    postalCode: '12211',
    country: 'Saudi Arabia',
    nationality: 'Saudi',
    workforceType: 'SAUDI' as const,
    nationalId: '1000000001',
    gender: 'Male',
    maritalStatus: 'Married',
    bloodGroup: 'O+',
    dateOfBirth: new Date('1990-04-12'),
    hireDate: new Date('2022-03-01'),
    probationEndDate: new Date('2022-09-01'),
    contractType: 'Full-time',
    status: 'ACTIVE' as const,
    branchId: mkBranch.id,
    departmentId: mkHr.id,
    jobTitleEn: 'HR Manager',
    jobTitleAr: 'مدير الموارد البشرية',
    iban: 'SA0380000000608010167519',
    basicSalary: 12000,
    housingAllowance: 3000,
    transportAllowance: 1000,
    bio: 'People operations lead with Saudi Labor Law and multi-entity HR experience.',
    notes: 'Primary HR contact for Master Key group policies.',
  };

  const fahad = await prisma.employee.upsert({
    where: {
      companyId_employeeNumber: { companyId: masterKey.id, employeeNumber: 'MK-1001' },
    },
    update: fahadProfile,
    create: {
      companyId: masterKey.id,
      employeeNumber: 'MK-1001',
      ...fahadProfile,
    },
  });

  // Intentional demo mapping: ESS requires employee.userId. Link group admin → MK-1001
  // so /self-service works for admin@hr360.local. Unmapped users still get 403 (SEC-T2).
  await prisma.employee.updateMany({
    where: { userId: admin.id, NOT: { id: fahad.id } },
    data: { userId: null },
  });
  await prisma.employee.update({
    where: { id: fahad.id },
    data: { userId: admin.id },
  });

  const aishaProfile = {
    firstNameEn: 'Aisha',
    lastNameEn: 'Hassan',
    firstNameAr: 'عائشة',
    lastNameAr: 'حسن',
    email: 'aisha.hassan@sindabad.example',
    personalEmail: 'aisha.hassan.personal@example.com',
    phone: '+966559876543',
    whatsapp: '+966559876543',
    photoUrl: 'https://i.pravatar.cc/240?u=sb-2001',
    linkedinUrl: 'https://www.linkedin.com/in/aisha-hassan-demo',
    addressLine1: 'Prince Sultan Road',
    city: 'Jeddah',
    region: 'Makkah Province',
    postalCode: '21442',
    country: 'Saudi Arabia',
    nationality: 'Egyptian',
    workforceType: 'EXPAT' as const,
    iqamaNumber: '2000000002',
    passportNumber: 'A12345678',
    gender: 'Female',
    maritalStatus: 'Single',
    bloodGroup: 'A+',
    dateOfBirth: new Date('1995-08-21'),
    hireDate: new Date('2023-06-15'),
    probationEndDate: new Date('2023-12-15'),
    contractType: 'Full-time',
    status: 'PROBATION' as const,
    branchId: sbBranch.id,
    departmentId: sbSales.id,
    jobTitleEn: 'Sales Executive',
    jobTitleAr: 'مسؤول مبيعات',
    iban: 'SA4420000001234567891234',
    basicSalary: 8000,
    housingAllowance: 2000,
    transportAllowance: 800,
    bio: 'B2B sales professional focused on KSA real-estate and facilities accounts.',
  };

  const aisha = await prisma.employee.upsert({
    where: {
      companyId_employeeNumber: { companyId: sindabad.id, employeeNumber: 'SB-2001' },
    },
    update: aishaProfile,
    create: {
      companyId: sindabad.id,
      employeeNumber: 'SB-2001',
      ...aishaProfile,
    },
  });

  async function seedEmployeeProfileExtras(employeeId: string, prefix: string) {
    const existingXp = await prisma.employeeWorkExperience.count({ where: { employeeId } });
    if (existingXp === 0) {
      await prisma.employeeWorkExperience.createMany({
        data: [
          {
            employeeId,
            companyName: prefix === 'MK' ? 'National HR Group' : 'Red Sea Trading',
            jobTitle: prefix === 'MK' ? 'HR Business Partner' : 'Sales Associate',
            location: prefix === 'MK' ? 'Riyadh' : 'Jeddah',
            startDate: new Date('2018-01-01'),
            endDate: new Date('2021-12-31'),
            isCurrent: false,
            description: 'Owned employee relations, policy rollout, and hiring SLAs.',
            referenceLetterUrl: `https://example.com/letters/${prefix.toLowerCase()}-exp-1.pdf`,
          },
          {
            employeeId,
            companyName: prefix === 'MK' ? 'Master Key' : 'Sindabad',
            jobTitle: prefix === 'MK' ? 'HR Manager' : 'Sales Executive',
            location: prefix === 'MK' ? 'Riyadh' : 'Jeddah',
            startDate: prefix === 'MK' ? new Date('2022-03-01') : new Date('2023-06-15'),
            isCurrent: true,
            description: 'Current role.',
          },
        ],
      });
    }

    const existingContacts = await prisma.employeeEmergencyContact.count({
      where: { employeeId },
    });
    if (existingContacts === 0) {
      await prisma.employeeEmergencyContact.create({
        data: {
          employeeId,
          name: prefix === 'MK' ? 'Sara Alqahtani' : 'Omar Hassan',
          relation: prefix === 'MK' ? 'Spouse' : 'Brother',
          phone: prefix === 'MK' ? '+966501111111' : '+966552222222',
          email: prefix === 'MK' ? 'sara.emergency@example.com' : 'omar.emergency@example.com',
          isPrimary: true,
        },
      });
    }

    const existingAtt = await prisma.employeeAttachment.count({ where: { employeeId } });
    if (existingAtt === 0) {
      await prisma.employeeAttachment.createMany({
        data: [
          {
            employeeId,
            title: 'Signed offer letter',
            category: 'OFFER_LETTER',
            fileUrl: `https://example.com/docs/${prefix.toLowerCase()}-offer.pdf`,
            issuedAt: prefix === 'MK' ? new Date('2022-02-20') : new Date('2023-06-01'),
          },
          {
            employeeId,
            title: 'Employment contract',
            category: 'CONTRACT',
            fileUrl: `https://example.com/docs/${prefix.toLowerCase()}-contract.pdf`,
            issuedAt: prefix === 'MK' ? new Date('2022-03-01') : new Date('2023-06-15'),
          },
          {
            employeeId,
            title: 'Previous employer experience letter',
            category: 'EXPERIENCE_LETTER',
            fileUrl: `https://example.com/docs/${prefix.toLowerCase()}-exp-letter.pdf`,
            issuedAt: new Date('2021-12-20'),
          },
          {
            employeeId,
            title: 'CV / Resume',
            category: 'RESUME',
            fileUrl: `https://example.com/docs/${prefix.toLowerCase()}-cv.pdf`,
          },
        ],
      });
    }
  }

  await seedEmployeeProfileExtras(fahad.id, 'MK');
  await seedEmployeeProfileExtras(aisha.id, 'SB');

  async function seedLeaveHistory(companyId: string, employeeId: string) {
    const annual = await prisma.leaveType.findFirst({
      where: { companyId, code: 'ANNUAL' },
    });
    if (!annual) return;
    const existing = await prisma.leaveRequest.count({ where: { employeeId } });
    if (existing > 0) return;
    const start = new Date();
    start.setMonth(start.getMonth() - 2);
    const end = new Date(start);
    end.setDate(end.getDate() + 2);
    await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId,
        leaveTypeId: annual.id,
        startDate: start,
        endDate: end,
        days: 3,
        reason: 'Family travel',
        status: 'APPROVED',
      },
    });
    await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId,
        leaveTypeId: annual.id,
        startDate: new Date(Date.now() + 20 * 86400000),
        endDate: new Date(Date.now() + 22 * 86400000),
        days: 3,
        reason: 'Planned annual leave',
        status: 'PENDING',
      },
    });
  }

  async function seedCompanyExtras(
    companyId: string,
    employeeId: string,
    prefix: string,
  ) {
    const already = await prisma.documentTemplate.findFirst({
      where: { companyId, code: 'SALARY_CERT' },
    });
    if (already) {
      // Keep permissions/roles refreshed; skip duplicate demo rows on re-seed
      return prisma.payrollPeriod.findFirst({
        where: {
          companyId,
          year: new Date().getFullYear(),
          month: new Date().getMonth() + 1,
        },
      });
    }

    const annual = await prisma.leaveType.upsert({
      where: { companyId_code: { companyId, code: 'ANNUAL' } },
      update: {},
      create: {
        companyId,
        code: 'ANNUAL',
        nameEn: 'Annual Leave',
        nameAr: 'إجازة سنوية',
        annualQuota: 21,
      },
    });
    await prisma.leaveType.upsert({
      where: { companyId_code: { companyId, code: 'SICK' } },
      update: {},
      create: {
        companyId,
        code: 'SICK',
        nameEn: 'Sick Leave',
        nameAr: 'إجازة مرضية',
        annualQuota: 30,
      },
    });
    await prisma.leaveBalance.upsert({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId,
          leaveTypeId: annual.id,
          year: new Date().getFullYear(),
        },
      },
      update: {},
      create: {
        companyId,
        employeeId,
        leaveTypeId: annual.id,
        year: new Date().getFullYear(),
        entitled: 21,
        used: 2,
        pending: 0,
      },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    await prisma.attendanceRecord.upsert({
      where: { employeeId_workDate: { employeeId, workDate: today } },
      update: {},
      create: {
        companyId,
        employeeId,
        workDate: today,
        status: 'PRESENT',
        checkInAt: new Date(today.getTime() + 8 * 3600 * 1000),
        lateMinutes: 0,
      },
    });

    await prisma.gosiConfig.create({
      data: {
        companyId,
        employeeRatePct: 9.75,
        employerRatePct: 11.75,
        legalReviewNote: 'Rates require legal/payroll validation before production',
      },
    }).catch(() => undefined);

    const now = new Date();
    const period = await prisma.payrollPeriod.upsert({
      where: {
        companyId_year_month: {
          companyId,
          year: now.getFullYear(),
          month: now.getMonth() + 1,
        },
      },
      update: {},
      create: {
        companyId,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        label: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      },
    });

    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 45);
    const doc = await prisma.complianceDocument.create({
      data: {
        companyId,
        employeeId,
        docType: 'Iqama',
        documentNo: `${prefix}-IQ-001`,
        expiresAt: expiry,
        status: 'VALID',
      },
    });
    await prisma.complianceTask.create({
      data: {
        companyId,
        documentId: doc.id,
        title: `Renew Iqama ${prefix}`,
        dueDate: expiry,
        status: 'OPEN',
        assignee: 'HR Officer',
      },
    });

    const signatory = await prisma.authorizedSignatory.create({
      data: {
        companyId,
        nameEn: 'Noura Alharbi',
        nameAr: 'نورة الحربي',
        designationEn: 'HR Director',
        designationAr: 'مديرة الموارد البشرية',
        categories: ['SALARY_CERTIFICATE', 'EMPLOYMENT', 'GENERAL'],
        isActive: true,
      },
    });

    const template = await prisma.documentTemplate.create({
      data: {
        companyId,
        code: 'SALARY_CERT',
        nameEn: 'Salary Certificate',
        nameAr: 'شهادة راتب',
        category: 'EMPLOYMENT',
        language: 'BILINGUAL',
        bodyHtml: `<h1>Salary Certificate / شهادة راتب</h1>
<p>This is to certify that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. {{employee.employee_number}} works at {{company.name_en}} / {{company.name_ar}} as {{employee.job_title_en}}.</p>
<p>Basic: {{salary.basic}} SAR · Housing: {{salary.housing}} SAR · Transport: {{salary.transport}} SAR</p>
<p>CR: {{company.cr_number}} · Date: {{document.issue_date}}</p>`,
        letterhead: { layout: 'corporate', logoPosition: 'left' },
        status: 'APPROVED',
      },
    });

    await prisma.generatedDocument.create({
      data: {
        companyId,
        templateId: template.id,
        employeeId,
        signatoryId: signatory.id,
        title: 'Salary Certificate Draft',
        bodyHtml: template.bodyHtml,
        status: 'DRAFT',
      },
    });

    await prisma.knowledgeDocument.create({
      data: {
        companyId,
        folder: 'HR Policies',
        title: 'Annual Leave Policy',
        language: 'EN',
        contentText:
          'Employees are entitled to 21 calendar days of annual leave after completing one year of service. Leave requests require manager approval. Carry-forward is limited to 5 days with HR approval.',
        confidentiality: 'INTERNAL',
        effectiveFrom: new Date('2025-01-01'),
      },
    });

    const wf = await prisma.workflowDefinition.create({
      data: {
        companyId,
        code: 'LEAVE_APPROVAL',
        nameEn: 'Leave Approval',
        nameAr: 'اعتماد الإجازة',
        steps: [{ role: 'MANAGER' }, { role: 'HR' }],
      },
    });
    await prisma.workflowInstance.create({
      data: {
        companyId,
        definitionId: wf.id,
        entityType: 'LeaveRequest',
        entityId: 'seed-pending',
        status: 'PENDING',
        payload: { note: 'Sample inbox item' },
      },
    });

    await prisma.onboardingTask.create({
      data: {
        companyId,
        employeeId,
        title: 'Collect government documents',
        owner: 'HR',
        dueDate: new Date(Date.now() + 7 * 86400000),
        status: 'PENDING',
      },
    });

    await prisma.asset.create({
      data: {
        companyId,
        assetTag: `${prefix}-LT-01`,
        name: 'Laptop',
        category: 'IT',
        status: 'AVAILABLE',
      },
    });

    await prisma.trainingCourse.create({
      data: {
        companyId,
        code: 'HSE-101',
        titleEn: 'Workplace Safety',
        titleAr: 'السلامة المهنية',
        mandatory: true,
      },
    });

    await prisma.performanceGoal.create({
      data: {
        companyId,
        employeeId,
        title: 'Improve HR SLA compliance',
        cycle: '2026-H2',
        progress: 40,
      },
    });

    await prisma.expenseClaim.create({
      data: {
        companyId,
        employeeId,
        title: 'Client meeting travel',
        amount: 450,
        status: 'PENDING',
      },
    });

    await prisma.employeeCase.create({
      data: {
        companyId,
        employeeId,
        caseType: 'GRIEVANCE',
        title: 'Scheduling conflict review',
        severity: 'LOW',
        status: 'OPEN',
        notes: 'Confidential sample case',
      },
    });

    const wa = await prisma.whatsappConversation.create({
      data: {
        companyId,
        contactName: 'Employee Demo',
        phone: '+9665XXXXXXX',
        status: 'OPEN',
      },
    });
    await prisma.whatsappMessage.create({
      data: {
        conversationId: wa.id,
        direction: 'IN',
        body: 'What is the leave application procedure?',
        status: 'DELIVERED',
      },
    });

    return period;
  }

  await seedCompanyExtras(masterKey.id, fahad.id, 'MK');
  await seedCompanyExtras(sindabad.id, aisha.id, 'SB');
  await seedLeaveHistory(masterKey.id, fahad.id);
  await seedLeaveHistory(sindabad.id, aisha.id);

  // Always ensure rich recruitment campaigns (idempotent by campaignCode)
  await ensureRecruitmentCampaign(masterKey.id, 'MK', 'Fahad Al-Rashid');
  await ensureRecruitmentCampaign(sindabad.id, 'SB', 'Aisha Al-Harbi');

  // Keep only Master Key + Sindabad visible in Companies
  await prisma.company.updateMany({
    where: { code: { notIn: ['MASTER_KEY', 'SINDABAD'] } },
    data: { isActive: false },
  });

  // Default logos + legal document assets for both companies
  for (const c of [
    {
      id: masterKey.id,
      code: 'MASTER_KEY',
      logo: 'https://ui-avatars.com/api/?name=Master+Key&background=0B6E4F&color=fff&size=256',
    },
    {
      id: sindabad.id,
      code: 'SINDABAD',
      logo: 'https://ui-avatars.com/api/?name=Sindabad&background=071D27&color=fff&size=256',
    },
  ]) {
    await prisma.company.update({
      where: { id: c.id },
      data: {
        logoUrl: c.logo,
        website: c.code === 'MASTER_KEY' ? 'https://masterkey.example' : 'https://sindabad.example',
        nationalAddress:
          c.code === 'MASTER_KEY'
            ? 'Olaya St, Riyadh 12211, Kingdom of Saudi Arabia'
            : 'Prince Sultan Rd, Jeddah 21442, Kingdom of Saudi Arabia',
      },
    });
    const assetCount = await prisma.companyBrandAsset.count({ where: { companyId: c.id } });
    if (assetCount === 0) {
      await prisma.companyBrandAsset.createMany({
        data: [
          { companyId: c.id, kind: 'LOGO', label: 'Primary logo', fileUrl: c.logo },
          {
            companyId: c.id,
            kind: 'CR_CERTIFICATE',
            label: 'Commercial Registration',
            fileUrl: `https://docs.example.com/${c.code.toLowerCase()}/cr.pdf`,
          },
          {
            companyId: c.id,
            kind: 'VAT_CERTIFICATE',
            label: 'VAT / Tax certificate',
            fileUrl: `https://docs.example.com/${c.code.toLowerCase()}/vat.pdf`,
          },
          {
            companyId: c.id,
            kind: 'LETTERHEAD',
            label: 'Letterhead template',
            fileUrl: `https://docs.example.com/${c.code.toLowerCase()}/letterhead.pdf`,
          },
          {
            companyId: c.id,
            kind: 'STAMP',
            label: 'Company stamp',
            fileUrl: `https://docs.example.com/${c.code.toLowerCase()}/stamp.png`,
          },
        ],
      });
    }
  }

  // Top up every list module to ≥5 rows (always runs)
  await ensureDemoVolume(prisma, {
    companyId: masterKey.id,
    prefix: 'MK',
    primaryEmployeeId: fahad.id,
    adminUserId: admin.id,
    orgId: org.id,
  });
  await ensureDemoVolume(prisma, {
    companyId: sindabad.id,
    prefix: 'SB',
    primaryEmployeeId: aisha.id,
    adminUserId: admin.id,
    orgId: org.id,
  });

  await ensureAccessRoles(masterKey.id, admin.id, 'MK');
  await ensureAccessRoles(sindabad.id, admin.id, 'SB');

  console.log('Seed complete.');
  console.log('Login: admin@hr360.local / ChangeMe123!');
}

async function ensureAccessRoles(companyId: string, adminUserId: string, prefix: string) {
  const allPerms = await prisma.permission.findMany();
  const byModule = (modules: string[]) =>
    allPerms.filter((p) => modules.includes(p.module)).map((p) => p.id);

  const hrDept = await prisma.department.findFirst({
    where: { companyId, code: 'HR' },
  });
  const salesDept = await prisma.department.findFirst({
    where: { companyId, code: 'SALES' },
  });

  const roleDefs = [
    {
      code: 'CEO',
      nameEn: 'Chief Executive Officer',
      nameAr: 'الرئيس التنفيذي',
      jobLevel: 'CEO',
      imageUrl: 'https://ui-avatars.com/api/?name=CEO&background=071D27&color=fff',
      description: 'Full executive visibility across the company.',
      departmentId: null as string | null,
      permissionIds: allPerms.map((p) => p.id),
    },
    {
      code: 'HR_HEAD',
      nameEn: 'HR Department Head',
      nameAr: 'رئيس الموارد البشرية',
      jobLevel: 'HR_HEAD',
      imageUrl: 'https://ui-avatars.com/api/?name=HR&background=0B6E4F&color=fff',
      description: 'People ops, recruitment, leave, compliance, documents.',
      departmentId: hrDept?.id ?? null,
      permissionIds: byModule([
        'dashboard',
        'employees',
        'leave',
        'attendance',
        'recruitment',
        'onboarding',
        'offboarding',
        'payroll',
        'compliance',
        'finance',
        'documents',
        'knowledge',
        'workflows',
        'performance',
        'training',
        'assets',
        'employee_relations',
        'tickets',
        'reports',
        'settings',
        'ai',
        'communications',
        'self_service',
      ]),
    },
    {
      code: 'SALES_HEAD',
      nameEn: 'Sales Head Manager',
      nameAr: 'مدير المبيعات',
      jobLevel: 'DEPARTMENT_HEAD',
      imageUrl: 'https://ui-avatars.com/api/?name=Sales&background=D21F1F&color=fff',
      description: 'Sales department head — team, performance, limited HR views.',
      departmentId: salesDept?.id ?? null,
      permissionIds: byModule([
        'dashboard',
        'employees',
        'leave',
        'attendance',
        'performance',
        'self_service',
        'reports',
      ]),
    },
    {
      code: 'LINE_MANAGER',
      nameEn: 'Line Manager',
      nameAr: 'المدير المباشر',
      jobLevel: 'LINE_MANAGER',
      imageUrl: 'https://ui-avatars.com/api/?name=Mgr&background=3d4f56&color=fff',
      description: 'Approve leave/attendance and view direct team.',
      departmentId: null,
      permissionIds: byModule(['dashboard', 'leave', 'attendance', 'employees', 'performance', 'self_service']),
    },
    {
      code: 'EMPLOYEE',
      nameEn: 'Employee',
      nameAr: 'موظف',
      jobLevel: 'EMPLOYEE',
      imageUrl: 'https://ui-avatars.com/api/?name=Emp&background=f2f2f2&color=071D27',
      description: 'Self-service access only.',
      departmentId: null,
      permissionIds: [
        ...byModule(['self_service', 'dashboard', 'knowledge']),
        ...allPerms
          .filter((p) =>
            [
              'leave.read',
              'leave.create',
              'services.request.create',
              'services.request.read',
              'attendance.read',
            ].includes(p.code),
          )
          .map((p) => p.id),
      ],
    },
  ];

  for (const def of roleDefs) {
    const role = await prisma.role.upsert({
      where: { companyId_code: { companyId, code: def.code } },
      update: {
        nameEn: def.nameEn,
        nameAr: def.nameAr,
        jobLevel: def.jobLevel,
        imageUrl: def.imageUrl,
        description: def.description,
        departmentId: def.departmentId,
      },
      create: {
        companyId,
        code: def.code,
        nameEn: def.nameEn,
        nameAr: def.nameAr,
        jobLevel: def.jobLevel,
        imageUrl: def.imageUrl,
        description: def.description,
        departmentId: def.departmentId,
        isSystem: def.code === 'EMPLOYEE',
      },
    });

    const existingRp = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existingRp === 0 && def.permissionIds.length) {
      await prisma.rolePermission.createMany({
        data: def.permissionIds.map((permissionId) => ({ roleId: role.id, permissionId })),
        skipDuplicates: true,
      });
    }
  }

  // Demo users for CEO / HR Head if missing
  const demoUsers = [
    {
      email: `ceo@${prefix.toLowerCase()}.example`,
      fullNameEn: prefix === 'MK' ? 'Khalid Al Saud' : 'Nadia Alami',
      roleCode: 'CEO',
    },
    {
      email: `hr.head@${prefix.toLowerCase()}.example`,
      fullNameEn: prefix === 'MK' ? 'Fahad Alqahtani' : 'Sara Mansour',
      roleCode: 'HR_HEAD',
    },
  ];

  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  for (const demo of demoUsers) {
    const u = await prisma.user.upsert({
      where: { email: demo.email },
      update: { fullNameEn: demo.fullNameEn },
      create: {
        email: demo.email,
        passwordHash,
        fullNameEn: demo.fullNameEn,
      },
    });
    const role = await prisma.role.findFirst({
      where: { companyId, code: demo.roleCode },
    });
    if (!role) continue;

    const membership = await prisma.companyMembership.upsert({
      where: { userId_companyId: { userId: u.id, companyId } },
      update: {
        roleId: role.id,
        status: 'ACTIVE',
        assignedById: adminUserId,
        revokedAt: null,
      },
      create: {
        userId: u.id,
        companyId,
        roleId: role.id,
        status: 'ACTIVE',
        assignedById: adminUserId,
      },
    });

    const logCount = await prisma.accessAssignmentLog.count({
      where: { companyId, userId: u.id },
    });
    if (logCount === 0) {
      await prisma.accessAssignmentLog.create({
        data: {
          companyId,
          userId: u.id,
          roleId: role.id,
          action: 'GRANTED',
          assignedById: adminUserId,
          startedAt: membership.assignedAt,
          notes: 'Seeded demo access',
        },
      });
      await prisma.auditEvent.create({
        data: {
          companyId,
          userId: adminUserId,
          action: 'CREATE',
          entityType: 'CompanyMembership',
          entityId: membership.id,
          summary: `Granted ${u.email} access as ${role.code}`,
        },
      });
    }
  }

  // Sample closed access period for audit richness
  const employeeRole = await prisma.role.findFirst({
    where: { companyId, code: 'EMPLOYEE' },
  });
  if (employeeRole) {
    const tempEmail = `temp.access@${prefix.toLowerCase()}.example`;
    const tempUser = await prisma.user.upsert({
      where: { email: tempEmail },
      update: {},
      create: {
        email: tempEmail,
        passwordHash,
        fullNameEn: 'Temporary Contractor',
        isActive: false,
      },
    });
    const closedLogs = await prisma.accessAssignmentLog.count({
      where: { companyId, userId: tempUser.id, action: 'REVOKED' },
    });
    if (closedLogs === 0) {
      const started = new Date(Date.now() - 30 * 86400000);
      const ended = new Date(Date.now() - 5 * 86400000);
      await prisma.accessAssignmentLog.create({
        data: {
          companyId,
          userId: tempUser.id,
          roleId: employeeRole.id,
          action: 'GRANTED',
          assignedById: adminUserId,
          startedAt: started,
          endedAt: ended,
          notes: 'Project-based access',
        },
      });
      await prisma.accessAssignmentLog.create({
        data: {
          companyId,
          userId: tempUser.id,
          roleId: employeeRole.id,
          action: 'REVOKED',
          assignedById: adminUserId,
          startedAt: started,
          endedAt: ended,
          notes: 'Contract ended — access closed',
        },
      });
      await prisma.auditEvent.create({
        data: {
          companyId,
          userId: adminUserId,
          action: 'UPDATE',
          entityType: 'AccessAssignmentLog',
          entityId: tempUser.id,
          summary: `Revoked access for ${tempEmail} (EMPLOYEE) — contract ended`,
        },
      });
    }
  }
}

async function ensureRecruitmentCampaign(
  companyId: string,
  prefix: string,
  hiringManager: string,
) {
  const campaignCode = `${prefix}-SALES-2026-Q2`;
  const existing = await prisma.jobOpening.findFirst({
    where: { companyId, campaignCode },
    include: { campaignLinks: true, attachments: true },
  });

  if (existing) {
    if (existing.campaignLinks.length === 0 || existing.attachments.length === 0) {
      await prisma.jobOpening.update({
        where: { id: existing.id },
        data: {
          campaignName: existing.campaignName ?? 'Senior Sales Manager — Riyadh Q2',
          location: existing.location ?? 'Riyadh',
          employmentType: existing.employmentType ?? 'FULL_TIME',
          openingsCount: existing.openingsCount || 2,
          responsibilities:
            existing.responsibilities ??
            'Own revenue targets, coach 6–8 AEs, partner with marketing on campaign funnels.',
          benefits: existing.benefits ?? 'Medical, GOSI, annual flight, performance bonus',
          offerSalaryMin: existing.offerSalaryMin ?? 18000,
          offerSalaryMax: existing.offerSalaryMax ?? 24000,
          offerHousing: existing.offerHousing ?? 4000,
          offerTransport: existing.offerTransport ?? 1500,
          offerNotes:
            existing.offerNotes ??
            'Iqama sponsorship available. Relocation support up to 10,000 SAR.',
          hiringManager: existing.hiringManager ?? hiringManager,
          campaignLinks:
            existing.campaignLinks.length === 0
              ? {
                  create: [
                    {
                      label: 'Careers site',
                      channel: 'CAREERS',
                      url: `https://careers.example.com/${prefix.toLowerCase()}/senior-sales-manager`,
                      utmSource: 'careers',
                      utmMedium: 'organic',
                      utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
                      isPrimary: true,
                    },
                    {
                      label: 'LinkedIn',
                      channel: 'SOCIAL',
                      url: `https://www.linkedin.com/jobs/view/seed-${prefix.toLowerCase()}-sales`,
                      utmSource: 'linkedin',
                      utmMedium: 'paid',
                      utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
                    },
                    {
                      label: 'Bayt',
                      channel: 'JOB_BOARD',
                      url: `https://www.bayt.com/en/saudi-arabia/jobs/seed-${prefix.toLowerCase()}-ssm/`,
                      utmSource: 'bayt',
                      utmMedium: 'job_board',
                      utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
                    },
                  ],
                }
              : undefined,
          attachments:
            existing.attachments.length === 0
              ? {
                  create: [
                    {
                      title: 'Job description — Senior Sales Manager',
                      category: 'JD',
                      fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/jd-senior-sales-manager.pdf`,
                    },
                    {
                      title: 'Offer letter template',
                      category: 'OFFER_TEMPLATE',
                      fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/offer-sales-manager.docx`,
                    },
                    {
                      title: 'Q2 hiring campaign brief',
                      category: 'BRIEF',
                      fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/campaign-brief-sales-q2.pdf`,
                    },
                  ],
                }
              : undefined,
        },
      });
    }
    return;
  }

  // Migrate legacy plain job openings that lack campaignCode
  const legacy = await prisma.jobOpening.findFirst({
    where: { companyId, titleEn: 'Senior Sales Manager', campaignCode: null },
    include: { campaignLinks: true, attachments: true },
  });

  if (legacy) {
    await prisma.jobOpening.update({
      where: { id: legacy.id },
      data: {
        campaignCode,
        campaignName: 'Senior Sales Manager — Riyadh Q2',
        location: 'Riyadh',
        employmentType: 'FULL_TIME',
        openingsCount: 2,
        responsibilities:
          'Own revenue targets, coach 6–8 AEs, partner with marketing on campaign funnels.',
        benefits: 'Medical, GOSI, annual flight, performance bonus',
        offerSalaryMin: 18000,
        offerSalaryMax: 24000,
        offerHousing: 4000,
        offerTransport: 1500,
        offerNotes: 'Iqama sponsorship available. Relocation support up to 10,000 SAR.',
        hiringManager,
        targetHireDate: new Date(Date.now() + 45 * 86400000),
        publishAt: new Date(),
        closeAt: new Date(Date.now() + 60 * 86400000),
        campaignLinks: {
          create: [
            {
              label: 'Careers site',
              channel: 'CAREERS',
              url: `https://careers.example.com/${prefix.toLowerCase()}/senior-sales-manager`,
              utmSource: 'careers',
              utmMedium: 'organic',
              utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
              isPrimary: true,
            },
            {
              label: 'LinkedIn',
              channel: 'SOCIAL',
              url: `https://www.linkedin.com/jobs/view/seed-${prefix.toLowerCase()}-sales`,
              utmSource: 'linkedin',
              utmMedium: 'paid',
              utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
            },
            {
              label: 'Bayt',
              channel: 'JOB_BOARD',
              url: `https://www.bayt.com/en/saudi-arabia/jobs/seed-${prefix.toLowerCase()}-ssm/`,
              utmSource: 'bayt',
              utmMedium: 'job_board',
              utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
            },
            {
              label: 'Employee referral',
              channel: 'REFERRAL',
              url: `https://refer.example.com/${prefix.toLowerCase()}/sales-mgr`,
              utmSource: 'referral',
              utmMedium: 'internal',
              utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
              notes: '3,000 SAR referral bonus on successful hire',
            },
          ],
        },
        attachments: {
          create: [
            {
              title: 'Job description — Senior Sales Manager',
              category: 'JD',
              fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/jd-senior-sales-manager.pdf`,
              notes: 'Approved JD v1.2',
            },
            {
              title: 'Offer letter template',
              category: 'OFFER_TEMPLATE',
              fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/offer-sales-manager.docx`,
            },
            {
              title: 'Interview scorecard',
              category: 'SCORECARD',
              fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/scorecard-sales.xlsx`,
            },
            {
              title: 'Q2 hiring campaign brief',
              category: 'BRIEF',
              fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/campaign-brief-sales-q2.pdf`,
            },
          ],
        },
      },
    });
    return;
  }

  const job = await prisma.jobOpening.create({
    data: {
      companyId,
      campaignCode,
      campaignName: 'Senior Sales Manager — Riyadh Q2',
      titleEn: 'Senior Sales Manager',
      titleAr: 'مدير مبيعات أول',
      department: 'Sales',
      location: 'Riyadh',
      employmentType: 'FULL_TIME',
      openingsCount: 2,
      description:
        'Lead sales team in KSA. CRM, negotiation, B2B experience required. Drive pipeline across Riyadh and Eastern Province.',
      requirements:
        'sales CRM negotiation leadership arabic english real-estate; 7+ years B2B; valid driving license preferred',
      responsibilities:
        'Own revenue targets, coach 6–8 AEs, partner with marketing on campaign funnels, report weekly to commercial director.',
      benefits: 'Medical, GOSI, annual flight, performance bonus',
      offerSalaryMin: 18000,
      offerSalaryMax: 24000,
      offerCurrency: 'SAR',
      offerHousing: 4000,
      offerTransport: 1500,
      offerNotes:
        'Iqama sponsorship available. Relocation support up to 10,000 SAR. Sign-on bonus for bilingual closers.',
      hiringManager,
      targetHireDate: new Date(Date.now() + 45 * 86400000),
      publishAt: new Date(),
      closeAt: new Date(Date.now() + 60 * 86400000),
      status: 'OPEN',
      campaignLinks: {
        create: [
          {
            label: 'Careers site',
            channel: 'CAREERS',
            url: `https://careers.example.com/${prefix.toLowerCase()}/senior-sales-manager`,
            utmSource: 'careers',
            utmMedium: 'organic',
            utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
            isPrimary: true,
            notes: 'Primary apply CTA on company careers page',
          },
          {
            label: 'LinkedIn',
            channel: 'SOCIAL',
            url: `https://www.linkedin.com/jobs/view/seed-${prefix.toLowerCase()}-sales`,
            utmSource: 'linkedin',
            utmMedium: 'paid',
            utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
            notes: 'Sponsored post — KSA sales managers audience',
          },
          {
            label: 'Bayt',
            channel: 'JOB_BOARD',
            url: `https://www.bayt.com/en/saudi-arabia/jobs/seed-${prefix.toLowerCase()}-ssm/`,
            utmSource: 'bayt',
            utmMedium: 'job_board',
            utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
          },
          {
            label: 'Employee referral',
            channel: 'REFERRAL',
            url: `https://refer.example.com/${prefix.toLowerCase()}/sales-mgr`,
            utmSource: 'referral',
            utmMedium: 'internal',
            utmCampaign: `${prefix.toLowerCase()}-sales-q2`,
            notes: '3,000 SAR referral bonus on successful hire',
          },
        ],
      },
      attachments: {
        create: [
          {
            title: 'Job description — Senior Sales Manager',
            category: 'JD',
            fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/jd-senior-sales-manager.pdf`,
            notes: 'Approved JD v1.2',
          },
          {
            title: 'Offer letter template',
            category: 'OFFER_TEMPLATE',
            fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/offer-sales-manager.docx`,
            notes: 'Includes housing + transport bands',
          },
          {
            title: 'Interview scorecard',
            category: 'SCORECARD',
            fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/scorecard-sales.xlsx`,
          },
          {
            title: 'Q2 hiring campaign brief',
            category: 'BRIEF',
            fileUrl: `https://docs.example.com/${prefix.toLowerCase()}/campaign-brief-sales-q2.pdf`,
            notes: 'Channels, budget, messaging pillars',
          },
        ],
      },
    },
  });

  let candidate = await prisma.candidate.findFirst({
    where: { companyId, email: 'omar.faris@example.com' },
  });
  if (!candidate) {
    candidate = await prisma.candidate.create({
      data: {
        companyId,
        fullNameEn: 'Omar Faris',
        email: 'omar.faris@example.com',
        phone: '+966500000001',
        resumeText:
          'Senior sales professional with CRM expertise, negotiation skills, leadership of 8 people, bilingual arabic english, real-estate domain experience in Riyadh.',
        skills: ['CRM', 'Negotiation', 'Leadership'],
      },
    });
  }

  await prisma.application.upsert({
    where: { jobId_candidateId: { jobId: job.id, candidateId: candidate.id } },
    update: {},
    create: { jobId: job.id, candidateId: candidate.id, status: 'APPLIED' },
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
