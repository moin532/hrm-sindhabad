import {
  Building2,
  Users,
  UserPlus,
  Wallet,
  ShieldCheck,
  FileText,
  Library,
  GraduationCap,
  Landmark,
  Bot,
  LineChart,
  Ticket,
  Settings,
  Briefcase,
  FileStack,
  Hourglass,
  ListTodo,
  Gift,
  Home,
  Bell,
  HeartHandshake,
  type LucideIcon,
} from "lucide-react";
import { brandPageFallback } from "./branding";

export type NavBadge =
  | { kind: "count"; source?: "pending-ops" }
  | { kind: "new"; labelEn?: string; labelAr?: string };

export type NavChild = {
  labelEn: string;
  labelAr: string;
  href: string;
  badge?: NavBadge;
  children?: NavChild[];
};

export type NavAudience = "employee" | "hr" | "admin" | "all";

export type NavItem = {
  labelEn: string;
  labelAr: string;
  href: string;
  icon: LucideIcon;
  badge?: NavBadge;
  /** Any of these permissions unlocks the nav item */
  anyOf?: string[];
  /** Who should see this item (in addition to permissions) */
  audience?: NavAudience[];
  children?: NavChild[];
};

export type NavGroup = {
  titleEn: string;
  titleAr: string;
  /** Who should see this section heading */
  audience?: NavAudience[];
  items: NavItem[];
};

/**
 * Malachite-style sidebar:
 * clear section headings + nested modules.
 * Employee = self-service only. HR = people ops. Admin = system.
 */
