
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.OrganizationScalarFieldEnum = {
  id: 'id',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CompanyScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  tradeNameEn: 'tradeNameEn',
  tradeNameAr: 'tradeNameAr',
  crNumber: 'crNumber',
  taxNumber: 'taxNumber',
  nationalAddress: 'nationalAddress',
  email: 'email',
  phone: 'phone',
  website: 'website',
  logoUrl: 'logoUrl',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AnalyticsSavedReportScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  dataset: 'dataset',
  metrics: 'metrics',
  dimensions: 'dimensions',
  filters: 'filters',
  chartType: 'chartType',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AnalyticsInsightScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  category: 'category',
  title: 'title',
  body: 'body',
  severity: 'severity',
  status: 'status',
  isAiGenerated: 'isAiGenerated',
  sources: 'sources',
  periodStart: 'periodStart',
  periodEnd: 'periodEnd',
  createdAt: 'createdAt',
  acknowledgedAt: 'acknowledgedAt',
  acknowledgedByUserId: 'acknowledgedByUserId'
};

exports.Prisma.MediaAssetScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  ownerType: 'ownerType',
  ownerId: 'ownerId',
  purpose: 'purpose',
  originalName: 'originalName',
  mimeType: 'mimeType',
  width: 'width',
  height: 'height',
  byteSize: 'byteSize',
  storageKey: 'storageKey',
  uploadedById: 'uploadedById',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CompanyBrandAssetScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  kind: 'kind',
  label: 'label',
  fileUrl: 'fileUrl',
  meta: 'meta',
  createdAt: 'createdAt'
};

exports.Prisma.BranchScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  city: 'city',
  timezone: 'timezone',
  isHQ: 'isHQ',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DepartmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  parentId: 'parentId',
  businessUnitId: 'businessUnitId',
  costCenterId: 'costCenterId',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BusinessUnitScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TeamScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  departmentId: 'departmentId',
  businessUnitId: 'businessUnitId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  leadEmployeeId: 'leadEmployeeId',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.JobGradeScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  level: 'level',
  minSalary: 'minSalary',
  maxSalary: 'maxSalary',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CostCenterScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PositionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  departmentId: 'departmentId',
  jobGradeId: 'jobGradeId',
  costCenterId: 'costCenterId',
  headcount: 'headcount',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeTransferScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  status: 'status',
  effectiveDate: 'effectiveDate',
  fromDepartmentId: 'fromDepartmentId',
  toDepartmentId: 'toDepartmentId',
  fromBranchId: 'fromBranchId',
  toBranchId: 'toBranchId',
  fromManagerId: 'fromManagerId',
  toManagerId: 'toManagerId',
  fromPositionId: 'fromPositionId',
  toPositionId: 'toPositionId',
  fromGrade: 'fromGrade',
  toGrade: 'toGrade',
  fromCostCenter: 'fromCostCenter',
  toCostCenter: 'toCostCenter',
  reason: 'reason',
  requestedById: 'requestedById',
  approvedById: 'approvedById',
  decidedAt: 'decidedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  email: 'email',
  passwordHash: 'passwordHash',
  fullNameEn: 'fullNameEn',
  fullNameAr: 'fullNameAr',
  isActive: 'isActive',
  mfaEnabled: 'mfaEnabled',
  emailVerificationRequired: 'emailVerificationRequired',
  lastLoginAt: 'lastLoginAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RoleScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  description: 'description',
  isSystem: 'isSystem',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  departmentId: 'departmentId',
  imageUrl: 'imageUrl',
  jobLevel: 'jobLevel'
};

exports.Prisma.PermissionScalarFieldEnum = {
  id: 'id',
  code: 'code',
  module: 'module',
  description: 'description'
};

exports.Prisma.RolePermissionScalarFieldEnum = {
  roleId: 'roleId',
  permissionId: 'permissionId'
};

exports.Prisma.CompanyMembershipScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  companyId: 'companyId',
  roleId: 'roleId',
  status: 'status',
  isDefault: 'isDefault',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  accessNotes: 'accessNotes',
  assignedAt: 'assignedAt',
  assignedById: 'assignedById',
  revokedAt: 'revokedAt'
};

exports.Prisma.AccessAssignmentLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  roleId: 'roleId',
  action: 'action',
  assignedById: 'assignedById',
  startedAt: 'startedAt',
  endedAt: 'endedAt',
  notes: 'notes',
  metadata: 'metadata',
  createdAt: 'createdAt'
};

exports.Prisma.SessionScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  refreshTokenHash: 'refreshTokenHash',
  activeCompanyId: 'activeCompanyId',
  userAgent: 'userAgent',
  ipAddress: 'ipAddress',
  expiresAt: 'expiresAt',
  revokedAt: 'revokedAt',
  createdAt: 'createdAt'
};

exports.Prisma.EmployeeScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  employeeNumber: 'employeeNumber',
  firstNameEn: 'firstNameEn',
  lastNameEn: 'lastNameEn',
  firstNameAr: 'firstNameAr',
  lastNameAr: 'lastNameAr',
  email: 'email',
  phone: 'phone',
  nationality: 'nationality',
  nationalId: 'nationalId',
  iqamaNumber: 'iqamaNumber',
  passportNumber: 'passportNumber',
  gender: 'gender',
  dateOfBirth: 'dateOfBirth',
  hireDate: 'hireDate',
  status: 'status',
  branchId: 'branchId',
  departmentId: 'departmentId',
  jobTitleEn: 'jobTitleEn',
  jobTitleAr: 'jobTitleAr',
  managerId: 'managerId',
  iban: 'iban',
  basicSalary: 'basicSalary',
  housingAllowance: 'housingAllowance',
  transportAllowance: 'transportAllowance',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  deletedAt: 'deletedAt',
  addressLine1: 'addressLine1',
  addressLine2: 'addressLine2',
  bio: 'bio',
  bloodGroup: 'bloodGroup',
  city: 'city',
  contractType: 'contractType',
  country: 'country',
  linkedinUrl: 'linkedinUrl',
  maritalStatus: 'maritalStatus',
  notes: 'notes',
  personalEmail: 'personalEmail',
  personalWebsite: 'personalWebsite',
  phoneSecondary: 'phoneSecondary',
  photoUrl: 'photoUrl',
  postalCode: 'postalCode',
  probationEndDate: 'probationEndDate',
  region: 'region',
  twitterUrl: 'twitterUrl',
  whatsapp: 'whatsapp',
  workforceType: 'workforceType',
  preferredName: 'preferredName',
  employeeCategory: 'employeeCategory',
  employeeType: 'employeeType',
  workLocation: 'workLocation',
  businessUnit: 'businessUnit',
  grade: 'grade',
  costCenter: 'costCenter',
  positionId: 'positionId',
  teamId: 'teamId',
  hrManagerId: 'hrManagerId',
  probationStartDate: 'probationStartDate',
  confirmationDate: 'confirmationDate',
  contractStartDate: 'contractStartDate',
  contractEndDate: 'contractEndDate',
  noticePeriodDays: 'noticePeriodDays',
  workingSchedule: 'workingSchedule',
  iqamaExpiry: 'iqamaExpiry',
  passportExpiry: 'passportExpiry',
  visaType: 'visaType',
  visaExpiry: 'visaExpiry',
  borderNumber: 'borderNumber',
  gosiNumber: 'gosiNumber',
  gosiStatus: 'gosiStatus',
  qiwaContractStatus: 'qiwaContractStatus',
  sponsorName: 'sponsorName',
  professionTitle: 'professionTitle',
  medicalInsuranceNo: 'medicalInsuranceNo',
  medicalInsuranceExpiry: 'medicalInsuranceExpiry',
  otherAllowances: 'otherAllowances',
  salaryCurrency: 'salaryCurrency',
  salaryEffectiveDate: 'salaryEffectiveDate',
  payrollGroup: 'payrollGroup',
  paymentMethod: 'paymentMethod',
  bankName: 'bankName',
  bankAccountNumber: 'bankAccountNumber'
};

exports.Prisma.EmployeeWorkExperienceScalarFieldEnum = {
  id: 'id',
  employeeId: 'employeeId',
  companyName: 'companyName',
  jobTitle: 'jobTitle',
  location: 'location',
  startDate: 'startDate',
  endDate: 'endDate',
  isCurrent: 'isCurrent',
  description: 'description',
  referenceLetterUrl: 'referenceLetterUrl',
  createdAt: 'createdAt'
};

