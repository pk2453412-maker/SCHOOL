export const employeeLifecycleStatuses = [
  "DRAFT",
  "ONBOARDING",
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "RESIGNED",
  "TERMINATED",
  "RETIRED",
  "CONTRACT_ENDED",
  "ARCHIVED",
] as const;

export type EmployeeLifecycleStatus = (typeof employeeLifecycleStatuses)[number];

export const billableEmployeeStatuses: readonly EmployeeLifecycleStatus[] = [
  "ACTIVE",
  "ON_LEAVE",
  "ONBOARDING",
];

export const employmentTypes = [
  "PERMANENT",
  "PROBATION",
  "CONTRACTUAL",
  "PART_TIME",
  "TEMPORARY",
  "VISITING",
  "INTERN",
  "OTHER",
] as const;

export type EmploymentType = (typeof employmentTypes)[number];

export const employeeDocumentCategories = [
  "PROFILE_PHOTO",
  "QUALIFICATION",
  "EXPERIENCE",
  "EMPLOYMENT",
  "CONTRACT",
  "IDENTITY",
  "COMPENSATION",
  "CERTIFICATE",
  "OTHER",
] as const;

export type EmployeeDocumentCategory = (typeof employeeDocumentCategories)[number];

export const employeeDocumentVerificationStatuses = [
  "PENDING",
  "VERIFIED",
  "REJECTED",
  "EXPIRED",
  "NOT_REQUIRED",
] as const;

export type EmployeeDocumentVerificationStatus = (typeof employeeDocumentVerificationStatuses)[number];

export const recruitmentPipelineStages = [
  "APPLIED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_COMPLETED",
  "SELECTED",
  "OFFER_PENDING",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "ONBOARDING",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export type RecruitmentPipelineStage = (typeof recruitmentPipelineStages)[number];

export const employmentOfferStatuses = [
  "DRAFT",
  "APPROVED",
  "ISSUED",
  "ACCEPTED",
  "DECLINED",
  "EXPIRED",
  "WITHDRAWN",
] as const;

export type EmploymentOfferStatus = (typeof employmentOfferStatuses)[number];

export const performanceReviewStatuses = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "ACKNOWLEDGED",
  "CLOSED",
] as const;

export type PerformanceReviewStatus = (typeof performanceReviewStatuses)[number];

export const employeeCertificateTypes = [
  "APPOINTMENT_LETTER",
  "JOINING_LETTER",
  "CONFIRMATION_LETTER",
  "EXPERIENCE_CERTIFICATE",
  "RELIEVING_LETTER",
  "PROMOTION_LETTER",
  "SALARY_REVISION_LETTER",
  "EMPLOYMENT_VERIFICATION",
] as const;

export type EmployeeCertificateType = (typeof employeeCertificateTypes)[number];

export const employeeSeparationTypes = [
  "RESIGNATION",
  "RETIREMENT",
  "CONTRACT_ENDED",
  "TERMINATION",
  "OTHER",
] as const;

export type EmployeeSeparationType = (typeof employeeSeparationTypes)[number];

export const exitClearanceStatuses = ["PENDING", "CLEARED", "NOT_APPLICABLE", "HOLD"] as const;
export type ExitClearanceStatus = (typeof exitClearanceStatuses)[number];

export const salaryComponentKinds = ["EARNING", "DEDUCTION", "EMPLOYER_CONTRIBUTION"] as const;
export type SalaryComponentKind = (typeof salaryComponentKinds)[number];

export const paymentFrequencies = ["MONTHLY", "BIWEEKLY", "WEEKLY"] as const;
export type PaymentFrequency = (typeof paymentFrequencies)[number];

export const teacherAssignmentTypes = [
  "SUBJECT_TEACHER",
  "CLASS_TEACHER",
  "SUBSTITUTE",
  "ACADEMIC_COORDINATOR",
  "DEPARTMENT_HEAD",
] as const;
export type TeacherAssignmentType = (typeof teacherAssignmentTypes)[number];

export interface EmployeeNumberConfigRecord {
  prefix: string;
  includeYear: boolean;
  padding: number;
  startingNumber: number;
}

export interface SalaryComponentDefinition {
  key: string;
  label: string;
  kind: SalaryComponentKind;
  amountMinor: string;
  taxable?: boolean;
}

export interface CompensationBreakdown {
  currency: string;
  paymentFrequency: PaymentFrequency;
  earningsTotalMinor: string;
  deductionsTotalMinor: string;
  employerContribMinor: string;
  estimatedNetMinor: string;
  estimatedAnnualGrossMinor: string;
  note: string;
}

export interface DuplicateEmployeeCandidate {
  employeeId: string;
  employeeCode: string;
  displayName: string;
  officialEmail: string | null;
  branchName: string | null;
  status: EmployeeLifecycleStatus;
  score: number;
  matchedSignals: string[];
}