export const navGroups: NavGroup[] = [
  {
    titleEn: "Overview",
    titleAr: "نظرة عامة",
    audience: ["all"],
    items: [
      {
        labelEn: "Home",
        labelAr: "الرئيسية",
        href: "/dashboard",
        icon: Home,
        anyOf: ["dashboard.read", "self_service.read"],
        audience: ["all"],
      },
      {
        labelEn: "Analytics",
        labelAr: "لوحات التحليل",
        href: "/analytics",
        icon: LineChart,
        anyOf: [
          "analytics.read",
          "analytics.write",
          "reports.read",
          "dashboard.read",
        ],
        audience: ["hr", "admin"],
        children: [
          {
            labelEn: "Executive",
            labelAr: "تنفيذي",
            href: "/analytics/executive",
          },
          {
            labelEn: "Workforce",
            labelAr: "القوى العاملة",
            href: "/analytics/workforce",
          },
          {
            labelEn: "Payroll",
            labelAr: "الرواتب",
            href: "/analytics/payroll",
          },
          {
            labelEn: "Performance",
            labelAr: "الأداء",
            href: "/analytics/performance",
          },
          {
            labelEn: "Learning",
            labelAr: "التعلم",
            href: "/analytics/learning",
          },
          {
            labelEn: "Engagement",
            labelAr: "المشاركة",
            href: "/analytics/engagement",
          },
          {
            labelEn: "Forecasting",
            labelAr: "التنبؤ",
            href: "/analytics/forecasting",
          },
          {
            labelEn: "AI insights",
            labelAr: "رؤى الذكاء",
            href: "/analytics/ai-insights",
          },
          {
            labelEn: "Report builder",
            labelAr: "منشئ التقارير",
            href: "/analytics/report-builder",
          },
        ],
      },
      {
        labelEn: "Reports",
        labelAr: "التقارير",
        href: "/reports",
        icon: FileText,
        anyOf: ["reports.read"],
        audience: ["hr", "admin"],
      },
      {
        labelEn: "Tickets",
        labelAr: "تذاكر الدعم",
        href: "/tickets",
        icon: Ticket,
        anyOf: ["tickets.read", "tickets.write"],
        audience: ["hr", "admin"],
      },
      {
        labelEn: "AI Assistant",
        labelAr: "المساعد الذكي",
        href: "/ai",
        icon: Bot,
        anyOf: ["ai.use"],
        audience: ["hr", "admin"],
      },
      {
        labelEn: "Organizational Structure",
        labelAr: "الهيكل التنظيمي",
        href: "/organization",
        icon: Building2,
        anyOf: ["companies.read", "settings.read", "employees.read"],
        audience: ["hr", "admin"],
      },
    ],
  },
  {
    titleEn: "Employee",
    titleAr: "الموظف",
    audience: ["employee", "hr", "admin"],
    items: [
      {
        labelEn: "Employee",
        labelAr: "الموظف",
        href: "/employee",
        icon: Briefcase,
        anyOf: ["self_service.read", "dashboard.read"],
        audience: ["employee", "hr", "admin"],
        children: [
          { labelEn: "Attendance", labelAr: "الحضور", href: "/employee/attendance" },
          { labelEn: "Requests", labelAr: "الطلبات", href: "/employee/requests" },
          { labelEn: "Leaves", labelAr: "الإجازات", href: "/employee/leaves" },
          {
            labelEn: "Leave Balances",
            labelAr: "أرصدة الإجازات",
            href: "/employee/leave-balances",
          },
          {
            labelEn: "My Onboarding",
            labelAr: "تهيئتي",
            href: "/employee/onboarding",
          },
          {
            labelEn: "Notices / Warnings",
            labelAr: "الإشعارات والإنذارات",
            href: "/employee/notices",
          },
          {
            labelEn: "Decisions",
            labelAr: "القرارات الإدارية",
            href: "/employee/decisions",
          },
          {
            labelEn: "Violation of Company Rules",
            labelAr: "مخالفات أنظمة الشركة",
            href: "/employee/violations",
          },
          {
            labelEn: "Evaluation Forms",
            labelAr: "نماذج التقييم",
            href: "/employee/evaluations",
          },
          { labelEn: "Memos", labelAr: "المذكرات", href: "/employee/memos" },
          {
            labelEn: "Loans / Receivables",
            labelAr: "السلف والمستحقات",
            href: "/employee/loans",
          },
          {
            labelEn: "Survey Responses",
            labelAr: "ردود الاستبيانات",
            href: "/employee/surveys",
          },
          {
            labelEn: "My Assessment Results",
            labelAr: "نتائج تقييمي",
            href: "/employee/assessments",
          },
          {
            labelEn: "Working Activity",
            labelAr: "سجل النشاط الوظيفي",
            href: "/employee/activity",
          },
          { labelEn: "Letters", labelAr: "الخطابات", href: "/employee/letters" },
          { labelEn: "Custodies", labelAr: "العهد", href: "/employee/custodies" },
          { labelEn: "Payslips", labelAr: "قسائم الرواتب", href: "/employee/payslips" },
        ],
      },
      {
        labelEn: "New Request",
        labelAr: "طلب جديد",
        href: "/requests",
        icon: FileStack,
        anyOf: [
          "self_service.read",
          "services.request.create",
          "services.request.read_all",
        ],
        audience: ["employee", "hr", "admin"],
      },
      {
        labelEn: "Learning & Development",
        labelAr: "التعلم والتطوير",
        href: "/learning",
        icon: GraduationCap,
        anyOf: ["training.read", "training.write", "self_service.read"],
        audience: ["employee", "hr", "admin"],
        children: [
          {
            labelEn: "LMS Console",
            labelAr: "نظام التعلم",
            href: "/learning",
          },
          {
            labelEn: "Learning Programs",
            labelAr: "برامج التعلم",
            href: "/training",
          },
        ],
      },
      {
        labelEn: "Engagement & Recognition",
        labelAr: "المشاركة والتقدير",
        href: "/engagement",
        icon: HeartHandshake,
        anyOf: [
          "engagement.read",
          "engagement.write",
          "communications.read",
          "self_service.read",
        ],
        audience: ["employee", "hr", "admin"],
        children: [
          {
            labelEn: "Engagement console",
            labelAr: "لوحة المشاركة",
            href: "/engagement",
          },
          {
            labelEn: "My surveys",
            labelAr: "استبياناتي",
            href: "/employee/surveys",
          },
          {
            labelEn: "Rewards",
            labelAr: "المكافآت",
            href: "/engagement/rewards",
          },
        ],
      },
      {
        labelEn: "Offers & Benefits",
        labelAr: "العروض والمزايا",
        href: "/offers-benefits",
        icon: Gift,
        badge: { kind: "new", labelEn: "New", labelAr: "جديد" },
        anyOf: ["self_service.read", "communications.read"],
        audience: ["employee", "hr", "admin"],
      },
      {
        labelEn: "Policies",
        labelAr: "السياسات",
        href: "/knowledge",
        icon: Library,
        anyOf: ["knowledge.read", "self_service.read"],
        audience: ["employee", "hr", "admin"],
      },
    ],
  },
  {
    titleEn: "Human Resources",
    titleAr: "الموارد البشرية",
    audience: ["hr", "admin"],
    items: [
      {
        labelEn: "Workforce",
        labelAr: "القوى العاملة",
        href: "/employees",
        icon: Users,
        anyOf: ["employees.read", "attendance.write", "leave.approve"],
        audience: ["hr", "admin"],
        children: [
          { labelEn: "Employees", labelAr: "الموظفون", href: "/employees" },
          { labelEn: "Attendance", labelAr: "الحضور", href: "/attendance" },
          {
            labelEn: "Workforce overview",
            labelAr: "نظرة على القوى العاملة",
            href: "/workforce",
          },
          { labelEn: "Leaves", labelAr: "الإجازات", href: "/leave" },
          {
            labelEn: "Benefits",
            labelAr: "المزايا",
            href: "/offers-benefits",
          },
          {
            labelEn: "Violations",
            labelAr: "المخالفات",
            href: "/employee-relations",
          },
        ],
      },
      {
        labelEn: "Operations",
        labelAr: "العمليات",
        href: "/pending-operations",
        icon: Hourglass,
        badge: { kind: "count", source: "pending-ops" },
        anyOf: [
          "services.request.approve",
          "services.request.read_all",
          "workflows.act",
          "decisions.read",
          "decisions.write",
          "employees.update",
          "employees.write",
          "employee_relations.write",
          "services.catalog.write",
          "services.request.configure",
        ],
        audience: ["hr", "admin"],
        children: [
          {
            labelEn: "Pending Requests",
            labelAr: "الطلبات المعلقة",
            href: "/pending-operations/requests",
            badge: { kind: "count", source: "pending-ops" },
          },
          {
            labelEn: "Pending Decisions",
            labelAr: "القرارات المعلقة",
            href: "/pending-operations/decisions",
          },
          {
            labelEn: "Activities",
            labelAr: "المهام",
            href: "/activities",
          },
          {
            labelEn: "Services Catalog",
            labelAr: "كتالوج الخدمات",
            href: "/services",
          },
          {
            labelEn: "Decisions",
            labelAr: "القرارات",
            href: "/decisions",
            children: [
              {
                labelEn: "Terminate Employee",
                labelAr: "إنهاء خدمة",
                href: "/decisions/terminate",
              },
              {
                labelEn: "Suspend employee salary",
                labelAr: "إيقاف راتب",
                href: "/decisions/suspend-salary",
              },
              {
                labelEn: "Change Salary",
                labelAr: "تغيير الراتب",
                href: "/decisions/change-salary",
              },
              {
                labelEn: "Promotion Decision",
                labelAr: "قرار ترقية",
                href: "/decisions/promotion",
              },
              {
                labelEn: "Absent/Late Deduction",
                labelAr: "خصم غياب/تأخير",
                href: "/decisions/absent-late",
              },
              {
                labelEn: "Transfer Employee",
                labelAr: "نقل موظف",
                href: "/decisions/transfer",
              },
              {
                labelEn: "All Decisions",
                labelAr: "كل القرارات",
                href: "/decisions",
              },
            ],
          },
        ],
      },
      {
        labelEn: "Talent & growth",
        labelAr: "المواهب والنمو",
        href: "/recruitment",
        icon: UserPlus,
        anyOf: [
          "recruitment.read",
          "onboarding.read",
          "performance.read",
          "performance.write",
          "engagement.read",
          "engagement.write",
          "communications.read",
          "communications.write",
        ],
        audience: ["hr", "admin"],
        children: [
          {
            labelEn: "Recruitment",
            labelAr: "التوظيف",
            href: "/recruitment",
            children: [
              {
                labelEn: "Hub & pipeline",
                labelAr: "لوحة ومسار",
                href: "/recruitment",
              },
              {
                labelEn: "Candidates",
                labelAr: "المرشحون",
                href: "/recruitment/candidates",
              },
              {
                labelEn: "Interviews",
                labelAr: "المقابلات",
                href: "/recruitment/interviews",
              },
              {
                labelEn: "Offers",
                labelAr: "العروض",
                href: "/recruitment/offers",
              },
              {
                labelEn: "Probation",
                labelAr: "التجربة",
                href: "/recruitment/probation",
              },
              {
                labelEn: "Add to probation",
                labelAr: "إضافة للتجربة",
                href: "/recruitment/probation/new",
              },
              {
                labelEn: "New requisition",
                labelAr: "طلب توظيف",
                href: "/recruitment/campaigns/new",
              },
            ],
          },
          {
            labelEn: "Onboarding",
            labelAr: "تهيئة الموظف الجديد",
            href: "/onboarding",
          },
          {
            labelEn: "Performance Management",
            labelAr: "إدارة الأداء",
            href: "/performance",
          },
          {
            labelEn: "Engagement Admin",
            labelAr: "إدارة المشاركة",
            href: "/engagement",
            children: [
              {
                labelEn: "Campaigns",
                labelAr: "الحملات",
                href: "/engagement/campaigns",
              },
              {
                labelEn: "Surveys",
                labelAr: "الاستبيانات",
                href: "/engagement/surveys",
              },
              {
                labelEn: "Analytics",
                labelAr: "التحليلات",
                href: "/engagement/surveys/analytics",
              },
              {
                labelEn: "Recognition",
                labelAr: "التقدير",
                href: "/engagement/recognition",
              },
              {
                labelEn: "Rewards",
                labelAr: "المكافآت",
                href: "/engagement/rewards/catalog",
              },
              {
                labelEn: "Action plans",
                labelAr: "خطط العمل",
                href: "/engagement/action-plans",
              },
              {
                labelEn: "Reports",
                labelAr: "التقارير",
                href: "/engagement/reports",
              },
            ],
          },
        ],
      },
      {
        labelEn: "Workplace",
        labelAr: "بيئة العمل",
        href: "/communications",
        icon: Bell,
        anyOf: [
          "employee_relations.read",
          "employee_relations.write",
          "communications.write",
          "documents.read",
          "documents.issue",
          "assets.read",
          "assets.write",
          "offboarding.read",
          "offboarding.write",
        ],
        audience: ["hr", "admin"],
        children: [
          {
            labelEn: "Memos & Notices",
            labelAr: "المذكرات والإشعارات",
            href: "/communications",
            children: [
              {
                labelEn: "Inbox",
                labelAr: "الوارد",
                href: "/communications",
              },
              {
                labelEn: "Send notice / mail",
                labelAr: "إرسال إشعار / بريد",
                href: "/communications/send",
              },
            ],
          },
          {
            labelEn: "Letters",
            labelAr: "الخطابات",
            href: "/documents",
          },
          {
            labelEn: "Document editor",
            labelAr: "محرر المستندات",
            href: "/documents?new=1",
          },
          {
            labelEn: "Company card",
            labelAr: "بطاقة الشركة",
            href: "/documents/company-card",
          },
          {
            labelEn: "Custodies",
            labelAr: "العهد",
            href: "/assets",
          },
          {
            labelEn: "Employee Relations",
            labelAr: "علاقات الموظفين",
            href: "/employee-relations",
          },
          {
            labelEn: "End of Service",
            labelAr: "إنهاء الخدمة",
            href: "/offboarding",
          },
        ],
      },
    ],
  },
  {
    titleEn: "Pay & Compliance",
    titleAr: "الأجور والامتثال",
    audience: ["hr", "admin"],
    items: [
      {
        labelEn: "Payroll & Expenses",
        labelAr: "الرواتب والمصروفات",
        href: "/payroll",
        icon: Wallet,
        anyOf: ["payroll.read"],
        audience: ["hr", "admin"],
        children: [
          {
            labelEn: "Payrolls",
            labelAr: "مسيرات الرواتب",
            href: "/payroll",
          },
          {
            labelEn: "Add payroll",
            labelAr: "مسير جديد",
            href: "/payroll/new",
          },
          {
            labelEn: "Admin tools",
            labelAr: "أدوات الإدارة",
            href: "/payroll/admin",
          },
          {
            labelEn: "Offers & benefits",
            labelAr: "العروض والمزايا",
            href: "/offers-benefits",
          },
        ],
      },
      {
        labelEn: "Government Services",
        labelAr: "الخدمات الحكومية",
        href: "/compliance",
        icon: ShieldCheck,
        anyOf: ["compliance.read"],
        audience: ["hr", "admin"],
      },
      {
        labelEn: "Finance",
        labelAr: "المالية",
        href: "/finance",
        icon: Landmark,
        anyOf: ["finance.read"],
        audience: ["hr", "admin"],
      },
    ],
  },
  {
    titleEn: "Admin",
    titleAr: "الإدارة",
    audience: ["admin"],
    items: [
      {
        labelEn: "General & access",
        labelAr: "عام والصلاحيات",
        href: "/settings",
        icon: Settings,
        anyOf: ["settings.read", "settings.write"],
        audience: ["admin"],
      },
      {
        labelEn: "Roles",
        labelAr: "الأدوار",
        href: "/settings?tab=roles",
        icon: ShieldCheck,
        anyOf: ["settings.read", "settings.write"],
        audience: ["admin"],
      },
      {
        labelEn: "Third party services",
        labelAr: "خدمات الطرف الثالث",
        href: "/settings?tab=integrations",
        icon: Landmark,
        badge: { kind: "new", labelEn: "New", labelAr: "جديد" },
        anyOf: ["settings.read", "settings.write"],
        audience: ["admin"],
      },
      {
        labelEn: "Style guide",
        labelAr: "دليل الأسلوب",
        href: "/settings/style-guide",
        icon: Library,
        anyOf: ["settings.read", "settings.write"],
        audience: ["admin"],
      },
      {
        labelEn: "Workflows",
        labelAr: "مسارات الاعتماد",
        href: "/workflows",
        icon: ListTodo,
        anyOf: ["settings.read", "settings.write"],
        audience: ["admin"],
      },
    ],
  },
];