exports.Prisma.EmployeeEmergencyContactScalarFieldEnum = {
  id: 'id',
  employeeId: 'employeeId',
  name: 'name',
  relation: 'relation',
  phone: 'phone',
  email: 'email',
  isPrimary: 'isPrimary'
};

exports.Prisma.EmployeeAttachmentScalarFieldEnum = {
  id: 'id',
  employeeId: 'employeeId',
  title: 'title',
  category: 'category',
  fileUrl: 'fileUrl',
  notes: 'notes',
  issuedAt: 'issuedAt',
  expiresAt: 'expiresAt',
  verificationStatus: 'verificationStatus',
  version: 'version',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeCompensationHistoryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  basicSalary: 'basicSalary',
  housingAllowance: 'housingAllowance',
  transportAllowance: 'transportAllowance',
  otherAllowances: 'otherAllowances',
  currency: 'currency',
  payrollGroup: 'payrollGroup',
  paymentMethod: 'paymentMethod',
  reason: 'reason',
  changedByUserId: 'changedByUserId',
  createdAt: 'createdAt'
};

exports.Prisma.EmployeeLifecycleEventScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  eventType: 'eventType',
  fromStatus: 'fromStatus',
  toStatus: 'toStatus',
  occurredAt: 'occurredAt',
  summary: 'summary',
  metadata: 'metadata',
  actorUserId: 'actorUserId',
  createdAt: 'createdAt'
};

exports.Prisma.AuditEventScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  action: 'action',
  entityType: 'entityType',
  entityId: 'entityId',
  summary: 'summary',
  metadata: 'metadata',
  ipAddress: 'ipAddress',
  createdAt: 'createdAt'
};

exports.Prisma.LeaveTypeScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  paid: 'paid',
  annualQuota: 'annualQuota',
  isActive: 'isActive',
  createdAt: 'createdAt'
};

exports.Prisma.LeavePolicyScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  leaveTypeId: 'leaveTypeId',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  rules: 'rules',
  version: 'version',
  effectiveFrom: 'effectiveFrom',
  isActive: 'isActive'
};

exports.Prisma.LeaveBalanceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  leaveTypeId: 'leaveTypeId',
  year: 'year',
  entitled: 'entitled',
  used: 'used',
  pending: 'pending'
};

exports.Prisma.LeaveRequestScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  leaveTypeId: 'leaveTypeId',
  startDate: 'startDate',
  endDate: 'endDate',
  days: 'days',
  reason: 'reason',
  status: 'status',
  reviewerNote: 'reviewerNote',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceRecordScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  workDate: 'workDate',
  checkInAt: 'checkInAt',
  checkOutAt: 'checkOutAt',
  status: 'status',
  lateMinutes: 'lateMinutes',
  earlyLeaveMinutes: 'earlyLeaveMinutes',
  workedMinutes: 'workedMinutes',
  breakMinutes: 'breakMinutes',
  source: 'source',
  isRemote: 'isRemote',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceSessionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  recordId: 'recordId',
  sessionNo: 'sessionNo',
  startAt: 'startAt',
  endAt: 'endAt',
  kind: 'kind',
  source: 'source',
  createdAt: 'createdAt'
};

exports.Prisma.AttendanceExceptionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  recordId: 'recordId',
  workDate: 'workDate',
  exceptionType: 'exceptionType',
  severity: 'severity',
  status: 'status',
  message: 'message',
  resolvedAt: 'resolvedAt',
  resolvedById: 'resolvedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendancePolicyScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  countryCode: 'countryCode',
  timezone: 'timezone',
  weekendDays: 'weekendDays',
  workStart: 'workStart',
  workEnd: 'workEnd',
  breakMinutes: 'breakMinutes',
  graceInMinutes: 'graceInMinutes',
  graceOutMinutes: 'graceOutMinutes',
  roundToMinutes: 'roundToMinutes',
  weeklyHours: 'weeklyHours',
  flexible: 'flexible',
  remoteAllowed: 'remoteAllowed',
  ramadanWorkStart: 'ramadanWorkStart',
  ramadanWorkEnd: 'ramadanWorkEnd',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  isActive: 'isActive',
  version: 'version',
  rules: 'rules',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OvertimeRequestScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  workDate: 'workDate',
  hours: 'hours',
  plannedHours: 'plannedHours',
  actualHours: 'actualHours',
  otType: 'otType',
  reason: 'reason',
  status: 'status',
  rateMultiplier: 'rateMultiplier',
  approvedById: 'approvedById',
  decidedAt: 'decidedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OvertimePolicyScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  weekdayMultiplier: 'weekdayMultiplier',
  weekendMultiplier: 'weekendMultiplier',
  holidayMultiplier: 'holidayMultiplier',
  nightMultiplier: 'nightMultiplier',
  dailyCapHours: 'dailyCapHours',
  monthlyCapHours: 'monthlyCapHours',
  requiresPreApproval: 'requiresPreApproval',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ShiftDefinitionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  name: 'name',
  code: 'code',
  shiftType: 'shiftType',
  startTime: 'startTime',
  endTime: 'endTime',
  breakMinutes: 'breakMinutes',
  isOvernight: 'isOvernight',
  isActive: 'isActive',
  color: 'color',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ShiftAssignmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  shiftId: 'shiftId',
  workDate: 'workDate',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.ShiftSwapRequestScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  requesterId: 'requesterId',
  counterpartId: 'counterpartId',
  fromShiftId: 'fromShiftId',
  toShiftId: 'toShiftId',
  workDate: 'workDate',
  reason: 'reason',
  status: 'status',
  decidedById: 'decidedById',
  decidedAt: 'decidedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TimesheetScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodStart: 'periodStart',
  periodEnd: 'periodEnd',
  status: 'status',
  totalMinutes: 'totalMinutes',
  submittedAt: 'submittedAt',
  approvedAt: 'approvedAt',
  approvedById: 'approvedById',
  rejectionNote: 'rejectionNote',
  lockedAt: 'lockedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TimesheetEntryScalarFieldEnum = {
  id: 'id',
  timesheetId: 'timesheetId',
  workDate: 'workDate',
  minutes: 'minutes',
  projectCode: 'projectCode',
  clientCode: 'clientCode',
  taskCode: 'taskCode',
  notes: 'notes'
};

exports.Prisma.WorkforcePlanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  year: 'year',
  status: 'status',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WorkforcePlanPositionScalarFieldEnum = {
  id: 'id',
  planId: 'planId',
  departmentId: 'departmentId',
  positionId: 'positionId',
  jobTitle: 'jobTitle',
  approvedHeadcount: 'approvedHeadcount',
  currentHeadcount: 'currentHeadcount',
  plannedHires: 'plannedHires',
  budgetAmount: 'budgetAmount'
};

exports.Prisma.AttendanceDeviceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  name: 'name',
  deviceType: 'deviceType',
  location: 'location',
  branchId: 'branchId',
  provider: 'provider',
  isActive: 'isActive',
  lastSyncAt: 'lastSyncAt',
  status: 'status',
  config: 'config',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceIntegrationLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  deviceId: 'deviceId',
  batchRef: 'batchRef',
  eventCount: 'eventCount',
  status: 'status',
  message: 'message',
  payloadMeta: 'payloadMeta',
  createdAt: 'createdAt'
};

exports.Prisma.GosiConfigScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeRatePct: 'employeeRatePct',
  employerRatePct: 'employerRatePct',
  contributableBase: 'contributableBase',
  effectiveFrom: 'effectiveFrom',
  legalReviewNote: 'legalReviewNote',
  isActive: 'isActive'
};

exports.Prisma.PayrollPeriodScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  year: 'year',
  month: 'month',
  label: 'label',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.PayrollRunScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  periodId: 'periodId',
  status: 'status',
  runType: 'runType',
  notes: 'notes',
  lockedAt: 'lockedAt',
  approvedAt: 'approvedAt',
  exportedAt: 'exportedAt',
  closedAt: 'closedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PayrollRunItemScalarFieldEnum = {
  id: 'id',
  runId: 'runId',
  employeeId: 'employeeId',
  basicSalary: 'basicSalary',
  housingAllowance: 'housingAllowance',
  transportAllowance: 'transportAllowance',
  otherAllowances: 'otherAllowances',
  overtimePay: 'overtimePay',
  adjustments: 'adjustments',
  grossPay: 'grossPay',
  deductions: 'deductions',
  gosiEmployee: 'gosiEmployee',
  gosiEmployer: 'gosiEmployer',
  netPay: 'netPay',
  prorationFactor: 'prorationFactor',
  snapshot: 'snapshot'
};

