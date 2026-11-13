import { PrismaClient, Prisma } from '../src/generated/prisma';

const TARGET = 5;

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400000);
}

function daysFromNow(n: number) {
  return new Date(Date.now() + n * 86400000);
}

function dateOnly(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Always-run top-up so every list UI has ≥5 mock rows per company.
 * Idempotent: only creates missing volume; safe to re-seed.
 */
export async function ensureDemoVolume(
  prisma: PrismaClient,
  opts: {
    companyId: string;
    prefix: string;
    primaryEmployeeId: string;
    adminUserId: string;
    orgId: string;
  },
) {
  const { companyId, prefix, primaryEmployeeId, adminUserId } = opts;
  const p = prefix.toLowerCase();

  // ——— Org structure ———
  const deptDefs = [
    { code: 'HR', nameEn: 'Human Resources', nameAr: 'الموارد البشرية' },
    { code: 'SALES', nameEn: 'Sales', nameAr: 'المبيعات' },
    { code: 'FIN', nameEn: 'Finance', nameAr: 'المالية' },
    { code: 'OPS', nameEn: 'Operations', nameAr: 'العمليات' },
    { code: 'IT', nameEn: 'Information Technology', nameAr: 'تقنية المعلومات' },
  ];
  const departments: { id: string; code: string }[] = [];
  for (const d of deptDefs) {
    const row = await prisma.department.upsert({
      where: { companyId_code: { companyId, code: d.code } },
      update: { nameEn: d.nameEn, nameAr: d.nameAr, isActive: true },
      create: { companyId, ...d },
    });
    departments.push(row);
  }

  const branchDefs = [
    { code: 'RYD', nameEn: 'Riyadh HQ', nameAr: 'الرياض', city: 'Riyadh', isHQ: true },
    { code: 'JED', nameEn: 'Jeddah Branch', nameAr: 'جدة', city: 'Jeddah', isHQ: false },
    { code: 'DMM', nameEn: 'Dammam Branch', nameAr: 'الدمام', city: 'Dammam', isHQ: false },
    { code: 'MED', nameEn: 'Madinah Branch', nameAr: 'المدينة', city: 'Madinah', isHQ: false },
    { code: 'KHB', nameEn: 'Khobar Office', nameAr: 'الخبر', city: 'Khobar', isHQ: false },
  ];
  const branches: { id: string; code: string }[] = [];
  for (const b of branchDefs) {
    const row = await prisma.branch.upsert({
      where: { companyId_code: { companyId, code: b.code } },
      update: { nameEn: b.nameEn, nameAr: b.nameAr, city: b.city, isHQ: b.isHQ },
      create: { companyId, ...b },
    });
    branches.push(row);
  }

  // ——— Employees (≥5) ———
  const employeeBlueprints = [
    {
      n: 1,
      firstNameEn: prefix === 'MK' ? 'Fahad' : 'Aisha',
      lastNameEn: prefix === 'MK' ? 'Alqahtani' : 'Hassan',
      jobTitleEn: prefix === 'MK' ? 'HR Manager' : 'Sales Executive',
      status: 'ACTIVE' as const,
      salary: prefix === 'MK' ? 12000 : 8000,
      workforceType: (prefix === 'MK' ? 'SAUDI' : 'EXPAT') as 'SAUDI' | 'EXPAT',
      nationality: prefix === 'MK' ? 'Saudi' : 'Egyptian',
    },
    {
      n: 2,
      firstNameEn: 'Noura',
      lastNameEn: 'Alharbi',
      jobTitleEn: 'Finance Analyst',
      status: 'ACTIVE' as const,
      salary: 9500,
      workforceType: 'SAUDI' as const,
      nationality: 'Saudi',
    },
    {
      n: 3,
      firstNameEn: 'Khalid',
      lastNameEn: 'Almutairi',
      jobTitleEn: 'Operations Lead',
      status: 'PROBATION' as const,
      salary: 11000,
      workforceType: 'SAUDI' as const,
      nationality: 'Saudi',
    },
    {
      n: 4,
      firstNameEn: 'Layla',
      lastNameEn: 'Alotaibi',
      jobTitleEn: 'IT Support Specialist',
      status: 'ACTIVE' as const,
      salary: 7500,
      workforceType: 'EXPAT' as const,
      nationality: 'Filipino',
    },
    {
      n: 5,
      firstNameEn: 'Yousef',
      lastNameEn: 'Alshamrani',
      jobTitleEn: 'Sales Coordinator',
      status: 'ON_LEAVE' as const,
      salary: 7000,
      workforceType: 'EXPAT' as const,
      nationality: 'Jordanian',
    },
    {
      n: 6,
      firstNameEn: 'Hana',
      lastNameEn: 'Alzahrani',
      jobTitleEn: 'HR Officer',
      status: 'ACTIVE' as const,
      salary: 8500,
      workforceType: 'SAUDI' as const,
      nationality: 'Saudi',
    },
  ];

  const employees: { id: string; employeeNumber: string }[] = [];
  for (const bp of employeeBlueprints) {
    const employeeNumber = `${prefix}-${1000 + bp.n}`;
    const dept = departments[(bp.n - 1) % departments.length];
    const branch = branches[(bp.n - 1) % branches.length];
    const row = await prisma.employee.upsert({
      where: { companyId_employeeNumber: { companyId, employeeNumber } },
      update: {
        firstNameEn: bp.firstNameEn,
        lastNameEn: bp.lastNameEn,
        jobTitleEn: bp.jobTitleEn,
        status: bp.status,
        basicSalary: bp.salary,
        housingAllowance: Math.round(bp.salary * 0.25),
        transportAllowance: 800,
        departmentId: dept.id,
        branchId: branch.id,
        email: `${bp.firstNameEn.toLowerCase()}.${bp.lastNameEn.toLowerCase()}@${p}.example`,
        phone: `+9665${String(10000000 + bp.n).slice(0, 8)}`,
        city: branch.code === 'JED' ? 'Jeddah' : 'Riyadh',
        country: 'Saudi Arabia',
        nationality: bp.nationality,
        workforceType: bp.workforceType,
        hireDate: daysAgo(400 - bp.n * 30),
        ...(bp.workforceType === 'SAUDI'
          ? { nationalId: `${prefix}${100000000 + bp.n}` }
          : { iqamaNumber: `${prefix}${200000000 + bp.n}` }),
      },
      create: {
        companyId,
        employeeNumber,
        firstNameEn: bp.firstNameEn,
        lastNameEn: bp.lastNameEn,
        firstNameAr: bp.firstNameEn,
        lastNameAr: bp.lastNameEn,
        email: `${bp.firstNameEn.toLowerCase()}.${bp.lastNameEn.toLowerCase()}@${p}.example`,
        phone: `+9665${String(10000000 + bp.n).slice(0, 8)}`,
        photoUrl: `https://i.pravatar.cc/240?u=${p}-${employeeNumber}`,
        jobTitleEn: bp.jobTitleEn,
        status: bp.status,
        basicSalary: bp.salary,
        housingAllowance: Math.round(bp.salary * 0.25),
        transportAllowance: 800,
        departmentId: dept.id,
        branchId: branch.id,
        city: branch.code === 'JED' ? 'Jeddah' : 'Riyadh',
        country: 'Saudi Arabia',
        nationality: bp.nationality,
        workforceType: bp.workforceType,
        nationalId: bp.workforceType === 'SAUDI' ? `${prefix}${100000000 + bp.n}` : undefined,
        iqamaNumber: bp.workforceType === 'EXPAT' ? `${prefix}${200000000 + bp.n}` : undefined,
        hireDate: daysAgo(400 - bp.n * 30),
        contractType: 'Full-time',
      },
    });
    employees.push(row);
  }

  const primary =
    employees.find((e) => e.id === primaryEmployeeId) ?? employees[0];

  // ——— Roles (≥5) ———
  const roleDefs = [
    { code: 'ADMIN', nameEn: 'Administrator', nameAr: 'مسؤول' },
    { code: 'HR_MANAGER', nameEn: 'HR Manager', nameAr: 'مدير موارد بشرية' },
    { code: 'PAYROLL', nameEn: 'Payroll Officer', nameAr: 'مسؤول رواتب' },
    { code: 'MANAGER', nameEn: 'Line Manager', nameAr: 'مدير مباشر' },
    { code: 'EMPLOYEE', nameEn: 'Employee', nameAr: 'موظف' },
  ];
  const allPerms = await prisma.permission.findMany();
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { companyId_code: { companyId, code: r.code } },
      update: { nameEn: r.nameEn, nameAr: r.nameAr },
      create: { companyId, ...r },
    });
    const existingRp = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existingRp === 0) {
      const permSlice =
        r.code === 'ADMIN'
          ? allPerms
          : r.code === 'HR_MANAGER'
            ? allPerms.filter((x) =>
                ['employees', 'leave', 'attendance', 'recruitment', 'onboarding', 'documents', 'compliance'].includes(
                  x.module,
                ),
              )
            : r.code === 'PAYROLL'
              ? allPerms.filter((x) => ['payroll', 'finance', 'employees'].includes(x.module))
              : r.code === 'MANAGER'
                ? allPerms.filter((x) =>
                    ['dashboard', 'leave', 'attendance', 'performance', 'employees'].includes(x.module),
                  )
                : allPerms.filter((x) => x.code.includes('self_service') || x.code === 'dashboard.read');
      if (permSlice.length) {
        await prisma.rolePermission.createMany({
          data: permSlice.map((perm) => ({ roleId: role.id, permissionId: perm.id })),
          skipDuplicates: true,
        });
      }
    }
  }

  // ——— Leave types & balances ———
  const leaveTypeDefs = [
    { code: 'ANNUAL', nameEn: 'Annual Leave', nameAr: 'إجازة سنوية', annualQuota: 21 },
    { code: 'SICK', nameEn: 'Sick Leave', nameAr: 'إجازة مرضية', annualQuota: 30 },
    { code: 'UNPAID', nameEn: 'Unpaid Leave', nameAr: 'إجازة بدون راتب', annualQuota: 15 },
    { code: 'HAJJ', nameEn: 'Hajj Leave', nameAr: 'إجازة حج', annualQuota: 15 },
    { code: 'MATERNITY', nameEn: 'Maternity Leave', nameAr: 'إجازة أمومة', annualQuota: 70 },
  ];
  const leaveTypes: { id: string; code: string }[] = [];
  for (const lt of leaveTypeDefs) {
    const row = await prisma.leaveType.upsert({
      where: { companyId_code: { companyId, code: lt.code } },
      update: { nameEn: lt.nameEn, nameAr: lt.nameAr, annualQuota: lt.annualQuota },
      create: { companyId, ...lt, paid: lt.code !== 'UNPAID' },
    });
    leaveTypes.push(row);
  }

  const year = new Date().getFullYear();
  for (const emp of employees.slice(0, TARGET)) {
    for (const lt of leaveTypes) {
      await prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: emp.id,
            leaveTypeId: lt.id,
            year,
          },
        },
        update: {},
        create: {
          companyId,
          employeeId: emp.id,
          leaveTypeId: lt.id,
          year,
          entitled: leaveTypeDefs.find((x) => x.code === lt.code)?.annualQuota ?? 10,
          used: lt.code === 'ANNUAL' ? 3 : 0,
          pending: lt.code === 'ANNUAL' ? 1 : 0,
        },
      });
    }
  }

  const leaveCount = await prisma.leaveRequest.count({ where: { companyId } });
  if (leaveCount < TARGET) {
    const statuses = ['PENDING', 'APPROVED', 'APPROVED', 'REJECTED', 'PENDING'] as const;
    const need = TARGET - leaveCount;
    for (let i = 0; i < need; i++) {
      const emp = employees[i % employees.length];
      const lt = leaveTypes[i % leaveTypes.length];
      await prisma.leaveRequest.create({
        data: {
          companyId,
          employeeId: emp.id,
          leaveTypeId: lt.id,
          startDate: daysAgo(20 - i * 3),
          endDate: daysAgo(18 - i * 3),
          days: 2,
          reason: `Demo leave request #${i + 1} — family / personal`,
          status: statuses[i % statuses.length],
          reviewerNote: statuses[i % statuses.length] === 'REJECTED' ? 'Insufficient balance' : null,
        },
      });
    }
  }

  // ——— Attendance (≥5 days) + overtime ———
  const attCount = await prisma.attendanceRecord.count({ where: { companyId } });
  if (attCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      const emp = employees[i % employees.length];
      const workDate = dateOnly(daysAgo(i + 1));
      await prisma.attendanceRecord.upsert({
        where: { employeeId_workDate: { employeeId: emp.id, workDate } },
        update: {},
        create: {
          companyId,
          employeeId: emp.id,
          workDate,
          checkInAt: new Date(workDate.getTime() + 8 * 3600000 + (i % 3) * 600000),
          checkOutAt: new Date(workDate.getTime() + 17 * 3600000),
          status: i === 2 ? 'LATE' : i === 4 ? 'ABSENT' : 'PRESENT',
          lateMinutes: i === 2 ? 25 : 0,
          notes: i === 4 ? 'Medical appointment' : null,
        },
      });
    }
  }

  const otCount = await prisma.overtimeRequest.count({ where: { companyId } });
  if (otCount < TARGET) {
    const need = TARGET - otCount;
    for (let i = 0; i < need; i++) {
      await prisma.overtimeRequest.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          workDate: dateOnly(daysAgo(i + 2)),
          hours: 2 + (i % 3),
          reason: `Month-end close / campaign support OT #${i + 1}`,
          status: i % 2 === 0 ? 'PENDING' : 'APPROVED',
        },
      });
    }
  }

  // ——— Payroll periods + runs + payslips ———
  const periods: { id: string; year: number; month: number; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < TARGET; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const label = `${y}-${String(m).padStart(2, '0')}`;
    const period = await prisma.payrollPeriod.upsert({
      where: { companyId_year_month: { companyId, year: y, month: m } },
      update: { label },
      create: {
        companyId,
        year: y,
        month: m,
        label,
        status: i === 0 ? 'OPEN' : 'CLOSED',
      },
    });
    periods.push(period);
  }

  const runCount = await prisma.payrollRun.count({ where: { companyId } });
  if (runCount < TARGET) {
    const statuses = ['LOCKED', 'APPROVED', 'CALCULATED', 'DRAFT', 'IN_REVIEW'] as const;
    for (let i = 0; i < TARGET; i++) {
      const period = periods[i];
      const existing = await prisma.payrollRun.findFirst({
        where: { companyId, periodId: period.id },
      });
      if (existing) continue;
      const basic = 9000 + i * 500;
      const housing = 2000;
      const transport = 800;
      const gosiEmp = Math.round(basic * 0.0975 * 100) / 100;
      const gosiEr = Math.round(basic * 0.1175 * 100) / 100;
      const net = basic + housing + transport - gosiEmp;
      const run = await prisma.payrollRun.create({
        data: {
          companyId,
          periodId: period.id,
          status: statuses[i % statuses.length],
          notes: `Demo payroll run for ${period.label}`,
          lockedAt: statuses[i % statuses.length] === 'LOCKED' ? daysAgo(5) : null,
        },
      });
      const emp = employees[i % employees.length];
      await prisma.payrollRunItem.create({
        data: {
          runId: run.id,
          employeeId: emp.id,
          basicSalary: basic,
          housingAllowance: housing,
          transportAllowance: transport,
          overtimePay: i * 100,
          deductions: 0,
          gosiEmployee: gosiEmp,
          gosiEmployer: gosiEr,
          netPay: net,
          snapshot: { employeeNumber: emp.employeeNumber, period: period.label },
        },
      });
      await prisma.payslip.create({
        data: {
          companyId,
          runId: run.id,
          employeeId: emp.id,
          payload: {
            period: period.label,
            basic,
            housing,
            transport,
            gosiEmployee: gosiEmp,
            net,
          },
        },
      });
    }
  }

  // ——— Compliance ———
  const compDocCount = await prisma.complianceDocument.count({ where: { companyId } });
  if (compDocCount < TARGET) {
    const types = ['Iqama', 'Passport', 'Contract', 'GOSI', 'Insurance'];
    for (let i = 0; i < TARGET; i++) {
      await prisma.complianceDocument.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          docType: types[i],
          documentNo: `${prefix}-${types[i].toUpperCase()}-${1000 + i}`,
          issuedAt: daysAgo(365 - i * 40),
          expiresAt: daysFromNow(30 + i * 60),
          status: i === 0 ? 'EXPIRING' : 'VALID',
          notes: `Demo ${types[i]} document`,
        },
      });
    }
  }

  const compTaskCount = await prisma.complianceTask.count({ where: { companyId } });
  if (compTaskCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      await prisma.complianceTask.create({
        data: {
          companyId,
          title: [
            'Renew Iqama before expiry',
            'Upload signed employment contract',
            'Verify GOSI registration',
            'Insurance card reissue',
            'Passport copy refresh',
          ][i],
          dueDate: daysFromNow(7 + i * 10),
          status: i === 4 ? 'CLOSED' : 'OPEN',
          assignee: 'HR Compliance',
        },
      });
    }
  }

  // ——— Documents ———
  const templateBody = (code: string, nameEn: string) => {
    const sharedFooter = `<p>CR: {{company.cr_number}} · Date: {{document.issue_date}}</p>`;
    switch (code) {
      case 'SALARY_CERT':
        return `<h1>Salary Certificate / شهادة راتب</h1>
<p>This is to certify that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. {{employee.employee_number}} works at {{company.name_en}} / {{company.name_ar}} as {{employee.job_title_en}}.</p>
<p>Basic: {{salary.basic}} SAR · Housing: {{salary.housing}} SAR · Transport: {{salary.transport}} SAR</p>
${sharedFooter}`;
      case 'EMP_CERT':
        return `<h1>${nameEn}</h1>
<p>This confirms that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. {{employee.employee_number}} is employed with {{company.name_en}} / {{company.name_ar}} as {{employee.job_title_en}} in {{employee.department}}.</p>
${sharedFooter}`;
      case 'WARNING':
        return `<h1>${nameEn}</h1>
<p>Dear <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}), employee no. {{employee.employee_number}},</p>
<p>This formal warning is issued by {{company.name_en}} regarding your role as {{employee.job_title_en}}.</p>
${sharedFooter}`;
      case 'OFFER':
        return `<h1>${nameEn}</h1>
<p>Dear <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}),</p>
<p>{{company.name_en}} is pleased to offer you the position of {{employee.job_title_en}} in {{employee.department}}.</p>
<p>Basic: {{salary.basic}} SAR · Housing: {{salary.housing}} SAR · Transport: {{salary.transport}} SAR</p>
${sharedFooter}`;
      case 'EXP_LETTER':
        return `<h1>${nameEn}</h1>
<p>This is to certify that <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) employee no. {{employee.employee_number}} worked with {{company.name_en}} as {{employee.job_title_en}}.</p>
${sharedFooter}`;
      default:
        return `<h1>${nameEn}</h1>
<p>Employee: <strong>{{employee.full_name_en}}</strong> ({{employee.full_name_ar}}) · {{employee.employee_number}}</p>
<p>Issued by {{company.name_en}}.</p>
${sharedFooter}`;
    }
  };

  const templateDefs = [
    { code: 'SALARY_CERT', nameEn: 'Salary Certificate', category: 'CERTIFICATE' },
    { code: 'EMP_CERT', nameEn: 'Employment Certificate', category: 'CERTIFICATE' },
    { code: 'WARNING', nameEn: 'Warning Letter', category: 'DISCIPLINARY' },
    { code: 'OFFER', nameEn: 'Offer Letter', category: 'RECRUITMENT' },
    { code: 'EXP_LETTER', nameEn: 'Experience Letter', category: 'EXIT' },
  ];
  const templates: { id: string; code: string }[] = [];
  for (const t of templateDefs) {
    const existing = await prisma.documentTemplate.findFirst({
      where: { companyId, code: t.code },
    });
    if (existing) {
      templates.push(existing);
      continue;
    }
    const row = await prisma.documentTemplate.create({
      data: {
        companyId,
        code: t.code,
        nameEn: t.nameEn,
        nameAr: t.nameEn,
        category: t.category,
        bodyHtml: templateBody(t.code, t.nameEn),
        status: 'APPROVED',
      },
    });
    templates.push(row);
  }

  const signatoryDefs = [
    { nameEn: 'Fahad Alqahtani', designationEn: 'HR Manager' },
    { nameEn: 'Sara Alfaleh', designationEn: 'CHRO' },
    { nameEn: 'Majed Alotaibi', designationEn: 'Finance Director' },
    { nameEn: 'Reem Alghamdi', designationEn: 'Legal Counsel' },
    { nameEn: 'Omar Alnasser', designationEn: 'General Manager' },
  ];
  const signatories: { id: string }[] = [];
  for (const s of signatoryDefs) {
    const existing = await prisma.authorizedSignatory.findFirst({
      where: { companyId, nameEn: s.nameEn },
    });
    if (existing) {
      signatories.push(existing);
      continue;
    }
    signatories.push(
      await prisma.authorizedSignatory.create({
        data: {
          companyId,
          nameEn: s.nameEn,
          nameAr: s.nameEn,
          designationEn: s.designationEn,
          designationAr: s.designationEn,
          categories: ['CERTIFICATE', 'OFFER', 'EXIT'],
          isActive: true,
        },
      }),
    );
  }

  const genDocCount = await prisma.generatedDocument.count({ where: { companyId } });
  if (genDocCount < TARGET) {
    const statuses = ['ISSUED', 'DRAFT', 'IN_REVIEW', 'APPROVED', 'SIGNED'] as const;
    for (let i = 0; i < TARGET; i++) {
      const tpl = templates[i % templates.length];
      await prisma.generatedDocument.create({
        data: {
          companyId,
          templateId: tpl.id,
          employeeId: employees[i % employees.length].id,
          signatoryId: signatories[i % signatories.length].id,
          title: `${tpl.code} — ${employees[i % employees.length].employeeNumber}`,
          status: statuses[i],
          bodyHtml: `<p>Demo generated document ${i + 1}</p>`,
          issuedAt: statuses[i] === 'ISSUED' ? daysAgo(i) : null,
          verificationRef: `${prefix}-DOC-${2000 + i}`,
        },
      });
    }
  }

  // ——— Knowledge ———
  const knowCount = await prisma.knowledgeDocument.count({ where: { companyId } });
  if (knowCount < TARGET) {
    const docs = [
      { folder: 'Policies', title: 'Code of Conduct' },
      { folder: 'Policies', title: 'Leave Policy Handbook' },
      { folder: 'Guides', title: 'Onboarding Playbook' },
      { folder: 'Guides', title: 'Expense Claim Guide' },
      { folder: 'Compliance', title: 'Saudi Labor Law Summary' },
    ];
    for (const d of docs) {
      await prisma.knowledgeDocument.create({
        data: {
          companyId,
          folder: d.folder,
          title: d.title,
          language: 'EN',
          contentText: `${d.title} — demo knowledge article for ${prefix}. Covers process steps, owners, and escalation paths.`,
          confidentiality: 'INTERNAL',
          effectiveFrom: daysAgo(90),
        },
      });
    }
  }

  // ——— Workflows ———
  const wfDefs = [
    { code: 'LEAVE_APPROVAL', nameEn: 'Leave Approval' },
    { code: 'EXPENSE_APPROVAL', nameEn: 'Expense Approval' },
    { code: 'OFFER_APPROVAL', nameEn: 'Offer Approval' },
    { code: 'DOC_ISSUE', nameEn: 'Document Issue' },
    { code: 'OVERTIME_APPROVAL', nameEn: 'Overtime Approval' },
  ];
  const workflows: { id: string; code: string }[] = [];
  for (const w of wfDefs) {
    const row = await prisma.workflowDefinition.upsert({
      where: { companyId_code_version: { companyId, code: w.code, version: 1 } },
      update: { nameEn: w.nameEn, isActive: true },
      create: {
        companyId,
        code: w.code,
        nameEn: w.nameEn,
        nameAr: w.nameEn,
        steps: [{ name: 'Manager', role: 'MANAGER' }, { name: 'HR', role: 'HR_MANAGER' }],
      },
    });
    workflows.push(row);
  }

  const pendingInbox = await prisma.workflowInstance.count({
    where: { companyId, status: 'PENDING' },
  });
  if (pendingInbox < TARGET) {
    const need = TARGET - pendingInbox;
    for (let i = 0; i < need; i++) {
      await prisma.workflowInstance.create({
        data: {
          companyId,
          definitionId: workflows[i % workflows.length].id,
          entityType: ['LeaveRequest', 'ExpenseClaim', 'JobOpening', 'GeneratedDocument', 'OvertimeRequest'][
            i % 5
          ],
          entityId: `demo-entity-${prefix}-${Date.now()}-${i + 1}`,
          status: 'PENDING',
          payload: { note: `Demo inbox item #${i + 1}` },
        },
      });
    }
  }

  // ——— Recruitment campaigns & candidates ———
  const campaignTitles = [
    { code: `${prefix}-SALES-2026-Q2`, title: 'Senior Sales Manager', dept: 'Sales' },
    { code: `${prefix}-HRBP-2026`, title: 'HR Business Partner', dept: 'HR' },
    { code: `${prefix}-FIN-ANALYST`, title: 'Senior Finance Analyst', dept: 'Finance' },
    { code: `${prefix}-IT-SUPPORT`, title: 'IT Support Engineer', dept: 'IT' },
    { code: `${prefix}-OPS-LEAD`, title: 'Operations Team Lead', dept: 'Operations' },
  ];
  const jobs: { id: string }[] = [];
  for (const c of campaignTitles) {
    let job = await prisma.jobOpening.findFirst({
      where: { companyId, campaignCode: c.code },
    });
    if (!job) {
      job = await prisma.jobOpening.create({
        data: {
          companyId,
          campaignCode: c.code,
          campaignName: `${c.title} campaign`,
          titleEn: c.title,
          titleAr: c.title,
          department: c.dept,
          location: 'Riyadh',
          employmentType: 'FULL_TIME',
          openingsCount: 1 + (jobs.length % 2),
          description: `Hiring ${c.title} for ${prefix} — demo campaign with full package.`,
          requirements: 'bilingual arabic english relevant experience',
          responsibilities: 'Own KPIs, collaborate cross-functionally, report weekly.',
          benefits: 'Medical, GOSI, bonus',
          offerSalaryMin: 8000,
          offerSalaryMax: 16000,
          offerHousing: 2500,
          offerTransport: 1000,
          offerNotes: 'Iqama sponsorship available',
          hiringManager: 'HR Talent',
          status: jobs.length === 4 ? 'CLOSED' : 'OPEN',
          publishAt: daysAgo(10),
          closeAt: daysFromNow(40),
          campaignLinks: {
            create: [
              {
                label: 'Careers',
                channel: 'CAREERS',
                url: `https://careers.example.com/${p}/${c.code.toLowerCase()}`,
                isPrimary: true,
                utmSource: 'careers',
                utmCampaign: c.code.toLowerCase(),
              },
              {
                label: 'LinkedIn',
                channel: 'SOCIAL',
                url: `https://linkedin.com/jobs/view/${c.code.toLowerCase()}`,
                utmSource: 'linkedin',
                utmCampaign: c.code.toLowerCase(),
              },
            ],
          },
          attachments: {
            create: [
              {
                title: `${c.title} JD`,
                category: 'JD',
                fileUrl: `https://docs.example.com/${p}/${c.code}-jd.pdf`,
              },
              {
                title: 'Offer template',
                category: 'OFFER_TEMPLATE',
                fileUrl: `https://docs.example.com/${p}/${c.code}-offer.docx`,
              },
            ],
          },
        },
      });
    }
    jobs.push(job);
  }

  const candidateNames = [
    { name: 'Omar Faris', email: `omar.faris@${p}.candidates.example` },
    { name: 'Sara Nasser', email: `sara.nasser@${p}.candidates.example` },
    { name: 'Hassan Bilal', email: `hassan.bilal@${p}.candidates.example` },
    { name: 'Maha Saleh', email: `maha.saleh@${p}.candidates.example` },
    { name: 'Rami Qureshi', email: `rami.qureshi@${p}.candidates.example` },
  ];
  for (let i = 0; i < candidateNames.length; i++) {
    const c = candidateNames[i];
    let cand = await prisma.candidate.findFirst({
      where: { companyId, email: c.email },
    });
    if (!cand) {
      cand = await prisma.candidate.create({
        data: {
          companyId,
          fullNameEn: c.name,
          email: c.email,
          phone: `+96655${10000 + i}`,
          resumeText: `${c.name} — experienced professional, bilingual, CRM and stakeholder management.`,
          skills: ['CRM', 'Communication', 'Arabic', 'English'],
        },
      });
    }
    const job = jobs[i % jobs.length];
    await prisma.application.upsert({
      where: { jobId_candidateId: { jobId: job.id, candidateId: cand.id } },
      update: {},
      create: {
        jobId: job.id,
        candidateId: cand.id,
        status: ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'APPLIED'][i],
      },
    });
  }

  // ——— Onboarding / Offboarding ———
  const onbCount = await prisma.onboardingTask.count({ where: { companyId } });
  if (onbCount < TARGET) {
    const titles = [
      'Collect government documents',
      'Issue laptop & access badge',
      'Complete GOSI registration',
      'Assign buddy & orientation',
      'Bank account / IBAN verification',
    ];
    for (let i = 0; i < TARGET; i++) {
      await prisma.onboardingTask.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          title: titles[i],
          owner: 'HR',
          dueDate: daysFromNow(3 + i * 2),
          status: i === 4 ? 'DONE' : 'PENDING',
        },
      });
    }
  }

  const offCount = await prisma.offboardingCase.count({ where: { companyId } });
  if (offCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      await prisma.offboardingCase.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          reason: ['Resignation', 'Contract end', 'Relocation', 'Mutual agreement', 'Role change'][i],
          lastWorkingDay: daysFromNow(14 + i * 7),
          status: i === 3 ? 'CLOSED' : 'IN_PROGRESS',
          checklist: {
            assetsReturned: i > 2,
            exitInterview: i > 1,
            finalSettlement: false,
          },
        },
      });
    }
  }

  // ——— Assets ———
  const assetCount = await prisma.asset.count({ where: { companyId } });
  if (assetCount < TARGET) {
    const assets = [
      { tag: `${prefix}-LT-001`, name: 'MacBook Pro 14"', category: 'Laptop' },
      { tag: `${prefix}-LT-002`, name: 'Dell Latitude 5540', category: 'Laptop' },
      { tag: `${prefix}-PH-001`, name: 'iPhone 15', category: 'Phone' },
      { tag: `${prefix}-MN-001`, name: 'Dell UltraSharp 27"', category: 'Monitor' },
      { tag: `${prefix}-BD-001`, name: 'Access Badge', category: 'Badge' },
    ];
    for (let i = 0; i < assets.length; i++) {
      const a = assets[i];
      const asset = await prisma.asset.upsert({
        where: { companyId_assetTag: { companyId, assetTag: a.tag } },
        update: { name: a.name, category: a.category },
        create: {
          companyId,
          assetTag: a.tag,
          name: a.name,
          category: a.category,
          status: i < 3 ? 'ASSIGNED' : 'AVAILABLE',
        },
      });
      if (i < 3) {
        const existingAssign = await prisma.assetAssignment.findFirst({
          where: { assetId: asset.id, returnedAt: null },
        });
        if (!existingAssign) {
          await prisma.assetAssignment.create({
            data: {
              assetId: asset.id,
              employeeId: employees[i % employees.length].id,
            },
          });
        }
      }
    }
  }

  // ——— Training ———
  const courseDefs = [
    { code: 'HSE-101', titleEn: 'Workplace Safety', mandatory: true },
    { code: 'COMP-201', titleEn: 'Anti-Bribery Awareness', mandatory: true },
    { code: 'LEAD-301', titleEn: 'People Leadership', mandatory: false },
    { code: 'SALES-110', titleEn: 'Consultative Selling', mandatory: false },
    { code: 'DATA-120', titleEn: 'Data Privacy Essentials', mandatory: true },
  ];
  for (let i = 0; i < courseDefs.length; i++) {
    const c = courseDefs[i];
    const course = await prisma.trainingCourse.upsert({
      where: { companyId_code: { companyId, code: c.code } },
      update: { titleEn: c.titleEn, mandatory: c.mandatory },
      create: {
        companyId,
        code: c.code,
        titleEn: c.titleEn,
        titleAr: c.titleEn,
        mandatory: c.mandatory,
      },
    });
    const emp = employees[i % employees.length];
    await prisma.trainingRecord.upsert({
      where: { courseId_employeeId: { courseId: course.id, employeeId: emp.id } },
      update: {},
      create: {
        courseId: course.id,
        employeeId: emp.id,
        status: i % 2 === 0 ? 'COMPLETED' : 'ASSIGNED',
        completedAt: i % 2 === 0 ? daysAgo(i + 1) : null,
      },
    });
  }

  // ——— Performance ———
  const goalCount = await prisma.performanceGoal.count({ where: { companyId } });
  if (goalCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      await prisma.performanceGoal.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          title: [
            'Improve hiring SLA to <21 days',
            'Grow Q2 pipeline by 15%',
            'Close month-end within 3 days',
            'Reduce IT ticket backlog 30%',
            'Complete mandatory training 100%',
          ][i],
          cycle: '2026-H1',
          progress: [40, 65, 20, 80, 55][i],
          status: i === 3 ? 'COMPLETED' : 'ACTIVE',
        },
      });
    }
  }

  // ——— Finance ———
  const expCount = await prisma.expenseClaim.count({ where: { companyId } });
  if (expCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      await prisma.expenseClaim.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          title: [
            'Client dinner — Riyadh',
            'Flight Jeddah–Riyadh',
            'Office supplies',
            'Uber for site visit',
            'Conference registration',
          ][i],
          amount: new Prisma.Decimal([450, 890, 120, 85, 1500][i]),
          currency: 'SAR',
          status: ['PENDING', 'APPROVED', 'PENDING', 'REJECTED', 'APPROVED'][i] as any,
        },
      });
    }
  }

  // ——— Employee relations ———
  const erCount = await prisma.employeeCase.count({ where: { companyId } });
  if (erCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      await prisma.employeeCase.create({
        data: {
          companyId,
          employeeId: employees[i % employees.length].id,
          caseType: ['GRIEVANCE', 'DISCIPLINARY', 'INQUIRY', 'MEDIATION', 'WELFARE'][i],
          title: [
            'Shift schedule dispute',
            'Attendance policy warning',
            'Payroll deduction inquiry',
            'Team conflict mediation',
            'Wellbeing support request',
          ][i],
          severity: ['LOW', 'MEDIUM', 'LOW', 'HIGH', 'MEDIUM'][i],
          status: i === 1 ? 'CLOSED' : 'OPEN',
          notes: 'Demo ER case for UI volume.',
        },
      });
    }
  }

  // ——— WhatsApp ———
  const waCount = await prisma.whatsappConversation.count({ where: { companyId } });
  if (waCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      const convo = await prisma.whatsappConversation.create({
        data: {
          companyId,
          contactName: [
            'Omar Faris',
            'Sara Nasser',
            'Khalid Almutairi',
            'Layla Alotaibi',
            'Yousef Alshamrani',
          ][i],
          phone: `+96650${2000000 + i}`,
          status: i === 4 ? 'CLOSED' : 'OPEN',
          messages: {
            create: [
              {
                direction: 'OUT',
                body: `Hello — this is HR regarding your ${['interview', 'leave', 'document', 'onboarding', 'payslip'][i]}.`,
                status: 'SENT',
              },
              {
                direction: 'IN',
                body: 'Thank you, I will follow up today.',
                status: 'DELIVERED',
              },
            ],
          },
        },
      });
      void convo;
    }
  }

  // ——— AI conversations ———
  const aiCount = await prisma.aiConversation.count({
    where: { companyId, userId: adminUserId },
  });
  if (aiCount < TARGET) {
    for (let i = 0; i < TARGET; i++) {
      await prisma.aiConversation.create({
        data: {
          companyId,
          userId: adminUserId,
          title: [
            'Leave policy questions',
            'Payroll GOSI rates',
            'Recruitment screening tips',
            'Onboarding checklist help',
            'Expense policy summary',
          ][i],
          messages: {
            create: [
              {
                role: 'user',
                content: `Demo question ${i + 1}: how do I handle this HR scenario?`,
              },
              {
                role: 'assistant',
                content: `Demo answer ${i + 1}: follow the company policy, document evidence, and escalate to HR if needed.`,
              },
            ],
          },
        },
      });
    }
  }

  void primary;
}