/** Map role codes → audience buckets used by the sidebar. */
export function audiencesForRole(roleCode?: string | null): NavAudience[] {
  const code = (roleCode ?? "").toUpperCase();
  // Missing role → safest default is employee surface (never full admin).
  if (!code) return ["all", "employee"];
  if (code === "EMPLOYEE") return ["all", "employee"];
  if (
    code.startsWith("ADMIN") ||
    code === "CEO" ||
    code === "SUPER_ADMIN" ||
    code === "OWNER"
  ) {
    return ["all", "employee", "hr", "admin"];
  }
  // HR_HEAD, HR_MANAGER, LINE_MANAGER, etc.
  return ["all", "employee", "hr"];
}

export function hrefPath(href: string) {
  return href.split("?")[0] || href;
}

export function matchPath(pathname: string, href: string) {
  const path = hrefPath(href);
  if (pathname === path) return true;
  if (path !== "/" && pathname.startsWith(`${path}/`)) return true;
  return false;
}

/** Exact match including optional ?query on href (for settings tabs). */
export function exactHref(pathname: string, search: string, href: string) {
  const [path, query] = href.split("?");
  if (pathname !== path) return false;
  if (!query) {
    // Bare /settings is exact only when no tab query (or empty)
    const tab = new URLSearchParams(search).get("tab");
    return !tab;
  }
  const params = new URLSearchParams(search);
  const expected = new URLSearchParams(query);
  for (const [k, v] of expected.entries()) {
    if (params.get(k) !== v) return false;
  }
  return true;
}