exports.Prisma.PayslipScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  runId: 'runId',
  employeeId: 'employeeId',
  issuedAt: 'issuedAt',
  payload: 'payload'
};

exports.Prisma.WageFileScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  runId: 'runId',
  format: 'format',
  content: 'content',
  createdAt: 'createdAt'
};

exports.Prisma.ComplianceDocumentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  docType: 'docType',
  documentNo: 'documentNo',
  issuedAt: 'issuedAt',
  expiresAt: 'expiresAt',
  status: 'status',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ComplianceTaskScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  documentId: 'documentId',
  title: 'title',
  dueDate: 'dueDate',
  status: 'status',
  assignee: 'assignee',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AuthorizedSignatoryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  designationEn: 'designationEn',
  designationAr: 'designationAr',
  categories: 'categories',
  signatureUrl: 'signatureUrl',
  isActive: 'isActive',
  validFrom: 'validFrom',
  validTo: 'validTo',
  createdAt: 'createdAt'
};

exports.Prisma.DocumentTemplateScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  category: 'category',
  language: 'language',
  bodyHtml: 'bodyHtml',
  letterhead: 'letterhead',
  version: 'version',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.GeneratedDocumentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  templateId: 'templateId',
  employeeId: 'employeeId',
  signatoryId: 'signatoryId',
  title: 'title',
  language: 'language',
  status: 'status',
  bodyHtml: 'bodyHtml',
  mergeSnapshot: 'mergeSnapshot',
  pdfUrl: 'pdfUrl',
  verificationRef: 'verificationRef',
  contentHash: 'contentHash',
  issuedAt: 'issuedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.KnowledgeDocumentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  folder: 'folder',
  title: 'title',
  language: 'language',
  contentText: 'contentText',
  fileUrl: 'fileUrl',
  confidentiality: 'confidentiality',
  version: 'version',
  effectiveFrom: 'effectiveFrom',
  expiresAt: 'expiresAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.KnowledgeChunkScalarFieldEnum = {
  id: 'id',
  knowledgeDocumentId: 'knowledgeDocumentId',
  companyId: 'companyId',
  chunkIndex: 'chunkIndex',
  content: 'content',
  createdAt: 'createdAt'
};

exports.Prisma.KnowledgeAttachmentScalarFieldEnum = {
  id: 'id',
  knowledgeDocumentId: 'knowledgeDocumentId',
  companyId: 'companyId',
  fileName: 'fileName',
  mimeType: 'mimeType',
  byteSize: 'byteSize',
  storageKey: 'storageKey',
  uploadedById: 'uploadedById',
  createdAt: 'createdAt'
};

exports.Prisma.PolicyAcknowledgmentScalarFieldEnum = {
  id: 'id',
  documentId: 'documentId',
  userId: 'userId',
  acknowledgedAt: 'acknowledgedAt'
};

exports.Prisma.WorkflowDefinitionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  steps: 'steps',
  version: 'version',
  isActive: 'isActive',
  createdAt: 'createdAt'
};

exports.Prisma.WorkflowInstanceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  definitionId: 'definitionId',
  entityType: 'entityType',
  entityId: 'entityId',
  currentStep: 'currentStep',
  status: 'status',
  payload: 'payload',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  assigneeUserId: 'assigneeUserId',
  assigneeRole: 'assigneeRole'
};

exports.Prisma.WorkflowActionScalarFieldEnum = {
  id: 'id',
  instanceId: 'instanceId',
  stepIndex: 'stepIndex',
  actorId: 'actorId',
  action: 'action',
  comment: 'comment',
  createdAt: 'createdAt'
};

exports.Prisma.JobOpeningScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  department: 'department',
  description: 'description',
  requirements: 'requirements',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  benefits: 'benefits',
  campaignCode: 'campaignCode',
  campaignName: 'campaignName',
  closeAt: 'closeAt',
  employmentType: 'employmentType',
  contractType: 'contractType',
  hiringManager: 'hiringManager',
  location: 'location',
  workMode: 'workMode',
  priority: 'priority',
  offerCurrency: 'offerCurrency',
  offerHousing: 'offerHousing',
  offerNotes: 'offerNotes',
  offerSalaryMax: 'offerSalaryMax',
  offerSalaryMin: 'offerSalaryMin',
  offerTransport: 'offerTransport',
  openingsCount: 'openingsCount',
  filledCount: 'filledCount',
  publishAt: 'publishAt',
  responsibilities: 'responsibilities',
  requiredSkills: 'requiredSkills',
  requiredEducation: 'requiredEducation',
  requiredExperience: 'requiredExperience',
  certifications: 'certifications',
  recruitmentBudget: 'recruitmentBudget',
  probationDays: 'probationDays',
  noticePeriodDays: 'noticePeriodDays',
  targetHireDate: 'targetHireDate',
  branchId: 'branchId',
  departmentId: 'departmentId',
  businessUnitId: 'businessUnitId',
  teamId: 'teamId',
  positionId: 'positionId',
  jobGradeId: 'jobGradeId',
  costCenterId: 'costCenterId',
  hiringManagerId: 'hiringManagerId',
  recruiterId: 'recruiterId',
  rejectionReason: 'rejectionReason',
  workflowInstanceId: 'workflowInstanceId',
  deletedAt: 'deletedAt'
};

exports.Prisma.JobCampaignLinkScalarFieldEnum = {
  id: 'id',
  jobId: 'jobId',
  label: 'label',
  channel: 'channel',
  url: 'url',
  utmSource: 'utmSource',
  utmMedium: 'utmMedium',
  utmCampaign: 'utmCampaign',
  isPrimary: 'isPrimary',
  notes: 'notes',
  createdAt: 'createdAt'
};

exports.Prisma.JobAttachmentScalarFieldEnum = {
  id: 'id',
  jobId: 'jobId',
  title: 'title',
  category: 'category',
  fileUrl: 'fileUrl',
  notes: 'notes',
  createdAt: 'createdAt'
};

exports.Prisma.CandidateScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  fullNameEn: 'fullNameEn',
  fullNameAr: 'fullNameAr',
  email: 'email',
  phone: 'phone',
  nationality: 'nationality',
  location: 'location',
  currentEmployer: 'currentEmployer',
  currentTitle: 'currentTitle',
  yearsExperience: 'yearsExperience',
  education: 'education',
  certifications: 'certifications',
  languages: 'languages',
  expectedSalary: 'expectedSalary',
  currentSalary: 'currentSalary',
  noticePeriodDays: 'noticePeriodDays',
  availability: 'availability',
  source: 'source',
  referralName: 'referralName',
  linkedinUrl: 'linkedinUrl',
  portfolioUrl: 'portfolioUrl',
  resumeText: 'resumeText',
  resumeUrl: 'resumeUrl',
  parsedResume: 'parsedResume',
  skills: 'skills',
  tags: 'tags',
  archivedAt: 'archivedAt',
  mergedIntoId: 'mergedIntoId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CandidateDocumentScalarFieldEnum = {
  id: 'id',
  candidateId: 'candidateId',
  title: 'title',
  category: 'category',
  fileUrl: 'fileUrl',
  notes: 'notes',
  createdAt: 'createdAt'
};

exports.Prisma.CandidateNoteScalarFieldEnum = {
  id: 'id',
  candidateId: 'candidateId',
  authorUserId: 'authorUserId',
  body: 'body',
  createdAt: 'createdAt'
};

exports.Prisma.ApplicationScalarFieldEnum = {
  id: 'id',
  jobId: 'jobId',
  candidateId: 'candidateId',
  status: 'status',
  rank: 'rank',
  recruiterId: 'recruiterId',
  hiringManagerId: 'hiringManagerId',
  rejectionReason: 'rejectionReason',
  aiReview: 'aiReview',
  notes: 'notes',
  employeeId: 'employeeId',
  hiredAt: 'hiredAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ApplicationStageHistoryScalarFieldEnum = {
  id: 'id',
  applicationId: 'applicationId',
  fromStatus: 'fromStatus',
  toStatus: 'toStatus',
  reason: 'reason',
  actorUserId: 'actorUserId',
  createdAt: 'createdAt'
};