export interface EmployeeCertificateSnapshot {
  certificateNumber: string;
  certificateType: EmployeeCertificateType;
  schoolName: string;
  schoolCode: string;
  branchName: string | null;
  employeeCode: string;
  employeeName: string;
  designationName: string | null;
  departmentName: string | null;
  employmentType: EmploymentType;
  joiningDate: string;
  lastWorkingDate: string | null;
  issuedDate: string;
  signatoryName: string;
  signatoryTitle: string;
  remarks: string | null;
}

export interface OfferLetterSnapshot {
  offerNumber: string;
  schoolName: string;
  schoolCode: string;
  branchName: string | null;
  candidateName: string;
  candidateCode: string;
  positionTitle: string;
  departmentName: string | null;
  designationName: string | null;
  employmentType: EmploymentType;
  proposedJoiningDate: string;
  validUntilDate: string;
  annualGrossMinor: string;
  currency: string;
  probationMonths: number;
  signatoryName: string;
  signatoryTitle: string;
}

export const SYSTEM_DEFAULT_CATEGORIES: ReadonlyArray<{ key: string; name: string; isTeaching: boolean }> = [
  { key: "TEACHING", name: "Teaching Staff", isTeaching: true },
  { key: "NON_TEACHING", name: "Non-Teaching Staff", isTeaching: false },
  { key: "ADMIN", name: "Administrative Staff", isTeaching: false },
  { key: "MANAGEMENT", name: "Management Staff", isTeaching: false },
  { key: "SUPPORT", name: "Support Staff", isTeaching: false },
  { key: "TRANSPORT", name: "Transport Staff", isTeaching: false },
  { key: "SECURITY", name: "Security Staff", isTeaching: false },
  { key: "CONTRACT", name: "Contract Workers", isTeaching: false },
  { key: "VISITING_FACULTY", name: "Visiting Faculty", isTeaching: true },
];

export const SYSTEM_DEFAULT_DEPARTMENTS: ReadonlyArray<{ code: string; name: string; description: string }> = [
  { code: "MGMT", name: "School Management", description: "Executive school governance and leadership" },
  { code: "ACAD", name: "Academic Department", description: "Curriculum planning and teaching coordination" },
  { code: "MATH", name: "Mathematics", description: "Mathematics teaching faculty" },
  { code: "SCI", name: "Science", description: "Physics, Chemistry, and Biology faculty" },
  { code: "ENG", name: "English", description: "English language and literature faculty" },
  { code: "HIN", name: "Hindi", description: "Hindi language faculty" },
  { code: "SOC", name: "Social Science", description: "History, Geography, and Civics faculty" },
  { code: "CS", name: "Computer Science", description: "Computing and digital literacy faculty" },
  { code: "FIN", name: "Accounts and Finance", description: "School billing and financial administration" },
  { code: "HR", name: "Human Resources", description: "Recruitment, staffing, and HR governance" },
  { code: "ADMIN", name: "Administration", description: "General school operations and compliance" },
  { code: "ADM", name: "Admissions", description: "Enquiries and student admissions office" },
  { code: "EXAM", name: "Examination", description: "Assessment coordination and records" },
  { code: "LIB", name: "Library", description: "Library operations and learning resources" },
  { code: "TRN", name: "Transport", description: "Fleet routes and driver operations" },
  { code: "HST", name: "Hostel", description: "Residential boarding operations" },
  { code: "SEC", name: "Security", description: "Campus safety and gate operations" },
  { code: "MNT", name: "Maintenance", description: "Campus facilities and upkeep" },
  { code: "IT", name: "IT Support", description: "Campus network and educational hardware support" },
];

export const SYSTEM_DEFAULT_DESIGNATIONS: ReadonlyArray<{
  code: string;
  name: string;
  categoryKey: string;
  hierarchyLevel: number;
  isTeachingRole: boolean;
}> = [
  { code: "PRINCIPAL", name: "Principal", categoryKey: "MANAGEMENT", hierarchyLevel: 1, isTeachingRole: true },
  { code: "VP", name: "Vice Principal", categoryKey: "MANAGEMENT", hierarchyLevel: 2, isTeachingRole: true },
  { code: "ACAD_COORD", name: "Academic Coordinator", categoryKey: "TEACHING", hierarchyLevel: 3, isTeachingRole: true },
  { code: "HOD", name: "Head of Department", categoryKey: "TEACHING", hierarchyLevel: 4, isTeachingRole: true },
  { code: "SR_TCH", name: "Senior Teacher", categoryKey: "TEACHING", hierarchyLevel: 5, isTeachingRole: true },
  { code: "PRI_TCH", name: "Primary Teacher", categoryKey: "TEACHING", hierarchyLevel: 6, isTeachingRole: true },
  { code: "AST_TCH", name: "Assistant Teacher", categoryKey: "TEACHING", hierarchyLevel: 7, isTeachingRole: true },
  { code: "ACC", name: "Accountant", categoryKey: "ADMIN", hierarchyLevel: 5, isTeachingRole: false },
  { code: "HR_MGR", name: "HR Manager", categoryKey: "ADMIN", hierarchyLevel: 4, isTeachingRole: false },
  { code: "ADM_OFF", name: "Admission Officer", categoryKey: "ADMIN", hierarchyLevel: 5, isTeachingRole: false },
  { code: "RECEP", name: "Receptionist", categoryKey: "ADMIN", hierarchyLevel: 7, isTeachingRole: false },
  { code: "LIBR", name: "Librarian", categoryKey: "NON_TEACHING", hierarchyLevel: 6, isTeachingRole: false },
  { code: "LAB_AST", name: "Laboratory Assistant", categoryKey: "SUPPORT", hierarchyLevel: 7, isTeachingRole: false },
  { code: "COMP_OP", name: "Computer Operator", categoryKey: "ADMIN", hierarchyLevel: 7, isTeachingRole: false },
  { code: "TRN_MGR", name: "Transport Manager", categoryKey: "TRANSPORT", hierarchyLevel: 5, isTeachingRole: false },
  { code: "DRIVER", name: "Driver", categoryKey: "TRANSPORT", hierarchyLevel: 8, isTeachingRole: false },
  { code: "SEC_GRD", name: "Security Guard", categoryKey: "SECURITY", hierarchyLevel: 8, isTeachingRole: false },
  { code: "OFF_AST", name: "Office Assistant", categoryKey: "SUPPORT", hierarchyLevel: 8, isTeachingRole: false },
];