export function childActive(pathname: string, child: NavChild): boolean {
  if (matchPath(pathname, child.href)) return true;
  return (child.children ?? []).some((c) => childActive(pathname, c));
}

export function getPageTitle(pathname: string, locale: "en" | "ar") {
  for (const group of navGroups) {
    for (const item of group.items) {
      if (matchPath(pathname, item.href)) {
        return locale === "ar" ? item.labelAr : item.labelEn;
      }
      for (const child of item.children ?? []) {
        if (childActive(pathname, child)) {
          for (const nested of child.children ?? []) {
            if (matchPath(pathname, nested.href)) {
              return locale === "ar" ? nested.labelAr : nested.labelEn;
            }
          }
          return locale === "ar" ? child.labelAr : child.labelEn;
        }
      }
    }
  }
  return brandPageFallback(locale);
}

export type Crumb = { label: string; href?: string };

/** Soft breadcrumb trail for the floating header. */
export function getBreadcrumbs(pathname: string, locale: "en" | "ar"): Crumb[] {
  for (const group of navGroups) {
    for (const item of group.items) {
      for (const child of item.children ?? []) {
        for (const nested of child.children ?? []) {
          if (matchPath(pathname, nested.href)) {
            return [
              {
                label: locale === "ar" ? group.titleAr : group.titleEn,
                href: item.href,
              },
              {
                label: locale === "ar" ? child.labelAr : child.labelEn,
                href: child.href,
              },
              {
                label: locale === "ar" ? nested.labelAr : nested.labelEn,
              },
            ];
          }
        }
        if (childActive(pathname, child) || matchPath(pathname, child.href)) {
          return [
            {
              label: locale === "ar" ? group.titleAr : group.titleEn,
              href: item.href,
            },
            {
              label: locale === "ar" ? child.labelAr : child.labelEn,
            },
          ];
        }
      }
      if (matchPath(pathname, item.href)) {
        return [
          {
            label: locale === "ar" ? group.titleAr : group.titleEn,
            href: group.items[0]?.href,
          },
          {
            label: locale === "ar" ? item.labelAr : item.labelEn,
          },
        ];
      }
    }
  }
  return [{ label: brandPageFallback(locale) }];
}