exports.Prisma.InterviewScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  applicationId: 'applicationId',
  jobId: 'jobId',
  candidateId: 'candidateId',
  round: 'round',
  interviewType: 'interviewType',
  scheduledAt: 'scheduledAt',
  durationMinutes: 'durationMinutes',
  timezone: 'timezone',
  location: 'location',
  meetingUrl: 'meetingUrl',
  panelUserIds: 'panelUserIds',
  status: 'status',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.InterviewEvaluationScalarFieldEnum = {
  id: 'id',
  interviewId: 'interviewId',
  evaluatorUserId: 'evaluatorUserId',
  evaluatorRole: 'evaluatorRole',
  technicalScore: 'technicalScore',
  hrScore: 'hrScore',
  managerScore: 'managerScore',
  overallScore: 'overallScore',
  recommendation: 'recommendation',
  feedback: 'feedback',
  notes: 'notes',
  createdAt: 'createdAt'
};

exports.Prisma.RecruitmentOfferScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  applicationId: 'applicationId',
  jobId: 'jobId',
  candidateId: 'candidateId',
  status: 'status',
  basicSalary: 'basicSalary',
  housingAllowance: 'housingAllowance',
  transportAllowance: 'transportAllowance',
  otherAllowances: 'otherAllowances',
  currency: 'currency',
  employmentType: 'employmentType',
  contractType: 'contractType',
  joiningDate: 'joiningDate',
  probationDays: 'probationDays',
  noticePeriodDays: 'noticePeriodDays',
  workLocation: 'workLocation',
  benefits: 'benefits',
  letterUrl: 'letterUrl',
  expiresAt: 'expiresAt',
  issuedAt: 'issuedAt',
  respondedAt: 'respondedAt',
  responseNote: 'responseNote',
  approvedById: 'approvedById',
  createdById: 'createdById',
  revision: 'revision',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OnboardingTemplateScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  workforceType: 'workforceType',
  employmentType: 'employmentType',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OnboardingTemplateTaskScalarFieldEnum = {
  id: 'id',
  templateId: 'templateId',
  title: 'title',
  description: 'description',
  ownerRole: 'ownerRole',
  dayOffset: 'dayOffset',
  priority: 'priority',
  sortOrder: 'sortOrder'
};

exports.Prisma.OnboardingTaskScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  title: 'title',
  description: 'description',
  owner: 'owner',
  ownerRole: 'ownerRole',
  assignedUserId: 'assignedUserId',
  dueDate: 'dueDate',
  priority: 'priority',
  status: 'status',
  evidenceUrl: 'evidenceUrl',
  completedAt: 'completedAt',
  comments: 'comments',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProbationReviewScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  reviewType: 'reviewType',
  rating: 'rating',
  recommendation: 'recommendation',
  decision: 'decision',
  feedback: 'feedback',
  extensionDays: 'extensionDays',
  reviewerUserId: 'reviewerUserId',
  reviewedAt: 'reviewedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ConfirmationRecordScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  confirmedAt: 'confirmedAt',
  approvedById: 'approvedById',
  letterUrl: 'letterUrl',
  notes: 'notes',
  createdAt: 'createdAt'
};

exports.Prisma.OffboardingCaseScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  reason: 'reason',
  lastWorkingDay: 'lastWorkingDay',
  status: 'status',
  checklist: 'checklist',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AssetScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  assetTag: 'assetTag',
  name: 'name',
  category: 'category',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.AssetAssignmentScalarFieldEnum = {
  id: 'id',
  assetId: 'assetId',
  employeeId: 'employeeId',
  assignedAt: 'assignedAt',
  returnedAt: 'returnedAt'
};

exports.Prisma.TrainingCourseScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  description: 'description',
  category: 'category',
  topics: 'topics',
  difficulty: 'difficulty',
  durationHours: 'durationHours',
  language: 'language',
  instructor: 'instructor',
  provider: 'provider',
  deliveryType: 'deliveryType',
  status: 'status',
  mandatory: 'mandatory',
  capacity: 'capacity',
  cost: 'cost',
  currency: 'currency',
  passScore: 'passScore',
  prerequisites: 'prerequisites',
  materials: 'materials',
  externalUrl: 'externalUrl',
  learningObjectives: 'learningObjectives',
  publishedAt: 'publishedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TrainingRecordScalarFieldEnum = {
  id: 'id',
  courseId: 'courseId',
  employeeId: 'employeeId',
  status: 'status',
  completedAt: 'completedAt'
};

exports.Prisma.CourseCompetencyScalarFieldEnum = {
  id: 'id',
  courseId: 'courseId',
  competencyId: 'competencyId',
  targetLevel: 'targetLevel'
};

exports.Prisma.LearningPathScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  description: 'description',
  pathType: 'pathType',
  departmentId: 'departmentId',
  targetRole: 'targetRole',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LearningPathItemScalarFieldEnum = {
  id: 'id',
  pathId: 'pathId',
  courseId: 'courseId',
  sortOrder: 'sortOrder',
  mandatory: 'mandatory'
};

exports.Prisma.TrainingSessionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  courseId: 'courseId',
  titleEn: 'titleEn',
  startsAt: 'startsAt',
  endsAt: 'endsAt',
  timezone: 'timezone',
  venue: 'venue',
  room: 'room',
  meetingUrl: 'meetingUrl',
  instructor: 'instructor',
  capacity: 'capacity',
  enrolledCount: 'enrolledCount',
  waitlistCount: 'waitlistCount',
  status: 'status',
  materials: 'materials',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TrainingEnrollmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  courseId: 'courseId',
  employeeId: 'employeeId',
  sessionId: 'sessionId',
  status: 'status',
  requestedAt: 'requestedAt',
  decidedAt: 'decidedAt',
  decidedByUserId: 'decidedByUserId',
  decisionNote: 'decisionNote',
  startedAt: 'startedAt',
  completedAt: 'completedAt',
  progressPct: 'progressPct',
  scorePct: 'scorePct',
  passed: 'passed',
  costAmount: 'costAmount',
  developmentActivityId: 'developmentActivityId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TrainingSessionAttendanceScalarFieldEnum = {
  id: 'id',
  sessionId: 'sessionId',
  employeeId: 'employeeId',
  status: 'status',
  notes: 'notes',
  markedAt: 'markedAt'
};

exports.Prisma.LearningAssessmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  courseId: 'courseId',
  titleEn: 'titleEn',
  passScore: 'passScore',
  maxAttempts: 'maxAttempts',
  durationMinutes: 'durationMinutes',
  randomize: 'randomize',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LearningQuestionScalarFieldEnum = {
  id: 'id',
  assessmentId: 'assessmentId',
  questionType: 'questionType',
  prompt: 'prompt',
  options: 'options',
  correctKeys: 'correctKeys',
  points: 'points',
  sortOrder: 'sortOrder'
};

exports.Prisma.LearningAttemptScalarFieldEnum = {
  id: 'id',
  assessmentId: 'assessmentId',
  enrollmentId: 'enrollmentId',
  employeeId: 'employeeId',
  attemptNo: 'attemptNo',
  answers: 'answers',
  scorePct: 'scorePct',
  passed: 'passed',
  submittedAt: 'submittedAt'
};

exports.Prisma.TrainingCertificateScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  courseId: 'courseId',
  certificateNo: 'certificateNo',
  titleEn: 'titleEn',
  issuedAt: 'issuedAt',
  expiresAt: 'expiresAt',
  verificationCode: 'verificationCode',
  payload: 'payload',
  createdAt: 'createdAt'
};

exports.Prisma.MandatoryTrainingAssignmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  courseId: 'courseId',
  scopeType: 'scopeType',
  scopeId: 'scopeId',
  dueDate: 'dueDate',
  createdAt: 'createdAt'
};

exports.Prisma.TrainingBudgetScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  year: 'year',
  departmentId: 'departmentId',
  nameEn: 'nameEn',
  allocatedAmount: 'allocatedAmount',
  spentAmount: 'spentAmount',
  currency: 'currency',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TrainingBudgetSpendScalarFieldEnum = {
  id: 'id',
  budgetId: 'budgetId',
  enrollmentId: 'enrollmentId',
  amount: 'amount',
  description: 'description',
  spentAt: 'spentAt'
};

exports.Prisma.EngagementCampaignScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  category: 'category',
  objective: 'objective',
  ownerUserId: 'ownerUserId',
  audienceType: 'audienceType',
  audienceRef: 'audienceRef',
  startDate: 'startDate',
  endDate: 'endDate',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EngagementSurveyScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  campaignId: 'campaignId',
  code: 'code',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  description: 'description',
  surveyType: 'surveyType',
  privacyMode: 'privacyMode',
  minResponses: 'minResponses',
  instructions: 'instructions',
  startDate: 'startDate',
  endDate: 'endDate',
  status: 'status',
  isPulse: 'isPulse',
  pulseCadenceDays: 'pulseCadenceDays',
  lastPulseAt: 'lastPulseAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SurveyQuestionScalarFieldEnum = {
  id: 'id',
  surveyId: 'surveyId',
  section: 'section',
  sortOrder: 'sortOrder',
  prompt: 'prompt',
  questionType: 'questionType',
  options: 'options',
  required: 'required',
  scaleMin: 'scaleMin',
  scaleMax: 'scaleMax'
};

