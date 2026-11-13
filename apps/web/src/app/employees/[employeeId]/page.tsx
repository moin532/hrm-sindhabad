"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ExternalLink,
  FileText,
  Globe,
  History,
  IdCard,
  LayoutDashboard,
  Mail,
  MapPin,
  Palmtree,
  Phone,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WorkforceBadge } from "@/components/ui/WorkforceBadge";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { ImageUploadField } from "@/components/media/ImageUploadField";
import { DocumentUploadField } from "@/components/media/DocumentUploadField";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { apiDelete, apiFetchBlobUrl, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useToastStore } from "@/stores/toast-store";
import { useCompanyApi } from "@/hooks/useCompanyApi";

type EmployeeDetail = {
  id: string;
  userId?: string | null;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  firstNameAr?: string | null;
  lastNameAr?: string | null;
  email?: string | null;
  personalEmail?: string | null;
  phone?: string | null;
  phoneSecondary?: string | null;
  whatsapp?: string | null;
  photoUrl?: string | null;
  linkedinUrl?: string | null;
  twitterUrl?: string | null;
  personalWebsite?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  nationality?: string | null;
  workforceType?: string | null;
  preferredName?: string | null;
  nationalId?: string | null;
  iqamaNumber?: string | null;
  iqamaExpiry?: string | null;
  passportNumber?: string | null;
  passportExpiry?: string | null;
  visaType?: string | null;
  visaExpiry?: string | null;
  borderNumber?: string | null;
  gosiNumber?: string | null;
  gosiStatus?: string | null;
  qiwaContractStatus?: string | null;
  sponsorName?: string | null;
  professionTitle?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  bloodGroup?: string | null;
  dateOfBirth?: string | null;
  hireDate?: string | null;
  probationStartDate?: string | null;
  probationEndDate?: string | null;
  confirmationDate?: string | null;
  contractType?: string | null;
  contractStartDate?: string | null;
  contractEndDate?: string | null;
  employeeCategory?: string | null;
  employeeType?: string | null;
  workLocation?: string | null;
  businessUnit?: string | null;
  grade?: string | null;
  costCenter?: string | null;
  departmentId?: string | null;
  branchId?: string | null;
  managerId?: string | null;
  hrManagerId?: string | null;
  positionId?: string | null;
  teamId?: string | null;
  status: string;
  jobTitleEn?: string | null;
  jobTitleAr?: string | null;
  iban?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  payrollGroup?: string | null;
  paymentMethod?: string | null;
  salaryCurrency?: string | null;
  basicSalary?: string | number | null;
  housingAllowance?: string | number | null;
  transportAllowance?: string | number | null;
  otherAllowances?: string | number | null;
  bio?: string | null;
  notes?: string | null;
  department?: { id?: string; nameEn: string; nameAr: string } | null;
  branch?: { id?: string; nameEn: string; nameAr: string } | null;
  compensationHistory?: Array<{
    id: string;
    effectiveFrom: string;
    effectiveTo?: string | null;
    basicSalary: string | number;
    housingAllowance?: string | number | null;
    transportAllowance?: string | number | null;
    reason?: string | null;
  }>;
  lifecycleEvents?: Array<{
    id: string;
    eventType: string;
    summary: string;
    occurredAt: string;
    fromStatus?: string | null;
    toStatus?: string | null;
  }>;
  hrManager?: {
    id: string;
    firstNameEn: string;
    lastNameEn: string;
    employeeNumber: string;
    jobTitleEn?: string | null;
    email?: string | null;
  } | null;
  position?: { id: string; titleEn: string; code: string } | null;
  manager?: {
    id: string;
    firstNameEn: string;
    lastNameEn: string;
    employeeNumber: string;
    jobTitleEn?: string | null;
    email?: string | null;
  } | null;
  user?: {
    id: string;
    email: string;
    isActive: boolean;
    lastLoginAt?: string | null;
  } | null;
  people?: {
    addedBy?: { id: string; name: string; email: string; at: string } | null;
    approver?: {
      id: string;
      name: string;
      employeeNumber: string;
      jobTitleEn?: string | null;
      email?: string | null;
    } | null;
    noticeSender?: {
      id: string;
      name: string;
      employeeNumber: string;
      jobTitleEn?: string | null;
      email?: string | null;
    } | null;
    terminatedBy?: {
      name: string;
      at?: string | null;
      summary?: string | null;
    } | null;
  };
  portal?: {
    linked: boolean;
    canLogin: boolean;
    email?: string | null;
    role?: { id: string; code: string; nameEn: string } | null;
    lastLoginAt?: string | null;
  };
  workExperiences?: Array<{
    id: string;
    companyName: string;
    jobTitle: string;
    location?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    isCurrent: boolean;
    description?: string | null;
    referenceLetterUrl?: string | null;
  }>;
  emergencyContacts?: Array<{
    id: string;
    name: string;
    relation?: string | null;
    phone: string;
    email?: string | null;
    isPrimary: boolean;
  }>;
  attachments?: Array<{
    id: string;
    title: string;
    category: string;
    fileUrl?: string | null;
    notes?: string | null;
    issuedAt?: string | null;
    expiresAt?: string | null;
    verificationStatus?: string | null;
    version?: number;
  }>;
  leaveBalances?: Array<{
    id: string;
    year: number;
    entitled: number;
    used: number;
    pending: number;
    leaveType: { nameEn: string; nameAr?: string | null };
  }>;
  leaveRequests?: Array<{
    id: string;
    days: number;
    status: string;
    startDate: string;
    endDate: string;
    reason?: string | null;
    leaveType: { nameEn: string };
  }>;
  attendanceRecords?: Array<{
    id: string;
    workDate: string;
    status: string;
    lateMinutes: number;
    earlyLeaveMinutes?: number;
    workedMinutes?: number;
    breakMinutes?: number;
    checkInAt?: string | null;
    checkOutAt?: string | null;
    source?: string | null;
    isRemote?: boolean;
    notes?: string | null;
  }>;
  complianceDocuments?: Array<{
    id: string;
    docType: string;
    documentNo?: string | null;
    expiresAt?: string | null;
    status: string;
  }>;
  generatedDocuments?: Array<{
    id: string;
    title: string;
    status: string;
    issuedAt?: string | null;
    template?: { nameEn: string } | null;
  }>;
  payslips?: Array<{
    id: string;
    issuedAt: string;
    payload?: Record<string, unknown> | null;
    run?: {
      id: string;
      status: string;
      period?: { year: number; month: number } | null;
    } | null;
  }>;
  assetAssignments?: Array<{
    id: string;
    asset: { assetTag: string; name: string; category: string };
  }>;
  trainingRecords?: Array<{
    id: string;
    status: string;
    course: { titleEn: string; code: string };
  }>;
  performanceGoals?: Array<{
    id: string;
    title: string;
    cycle: string;
    progress: number;
    status: string;
  }>;
  onboardingTasks?: Array<{
    id: string;
    title: string;
    status: string;
    dueDate?: string | null;
  }>;
};

type RoleOption = { id: string; code: string; nameEn: string };

