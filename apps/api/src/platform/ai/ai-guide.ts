/**
 * In-app navigation guide used by the AI assistant (`app_guide` tool and the
 * offline fallback). Every route here is a real page in the web app. Keep this
 * in sync when pages move.
 */

export type GuideLink = { label: string; href: string };

export type GuideTopic = {
  id: string;
  title: string;
  keywords: string[];
  /** Required permission codes (any) that make this flow usable. */
  permissions?: string[];
  summary: string;
  steps: string[];
  links: GuideLink[];
  /** Can the assistant do this itself on the user's behalf? */
  aiCanDo?: string;
};

export const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'release_document',
    title: 'Release a letter or certificate (experience letter, salary certificate, …)',
    keywords: [
      'experience letter',
      'experience',
      'letter',
      'certificate',
      'salary certificate',
      'employment certificate',
      'offer letter',
      'joining letter',
      'release',
      'issue document',
      'document studio',
      'خطاب',
      'خبرة',
      'شهادة',
    ],
    permissions: ['documents.write', 'documents.issue'],
    summary:
      'Letters are issued from Documents & Studio: pick an approved template, choose the employee, review, then Issue to produce the official PDF.',
    steps: [
      'Open Documents (left menu → Documents).',
      'Click “New document” or “Create from template →” on the template you need (Experience Letter, Employment Certificate, Salary Certificate, Offer Letter, Joining Letter).',
      'Choose the employee and signatory, then click “Open studio”.',
      'In the Studio, type/select the employee name to fill every name / job / salary field, and review the letter.',
      'Click Issue to lock it and generate the official PDF with a verification reference.',
      'Use Send (email) to deliver it to the employee, or download the PDF.',
    ],
    links: [
      { label: 'Documents & Studio', href: '/documents' },
      { label: 'Employees', href: '/employees' },
    ],
    aiCanDo:
      'I can release it for you: tell me the letter type and the employee, and I will prepare it (you confirm), issue the PDF, and optionally email it.',
  },
  {
    id: 'add_employee',
    title: 'Add a new employee',
    keywords: ['add employee', 'new employee', 'create employee', 'hire', 'onboard', 'موظف جديد', 'اضافة موظف'],
    permissions: ['employees.create'],
    summary: 'Use Employees → Add employee. Only the essentials are required; the rest can be filled later from the employee profile.',
    steps: [
      'Open Employees and click “Add employee”.',
      'Fill name, work email, job title/position, department and hire date.',
      'Optionally upload the resume, experience letter and passport / iqama / visa documents directly.',
      'Optionally assign a login role so the employee gets a welcome email with credentials.',
      'Save. The employee dossier opens with documents, attendance and leave.',
    ],
    links: [
      { label: 'Add employee', href: '/employees/new' },
      { label: 'Employees', href: '/employees' },
    ],
    aiCanDo: 'I can create the employee for you after you confirm the details.',
  },
  {
    id: 'edit_employee',
    title: 'Edit employee details / upload employee documents',
    keywords: ['edit employee', 'update employee', 'change employee', 'employee details', 'upload', 'resume', 'iqama', 'passport', 'visa', 'dossier'],
    permissions: ['employees.update'],
    summary: 'Open the employee from the Employees list; every section of the dossier is editable and documents can be uploaded directly.',
    steps: [
      'Open Employees and click the employee’s name to open the full dossier.',
      'Use Edit to change personal, employment, compensation or compliance data.',
      'Use the Documents section to upload the resume, experience letter, passport, iqama or visa.',
    ],
    links: [{ label: 'Employees', href: '/employees' }],
    aiCanDo: 'I can update fields on an employee for you after you confirm. I can never delete an employee or document.',
  },
  {
    id: 'leave',
    title: 'Leave requests and approvals',
    keywords: ['leave', 'vacation', 'annual leave', 'sick leave', 'approve leave', 'إجازة'],
    permissions: ['leave.read', 'leave.approve'],
    summary: 'Leave is managed on the Leave page. Approvers decide pending requests; employees submit their own from Self-service.',
    steps: [
      'Open Leave to see all requests, balances and the calendar.',
      'To request leave for an employee, use “New request” and pick the employee from the dropdown.',
      'Approvers open a pending request and Approve / Reject / Return it with a note.',
    ],
    links: [
      { label: 'Leave', href: '/leave' },
      { label: 'My leaves (self-service)', href: '/employee/leaves' },
    ],
    aiCanDo: 'I can list pending requests and approve/reject one for you after you confirm (never your own request).',
  },
  {
    id: 'attendance',
    title: 'Attendance (daily roster and monthly view)',
    keywords: ['attendance', 'absent', 'present', 'late', 'roster', 'check in', 'حضور', 'غياب'],
    permissions: ['attendance.read'],
    summary: 'Attendance shows a daily roster for everyone and a monthly view per employee.',
    steps: [
      'Open Attendance; the daily roster lists every employee for the selected date.',
      'Click an employee to see their monthly attendance.',
      'Absence notices are emailed to employees automatically.',
    ],
    links: [{ label: 'Attendance', href: '/attendance' }],
  },
  {
    id: 'payroll',
    title: 'Payroll runs and payslips',
    keywords: ['payroll', 'salary', 'payslip', 'wps', 'gosi', 'راتب', 'رواتب'],
    permissions: ['payroll.read'],
    summary: 'Payroll runs are created and approved under Payroll; employees see payslips under Self-service.',
    steps: [
      'Open Payroll to see runs, WPS/GOSI readiness and payroll analytics.',
      'Open a run to review lines, approve and finalize.',
    ],
    links: [
      { label: 'Payroll', href: '/payroll' },
      { label: 'Payroll runs', href: '/payroll/runs' },
    ],
  },
  {
    id: 'analytics',
    title: 'Analytics, dashboards and the Report Builder',
    keywords: ['analytics', 'report', 'dashboard', 'kpi', 'chart', 'report builder', 'insight', 'تحليلات', 'تقرير'],
    permissions: ['analytics.read', 'dashboard.read'],
    summary: 'Analytics has the executive dashboard, workforce, payroll, learning, engagement, recruitment and a Report Builder.',
    steps: [
      'Open Analytics and pick a tab (Executive, Workforce, Payroll, …).',
      'Use the Report Builder tab to choose a template, run it and export CSV.',
    ],
    links: [
      { label: 'Analytics', href: '/analytics' },
      { label: 'Dashboard', href: '/dashboard' },
    ],
    aiCanDo: 'I can summarise any analytics domain for you (executive, workforce, payroll, performance, learning, engagement, recruitment, forecasting).',
  },
  {
    id: 'compliance',
    title: 'Compliance (Iqama, passport, visa, insurance expiry)',
    keywords: ['compliance', 'expir', 'iqama', 'visa', 'renew', 'qiwa', 'gosi', 'امتثال', 'اقامة'],
    permissions: ['compliance.read'],
    summary: 'Compliance tracks expiring documents so nothing lapses.',
    steps: [
      'Open Compliance to see documents expiring soon.',
      'Open the employee to upload or renew the document.',
    ],
    links: [{ label: 'Compliance', href: '/compliance' }],
    aiCanDo: 'I can list everything expiring in the next N days.',
  },
  {
    id: 'recruitment',
    title: 'Recruitment (jobs, candidates, interviews, offers)',
    keywords: ['recruit', 'job', 'candidate', 'interview', 'offer', 'vacancy', 'توظيف'],
    permissions: ['recruitment.read'],
    summary: 'Recruitment covers campaigns, candidates, interviews, offers and probation.',
    steps: ['Open Recruitment and pick Campaigns, Candidates, Interviews or Offers.'],
    links: [
      { label: 'Recruitment', href: '/recruitment' },
      { label: 'Offers', href: '/recruitment/offers' },
    ],
  },
  {
    id: 'onboarding_offboarding',
    title: 'Onboarding and offboarding',
    keywords: ['onboarding', 'offboarding', 'resign', 'terminate', 'exit', 'clearance', 'تهيئة'],
    summary: 'Onboarding tracks new-joiner tasks; Offboarding handles resignations, exit and clearance.',
    steps: ['Open Onboarding for new-joiner checklists.', 'Open Offboarding to start an exit and track clearance.'],
    links: [
      { label: 'Onboarding', href: '/onboarding' },
      { label: 'Offboarding', href: '/offboarding' },
    ],
  },
  {
    id: 'performance_learning',
    title: 'Performance and learning',
    keywords: ['performance', 'appraisal', 'review', 'goal', 'learning', 'training', 'course', 'أداء', 'تدريب'],
    summary: 'Performance holds reviews and goals; Learning holds courses and training.',
    steps: ['Open Performance for appraisal cycles and goals.', 'Open Learning for courses and enrolments.'],
    links: [
      { label: 'Performance', href: '/performance' },
      { label: 'Learning', href: '/learning' },
    ],
  },
  {
    id: 'policies_knowledge',
    title: 'Policies and knowledge base',
    keywords: ['policy', 'policies', 'handbook', 'procedure', 'knowledge', 'سياسة'],
    summary: 'Company policies live in the Knowledge base.',
    steps: ['Open Knowledge and search or browse by folder.'],
    links: [
      { label: 'Knowledge', href: '/knowledge' },
      { label: 'Policies', href: '/policies' },
    ],
    aiCanDo: 'I can search policies and quote them.',
  },
  {
    id: 'settings_roles',
    title: 'Settings, roles and permissions',
    keywords: ['settings', 'role', 'permission', 'user access', 'company settings', 'إعدادات'],
    permissions: ['settings.read'],
    summary: 'Roles, permissions, company and email settings are under Settings.',
    steps: ['Open Settings and choose the section (Roles, Company, Notifications, …).'],
    links: [{ label: 'Settings', href: '/settings' }],
  },
  {
    id: 'tickets',
    title: 'Support tickets and requests',
    keywords: ['ticket', 'support', 'request', 'helpdesk'],
    summary: 'Employees raise tickets/requests; HR works them from Tickets and Requests.',
    steps: ['Open Tickets to see open items, or Requests for employee service requests.'],
    links: [
      { label: 'Tickets', href: '/tickets' },
      { label: 'Requests', href: '/requests' },
    ],
  },
];

export function findGuideTopics(query: string, limit = 3): GuideTopic[] {
  const q = query.toLowerCase();
  const scored = GUIDE_TOPICS.map((t) => {
    let score = 0;
    if (q.includes(t.id.replace(/_/g, ' '))) score += 3;
    for (const k of t.keywords) if (q.includes(k.toLowerCase())) score += k.length > 6 ? 3 : 2;
    return { t, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.t);
}

export function renderGuide(topic: GuideTopic): string {
  const steps = topic.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  return `**${topic.title}**\n${topic.summary}\n\n${steps}${topic.aiCanDo ? `\n\n💡 ${topic.aiCanDo}` : ''}`;
}

export function guideCatalogForPrompt(): string {
  return GUIDE_TOPICS.map((t) => `- ${t.id}: ${t.title} → ${t.links.map((l) => l.href).join(', ')}`).join('\n');
}