exports.Prisma.SurveyInvitationScalarFieldEnum = {
  id: 'id',
  surveyId: 'surveyId',
  employeeId: 'employeeId',
  status: 'status',
  invitedAt: 'invitedAt',
  completedAt: 'completedAt',
  receiptHash: 'receiptHash'
};

exports.Prisma.SurveyResponseScalarFieldEnum = {
  id: 'id',
  surveyId: 'surveyId',
  employeeId: 'employeeId',
  answers: 'answers',
  submittedDay: 'submittedDay',
  submittedAt: 'submittedAt'
};

exports.Prisma.RecognitionEventScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  fromEmployeeId: 'fromEmployeeId',
  toEmployeeId: 'toEmployeeId',
  sourceType: 'sourceType',
  category: 'category',
  valuesTags: 'valuesTags',
  message: 'message',
  visibility: 'visibility',
  status: 'status',
  pointsAwarded: 'pointsAwarded',
  createdAt: 'createdAt'
};

exports.Prisma.PointsLedgerEntryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  delta: 'delta',
  reason: 'reason',
  refType: 'refType',
  refId: 'refId',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt'
};

exports.Prisma.RewardCatalogItemScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  category: 'category',
  description: 'description',
  pointsCost: 'pointsCost',
  inventory: 'inventory',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RewardRedemptionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  itemId: 'itemId',
  pointsSpent: 'pointsSpent',
  status: 'status',
  decidedAt: 'decidedAt',
  decidedByUserId: 'decidedByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EngagementActionPlanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  surveyId: 'surveyId',
  titleEn: 'titleEn',
  findingSummary: 'findingSummary',
  ownerUserId: 'ownerUserId',
  departmentId: 'departmentId',
  dueDate: 'dueDate',
  status: 'status',
  progressPct: 'progressPct',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.MilestoneRuleScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  triggerType: 'triggerType',
  yearsOfService: 'yearsOfService',
  pointsAward: 'pointsAward',
  templateMessage: 'templateMessage',
  isActive: 'isActive',
  createdAt: 'createdAt'
};

exports.Prisma.TrainingProgramScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  description: 'description',
  slug: 'slug',
  isPublished: 'isPublished',
  passScore: 'passScore',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TrainingModuleScalarFieldEnum = {
  id: 'id',
  programId: 'programId',
  sortOrder: 'sortOrder',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  summary: 'summary',
  pdfUrl: 'pdfUrl',
  pdfFileName: 'pdfFileName',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TrainingQuizQuestionScalarFieldEnum = {
  id: 'id',
  programId: 'programId',
  relatedModule: 'relatedModule',
  questionText: 'questionText',
  correctAnswer: 'correctAnswer',
  sortOrder: 'sortOrder'
};

exports.Prisma.TrainingLearnerAccessScalarFieldEnum = {
  id: 'id',
  programId: 'programId',
  email: 'email',
  passwordHash: 'passwordHash',
  fullName: 'fullName',
  tempPassword: 'tempPassword',
  expiresAt: 'expiresAt',
  isActive: 'isActive',
  createdAt: 'createdAt'
};

exports.Prisma.TrainingLearnerProgressScalarFieldEnum = {
  id: 'id',
  accessId: 'accessId',
  currentStep: 'currentStep',
  module1DoneAt: 'module1DoneAt',
  module2DoneAt: 'module2DoneAt',
  module3DoneAt: 'module3DoneAt',
  quizScorePct: 'quizScorePct',
  quizPassed: 'quizPassed',
  quizAnswers: 'quizAnswers',
  completedAt: 'completedAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PerformanceGoalScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  level: 'level',
  departmentId: 'departmentId',
  teamId: 'teamId',
  parentGoalId: 'parentGoalId',
  cycleId: 'cycleId',
  title: 'title',
  description: 'description',
  cycle: 'cycle',
  goalType: 'goalType',
  targetValue: 'targetValue',
  currentValue: 'currentValue',
  unit: 'unit',
  weight: 'weight',
  progress: 'progress',
  score: 'score',
  dueDate: 'dueDate',
  status: 'status',
  approvalStatus: 'approvalStatus',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.GoalKeyResultScalarFieldEnum = {
  id: 'id',
  goalId: 'goalId',
  title: 'title',
  targetValue: 'targetValue',
  currentValue: 'currentValue',
  unit: 'unit',
  progress: 'progress',
  weight: 'weight',
  status: 'status',
  dueDate: 'dueDate',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PerformanceCycleScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  cycleType: 'cycleType',
  year: 'year',
  startDate: 'startDate',
  endDate: 'endDate',
  selfDueAt: 'selfDueAt',
  managerDueAt: 'managerDueAt',
  hrDueAt: 'hrDueAt',
  status: 'status',
  template: 'template',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PerformanceReviewScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  cycleId: 'cycleId',
  employeeId: 'employeeId',
  managerId: 'managerId',
  status: 'status',
  selfScore: 'selfScore',
  managerScore: 'managerScore',
  peerScore: 'peerScore',
  hrScore: 'hrScore',
  overallScore: 'overallScore',
  calibratedScore: 'calibratedScore',
  ratingLabel: 'ratingLabel',
  selfComments: 'selfComments',
  managerComments: 'managerComments',
  hrComments: 'hrComments',
  employeeAckAt: 'employeeAckAt',
  finalizedAt: 'finalizedAt',
  finalizedById: 'finalizedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PerformanceFeedbackScalarFieldEnum = {
  id: 'id',
  reviewId: 'reviewId',
  feedbackType: 'feedbackType',
  reviewerEmpId: 'reviewerEmpId',
  reviewerUserId: 'reviewerUserId',
  score: 'score',
  comments: 'comments',
  answers: 'answers',
  isConfidential: 'isConfidential',
  submittedAt: 'submittedAt',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CompetencyScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  category: 'category',
  description: 'description',
  maxLevel: 'maxLevel',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CompetencyLevelScalarFieldEnum = {
  id: 'id',
  competencyId: 'competencyId',
  level: 'level',
  nameEn: 'nameEn',
  description: 'description'
};

exports.Prisma.PositionCompetencyScalarFieldEnum = {
  id: 'id',
  positionId: 'positionId',
  competencyId: 'competencyId',
  requiredLevel: 'requiredLevel',
  weight: 'weight'
};

exports.Prisma.EmployeeCompetencyAssessmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  competencyId: 'competencyId',
  assessedLevel: 'assessedLevel',
  targetLevel: 'targetLevel',
  assessedById: 'assessedById',
  notes: 'notes',
  assessedAt: 'assessedAt'
};

exports.Prisma.CalibrationSessionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  cycleId: 'cycleId',
  nameEn: 'nameEn',
  status: 'status',
  notes: 'notes',
  heldAt: 'heldAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CalibrationAdjustmentScalarFieldEnum = {
  id: 'id',
  sessionId: 'sessionId',
  reviewId: 'reviewId',
  originalScore: 'originalScore',
  adjustedScore: 'adjustedScore',
  comments: 'comments',
  adjustedByUserId: 'adjustedByUserId',
  createdAt: 'createdAt'
};

exports.Prisma.PerformanceImprovementPlanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  managerId: 'managerId',
  title: 'title',
  issueSummary: 'issueSummary',
  objectives: 'objectives',
  status: 'status',
  startDate: 'startDate',
  endDate: 'endDate',
  employeeAckAt: 'employeeAckAt',
  outcomeNotes: 'outcomeNotes',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PipCheckpointScalarFieldEnum = {
  id: 'id',
  pipId: 'pipId',
  title: 'title',
  dueDate: 'dueDate',
  status: 'status',
  notes: 'notes',
  reviewedAt: 'reviewedAt',
  createdAt: 'createdAt'
};

exports.Prisma.DevelopmentPlanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  title: 'title',
  careerGoal: 'careerGoal',
  status: 'status',
  targetRole: 'targetRole',
  promotionReady: 'promotionReady',
  successionReady: 'successionReady',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DevelopmentActivityScalarFieldEnum = {
  id: 'id',
  planId: 'planId',
  title: 'title',
  activityType: 'activityType',
  status: 'status',
  dueDate: 'dueDate',
  completedAt: 'completedAt',
  notes: 'notes',
  createdAt: 'createdAt'
};

exports.Prisma.CompensationRecommendationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  reviewId: 'reviewId',
  recType: 'recType',
  recommendedPct: 'recommendedPct',
  recommendedAmount: 'recommendedAmount',
  currency: 'currency',
  rationale: 'rationale',
  status: 'status',
  salaryRevisionId: 'salaryRevisionId',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ExpenseClaimScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  title: 'title',
  amount: 'amount',
  currency: 'currency',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeCaseScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  caseType: 'caseType',
  title: 'title',
  severity: 'severity',
  status: 'status',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.HrDecisionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  decisionType: 'decisionType',
  titleEn: 'titleEn',
  titleAr: 'titleAr',
  status: 'status',
  reason: 'reason',
  effectiveDate: 'effectiveDate',
  details: 'details',
  employeeJustification: 'employeeJustification',
  managerJustification: 'managerJustification',
  hrNotes: 'hrNotes',
  amount: 'amount',
  currency: 'currency',
  autoTransitionAt: 'autoTransitionAt',
  submittedAt: 'submittedAt',
  decidedAt: 'decidedAt',
  appliedAt: 'appliedAt',
  createdByUserId: 'createdByUserId',
  decidedByUserId: 'decidedByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.HrDecisionStepScalarFieldEnum = {
  id: 'id',
  decisionId: 'decisionId',
  stepKey: 'stepKey',
  labelEn: 'labelEn',
  labelAr: 'labelAr',
  status: 'status',
  actorUserId: 'actorUserId',
  actorName: 'actorName',
  note: 'note',
  completedAt: 'completedAt',
  sortOrder: 'sortOrder',
  createdAt: 'createdAt'
};