export default function EmployeeDetailPage() {
  const params = useParams<{ employeeId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);
  const { accessToken, activeCompany, permissions, can } = useAuthStore();
  const [employee, setEmployee] = useState<EmployeeDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<
    | "overview"
    | "leave"
    | "attendance"
    | "docs"
    | "experience"
    | "ops"
    | "timeline"
  >(
    initialTab === "leave" ||
      initialTab === "attendance" ||
      initialTab === "docs" ||
      initialTab === "experience" ||
      initialTab === "ops" ||
      initialTab === "timeline"
      ? initialTab
      : "overview",
  );

  useEffect(() => {
    const q = searchParams.get("tab");
    const next =
      q === "leave" ||
      q === "attendance" ||
      q === "docs" ||
      q === "experience" ||
      q === "ops" ||
      q === "timeline"
        ? q
        : "overview";
    setTab((prev) => (prev === next ? prev : next));
  }, [searchParams]);
  const monthParam = searchParams.get("month");
  const monthSeed = monthParam && /^\d{4}-\d{2}$/.test(monthParam)
    ? monthParam
    : new Date().toISOString().slice(0, 7);
  const [attMonth, setAttMonth] = useState(monthSeed);
  const [monthDays, setMonthDays] = useState<
    Array<{
      day: string;
      status: string;
      checkInAt?: string | null;
      checkOutAt?: string | null;
      lateMinutes?: number;
    }>
  >([]);
  const [monthTotals, setMonthTotals] = useState<{
    present: number;
    absent: number;
    leave: number;
    remote: number;
    late: number;
    notMarked: number;
  } | null>(null);
  const [monthLoading, setMonthLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmTerminate, setConfirmTerminate] = useState(false);
  const [terminateReason, setTerminateReason] = useState("");
  const [terminateDate, setTerminateDate] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [portalRoles, setPortalRoles] = useState<RoleOption[]>([]);
  const [portalRoleId, setPortalRoleId] = useState("");
  const [portalPassword, setPortalPassword] = useState("ChangeMe123!");
  const [portalBusy, setPortalBusy] = useState(false);
  const [form, setForm] = useState({
    firstNameEn: "",
    lastNameEn: "",
    preferredName: "",
    jobTitleEn: "",
    phone: "",
    email: "",
    personalEmail: "",
    status: "ACTIVE",
    photoUrl: "",
    nationality: "",
    nationalId: "",
    iqamaNumber: "",
    iqamaExpiry: "",
    passportNumber: "",
    passportExpiry: "",
    visaType: "",
    visaExpiry: "",
    gosiNumber: "",
    gosiStatus: "",
    qiwaContractStatus: "",
    workforceType: "EXPAT",
    departmentId: "",
    branchId: "",
    managerId: "",
    hrManagerId: "",
    positionId: "",
    teamId: "",
    employeeCategory: "",
    employeeType: "",
    workLocation: "",
    grade: "",
    costCenter: "",
    contractType: "",
    hireDate: "",
    probationEndDate: "",
    iban: "",
    bankName: "",
    basicSalary: "",
    housingAllowance: "",
    transportAllowance: "",
    otherAllowances: "",
    salaryEffectiveDate: "",
    compensationChangeReason: "",
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const canSeeSalary = permissions.includes("employees.salary.read");
  const canUpdate = can(["employees.update", "employees.create", "employees.write"]);
  const { data: org } = useCompanyApi<{
    branches: Array<{ id: string; nameEn: string }>;
    departments: Array<{ id: string; nameEn: string }>;
    managers: Array<{
      id: string;
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
    }>;
    positions: Array<{ id: string; titleEn: string; code: string }>;
    teams: Array<{ id: string; nameEn: string; code: string }>;
    jobGrades: Array<{ id: string; code: string; nameEn: string }>;
    costCenters: Array<{ id: string; code: string; nameEn: string }>;
  }>("/organization/structure");

  const [docForm, setDocForm] = useState({
    title: "",
    category: "CONTRACT",
    fileUrl: "",
    expiresAt: "",
  });

  function dateInput(v?: string | null) {
    if (!v) return "";
    return v.slice(0, 10);
  }

  useEffect(() => {
    if (!accessToken || !activeCompany || !params.employeeId) return;
    apiGet<EmployeeDetail>(
      `/employees/${params.employeeId}`,
      accessToken,
      activeCompany.id,
    )
      .then((emp) => {
        setEmployee(emp);
        setForm({
          firstNameEn: emp.firstNameEn,
          lastNameEn: emp.lastNameEn,
          preferredName: emp.preferredName ?? "",
          jobTitleEn: emp.jobTitleEn ?? "",
          phone: emp.phone ?? "",
          email: emp.email ?? "",
          personalEmail: emp.personalEmail ?? "",
          status: emp.status,
          photoUrl: emp.photoUrl ?? "",
          nationality: emp.nationality ?? "",
          nationalId: emp.nationalId ?? "",
          iqamaNumber: emp.iqamaNumber ?? "",
          iqamaExpiry: dateInput(emp.iqamaExpiry),
          passportNumber: emp.passportNumber ?? "",
          passportExpiry: dateInput(emp.passportExpiry),
          visaType: emp.visaType ?? "",
          visaExpiry: dateInput(emp.visaExpiry),
          gosiNumber: emp.gosiNumber ?? "",
          gosiStatus: emp.gosiStatus ?? "",
          qiwaContractStatus: emp.qiwaContractStatus ?? "",
          workforceType: emp.workforceType ?? "EXPAT",
          departmentId: emp.departmentId ?? emp.department?.id ?? "",
          branchId: emp.branchId ?? emp.branch?.id ?? "",
          managerId: emp.managerId ?? emp.manager?.id ?? "",
          hrManagerId: emp.hrManagerId ?? emp.hrManager?.id ?? "",
          positionId: emp.positionId ?? emp.position?.id ?? "",
          teamId: emp.teamId ?? "",
          employeeCategory: emp.employeeCategory ?? "",
          employeeType: emp.employeeType ?? "",
          workLocation: emp.workLocation ?? "",
          grade: emp.grade ?? "",
          costCenter: emp.costCenter ?? "",
          contractType: emp.contractType ?? "",
          hireDate: dateInput(emp.hireDate),
          probationEndDate: dateInput(emp.probationEndDate),
          iban: emp.iban ?? "",
          bankName: emp.bankName ?? "",
          basicSalary: emp.basicSalary != null ? String(emp.basicSalary) : "",
          housingAllowance:
            emp.housingAllowance != null ? String(emp.housingAllowance) : "",
          transportAllowance:
            emp.transportAllowance != null ? String(emp.transportAllowance) : "",
          otherAllowances:
            emp.otherAllowances != null ? String(emp.otherAllowances) : "",
          salaryEffectiveDate: "",
          compensationChangeReason: "",
        });
        if (searchParams.get("edit") === "1" && canUpdate) {
          setEditing(true);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"));
  }, [accessToken, activeCompany, params.employeeId, searchParams, canUpdate]);

  useEffect(() => {
    let cancelled = false;
    let blobUrl: string | null = null;
    setPhotoPreview(null);
    const url = employee?.photoUrl;
    if (!url || !accessToken || !activeCompany?.id) return;
    if (!/\/api\/media\//.test(url)) {
      setPhotoPreview(url);
      return;
    }
    apiFetchBlobUrl(url, accessToken, activeCompany.id)
      .then((u) => {
        if (cancelled) {
          URL.revokeObjectURL(u);
          return;
        }
        blobUrl = u;
        setPhotoPreview(u);
      })
      .catch(() => {
        if (!cancelled) setPhotoPreview(null);
      });
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [employee?.photoUrl, accessToken, activeCompany?.id]);

  useEffect(() => {
    if (tab !== "attendance" || !accessToken || !activeCompany?.id || !params.employeeId)
      return;
    const [y, m] = attMonth.split("-");
    setMonthLoading(true);
    apiGet<{
      days: string[];
      rows: Array<{
        days: Record<
          string,
          {
            status: string;
            checkInAt?: string | null;
            checkOutAt?: string | null;
            lateMinutes?: number;
          }
        >;
        totals: {
          present: number;
          absent: number;
          leave: number;
          remote: number;
          late: number;
          notMarked: number;
        };
      }>;
    }>(
      `/attendance/monthly?year=${y}&month=${Number(m)}&employeeId=${params.employeeId}`,
      accessToken,
      activeCompany.id,
    )
      .then((res) => {
        const row = res.rows[0];
        setMonthTotals(row?.totals ?? null);
        setMonthDays(
          (res.days ?? []).map((day) => ({
            day,
            status: row?.days?.[day]?.status ?? "NOT_MARKED",
            checkInAt: row?.days?.[day]?.checkInAt,
            checkOutAt: row?.days?.[day]?.checkOutAt,
            lateMinutes: row?.days?.[day]?.lateMinutes,
          })),
        );
      })
      .catch(() => {
        setMonthDays([]);
        setMonthTotals(null);
      })
      .finally(() => setMonthLoading(false));
  }, [tab, attMonth, accessToken, activeCompany?.id, params.employeeId]);

  async function saveBasic() {
    if (!accessToken || !activeCompany || !employee) return;
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        firstNameEn: form.firstNameEn,
        lastNameEn: form.lastNameEn,
        preferredName: form.preferredName || null,
        jobTitleEn: form.jobTitleEn || null,
        phone: form.phone || null,
        email: form.email || null,
        personalEmail: form.personalEmail || null,
        status: form.status,
        photoUrl: form.photoUrl || null,
        nationality: form.nationality || null,
        nationalId: form.nationalId || null,
        iqamaNumber: form.iqamaNumber || null,
        iqamaExpiry: form.iqamaExpiry || null,
        passportNumber: form.passportNumber || null,
        passportExpiry: form.passportExpiry || null,
        visaType: form.visaType || null,
        visaExpiry: form.visaExpiry || null,
        gosiNumber: form.gosiNumber || null,
        gosiStatus: form.gosiStatus || null,
        qiwaContractStatus: form.qiwaContractStatus || null,
        workforceType: form.workforceType || null,
        departmentId: form.departmentId || null,
        branchId: form.branchId || null,
        managerId: form.managerId || null,
        hrManagerId: form.hrManagerId || null,
        positionId: form.positionId || null,
        teamId: form.teamId || null,
        employeeCategory: form.employeeCategory || null,
        employeeType: form.employeeType || null,
        workLocation: form.workLocation || null,
        grade: form.grade || null,
        costCenter: form.costCenter || null,
        contractType: form.contractType || null,
        hireDate: form.hireDate || null,
        probationEndDate: form.probationEndDate || null,
        iban: form.iban || null,
        bankName: form.bankName || null,
      };
      if (canSeeSalary) {
        if (form.basicSalary !== "") payload.basicSalary = Number(form.basicSalary);
        if (form.housingAllowance !== "")
          payload.housingAllowance = Number(form.housingAllowance);
        if (form.transportAllowance !== "")
          payload.transportAllowance = Number(form.transportAllowance);
        if (form.otherAllowances !== "")
          payload.otherAllowances = Number(form.otherAllowances);
        if (form.salaryEffectiveDate)
          payload.salaryEffectiveDate = form.salaryEffectiveDate;
        if (form.compensationChangeReason)
          payload.compensationChangeReason = form.compensationChangeReason;
      }
      const updated = await apiPatch<EmployeeDetail>(
        `/employees/${employee.id}`,
        accessToken,
        payload,
        activeCompany.id,
      );
      setEmployee({ ...employee, ...updated });
      setEditing(false);
      toastSuccess(
        locale === "ar" ? "تم تحديث الموظف بنجاح" : "Employee updated successfully",
        `${updated.firstNameEn ?? form.firstNameEn} ${updated.lastNameEn ?? form.lastNameEn}`.trim(),
      );
      router.replace(`/employees/${employee.id}`);
    } catch (err) {
      toastError(
        locale === "ar" ? "فشل الحفظ" : "Save failed",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!accessToken || !activeCompany || !employee) return;
    setBusy(true);
    try {
      await apiDelete(`/employees/${employee.id}`, accessToken, activeCompany.id);
      setConfirmDelete(false);
      toastSuccess(
        locale === "ar" ? "تم حذف الموظف" : "Employee deleted",
        `${employee.firstNameEn} ${employee.lastNameEn}`.trim(),
      );
      router.push("/employees");
    } catch (err) {
      toastError(
        locale === "ar" ? "فشل الحذف" : "Delete failed",
        err instanceof Error ? err.message : undefined,
      );
      setBusy(false);
    }
  }

  async function terminateEmployee() {
    if (!accessToken || !activeCompany || !employee) return;
    setBusy(true);
    try {
      const updated = await apiPost<EmployeeDetail>(
        `/employees/${employee.id}/terminate`,
        accessToken,
        {
          reason: terminateReason.trim() || "Employment terminated",
          effectiveDate: terminateDate || undefined,
        },
        activeCompany.id,
      );
      setEmployee(updated);
      setConfirmTerminate(false);
      setTerminateReason("");
      setEditing(false);
      toastSuccess(
        locale === "ar" ? "تم إنهاء خدمة الموظف" : "Employee terminated",
        `${updated.firstNameEn} ${updated.lastNameEn}`.trim(),
      );
    } catch (err) {
      toastError(
        locale === "ar" ? "فشل إنهاء الخدمة" : "Terminate failed",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  async function enablePortalAccess() {
    if (!accessToken || !activeCompany || !employee) return;
    if (!employee.email?.trim()) {
      toastError(
        locale === "ar" ? "البريد مطلوب" : "Work email required",
        locale === "ar"
          ? "أضف بريد العمل لتفعيل دخول البوابة"
          : "Add a work email to enable portal access.",
      );
      return;
    }
    setPortalBusy(true);
    try {
      let roles = portalRoles;
      if (!roles.length) {
        roles = await apiGet<RoleOption[]>(
          "/settings/roles",
          accessToken,
          activeCompany.id,
        );
        setPortalRoles(roles);
      }
      const roleId =
        portalRoleId ||
        roles.find((r) => r.code === "EMPLOYEE")?.id ||
        roles[0]?.id;
      if (!roleId) {
        toastError(
          locale === "ar" ? "لا توجد أدوار" : "No roles available",
          "Create an EMPLOYEE role in Settings first.",
        );
        return;
      }
      setPortalRoleId(roleId);
      const updated = await apiPatch<EmployeeDetail>(
        `/employees/${employee.id}`,
        accessToken,
        {
          roleId,
          loginPassword: portalPassword || "ChangeMe123!",
          email: employee.email,
        },
        activeCompany.id,
      );
      setEmployee({ ...employee, ...updated });
      toastSuccess(
        locale === "ar" ? "تم تفعيل دخول البوابة" : "Portal access enabled",
        locale === "ar"
          ? "تم إرسال بيانات الدخول إن أمكن"
          : "Welcome email sent if SMTP is configured.",
      );
    } catch (err) {
      toastError(
        locale === "ar" ? "فشل تفعيل البوابة" : "Portal access failed",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setPortalBusy(false);
    }
  }

  if (error) {
    return <div className="hr-card p-4 text-[var(--semantic-danger-fg)]">{error}</div>;
  }

  if (!employee) {
    return <div className="hr-card p-6 text-[13px] text-[var(--text-muted)]">Loading…</div>;
  }

  const name =
    locale === "ar"
      ? `${employee.firstNameAr ?? employee.firstNameEn} ${employee.lastNameAr ?? employee.lastNameEn}`
      : `${employee.firstNameEn} ${employee.lastNameEn}`;

  const address = [
    employee.addressLine1,
    employee.addressLine2,
    employee.city,
    employee.region,
    employee.postalCode,
    employee.country,
  ]
    .filter(Boolean)
    .join(", ");

  const tabIcon = { size: 15, strokeWidth: 1.7 } as const;
  const tabs = [
    {
      id: "overview" as const,
      label: locale === "ar" ? "نظرة عامة" : "Overview",
      icon: <LayoutDashboard {...tabIcon} />,
    },
    {
      id: "docs" as const,
      label: locale === "ar" ? "الهوية والمستندات" : "Identity & Documents",
      icon: <IdCard {...tabIcon} />,
    },
    {
      id: "experience" as const,
      label: locale === "ar" ? "السيرة والخبرات" : "Resume & Experience",
      icon: <FileText {...tabIcon} />,
    },
    {
      id: "leave" as const,
      label: locale === "ar" ? "الإجازات" : "Leave",
      icon: <Palmtree {...tabIcon} />,
    },
    {
      id: "attendance" as const,
      label: locale === "ar" ? "الحضور" : "Attendance",
      icon: <CalendarDays {...tabIcon} />,
    },
    {
      id: "ops" as const,
      label: locale === "ar" ? "الرواتب والعمليات" : "Pay & Ops",
      icon: <Wallet {...tabIcon} />,
    },
    {
      id: "timeline" as const,
      label: locale === "ar" ? "السجل" : "History",
      icon: <History {...tabIcon} />,
    },
  ];

  const attachments = employee.attachments ?? [];
  const identityDocs = attachments.filter((a) =>
    ["PASSPORT", "IQAMA", "NATIONAL_ID", "VISA", "ID_COPY"].includes(
      a.category.toUpperCase(),
    ),
  );
  const resumeDocs = attachments.filter((a) =>
    [
      "RESUME",
      "CV",
      "EXPERIENCE",
      "EXPERIENCE_LETTER",
      "EDUCATION",
      "OFFER_LETTER",
      "CONTRACT",
    ].includes(a.category.toUpperCase()),
  );
  const leaveBalances = employee.leaveBalances ?? [];
  const leaveRemaining = leaveBalances.reduce(
    (sum, b) => sum + (Number(b.entitled) - Number(b.used) - Number(b.pending)),
    0,
  );
  const attendanceRows = employee.attendanceRecords ?? [];
  const presentDays = attendanceRows.filter((r) =>
    ["PRESENT", "REMOTE", "HALF_DAY"].includes(String(r.status).toUpperCase()),
  ).length;
  const absentDays = attendanceRows.filter((r) =>
    ["ABSENT", "NO_SHOW"].includes(String(r.status).toUpperCase()),
  ).length;

  return (
    <div className="page-stack">
      <PageHeader
        title={name}
        description={`${employee.employeeNumber} · ${employee.status}`}
        meta={[
          { label: employee.employeeNumber },
          { label: employee.status },
          employee.department
            ? {
                label:
                  locale === "ar"
                    ? employee.department.nameAr || employee.department.nameEn
                    : employee.department.nameEn,
              }
            : null,
        ].filter(Boolean) as Array<{ label: string }>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canUpdate && editing ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)] hover:bg-red-100 disabled:opacity-50"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="dash-chip"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    router.replace(`/employees/${employee.id}`);
                    window.location.reload();
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
                  onClick={saveBasic}
                >
                  Save
                </button>
              </>
            ) : canUpdate ? (
              <>
                <button type="button" className="dash-chip" onClick={() => setEditing(true)}>
                  Edit
                </button>
                {employee.status !== "TERMINATED" &&
                employee.status !== "ARCHIVED" ? (
                  <button
                    type="button"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)] hover:bg-red-100"
                    onClick={() => setConfirmTerminate(true)}
                  >
                    {locale === "ar" ? "إنهاء الخدمة" : "Terminate"}
                  </button>
                ) : null}
              </>
            ) : null}
            <Link href="/employees" className="dash-chip">
              Back to directory
            </Link>
          </div>
        }
      />

      {employee.status === "TERMINATED" || employee.status === "ARCHIVED" ? (
        <div className="hr-card mb-4 border border-red-200 bg-red-50/80 p-4">
          <p className="text-[13px] font-semibold text-[var(--semantic-danger-fg)]">
            {locale === "ar" ? "قسم إنهاء الخدمة" : "Termination"}
          </p>
          <p className="mt-1 text-[12px] text-red-900/80">
            {locale === "ar"
              ? "هذا الموظف منهي الخدمة ولا يمكنه تسجيل الدخول إلى البوابة."
              : "This employee is terminated and cannot log in to the portal."}
          </p>
          <div className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
            <Row
              label={locale === "ar" ? "أنهى بواسطة" : "Terminated by"}
              value={employee.people?.terminatedBy?.name}
            />
            <Row
              label={locale === "ar" ? "تاريخ الإنهاء" : "Terminated on"}
              value={fmtDate(employee.people?.terminatedBy?.at)}
            />
            <Row
              label={locale === "ar" ? "السبب" : "Reason"}
              value={employee.people?.terminatedBy?.summary}
            />
            <Row
              label={locale === "ar" ? "دخول البوابة" : "Portal login"}
              value={
                employee.portal?.canLogin
                  ? locale === "ar"
                    ? "مفعّل"
                    : "Enabled"
                  : locale === "ar"
                    ? "معطّل — لا يمكن الدخول"
                    : "Disabled — cannot log in"
              }
            />
          </div>
        </div>
      ) : null}

      {canUpdate &&
      !employee.userId &&
      employee.status !== "TERMINATED" &&
      employee.status !== "ARCHIVED" &&
      employee.status !== "SUSPENDED" ? (
        <div className="hr-card mb-4 flex flex-wrap items-end gap-3 border border-amber-200 bg-amber-50/70 p-4">
          <div className="min-w-[200px] flex-1">
            <p className="text-[13px] font-semibold text-[#071D27]">
              {locale === "ar" ? "لا يوجد دخول للبوابة" : "No portal login linked"}
            </p>
            <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
              {locale === "ar"
                ? "فعّل الدخول حتى تظهر الإجازات والتهيئة والتنبيهات لهذا الموظف."
                : "Enable portal access so leave, onboarding, and alerts work for this employee."}
            </p>
          </div>
          <label className="block text-[12px]">
            <span className="mb-1 block opacity-70">Temp password</span>
            <input
              className={fieldClass}
              value={portalPassword}
              onChange={(e) => setPortalPassword(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={portalBusy}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
            onClick={enablePortalAccess}
          >
            {portalBusy ? "…" : locale === "ar" ? "تفعيل الدخول" : "Enable portal access"}
          </button>
        </div>
      ) : null}

      {canUpdate && editing ? (
        <div className="hr-card mb-4 space-y-5 p-5">
          <p className="label-caps">Employee master — edit</p>
          <ImageUploadField
            purpose="AVATAR"
            ownerType="EMPLOYEE"
            ownerId={employee.id}
            label="Employee photo"
            value={form.photoUrl}
            onChange={(url) => setForm({ ...form, photoUrl: url })}
          />
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
            Personal
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input className={fieldClass} value={form.firstNameEn} onChange={(e) => setForm({ ...form, firstNameEn: e.target.value })} placeholder="First name" />
            <input className={fieldClass} value={form.lastNameEn} onChange={(e) => setForm({ ...form, lastNameEn: e.target.value })} placeholder="Last name" />
            <input className={fieldClass} value={form.preferredName} onChange={(e) => setForm({ ...form, preferredName: e.target.value })} placeholder="Preferred name" />
            <input className={fieldClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Work email" />
            <input className={fieldClass} value={form.personalEmail} onChange={(e) => setForm({ ...form, personalEmail: e.target.value })} placeholder="Personal email" />
            <input className={fieldClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" />
            <input className={fieldClass} value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} placeholder="Nationality" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
            Employment
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <select
              className={fieldClass}
              value={form.positionId}
              onChange={(e) => {
                const positionId = e.target.value;
                const pos = (org?.positions ?? []).find((p) => p.id === positionId);
                setForm({
                  ...form,
                  positionId,
                  jobTitleEn: pos?.titleEn || form.jobTitleEn,
                });
              }}
            >
              <option value="">Job position</option>
              {(org?.positions ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.titleEn}
                </option>
              ))}
            </select>
            <input
              className={fieldClass}
              value={form.jobTitleEn}
              onChange={(e) => setForm({ ...form, jobTitleEn: e.target.value })}
              placeholder="Job title (auto from position)"
              title="Filled from job position; edit only if needed"
            />
            <select className={fieldClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="PROBATION">PROBATION</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="TERMINATED">TERMINATED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
            <select className={fieldClass} value={form.workforceType} onChange={(e) => setForm({ ...form, workforceType: e.target.value })}>
              <option value="SAUDI">SAUDI</option>
              <option value="EXPAT">EXPAT</option>
            </select>
            <input className={fieldClass} value={form.contractType} onChange={(e) => setForm({ ...form, contractType: e.target.value })} placeholder="Contract type" />
            <input className={fieldClass} type="date" value={form.hireDate} onChange={(e) => setForm({ ...form, hireDate: e.target.value })} />
            <input className={fieldClass} type="date" value={form.probationEndDate} onChange={(e) => setForm({ ...form, probationEndDate: e.target.value })} />
            <select className={fieldClass} value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">Department</option>
              {(org?.departments ?? []).map((d) => (
                <option key={d.id} value={d.id}>{d.nameEn}</option>
              ))}
            </select>
            <select className={fieldClass} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              <option value="">Branch</option>
              {(org?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>{b.nameEn}</option>
              ))}
            </select>
            <select className={fieldClass} value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })}>
              <option value="">Manager</option>
              {(org?.managers ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.employeeNumber} — {m.firstNameEn} {m.lastNameEn}
                </option>
              ))}
            </select>
            <select className={fieldClass} value={form.hrManagerId} onChange={(e) => setForm({ ...form, hrManagerId: e.target.value })}>
              <option value="">HR manager</option>
              {(org?.managers ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.employeeNumber} — {m.firstNameEn} {m.lastNameEn}
                </option>
              ))}
            </select>
            <select className={fieldClass} value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
              <option value="">Team</option>
              {(org?.teams ?? []).map((t) => (
                <option key={t.id} value={t.id}>{t.code} — {t.nameEn}</option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
            >
              <option value="">Grade</option>
              {(org?.jobGrades ?? []).map((g) => (
                <option key={g.id} value={g.code}>{g.code} — {g.nameEn}</option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={form.costCenter}
              onChange={(e) => setForm({ ...form, costCenter: e.target.value })}
            >
              <option value="">Cost center</option>
              {(org?.costCenters ?? []).map((c) => (
                <option key={c.id} value={c.code}>{c.code} — {c.nameEn}</option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Job position sets the title automatically — avoid entering the same role twice.
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
            Saudi / identity
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input className={fieldClass} value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} placeholder="National ID" />
            <input className={fieldClass} value={form.iqamaNumber} onChange={(e) => setForm({ ...form, iqamaNumber: e.target.value })} placeholder="Iqama number" />
            <input className={fieldClass} type="date" value={form.iqamaExpiry} onChange={(e) => setForm({ ...form, iqamaExpiry: e.target.value })} title="Iqama expiry" />
            <input className={fieldClass} value={form.passportNumber} onChange={(e) => setForm({ ...form, passportNumber: e.target.value })} placeholder="Passport" />
            <input className={fieldClass} type="date" value={form.passportExpiry} onChange={(e) => setForm({ ...form, passportExpiry: e.target.value })} title="Passport expiry" />
            <input className={fieldClass} value={form.visaType} onChange={(e) => setForm({ ...form, visaType: e.target.value })} placeholder="Visa type" />
            <input className={fieldClass} type="date" value={form.visaExpiry} onChange={(e) => setForm({ ...form, visaExpiry: e.target.value })} title="Visa expiry" />
            <input className={fieldClass} value={form.gosiNumber} onChange={(e) => setForm({ ...form, gosiNumber: e.target.value })} placeholder="GOSI number" />
            <input className={fieldClass} value={form.gosiStatus} onChange={(e) => setForm({ ...form, gosiStatus: e.target.value })} placeholder="GOSI status" />
            <input className={fieldClass} value={form.qiwaContractStatus} onChange={(e) => setForm({ ...form, qiwaContractStatus: e.target.value })} placeholder="Qiwa contract status" />
          </div>
          {canSeeSalary ? (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-taupe)]">
                Compensation (creates history row)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input className={fieldClass} value={form.basicSalary} onChange={(e) => setForm({ ...form, basicSalary: e.target.value })} placeholder="Basic salary" />
                <input className={fieldClass} value={form.housingAllowance} onChange={(e) => setForm({ ...form, housingAllowance: e.target.value })} placeholder="Housing" />
                <input className={fieldClass} value={form.transportAllowance} onChange={(e) => setForm({ ...form, transportAllowance: e.target.value })} placeholder="Transport" />
                <input className={fieldClass} value={form.otherAllowances} onChange={(e) => setForm({ ...form, otherAllowances: e.target.value })} placeholder="Other allowances" />
                <input className={fieldClass} value={form.iban} onChange={(e) => setForm({ ...form, iban: e.target.value })} placeholder="IBAN" />
                <input className={fieldClass} value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="Bank name" />
                <input className={fieldClass} type="date" value={form.salaryEffectiveDate} onChange={(e) => setForm({ ...form, salaryEffectiveDate: e.target.value })} title="Salary effective date" />
                <input className={fieldClass} value={form.compensationChangeReason} onChange={(e) => setForm({ ...form, compensationChangeReason: e.target.value })} placeholder="Change reason" />
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="hr-card mb-4 overflow-hidden p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full bg-[#071D27]/8">
            {photoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoPreview}
                alt={name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] text-[#071D27]/4">
                No photo
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={employee.status} />
              <WorkforceBadge type={employee.workforceType} />
              {employee.contractType ? (
                <span className="rounded-md bg-[#071D27]/6 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]">
                  {employee.contractType}
                </span>
              ) : null}
            </div>
            <p className="mt-2 text-[15px] font-semibold text-[#071D27]">
              {locale === "ar"
                ? employee.jobTitleAr ?? employee.jobTitleEn
                : employee.jobTitleEn}
            </p>
            <p className="text-[13px] text-[var(--text-taupe)]">
              {locale === "ar"
                ? employee.department?.nameAr
                : employee.department?.nameEn}
              {employee.branch
                ? ` · ${locale === "ar" ? employee.branch.nameAr : employee.branch.nameEn}`
                : ""}
            </p>
            {employee.bio ? (
              <p className="mt-3 max-w-2xl text-[13px] text-[#071D27]/7">{employee.bio}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3 text-[12px] text-[#071D27]/75">
              {employee.email ? (
                <a className="inline-flex items-center gap-1 hover:underline" href={`mailto:${employee.email}`}>
                  <Mail size={12} /> {employee.email}
                </a>
              ) : null}
              {employee.phone ? (
                <a className="inline-flex items-center gap-1 hover:underline" href={`tel:${employee.phone}`}>
                  <Phone size={12} /> {employee.phone}
                </a>
              ) : null}
              {employee.linkedinUrl ? (
                <a
                  className="inline-flex items-center gap-1 hover:underline"
                  href={employee.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Globe size={12} /> LinkedIn
                </a>
              ) : null}
              {employee.personalWebsite ? (
                <a
                  className="inline-flex items-center gap-1 hover:underline"
                  href={employee.personalWebsite}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Globe size={12} /> Website
                </a>
              ) : null}
              {address ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} /> {address}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 border-t border-[#071D27]/8 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label={locale === "ar" ? "المستندات" : "Documents"}
            value={String(attachments.length)}
            hint={`${identityDocs.length} identity · ${resumeDocs.length} resume`}
          />
          <Kpi
            label={locale === "ar" ? "رصيد الإجازات" : "Leave remaining"}
            value={String(Math.max(0, Math.round(leaveRemaining * 10) / 10))}
            hint={`${leaveBalances.length} balance types`}
          />
          <Kpi
            label={locale === "ar" ? "الحضور" : "Attendance (90d)"}
            value={String(presentDays)}
            hint={`${absentDays} absent · ${attendanceRows.length} logged`}
          />
          <Kpi
            label={locale === "ar" ? "أحداث السجل" : "History events"}
            value={String((employee.lifecycleEvents ?? []).length)}
            hint={`${(employee.leaveRequests ?? []).length} leave requests`}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete employee?"
        message="This soft-deletes the employee record and returns you to the directory."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />

      {confirmTerminate ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#071D27]/40 p-4">
          <div className="hr-card w-full max-w-md space-y-3 p-5">
            <p className="text-[15px] font-semibold text-[#071D27]">
              {locale === "ar" ? "إنهاء خدمة الموظف؟" : "Terminate employee?"}
            </p>
            <p className="text-[12px] text-[var(--text-taupe)]">
              {locale === "ar"
                ? "سيتم تعطيل دخول البوابة فوراً ولن يتمكن من تسجيل الدخول."
                : "Portal login will be disabled immediately — they will not be able to sign in."}
            </p>
            <label className="block text-[12px]">
              <span className="label-caps mb-1 block">
                {locale === "ar" ? "تاريخ الإنهاء" : "Effective date"}
              </span>
              <input
                type="date"
                className={fieldClass}
                value={terminateDate}
                onChange={(e) => setTerminateDate(e.target.value)}
              />
            </label>
            <label className="block text-[12px]">
              <span className="label-caps mb-1 block">
                {locale === "ar" ? "السبب" : "Reason"}
              </span>
              <textarea
                className={`${fieldClass} h-24`}
                value={terminateReason}
                onChange={(e) => setTerminateReason(e.target.value)}
                placeholder={
                  locale === "ar"
                    ? "سبب إنهاء الخدمة…"
                    : "Termination reason…"
                }
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() => setConfirmTerminate(false)}
              >
                {locale === "ar" ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={busy}
                className="rounded-lg bg-red-600 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-50"
                onClick={() => void terminateEmployee()}
              >
                {busy
                  ? "…"
                  : locale === "ar"
                    ? "تأكيد الإنهاء"
                    : "Confirm terminate"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <FolderTabs
        layoutGroup="employee-detail"
        value={tab}
        onChange={(id) => {
          const next = id as typeof tab;
          setTab(next);
          const sp = new URLSearchParams(searchParams.toString());
          if (next === "overview") sp.delete("tab");
          else sp.set("tab", next);
          const qs = sp.toString();
          router.replace(
            qs ? `/employees/${params.employeeId}?${qs}` : `/employees/${params.employeeId}`,
            { scroll: false },
          );
        }}
        tabs={tabs}
      >
      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title={locale === "ar" ? "البيانات الشخصية" : "Personal"}>
            <Row label="Gender" value={employee.gender} />
            <Row label="Date of birth" value={fmtDate(employee.dateOfBirth)} />
            <Row label="Marital status" value={employee.maritalStatus} />
            <Row label="Blood group" value={employee.bloodGroup} />
            <Row label="Nationality" value={employee.nationality} />
            <Row
              label="Workforce"
              value={employee.workforceType === "SAUDI" ? "Saudi" : "Expat"}
            />
            <Row label="Personal email" value={employee.personalEmail} />
            <Row label="Secondary phone" value={employee.phoneSecondary} />
            <Row label="WhatsApp" value={employee.whatsapp} />
            <Row label="X / Twitter" value={employee.twitterUrl} />
          </Card>

          <Card title={locale === "ar" ? "التوظيف" : "Employment"}>
            <Row label="Hire date" value={fmtDate(employee.hireDate)} />
            <Row label="Probation end" value={fmtDate(employee.probationEndDate)} />
            <Row label="Contract" value={employee.contractType} />
            <Row
              label="Contract start"
              value={fmtDate(employee.contractStartDate)}
            />
            <Row
              label="Contract end"
              value={fmtDate(employee.contractEndDate)}
            />
            <Row
              label={locale === "ar" ? "المدير (الموافق)" : "Manager (approver)"}
              value={
                employee.manager
                  ? `${employee.manager.firstNameEn} ${employee.manager.lastNameEn} (${employee.manager.employeeNumber})`
                  : null
              }
            />
            <Row
              label={locale === "ar" ? "مدير الموارد البشرية" : "HR manager (notices)"}
              value={
                employee.hrManager
                  ? `${employee.hrManager.firstNameEn} ${employee.hrManager.lastNameEn} (${employee.hrManager.employeeNumber})`
                  : null
              }
            />
            <Row label="Category" value={employee.employeeCategory} />
            <Row label="Type" value={employee.employeeType} />
            <Row label="Grade" value={employee.grade} />
            <Row label="Cost center" value={employee.costCenter} />
            <Row label="Work location" value={employee.workLocation} />
            <Row label="National ID" value={employee.nationalId} />
            <Row label="Iqama" value={employee.iqamaNumber} />
            <Row label="Iqama expiry" value={fmtDate(employee.iqamaExpiry)} />
            <Row label="Passport" value={employee.passportNumber} />
            <Row label="Passport expiry" value={fmtDate(employee.passportExpiry)} />
            <Row label="Visa" value={employee.visaType} />
            <Row label="Visa expiry" value={fmtDate(employee.visaExpiry)} />
            <Row label="GOSI #" value={employee.gosiNumber} />
            <Row label="GOSI status" value={employee.gosiStatus} />
            <Row label="Qiwa" value={employee.qiwaContractStatus} />
            {employee.notes ? <Row label="HR notes" value={employee.notes} /> : null}
          </Card>

          <Card
            title={
              locale === "ar" ? "الأشخاص المسؤولون" : "Responsible people"
            }
            wide
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#071D27]/[0.03] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {locale === "ar" ? "أضاف الموظف" : "Added employee"}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-[#071D27]">
                  {employee.people?.addedBy?.name || "—"}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-taupe)]">
                  {employee.people?.addedBy?.email || ""}
                  {employee.people?.addedBy?.at
                    ? ` · ${fmtDate(employee.people.addedBy.at)}`
                    : ""}
                </p>
              </div>
              <div className="rounded-xl bg-[#071D27]/08 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1a73e8]/70">
                  {locale === "ar" ? "يعتمد الطلبات" : "Approves requests"}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-[#071D27]">
                  {employee.people?.approver?.name ||
                    (employee.manager
                      ? `${employee.manager.firstNameEn} ${employee.manager.lastNameEn}`
                      : "—")}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-taupe)]">
                  {employee.people?.approver?.jobTitleEn ||
                    employee.manager?.jobTitleEn ||
                    ""}
                  {employee.people?.approver?.employeeNumber
                    ? ` · #${employee.people.approver.employeeNumber}`
                    : ""}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--semantic-success-bg)]/10 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--charcoal)]/80">
                  {locale === "ar" ? "يرسل الإشعارات" : "Sends notices"}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-[#071D27]">
                  {employee.people?.noticeSender?.name ||
                    (employee.hrManager
                      ? `${employee.hrManager.firstNameEn} ${employee.hrManager.lastNameEn}`
                      : "—")}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-taupe)]">
                  {employee.people?.noticeSender?.jobTitleEn ||
                    employee.hrManager?.jobTitleEn ||
                    ""}
                  {employee.people?.noticeSender?.employeeNumber
                    ? ` · #${employee.people.noticeSender.employeeNumber}`
                    : ""}
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Row
                label={locale === "ar" ? "دخول البوابة" : "Portal login"}
                value={
                  employee.portal?.canLogin
                    ? locale === "ar"
                      ? "يمكنه الدخول"
                      : "Can log in"
                    : employee.portal?.linked
                      ? locale === "ar"
                        ? "مرتبط لكن معطّل"
                        : "Linked but disabled"
                      : locale === "ar"
                        ? "غير مرتبط"
                        : "Not linked"
                }
              />
              <Row
                label={locale === "ar" ? "آخر دخول" : "Last login"}
                value={fmtDate(employee.portal?.lastLoginAt)}
              />
            </div>
          </Card>

          {canSeeSalary ? (
            <Card title={locale === "ar" ? "التعويضات" : "Compensation"} wide>
              <div className="grid gap-3 sm:grid-cols-4">
                <Row label="Basic" value={employee.basicSalary} />
                <Row label="Housing" value={employee.housingAllowance} />
                <Row label="Transport" value={employee.transportAllowance} />
                <Row label="Other" value={employee.otherAllowances} />
                <Row label="IBAN" value={employee.iban} />
                <Row label="Bank" value={employee.bankName} />
                <Row label="Account #" value={employee.bankAccountNumber} />
                <Row label="Payment" value={employee.paymentMethod} />
              </div>
              {(employee.compensationHistory ?? []).length ? (
                <div className="mt-4">
                  <p className="label-caps mb-2">Salary history</p>
                  <EntityDataTable
                    rows={employee.compensationHistory ?? []}
                    rowKey={(r) => r.id}
                    columns={[
                      {
                        key: "from",
                        header: "Effective",
                        render: (r) => fmtDate(r.effectiveFrom),
                      },
                      {
                        key: "to",
                        header: "To",
                        render: (r) => fmtDate(r.effectiveTo) || "Current",
                      },
                      { key: "basic", header: "Basic", render: (r) => String(r.basicSalary) },
                      { key: "reason", header: "Reason", render: (r) => r.reason ?? "—" },
                    ]}
                  />
                </div>
              ) : null}
            </Card>
          ) : null}

          <Card title={locale === "ar" ? "جهات الطوارئ" : "Emergency contacts"} wide>
            {(employee.emergencyContacts ?? []).length ? (
              <EntityDataTable
                rows={employee.emergencyContacts ?? []}
                rowKey={(r) => r.id}
                columns={[
                  { key: "name", header: "Name", render: (r) => r.name },
                  { key: "relation", header: "Relation", render: (r) => r.relation ?? "—" },
                  { key: "phone", header: "Phone", render: (r) => r.phone },
                  { key: "email", header: "Email", render: (r) => r.email ?? "—" },
                  {
                    key: "primary",
                    header: "Primary",
                    render: (r) => (r.isPrimary ? "Yes" : "No"),
                  },
                ]}
              />
            ) : (
              <p className="text-[13px] text-[var(--text-muted)]">No emergency contacts</p>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "leave" ? (
        <div className="page-stack">
          {leaveBalances.length === 0 ? (
            <div className="hr-card p-5 text-[13px] text-[var(--text-muted)]">
              No leave balances configured for this employee
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {leaveBalances.map((b) => (
                <div key={b.id} className="hr-card p-4">
                  <p className="label-caps">
                    {locale === "ar"
                      ? b.leaveType.nameAr ?? b.leaveType.nameEn
                      : b.leaveType.nameEn}{" "}
                    · {b.year}
                  </p>
                  <p className="mt-2 text-[22px] font-semibold text-[#071D27]">
                    {Number(b.entitled) - Number(b.used) - Number(b.pending)}
                  </p>
                  <p className="text-[12px] text-[var(--text-taupe)]">
                    Entitled {b.entitled} · Used {b.used} · Pending {b.pending}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Card title={locale === "ar" ? "سجل الإجازات" : "Leave history"}>
            <EntityDataTable
              rows={employee.leaveRequests ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No leave requests yet"
              columns={[
                { key: "type", header: "Type", render: (r) => r.leaveType.nameEn },
                {
                  key: "dates",
                  header: "Dates",
                  render: (r) =>
                    `${fmtDate(r.startDate)} → ${fmtDate(r.endDate)} (${r.days}d)`,
                },
                { key: "reason", header: "Reason", render: (r) => r.reason ?? "—" },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </Card>
        </div>
      ) : null}

      {tab === "attendance" ? (
        <div className="page-stack">
          <div className="hr-card flex flex-wrap items-end justify-between gap-3 p-4">
            <div>
              <p className="label-caps mb-1">
                {locale === "ar" ? "الحضور الشهري" : "Monthly attendance"}
              </p>
              <p className="text-[12px] text-[var(--text-taupe)]">
                {locale === "ar"
                  ? "اختر أي شهر سابق أو حالي لعرض حاضر / غائب حسب التاريخ"
                  : "Pick any current or previous month to see Present / Absent by date"}
              </p>
            </div>
            <input
              type="month"
              value={attMonth}
              onChange={(e) => setAttMonth(e.target.value)}
              className={fieldClass}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Kpi
              label="Present"
              value={String(monthTotals?.present ?? presentDays)}
              hint={monthTotals ? attMonth : "Recent logged"}
            />
            <Kpi
              label="Absent"
              value={String(monthTotals?.absent ?? absentDays)}
              hint={monthTotals ? attMonth : "Includes no-show"}
            />
            <Kpi
              label="Leave"
              value={String(monthTotals?.leave ?? 0)}
              hint={attMonth}
            />
            <Kpi
              label="Remote"
              value={String(monthTotals?.remote ?? 0)}
              hint={attMonth}
            />
            <Kpi
              label="Late"
              value={String(
                monthTotals?.late ??
                  attendanceRows.filter((r) => Number(r.lateMinutes) > 0).length,
              )}
              hint={attMonth}
            />
            <Kpi
              label="Not marked"
              value={String(monthTotals?.notMarked ?? 0)}
              hint={attMonth}
            />
          </div>

          <Card title={locale === "ar" ? "تقويم الشهر" : "Month calendar"}>
            {monthLoading ? (
              <p className="text-[13px] text-[var(--text-muted)]">Loading month…</p>
            ) : (
              <div className="grid grid-cols-7 gap-2 sm:grid-cols-7 md:grid-cols-10 lg:grid-cols-11">
                {monthDays.map((d) => {
                  const s = String(d.status).toUpperCase();
                  const cls =
                    s === "PRESENT" || s === "HALF_DAY"
                      ? "border-[var(--semantic-success)] status-chip status-chip--success"
                      : s === "ABSENT"
                        ? "border-red-200 bg-red-50 text-[var(--semantic-danger-fg)]"
                        : s === "LEAVE" || s.includes("LEAVE")
                          ? "border-[var(--semantic-info)] status-chip status-chip--info"
                          : s === "REMOTE"
                            ? "border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] text-[var(--semantic-info-fg)]"
                            : s === "LATE"
                              ? "border-orange-200 bg-orange-50 text-orange-800"
                              : "border-[#071D27]/8 bg-[var(--surface-mist)] text-[#071D27]/4";
                  return (
                    <div
                      key={d.day}
                      title={`${attMonth}-${d.day}: ${d.status}${d.checkInAt ? ` · in ${fmtTime(d.checkInAt)}` : ""}`}
                      className={`rounded-[0.8rem] border px-2 py-2 text-center ${cls}`}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.08em]">
                        {d.day}
                      </p>
                      <p className="mt-1 text-[12px] font-bold">
                        {s === "PRESENT" || s === "HALF_DAY"
                          ? "P"
                          : s === "ABSENT"
                            ? "A"
                            : s === "LEAVE" || s.includes("LEAVE")
                              ? "L"
                              : s === "REMOTE"
                                ? "R"
                                : s === "LATE"
                                  ? "T"
                                  : "·"}
                      </p>
                      <p className="mt-0.5 text-[9px] opacity-80">
                        {fmtTime(d.checkInAt)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-3 text-[11px] text-[var(--text-muted)]">
              P Present · A Absent · L Leave · R Remote · T Late · · Not marked
            </p>
          </Card>

          <Card title={locale === "ar" ? "سجل الحضور التفصيلي" : "Detailed attendance log"}>
            <EntityDataTable
              rows={attendanceRows}
              rowKey={(r) => r.id}
              emptyTitle="No attendance records"
              columns={[
                { key: "date", header: "Date", render: (r) => fmtDate(r.workDate) },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
                {
                  key: "in",
                  header: "Check-in",
                  render: (r) => fmtTime(r.checkInAt),
                },
                {
                  key: "out",
                  header: "Check-out",
                  render: (r) => fmtTime(r.checkOutAt),
                },
                {
                  key: "worked",
                  header: "Worked",
                  render: (r) =>
                    r.workedMinutes != null
                      ? `${Math.round((Number(r.workedMinutes) / 60) * 10) / 10}h`
                      : "—",
                },
                { key: "late", header: "Late", render: (r) => `${r.lateMinutes}m` },
                {
                  key: "early",
                  header: "Early out",
                  render: (r) => `${r.earlyLeaveMinutes ?? 0}m`,
                },
                {
                  key: "src",
                  header: "Source",
                  render: (r) =>
                    `${r.source ?? "—"}${r.isRemote ? " · remote" : ""}`,
                },
              ]}
            />
          </Card>
        </div>
      ) : null}

      {tab === "experience" ? (
        <div className="page-stack">
          <Card title={locale === "ar" ? "السيرة الذاتية / الملفات" : "Resume & career files"}>
            {resumeDocs.length === 0 ? (
              <p className="text-[13px] text-[var(--text-muted)]">
                No resume / experience letter yet. Upload under Identity &amp; documents
                (Resume, Experience letter, Education).
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {resumeDocs.map((doc) => (
                  <AttachmentCard
                    key={doc.id}
                    doc={doc}
                    accessToken={accessToken}
                    companyId={activeCompany?.id}
                  />
                ))}
              </div>
            )}
          </Card>

          {(employee.workExperiences ?? []).length === 0 ? (
            <div className="hr-card p-5 text-[13px] text-[var(--text-muted)]">
              No previous work experience recorded
            </div>
          ) : (
            (employee.workExperiences ?? []).map((xp) => (
              <div key={xp.id} className="hr-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[#071D27]">{xp.jobTitle}</p>
                    <p className="text-[13px] text-[var(--text-taupe)]">
                      {xp.companyName}
                      {xp.location ? ` · ${xp.location}` : ""}
                    </p>
                  </div>
                  <div className="text-end text-[12px] text-[var(--text-taupe)]">
                    {fmtDate(xp.startDate)} —{" "}
                    {xp.isCurrent ? "Present" : fmtDate(xp.endDate)}
                    {xp.isCurrent ? (
                      <span className="ms-2">
                        <StatusBadge status="ACTIVE" />
                      </span>
                    ) : null}
                  </div>
                </div>
                {xp.description ? (
                  <p className="mt-3 text-[13px] text-[#071D27]/7">{xp.description}</p>
                ) : null}
                {xp.referenceLetterUrl ? (
                  <SecureFileButton
                    url={xp.referenceLetterUrl}
                    accessToken={accessToken}
                    companyId={activeCompany?.id}
                    label="Experience / company letter"
                  />
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === "docs" ? (
        <div className="page-stack">
          <Card title={locale === "ar" ? "بطاقة الهوية" : "Identity snapshot"}>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Row label="National ID" value={employee.nationalId} />
              <Row label="Iqama" value={employee.iqamaNumber} />
              <Row label="Iqama expiry" value={fmtDate(employee.iqamaExpiry)} />
              <Row label="Passport" value={employee.passportNumber} />
              <Row label="Passport expiry" value={fmtDate(employee.passportExpiry)} />
              <Row label="Visa" value={employee.visaType} />
              <Row label="Visa expiry" value={fmtDate(employee.visaExpiry)} />
              <Row label="Border #" value={employee.borderNumber} />
              <Row label="Sponsor" value={employee.sponsorName} />
            </div>
            {identityDocs.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {identityDocs.map((doc) => (
                  <AttachmentCard
                    key={doc.id}
                    doc={doc}
                    accessToken={accessToken}
                    companyId={activeCompany?.id}
                  />
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-[var(--text-muted)]">
                No passport / iqama / national ID / visa files uploaded yet.
              </p>
            )}
          </Card>

          {canUpdate ? (
            <Card title={locale === "ar" ? "رفع المستندات" : "Upload documents"}>
              <div className="mb-4 grid gap-4 lg:grid-cols-2">
                {(
                  [
                    { category: "RESUME", title: "Resume / CV" },
                    { category: "EXPERIENCE_LETTER", title: "Experience letter" },
                    { category: "PASSPORT", title: "Passport" },
                    { category: "IQAMA", title: "Iqama / National ID" },
                    { category: "VISA", title: "Visa" },
                  ] as const
                ).map((slot) => (
                  <DocumentUploadField
                    key={slot.category}
                    label={slot.title}
                    ownerId={employee.id}
                    value=""
                    onChange={async (url, meta) => {
                      if (!url || !accessToken || !activeCompany) return;
                      setBusy(true);
                      try {
                        await apiPost(
                          `/employees/${employee.id}/documents`,
                          accessToken,
                          {
                            title: meta?.originalName || slot.title,
                            category: slot.category,
                            fileUrl: url,
                          },
                          activeCompany.id,
                        );
                        const emp = await apiGet<EmployeeDetail>(
                          `/employees/${employee.id}`,
                          accessToken,
                          activeCompany.id,
                        );
                        setEmployee(emp);
                        toastSuccess(
                          locale === "ar" ? "تم رفع المستند" : "Document uploaded",
                          meta?.originalName || slot.title,
                        );
                      } catch (err) {
                        toastError(
                          locale === "ar" ? "فشل الرفع" : "Upload failed",
                          err instanceof Error ? err.message : undefined,
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                ))}
              </div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Or add another document
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  className={fieldClass}
                  placeholder="Title"
                  value={docForm.title}
                  onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                />
                <select
                  className={fieldClass}
                  value={docForm.category}
                  onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}
                >
                  {[
                    "RESUME",
                    "CV",
                    "EXPERIENCE_LETTER",
                    "NATIONAL_ID",
                    "IQAMA",
                    "PASSPORT",
                    "VISA",
                    "CONTRACT",
                    "OFFER_LETTER",
                    "EDUCATION",
                    "EXPERIENCE",
                    "MEDICAL_INSURANCE",
                    "BANK",
                    "OTHER",
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  className={fieldClass}
                  type="date"
                  value={docForm.expiresAt}
                  onChange={(e) => setDocForm({ ...docForm, expiresAt: e.target.value })}
                />
                <div className="sm:col-span-2 lg:col-span-4">
                  <DocumentUploadField
                    label="Document file"
                    ownerId={employee.id}
                    value={docForm.fileUrl}
                    onChange={(url, meta) =>
                      setDocForm({
                        ...docForm,
                        fileUrl: url,
                        title: docForm.title || meta?.originalName || docForm.title,
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
                  disabled={busy || !docForm.title || !docForm.fileUrl}
                  onClick={async () => {
                    if (!accessToken || !activeCompany || !employee) return;
                    setBusy(true);
                    try {
                      await apiPost(
                        `/employees/${employee.id}/documents`,
                        accessToken,
                        {
                          title: docForm.title,
                          category: docForm.category,
                          fileUrl: docForm.fileUrl || undefined,
                          expiresAt: docForm.expiresAt || undefined,
                        },
                        activeCompany.id,
                      );
                      const emp = await apiGet<EmployeeDetail>(
                        `/employees/${employee.id}`,
                        accessToken,
                        activeCompany.id,
                      );
                      setEmployee(emp);
                      setDocForm({ title: "", category: "CONTRACT", fileUrl: "", expiresAt: "" });
                      toastSuccess(
                        locale === "ar" ? "تم حفظ المستند" : "Document saved",
                        docForm.title,
                      );
                    } catch (err) {
                      toastError(
                        locale === "ar" ? "فشل الحفظ" : "Save failed",
                        err instanceof Error ? err.message : undefined,
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Upload / save
                </button>
              </div>
            </Card>
          ) : null}
          <Card title={locale === "ar" ? "مرفقات الموظف" : "Employee attachments"}>
            <EntityDataTable
              rows={employee.attachments ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No attachments"
              columns={[
                { key: "title", header: "Title", render: (r) => r.title },
                { key: "cat", header: "Category", render: (r) => r.category },
                {
                  key: "issued",
                  header: "Issued",
                  render: (r) => fmtDate(r.issuedAt),
                },
                {
                  key: "exp",
                  header: "Expires",
                  render: (r) => fmtDate(r.expiresAt),
                },
                {
                  key: "ver",
                  header: "Verify",
                  render: (r) => (
                    <div className="flex items-center gap-2">
                      <span>{r.verificationStatus ?? "—"}</span>
                      {canUpdate && r.verificationStatus !== "VERIFIED" ? (
                        <button
                          type="button"
                          className="text-[10px] font-semibold uppercase tracking-wide text-[var(--semantic-success)] underline-offset-2 hover:underline"
                          disabled={busy}
                          onClick={async () => {
                            if (!accessToken || !activeCompany || !employee) return;
                            setBusy(true);
                            try {
                              await apiPatch(
                                `/employees/${employee.id}/documents/${r.id}`,
                                accessToken,
                                { verificationStatus: "VERIFIED" },
                                activeCompany.id,
                              );
                              const emp = await apiGet<EmployeeDetail>(
                                `/employees/${employee.id}`,
                                accessToken,
                                activeCompany.id,
                              );
                              setEmployee(emp);
                              toastSuccess(
                                locale === "ar" ? "تم التحقق من المستند" : "Document verified",
                                r.title,
                              );
                            } catch (err) {
                              toastError(
                                locale === "ar" ? "فشل التحديث" : "Update failed",
                                err instanceof Error ? err.message : undefined,
                              );
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Mark verified
                        </button>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: "file",
                  header: "File",
                  render: (r) =>
                    r.fileUrl ? (
                      <SecureFileButton
                        url={r.fileUrl}
                        accessToken={accessToken}
                        companyId={activeCompany?.id}
                        label="Open"
                      />
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          </Card>

          <Card title={locale === "ar" ? "مستندات الامتثال" : "Compliance documents"}>
            <EntityDataTable
              rows={employee.complianceDocuments ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No compliance documents"
              columns={[
                { key: "type", header: "Type", render: (r) => r.docType },
                { key: "no", header: "Number", render: (r) => r.documentNo ?? "—" },
                {
                  key: "exp",
                  header: "Expires",
                  render: (r) => fmtDate(r.expiresAt),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </Card>

          <Card title={locale === "ar" ? "خطابات الاستوديو" : "Issued / studio letters"}>
            <EntityDataTable
              rows={employee.generatedDocuments ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No generated documents"
              columns={[
                {
                  key: "title",
                  header: "Title",
                  render: (r) => (
                    <Link
                      href={`/documents/studio/${r.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {r.title}
                    </Link>
                  ),
                },
                {
                  key: "template",
                  header: "Template",
                  render: (r) => r.template?.nameEn ?? "—",
                },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
                {
                  key: "issued",
                  header: "Issued",
                  render: (r) => fmtDate(r.issuedAt),
                },
              ]}
            />
          </Card>
        </div>
      ) : null}

      {tab === "ops" ? (
        <div className="page-stack">
          {canSeeSalary ? (
            <Card title="Payslips">
              <EntityDataTable
                rows={employee.payslips ?? []}
                rowKey={(r) => r.id}
                emptyTitle="No payslips"
                columns={[
                  {
                    key: "period",
                    header: "Period",
                    render: (r) =>
                      r.run?.period
                        ? `${r.run.period.year}-${String(r.run.period.month).padStart(2, "0")}`
                        : "—",
                  },
                  {
                    key: "run",
                    header: "Run status",
                    render: (r) =>
                      r.run?.status ? <StatusBadge status={r.run.status} /> : "—",
                  },
                  {
                    key: "net",
                    header: "Net",
                    render: (r) => {
                      const p = r.payload as { netPay?: string | number } | null;
                      return p?.netPay != null ? String(p.netPay) : "—";
                    },
                  },
                  {
                    key: "issued",
                    header: "Issued",
                    render: (r) => fmtDate(r.issuedAt),
                  },
                ]}
              />
            </Card>
          ) : null}

          <Card title="Assets">
            <EntityDataTable
              rows={employee.assetAssignments ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No assigned assets"
              columns={[
                { key: "tag", header: "Tag", render: (r) => r.asset.assetTag },
                { key: "name", header: "Name", render: (r) => r.asset.name },
                { key: "cat", header: "Category", render: (r) => r.asset.category },
              ]}
            />
          </Card>

          <Card title="Training">
            <EntityDataTable
              rows={employee.trainingRecords ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No training records"
              columns={[
                { key: "course", header: "Course", render: (r) => r.course.titleEn },
                { key: "code", header: "Code", render: (r) => r.course.code },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </Card>

          <Card title="Performance goals">
            <EntityDataTable
              rows={employee.performanceGoals ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No goals"
              columns={[
                { key: "title", header: "Goal", render: (r) => r.title },
                { key: "cycle", header: "Cycle", render: (r) => r.cycle },
                { key: "progress", header: "Progress", render: (r) => `${r.progress}%` },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </Card>

          <Card title="Onboarding tasks">
            <EntityDataTable
              rows={employee.onboardingTasks ?? []}
              rowKey={(r) => r.id}
              emptyTitle="No onboarding tasks"
              columns={[
                { key: "title", header: "Task", render: (r) => r.title },
                { key: "due", header: "Due", render: (r) => fmtDate(r.dueDate) },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </Card>
        </div>
      ) : null}

      {tab === "timeline" ? (
        <Card title={locale === "ar" ? "دورة حياة الموظف" : "Employee lifecycle timeline"} wide>
          <EntityDataTable
            rows={employee.lifecycleEvents ?? []}
            rowKey={(r) => r.id}
            emptyTitle="No lifecycle events yet"
            columns={[
              {
                key: "when",
                header: "When",
                render: (r) => fmtDate(r.occurredAt),
              },
              { key: "type", header: "Type", render: (r) => r.eventType },
              { key: "summary", header: "Summary", render: (r) => r.summary },
              {
                key: "status",
                header: "Status",
                render: (r) =>
                  r.fromStatus || r.toStatus
                    ? `${r.fromStatus ?? "—"} → ${r.toStatus ?? "—"}`
                    : "—",
              },
            ]}
          />
        </Card>
      ) : null}
      </FolderTabs>
    </div>
  );
}

function Card({
  title,
  children,
  wide,
}: {
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={`hr-card p-5 ${wide ? "lg:col-span-2" : ""}`}>
      <p className="label-caps mb-4">{title}</p>
      {children}
    </section>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#071D27]/6 pb-2 last:border-0">
      <dt className="text-[13px] text-[var(--text-muted)]">{label}</dt>
      <dd className="text-end text-[13px] font-medium text-[#071D27]">
        {value ?? "—"}
      </dd>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-[0.9rem] border border-[#071D27]/8 bg-[var(--surface-mist)] px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
        {label}
      </p>
      <p className="mt-1 text-[22px] font-semibold text-[#071D27]">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{hint}</p> : null}
    </div>
  );
}

function fmtDate(value?: string | null) {
  if (!value) return "—";
  return value.slice(0, 10);
}

function fmtTime(value?: string | null) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value.slice(11, 16) || "—";
  }
}

function isMediaApiUrl(url: string) {
  return /\/api\/media\//.test(url);
}

function isProbablyImage(url: string) {
  return /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(url) || /image/i.test(url);
}

function SecureFileButton({
  url,
  accessToken,
  companyId,
  label,
}: {
  url: string;
  accessToken?: string | null;
  companyId?: string | null;
  label: string;
}) {
  const [busy, setBusy] = useState(false);

  async function open() {
    if (!url) return;
    if (!isMediaApiUrl(url) || !accessToken || !companyId) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    setBusy(true);
    try {
      const blobUrl = await apiFetchBlobUrl(url, accessToken, companyId);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
    } catch {
      alert("Could not open file");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={open}
      className="inline-flex items-center gap-1 text-[12px] text-[#071D27] underline-offset-2 hover:underline disabled:opacity-50"
    >
      {label} <ExternalLink size={12} />
    </button>
  );
}

function AttachmentCard({
  doc,
  accessToken,
  companyId,
}: {
  doc: {
    id: string;
    title: string;
    category: string;
    fileUrl?: string | null;
    expiresAt?: string | null;
    verificationStatus?: string | null;
  };
  accessToken?: string | null;
  companyId?: string | null;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let blobUrl: string | null = null;
    setPreview(null);
    const url = doc.fileUrl;
    if (!url || !isProbablyImage(url)) return;
    if (!isMediaApiUrl(url)) {
      setPreview(url);
      return;
    }
    if (!accessToken || !companyId) return;
    apiFetchBlobUrl(url, accessToken, companyId)
      .then((u) => {
        if (cancelled) {
          URL.revokeObjectURL(u);
          return;
        }
        blobUrl = u;
        setPreview(u);
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      });
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [doc.fileUrl, accessToken, companyId]);

  return (
    <div className="overflow-hidden rounded-[0.9rem] border border-[#071D27]/1 bg-white">
      <div className="flex h-36 items-center justify-center bg-[#071D27]/[0.04]">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={doc.title} className="h-full w-full object-cover" />
        ) : (
          <span className="px-3 text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-[#071D27]/4">
            {doc.category}
          </span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="truncate text-[13px] font-semibold text-[#071D27]">{doc.title}</p>
        <p className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
          {doc.category}
          {doc.verificationStatus ? ` · ${doc.verificationStatus}` : ""}
        </p>
        <p className="text-[11px] text-[var(--text-muted)]">
          Expires {fmtDate(doc.expiresAt)}
        </p>
        {doc.fileUrl ? (
          <SecureFileButton
            url={doc.fileUrl}
            accessToken={accessToken}
            companyId={companyId}
            label="Open file"
          />
        ) : null}
      </div>
    </div>
  );
}