export const DEFAULT_ONBOARDING_TASKS: ReadonlyArray<{ taskKey: string; title: string; ownerRole: string }> = [
  { taskKey: "PERSONAL_INFO", title: "Personal information verified and completed", ownerRole: "HR_MANAGER" },
  { taskKey: "EMPLOYMENT_DOCS", title: "Employment & identity documents received", ownerRole: "HR_MANAGER" },
  { taskKey: "QUALIFICATIONS_REVIEW", title: "Academic & teaching qualifications reviewed", ownerRole: "PRINCIPAL" },
  { taskKey: "CONTRACT_SIGNED", title: "Employment contract approved and archived", ownerRole: "HR_MANAGER" },
  { taskKey: "DEPT_REPORTING", title: "Department and reporting manager assigned", ownerRole: "SCHOOL_ADMIN" },
  { taskKey: "COMPENSATION_CONFIG", title: "Compensation structure configured", ownerRole: "ACCOUNTANT" },
  { taskKey: "BANK_DETAILS", title: "Encrypted bank account details recorded", ownerRole: "ACCOUNTANT" },
  { taskKey: "ERP_ACCOUNT_INVITE", title: "ERP account invitation reviewed or waived", ownerRole: "SCHOOL_ADMIN" },
  { taskKey: "ID_CARD_ISSUED", title: "Employee identity card issued", ownerRole: "HR_MANAGER" },
  { taskKey: "POLICIES_ACK", title: "School code of conduct acknowledged", ownerRole: "HR_MANAGER" },
  { taskKey: "JOINING_CONFIRMED", title: "Final joining confirmation recorded", ownerRole: "HR_MANAGER" },
];

export const DEFAULT_EXIT_CLEARANCE_ITEMS: ReadonlyArray<{
  itemKey: string;
  title: string;
  note: string;
}> = [
  { itemKey: "ID_CARD_RETURN", title: "Employee ID card surrendered and revoked", note: "Managed directly in Phase 18" },
  { itemKey: "HR_RECORDS", title: "Employment file & handover documents completed", note: "Managed directly in Phase 18" },
  { itemKey: "IT_ERP_ACCESS", title: "School ERP membership and sessions revoked", note: "Revoked immediately upon approved separation" },
  { itemKey: "LIBRARY_CLEARANCE", title: "Library circulation return check", note: "Pending Phase 25 Library implementation" },
  { itemKey: "FINANCE_SETTLEMENT", title: "Final payroll & advance clearance", note: "Pending Phase 21 Payroll implementation" },
  { itemKey: "ASSET_RETURN", title: "School equipment & keys returned", note: "Pending Phase 25 Assets implementation" },
];

export const PHASE19_TEACHER_ASSIGNMENT_CONTRACT = {
  phase: "PHASE_19",
  description: "Academic class, section, subject allocation, and timetable scheduling contract.",
  foundationTable: "teacher_class_assignments",
  availableInPhase18: ["SUBJECT_TEACHER", "CLASS_TEACHER", "SUBSTITUTE", "ACADEMIC_COORDINATOR", "DEPARTMENT_HEAD"] as const,
  deferredToPhase19: ["timetable_generation", "period_conflict_detection", "syllabus_allocation"] as const,
} as const;

export const PHASE20_ATTENDANCE_LEAVE_CONTRACT = {
  phase: "PHASE_20",
  description: "Daily staff attendance and leave balance management remain disabled until Phase 20.",
  availableInPhase18: false,
} as const;

export const PHASE21_PAYROLL_CONTRACT = {
  phase: "PHASE_21",
  description: "Phase 18 stores effective-dated salary configurations in minor units only; payroll execution and statutory calculations begin in Phase 21.",
  availableInPhase18: false,
} as const;