exports.Prisma.HrDecisionCommentScalarFieldEnum = {
  id: 'id',
  decisionId: 'decisionId',
  authorUserId: 'authorUserId',
  authorName: 'authorName',
  body: 'body',
  createdAt: 'createdAt'
};

exports.Prisma.HrDecisionFileScalarFieldEnum = {
  id: 'id',
  decisionId: 'decisionId',
  mediaId: 'mediaId',
  url: 'url',
  originalName: 'originalName',
  mimeType: 'mimeType',
  uploadedById: 'uploadedById',
  createdAt: 'createdAt'
};

exports.Prisma.SupportTicketScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  subject: 'subject',
  description: 'description',
  requester: 'requester',
  department: 'department',
  category: 'category',
  priority: 'priority',
  assignee: 'assignee',
  status: 'status',
  sla: 'sla',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AiConversationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  title: 'title',
  createdAt: 'createdAt'
};

exports.Prisma.AiMessageScalarFieldEnum = {
  id: 'id',
  conversationId: 'conversationId',
  role: 'role',
  content: 'content',
  toolCalls: 'toolCalls',
  createdAt: 'createdAt'
};

exports.Prisma.WhatsappConversationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  contactName: 'contactName',
  phone: 'phone',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WhatsappMessageScalarFieldEnum = {
  id: 'id',
  conversationId: 'conversationId',
  direction: 'direction',
  body: 'body',
  status: 'status',
  providerId: 'providerId',
  createdAt: 'createdAt'
};

exports.Prisma.AutomationRuleScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  name: 'name',
  triggerType: 'triggerType',
  channel: 'channel',
  templateKey: 'templateKey',
  isActive: 'isActive',
  config: 'config',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AppNotificationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  title: 'title',
  body: 'body',
  href: 'href',
  readAt: 'readAt',
  createdAt: 'createdAt'
};

exports.Prisma.NotificationDeliveryScalarFieldEnum = {
  id: 'id',
  notificationId: 'notificationId',
  companyId: 'companyId',
  userId: 'userId',
  channel: 'channel',
  templateCode: 'templateCode',
  title: 'title',
  body: 'body',
  href: 'href',
  status: 'status',
  attempts: 'attempts',
  lastError: 'lastError',
  nextRetryAt: 'nextRetryAt',
  dedupeKey: 'dedupeKey',
  sentAt: 'sentAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LeaveLedgerEntryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  leaveTypeId: 'leaveTypeId',
  year: 'year',
  entryType: 'entryType',
  amount: 'amount',
  balanceAfter: 'balanceAfter',
  effectiveDate: 'effectiveDate',
  periodKey: 'periodKey',
  reason: 'reason',
  actorUserId: 'actorUserId',
  dryRun: 'dryRun',
  metadata: 'metadata',
  createdAt: 'createdAt'
};

exports.Prisma.FinalSettlementScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  lastWorkingDay: 'lastWorkingDay',
  yearsOfService: 'yearsOfService',
  basicSalary: 'basicSalary',
  eosAmount: 'eosAmount',
  unpaidLeaveDays: 'unpaidLeaveDays',
  unpaidLeaveDeduction: 'unpaidLeaveDeduction',
  netPayable: 'netPayable',
  formulaNotes: 'formulaNotes',
  calculatedById: 'calculatedById',
  createdAt: 'createdAt'
};

exports.Prisma.AttendancePunchEventScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  attendanceRecordId: 'attendanceRecordId',
  eventType: 'eventType',
  originalPunchedAt: 'originalPunchedAt',
  punchedAtUtc: 'punchedAtUtc',
  timezoneOffsetMin: 'timezoneOffsetMin',
  receivedAt: 'receivedAt',
  sourceSystem: 'sourceSystem',
  deviceId: 'deviceId',
  deviceEventRef: 'deviceEventRef',
  importBatchId: 'importBatchId',
  verificationStatus: 'verificationStatus',
  sourceMetadata: 'sourceMetadata',
  notes: 'notes',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt'
};

exports.Prisma.ComplianceExpiryAlertScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  documentId: 'documentId',
  thresholdDays: 'thresholdDays',
  alertKey: 'alertKey',
  title: 'title',
  body: 'body',
  channel: 'channel',
  sentAt: 'sentAt',
  acknowledgedAt: 'acknowledgedAt',
  createdAt: 'createdAt'
};

exports.Prisma.RequestNumberSequenceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  prefix: 'prefix',
  year: 'year',
  lastValue: 'lastValue',
  updatedAt: 'updatedAt'
};

exports.Prisma.ServiceCategoryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  sortOrder: 'sortOrder',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ServiceDefinitionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  categoryId: 'categoryId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  descriptionEn: 'descriptionEn',
  descriptionAr: 'descriptionAr',
  formSchema: 'formSchema',
  workflowCode: 'workflowCode',
  defaultSlaHours: 'defaultSlaHours',
  defaultPriority: 'defaultPriority',
  requiresFulfillment: 'requiresFulfillment',
  initialFulfillmentStatus: 'initialFulfillmentStatus',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ServiceEligibilityRuleScalarFieldEnum = {
  id: 'id',
  policyVersionId: 'policyVersionId',
  ruleKey: 'ruleKey',
  ruleValue: 'ruleValue',
  createdAt: 'createdAt'
};

exports.Prisma.ServicePolicyVersionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  definitionId: 'definitionId',
  version: 'version',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  rules: 'rules',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  isActive: 'isActive',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  definitionId: 'definitionId',
  policyVersionId: 'policyVersionId',
  requestNumber: 'requestNumber',
  categoryCode: 'categoryCode',
  serviceCode: 'serviceCode',
  status: 'status',
  fulfillmentStatus: 'fulfillmentStatus',
  priority: 'priority',
  submittedAt: 'submittedAt',
  requestedEffectiveAt: 'requestedEffectiveAt',
  description: 'description',
  payload: 'payload',
  eligibilitySnapshot: 'eligibilitySnapshot',
  assignedOfficerId: 'assignedOfficerId',
  workflowInstanceId: 'workflowInstanceId',
  slaDueAt: 'slaDueAt',
  relatedLeaveRequestId: 'relatedLeaveRequestId',
  relatedDocumentId: 'relatedDocumentId',
  relatedAttendanceId: 'relatedAttendanceId',
  relatedFinanceRef: 'relatedFinanceRef',
  createdByUserId: 'createdByUserId',
  updatedByUserId: 'updatedByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ServiceRequestAssignmentScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  assigneeId: 'assigneeId',
  assignedById: 'assignedById',
  note: 'note',
  active: 'active',
  createdAt: 'createdAt',
  endedAt: 'endedAt'
};

exports.Prisma.ServiceRequestAttachmentScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  fileName: 'fileName',
  mimeType: 'mimeType',
  sizeBytes: 'sizeBytes',
  storageKey: 'storageKey',
  uploadedById: 'uploadedById',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestCommentScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  authorUserId: 'authorUserId',
  body: 'body',
  isInternal: 'isInternal',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestEscalationScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  reason: 'reason',
  escalatedTo: 'escalatedTo',
  escalatedById: 'escalatedById',
  resolvedAt: 'resolvedAt',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestEventScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  actorUserId: 'actorUserId',
  eventType: 'eventType',
  fromStatus: 'fromStatus',
  toStatus: 'toStatus',
  summary: 'summary',
  metadata: 'metadata',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestFeedbackScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  rating: 'rating',
  comment: 'comment',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestFulfillmentScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  kind: 'kind',
  status: 'status',
  payload: 'payload',
  evidenceKey: 'evidenceKey',
  recordedById: 'recordedById',
  createdAt: 'createdAt'
};

exports.Prisma.ServiceRequestSlaScalarFieldEnum = {
  id: 'id',
  requestId: 'requestId',
  targetHours: 'targetHours',
  dueAt: 'dueAt',
  breachedAt: 'breachedAt',
  createdAt: 'createdAt'
};

exports.Prisma.SalaryStructureScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  description: 'description',
  currency: 'currency',
  version: 'version',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SalaryStructureComponentScalarFieldEnum = {
  id: 'id',
  structureId: 'structureId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  componentType: 'componentType',
  calcMethod: 'calcMethod',
  calcBase: 'calcBase',
  amount: 'amount',
  percent: 'percent',
  currency: 'currency',
  sortOrder: 'sortOrder',
  isRecurring: 'isRecurring',
  taxable: 'taxable',
  gosiEligible: 'gosiEligible',
  wpsInclude: 'wpsInclude',
  payrollInclude: 'payrollInclude',
  prorate: 'prorate',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeSalaryAssignmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  structureId: 'structureId',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  createdAt: 'createdAt'
};

exports.Prisma.SalaryRevisionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  structureId: 'structureId',
  status: 'status',
  reason: 'reason',
  effectiveFrom: 'effectiveFrom',
  retroactive: 'retroactive',
  previousBasic: 'previousBasic',
  previousHousing: 'previousHousing',
  previousTransport: 'previousTransport',
  previousOther: 'previousOther',
  newBasic: 'newBasic',
  newHousing: 'newHousing',
  newTransport: 'newTransport',
  newOther: 'newOther',
  currency: 'currency',
  submittedAt: 'submittedAt',
  approvedAt: 'approvedAt',
  appliedAt: 'appliedAt',
  approvedByUserId: 'approvedByUserId',
  createdByUserId: 'createdByUserId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PayrollAdjustmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  runId: 'runId',
  adjType: 'adjType',
  code: 'code',
  description: 'description',
  amount: 'amount',
  status: 'status',
  periodYear: 'periodYear',
  periodMonth: 'periodMonth',
  createdAt: 'createdAt',
  appliedAt: 'appliedAt'
};

exports.Prisma.BenefitPlanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  category: 'category',
  employerCost: 'employerCost',
  employeeCost: 'employeeCost',
  currency: 'currency',
  payrollDeduct: 'payrollDeduct',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeBenefitScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  planId: 'planId',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  employeeCost: 'employeeCost',
  employerCost: 'employerCost',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.EmployeeLoanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  serviceRequestId: 'serviceRequestId',
  loanType: 'loanType',
  principal: 'principal',
  remaining: 'remaining',
  installmentAmount: 'installmentAmount',
  installmentsTotal: 'installmentsTotal',
  installmentsPaid: 'installmentsPaid',
  currency: 'currency',
  status: 'status',
  startDate: 'startDate',
  reference: 'reference',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LoanInstallmentScalarFieldEnum = {
  id: 'id',
  loanId: 'loanId',
  sequence: 'sequence',
  dueDate: 'dueDate',
  amount: 'amount',
  status: 'status',
  payrollRunId: 'payrollRunId',
  deductedAt: 'deductedAt',
  createdAt: 'createdAt'
};

exports.Prisma.WorkflowDelegationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  fromUserId: 'fromUserId',
  toUserId: 'toUserId',
  startsAt: 'startsAt',
  endsAt: 'endsAt',
  reason: 'reason',
  isActive: 'isActive',
  createdAt: 'createdAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.JsonNullValueInput = {
  JsonNull: Prisma.JsonNull
};

exports.Prisma.NullableJsonNullValueInput = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull
};

exports.Prisma.QueryMode = {
  default: 'default',
  insensitive: 'insensitive'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};

exports.Prisma.JsonNullValueFilter = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull,
  AnyNull: Prisma.AnyNull
};
exports.MembershipStatus = exports.$Enums.MembershipStatus = {
  ACTIVE: 'ACTIVE',
  INVITED: 'INVITED',
  SUSPENDED: 'SUSPENDED'
};

exports.EmploymentStatus = exports.$Enums.EmploymentStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  PROBATION: 'PROBATION',
  ON_LEAVE: 'ON_LEAVE',
  SUSPENDED: 'SUSPENDED',
  TERMINATED: 'TERMINATED',
  ARCHIVED: 'ARCHIVED'
};

exports.WorkforceType = exports.$Enums.WorkforceType = {
  SAUDI: 'SAUDI',
  EXPAT: 'EXPAT'
};

exports.AuditAction = exports.$Enums.AuditAction = {
  CREATE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  EXPORT: 'EXPORT',
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
  VIEW: 'VIEW',
  SWITCH_COMPANY: 'SWITCH_COMPANY',
  AI_TOOL: 'AI_TOOL'
};

exports.RequestStatus = exports.$Enums.RequestStatus = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED'
};

exports.PayrollRunStatus = exports.$Enums.PayrollRunStatus = {
  DRAFT: 'DRAFT',
  CALCULATED: 'CALCULATED',
  IN_REVIEW: 'IN_REVIEW',
  APPROVED: 'APPROVED',
  LOCKED: 'LOCKED',
  EXPORTED: 'EXPORTED',
  CLOSED: 'CLOSED'
};

exports.DocumentStatus = exports.$Enums.DocumentStatus = {
  DRAFT: 'DRAFT',
  IN_REVIEW: 'IN_REVIEW',
  APPROVED: 'APPROVED',
  AWAITING_SIGNATURE: 'AWAITING_SIGNATURE',
  SIGNED: 'SIGNED',
  ISSUED: 'ISSUED',
  ARCHIVED: 'ARCHIVED',
  REVOKED: 'REVOKED'
};

exports.WorkflowStatus = exports.$Enums.WorkflowStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED'
};

exports.ServiceFulfillmentStatus = exports.$Enums.ServiceFulfillmentStatus = {
  NOT_REQUIRED: 'NOT_REQUIRED',
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  AWAITING_BOOKING: 'AWAITING_BOOKING',
  AWAITING_SIGNATURE: 'AWAITING_SIGNATURE',
  AWAITING_DISBURSEMENT: 'AWAITING_DISBURSEMENT',
  DONE: 'DONE',
  FAILED: 'FAILED'
};

exports.ServiceRequestStatus = exports.$Enums.ServiceRequestStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_VALIDATION: 'UNDER_VALIDATION',
  CLARIFICATION_REQUIRED: 'CLARIFICATION_REQUIRED',
  AWAITING_APPROVAL: 'AWAITING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
  ASSIGNED_FOR_FULFILLMENT: 'ASSIGNED_FOR_FULFILLMENT',
  IN_PROGRESS: 'IN_PROGRESS',
  FULFILLED: 'FULFILLED',
  ACK_PENDING: 'ACK_PENDING',
  COMPLETED: 'COMPLETED',
  CANCELED: 'CANCELED',
  REOPENED: 'REOPENED',
  ESCALATED: 'ESCALATED'
};

exports.Prisma.ModelName = {
  Organization: 'Organization',
  Company: 'Company',
  AnalyticsSavedReport: 'AnalyticsSavedReport',
  AnalyticsInsight: 'AnalyticsInsight',
  MediaAsset: 'MediaAsset',
  CompanyBrandAsset: 'CompanyBrandAsset',
  Branch: 'Branch',
  Department: 'Department',
  BusinessUnit: 'BusinessUnit',
  Team: 'Team',
  JobGrade: 'JobGrade',
  CostCenter: 'CostCenter',
  Position: 'Position',
  EmployeeTransfer: 'EmployeeTransfer',
  User: 'User',
  Role: 'Role',
  Permission: 'Permission',
  RolePermission: 'RolePermission',
  CompanyMembership: 'CompanyMembership',
  AccessAssignmentLog: 'AccessAssignmentLog',
  Session: 'Session',
  Employee: 'Employee',
  EmployeeWorkExperience: 'EmployeeWorkExperience',
  EmployeeEmergencyContact: 'EmployeeEmergencyContact',
  EmployeeAttachment: 'EmployeeAttachment',
  EmployeeCompensationHistory: 'EmployeeCompensationHistory',
  EmployeeLifecycleEvent: 'EmployeeLifecycleEvent',
  AuditEvent: 'AuditEvent',
  LeaveType: 'LeaveType',
  LeavePolicy: 'LeavePolicy',
  LeaveBalance: 'LeaveBalance',
  LeaveRequest: 'LeaveRequest',
  AttendanceRecord: 'AttendanceRecord',
  AttendanceSession: 'AttendanceSession',
  AttendanceException: 'AttendanceException',
  AttendancePolicy: 'AttendancePolicy',
  OvertimeRequest: 'OvertimeRequest',
  OvertimePolicy: 'OvertimePolicy',
  ShiftDefinition: 'ShiftDefinition',
  ShiftAssignment: 'ShiftAssignment',
  ShiftSwapRequest: 'ShiftSwapRequest',
  Timesheet: 'Timesheet',
  TimesheetEntry: 'TimesheetEntry',
  WorkforcePlan: 'WorkforcePlan',
  WorkforcePlanPosition: 'WorkforcePlanPosition',
  AttendanceDevice: 'AttendanceDevice',
  AttendanceIntegrationLog: 'AttendanceIntegrationLog',
  GosiConfig: 'GosiConfig',
  PayrollPeriod: 'PayrollPeriod',
  PayrollRun: 'PayrollRun',
  PayrollRunItem: 'PayrollRunItem',
  Payslip: 'Payslip',
  WageFile: 'WageFile',
  ComplianceDocument: 'ComplianceDocument',
  ComplianceTask: 'ComplianceTask',
  AuthorizedSignatory: 'AuthorizedSignatory',
  DocumentTemplate: 'DocumentTemplate',
  GeneratedDocument: 'GeneratedDocument',
  KnowledgeDocument: 'KnowledgeDocument',
  KnowledgeChunk: 'KnowledgeChunk',
  KnowledgeAttachment: 'KnowledgeAttachment',
  PolicyAcknowledgment: 'PolicyAcknowledgment',
  WorkflowDefinition: 'WorkflowDefinition',
  WorkflowInstance: 'WorkflowInstance',
  WorkflowAction: 'WorkflowAction',
  JobOpening: 'JobOpening',
  JobCampaignLink: 'JobCampaignLink',
  JobAttachment: 'JobAttachment',
  Candidate: 'Candidate',
  CandidateDocument: 'CandidateDocument',
  CandidateNote: 'CandidateNote',
  Application: 'Application',
  ApplicationStageHistory: 'ApplicationStageHistory',
  Interview: 'Interview',
  InterviewEvaluation: 'InterviewEvaluation',
  RecruitmentOffer: 'RecruitmentOffer',
  OnboardingTemplate: 'OnboardingTemplate',
  OnboardingTemplateTask: 'OnboardingTemplateTask',
  OnboardingTask: 'OnboardingTask',
  ProbationReview: 'ProbationReview',
  ConfirmationRecord: 'ConfirmationRecord',
  OffboardingCase: 'OffboardingCase',
  Asset: 'Asset',
  AssetAssignment: 'AssetAssignment',
  TrainingCourse: 'TrainingCourse',
  TrainingRecord: 'TrainingRecord',
  CourseCompetency: 'CourseCompetency',
  LearningPath: 'LearningPath',
  LearningPathItem: 'LearningPathItem',
  TrainingSession: 'TrainingSession',
  TrainingEnrollment: 'TrainingEnrollment',
  TrainingSessionAttendance: 'TrainingSessionAttendance',
  LearningAssessment: 'LearningAssessment',
  LearningQuestion: 'LearningQuestion',
  LearningAttempt: 'LearningAttempt',
  TrainingCertificate: 'TrainingCertificate',
  MandatoryTrainingAssignment: 'MandatoryTrainingAssignment',
  TrainingBudget: 'TrainingBudget',
  TrainingBudgetSpend: 'TrainingBudgetSpend',
  EngagementCampaign: 'EngagementCampaign',
  EngagementSurvey: 'EngagementSurvey',
  SurveyQuestion: 'SurveyQuestion',
  SurveyInvitation: 'SurveyInvitation',
  SurveyResponse: 'SurveyResponse',
  RecognitionEvent: 'RecognitionEvent',
  PointsLedgerEntry: 'PointsLedgerEntry',
  RewardCatalogItem: 'RewardCatalogItem',
  RewardRedemption: 'RewardRedemption',
  EngagementActionPlan: 'EngagementActionPlan',
  MilestoneRule: 'MilestoneRule',
  TrainingProgram: 'TrainingProgram',
  TrainingModule: 'TrainingModule',
  TrainingQuizQuestion: 'TrainingQuizQuestion',
  TrainingLearnerAccess: 'TrainingLearnerAccess',
  TrainingLearnerProgress: 'TrainingLearnerProgress',
  PerformanceGoal: 'PerformanceGoal',
  GoalKeyResult: 'GoalKeyResult',
  PerformanceCycle: 'PerformanceCycle',
  PerformanceReview: 'PerformanceReview',
  PerformanceFeedback: 'PerformanceFeedback',
  Competency: 'Competency',
  CompetencyLevel: 'CompetencyLevel',
  PositionCompetency: 'PositionCompetency',
  EmployeeCompetencyAssessment: 'EmployeeCompetencyAssessment',
  CalibrationSession: 'CalibrationSession',
  CalibrationAdjustment: 'CalibrationAdjustment',
  PerformanceImprovementPlan: 'PerformanceImprovementPlan',
  PipCheckpoint: 'PipCheckpoint',
  DevelopmentPlan: 'DevelopmentPlan',
  DevelopmentActivity: 'DevelopmentActivity',
  CompensationRecommendation: 'CompensationRecommendation',
  ExpenseClaim: 'ExpenseClaim',
  EmployeeCase: 'EmployeeCase',
  HrDecision: 'HrDecision',
  HrDecisionStep: 'HrDecisionStep',
  HrDecisionComment: 'HrDecisionComment',
  HrDecisionFile: 'HrDecisionFile',
  SupportTicket: 'SupportTicket',
  AiConversation: 'AiConversation',
  AiMessage: 'AiMessage',
  WhatsappConversation: 'WhatsappConversation',
  WhatsappMessage: 'WhatsappMessage',
  AutomationRule: 'AutomationRule',
  AppNotification: 'AppNotification',
  NotificationDelivery: 'NotificationDelivery',
  LeaveLedgerEntry: 'LeaveLedgerEntry',
  FinalSettlement: 'FinalSettlement',
  AttendancePunchEvent: 'AttendancePunchEvent',
  ComplianceExpiryAlert: 'ComplianceExpiryAlert',
  RequestNumberSequence: 'RequestNumberSequence',
  ServiceCategory: 'ServiceCategory',
  ServiceDefinition: 'ServiceDefinition',
  ServiceEligibilityRule: 'ServiceEligibilityRule',
  ServicePolicyVersion: 'ServicePolicyVersion',
  ServiceRequest: 'ServiceRequest',
  ServiceRequestAssignment: 'ServiceRequestAssignment',
  ServiceRequestAttachment: 'ServiceRequestAttachment',
  ServiceRequestComment: 'ServiceRequestComment',
  ServiceRequestEscalation: 'ServiceRequestEscalation',
  ServiceRequestEvent: 'ServiceRequestEvent',
  ServiceRequestFeedback: 'ServiceRequestFeedback',
  ServiceRequestFulfillment: 'ServiceRequestFulfillment',
  ServiceRequestSla: 'ServiceRequestSla',
  SalaryStructure: 'SalaryStructure',
  SalaryStructureComponent: 'SalaryStructureComponent',
  EmployeeSalaryAssignment: 'EmployeeSalaryAssignment',
  SalaryRevision: 'SalaryRevision',
  PayrollAdjustment: 'PayrollAdjustment',
  BenefitPlan: 'BenefitPlan',
  EmployeeBenefit: 'EmployeeBenefit',
  EmployeeLoan: 'EmployeeLoan',
  LoanInstallment: 'LoanInstallment',
  WorkflowDelegation: 'WorkflowDelegation'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
