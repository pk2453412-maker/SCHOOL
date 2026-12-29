import { studentAcademicAccess } from "@arclivo/portal-core";
import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import { useAuthStore } from "@/stores/auth.store";

export type SchoolRoleKey =
  | "SCHOOL_OWNER"
  | "SCHOOL_ADMIN"
  | "BRANCH_ADMIN"
  | "PRINCIPAL"
  | "VICE_PRINCIPAL"
  | "ACADEMIC_COORDINATOR"
  | "EXAMINATION_CONTROLLER"
  | "TEACHER"
  | "CLASS_TEACHER"
  | "ACCOUNTANT"
  | "HR_MANAGER"
  | "RECEPTIONIST"
  | "ADMISSION_MANAGER"
  | "LIBRARIAN"
  | "TRANSPORT_MANAGER"
  | "TRANSPORT_DRIVER"
  | "BUS_ATTENDANT"
  | "HOSTEL_WARDEN"
  | "INVENTORY_MANAGER"
  | "INVENTORY_CLERK"
  | "PROCUREMENT_MANAGER"
  | "ASSET_MANAGER"
  | "FRONT_OFFICE_STAFF"
  | "WEBSITE_MANAGER"
  | "STUDENT"
  | "PARENT";

export interface RoleCapabilityDefinition {
  roleKey: SchoolRoleKey;
  workspaceFamily: MobileWorkspaceRole;
  authorizedDashboard: string;
  authorizedModules: readonly string[];
  authorizedNavigation: readonly string[];
  authorizedActions: readonly string[];
  scopeLevel: "SCHOOL" | "BRANCH" | "CLASS_OR_SUBJECT" | "SELF" | "LINKED_CHILD";
  recordRestrictions: string;
}

export const SCHOOL_ROLE_CAPABILITY_MATRIX: Record<SchoolRoleKey, RoleCapabilityDefinition> = {
  SCHOOL_OWNER: {
    roleKey: "SCHOOL_OWNER",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(admin)",
    authorizedModules: ["overview", "people", "approvals", "reports", "operations", "settings", "security", "notifications"],
    authorizedNavigation: ["/(admin)", "/(admin)/people", "/(admin)/approvals", "/(admin)/reports", "/(admin)/more", "/(admin)/operations"],
    authorizedActions: ["approve_leave", "approve_attendance", "execute_reports", "switch_branch", "switch_session"],
    scopeLevel: "SCHOOL",
    recordRestrictions: "Strict tenant isolation via schoolId RLS; cross-tenant & platform-only routes denied.",
  },
  SCHOOL_ADMIN: {
    roleKey: "SCHOOL_ADMIN",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(admin)",
    authorizedModules: ["overview", "people", "approvals", "reports", "operations", "settings", "security", "notifications"],
    authorizedNavigation: ["/(admin)", "/(admin)/people", "/(admin)/approvals", "/(admin)/reports", "/(admin)/more", "/(admin)/operations"],
    authorizedActions: ["approve_leave", "approve_attendance", "execute_reports", "switch_branch", "switch_session"],
    scopeLevel: "SCHOOL",
    recordRestrictions: "Strict schoolId tenant scope; cannot alter protected billing or platform governance.",
  },
  BRANCH_ADMIN: {
    roleKey: "BRANCH_ADMIN",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(admin)",
    authorizedModules: ["overview", "people", "approvals", "reports", "operations", "settings", "security", "notifications"],
    authorizedNavigation: ["/(admin)", "/(admin)/people", "/(admin)/approvals", "/(admin)/reports", "/(admin)/more"],
    authorizedActions: ["approve_leave", "approve_attendance", "view_reports"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Scoped to assigned branchIds; cannot mutate school-wide owner roles.",
  },
  PRINCIPAL: {
    roleKey: "PRINCIPAL",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(principal)",
    authorizedModules: ["overview", "academics", "approvals", "reports", "settings", "notifications"],
    authorizedNavigation: ["/(principal)", "/(principal)/academics", "/(principal)/approvals", "/(principal)/reports", "/(principal)/more"],
    authorizedActions: ["approve_leave", "approve_attendance", "view_reports", "approve_results", "manage_substitutions"],
    scopeLevel: "SCHOOL",
    recordRestrictions: "Academic & administrative leadership across authorized branches; payroll & financial administration restricted.",
  },
  VICE_PRINCIPAL: {
    roleKey: "VICE_PRINCIPAL",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(vice-principal)",
    authorizedModules: ["overview", "operations", "academics", "approvals", "notifications"],
    authorizedNavigation: [
      "/(vice-principal)",
      "/(vice-principal)/operations",
      "/(vice-principal)/academics",
      "/(vice-principal)/approvals",
      "/(vice-principal)/more",
    ],
    authorizedActions: ["approve_leave", "approve_attendance", "assign_teachers", "manage_substitutions"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Scoped to assigned branch academics & daily operations; HR payroll, fee overrides, website builder & result publish denied.",
  },
  ACADEMIC_COORDINATOR: {
    roleKey: "ACADEMIC_COORDINATOR",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(academic-coordinator)",
    authorizedModules: ["overview", "academics", "timetable", "lms", "examinations", "reports", "notifications"],
    authorizedNavigation: [
      "/(academic-coordinator)",
      "/(academic-coordinator)/academics",
      "/(academic-coordinator)/schedule",
      "/(academic-coordinator)/progress",
      "/(academic-coordinator)/more",
    ],
    authorizedActions: [
      "assign_teachers",
      "review_lesson_plans",
      "manage_syllabus",
      "publish_timetable",
      "manage_substitutes",
      "grade_submissions",
      "publish_quizzes",
      "view_academic_reports",
    ],
    scopeLevel: "BRANCH",
    recordRestrictions: "Academic planning, curriculum, timetable, LMS & academic reports only; HR payroll & finance denied.",
  },
  EXAMINATION_CONTROLLER: {
    roleKey: "EXAMINATION_CONTROLLER",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(principal)",
    authorizedModules: ["overview", "academics", "reports", "notifications"],
    authorizedNavigation: ["/(principal)", "/(principal)/academics", "/(principal)/reports", "/(principal)/more"],
    authorizedActions: ["approve_results", "publish_results", "view_reports"],
    scopeLevel: "SCHOOL",
    recordRestrictions: "Exam schedules, marks moderation, and result publication only.",
  },
  TEACHER: {
    roleKey: "TEACHER",
    workspaceFamily: "TEACHER",
    authorizedDashboard: "/(teacher)",
    authorizedModules: ["home", "classes", "attendance", "homework", "marks", "lesson_plans", "meetings", "more"],
    authorizedNavigation: ["/(teacher)", "/(teacher)/classes", "/(teacher)/attendance", "/(teacher)/homework", "/(teacher)/more"],
    authorizedActions: ["mark_student_attendance", "create_homework", "grade_submissions", "enter_marks"],
    scopeLevel: "CLASS_OR_SUBJECT",
    recordRestrictions: "Strictly assigned classes/subjects in current session; no access to unassigned classes or payroll admin.",
  },
  CLASS_TEACHER: {
    roleKey: "CLASS_TEACHER",
    workspaceFamily: "TEACHER",
    authorizedDashboard: "/(teacher)",
    authorizedModules: ["home", "classes", "attendance", "homework", "marks", "meetings", "more"],
    authorizedNavigation: ["/(teacher)", "/(teacher)/classes", "/(teacher)/attendance", "/(teacher)/homework", "/(teacher)/more"],
    authorizedActions: ["mark_student_attendance", "submit_attendance", "create_homework", "grade_submissions"],
    scopeLevel: "CLASS_OR_SUBJECT",
    recordRestrictions: "Scoped to assigned homeroom section & subjects.",
  },
  ACCOUNTANT: {
    roleKey: "ACCOUNTANT",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(accountant)",
    authorizedModules: ["home", "fees", "accounts", "reports", "payroll", "more"],
    authorizedNavigation: ["/(accountant)", "/(accountant)/fees", "/(accountant)/accounts", "/(accountant)/reports", "/(accountant)/more"],
    authorizedActions: ["collect_fees", "view_financial_reports", "manage_expenses", "view_accounts"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Finance, fee collection & ledger exports only; academic marks mutation denied.",
  },
  HR_MANAGER: {
    roleKey: "HR_MANAGER",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(hr)",
    authorizedModules: ["home", "employees", "attendance", "approvals", "leave", "payroll", "onboarding", "recruitment", "documents", "assets", "reports", "more"],
    authorizedNavigation: ["/(hr)", "/(hr)/employees", "/(hr)/attendance", "/(hr)/approvals", "/(hr)/more"],
    authorizedActions: ["approve_leave", "approve_attendance", "view_employees", "create_employee", "manage_departments", "manage_shifts"],
    scopeLevel: "SCHOOL",
    recordRestrictions: "Employee directory, attendance, leave & payroll oversight; LMS grading denied.",
  },
  RECEPTIONIST: {
    roleKey: "RECEPTIONIST",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(receptionist)",
    authorizedModules: [
      "overview",
      "visitors",
      "enquiries",
      "appointments",
      "pickup_releases",
      "lost_found",
      "notifications",
    ],
    authorizedNavigation: [
      "/(receptionist)",
      "/(receptionist)/visitors",
      "/(receptionist)/enquiries",
      "/(receptionist)/appointments",
      "/(receptionist)/more",
    ],
    authorizedActions: [
      "visitor_checkin_checkout",
      "scan_visitor_pass",
      "manage_appointments",
      "create_enquiry",
      "manage_enquiries",
      "verify_student_pickup",
      "manage_lost_found",
    ],
    scopeLevel: "BRANCH",
    recordRestrictions:
      "Front desk visitors, enquiries, appointments, early pickups & lost-and-found only; salary, marks & finance denied.",
  },
  ADMISSION_MANAGER: {
    roleKey: "ADMISSION_MANAGER",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(admin)",
    authorizedModules: ["overview", "people", "approvals", "notifications"],
    authorizedNavigation: ["/(admin)", "/(admin)/people", "/(admin)/more"],
    authorizedActions: ["review_admissions", "verify_documents"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Admissions pipeline & applicant documents only.",
  },
  LIBRARIAN: {
    roleKey: "LIBRARIAN",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(librarian)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "operations_library", "more"],
    authorizedNavigation: ["/(librarian)", "/(librarian)/catalog", "/(librarian)/scan", "/(librarian)/loans", "/(librarian)/more"],
    authorizedActions: ["issue_book", "return_book_barcode", "punch_attendance", "apply_leave"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Own employee HR self-service + branch library desk where granted.",
  },
  TRANSPORT_MANAGER: {
    roleKey: "TRANSPORT_MANAGER",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(transport)",
    authorizedModules: [
      "home",
      "vehicles",
      "live_map",
      "trips",
      "routes",
      "allocations",
      "drivers",
      "maintenance_fuel",
      "complaints_alerts",
      "reports",
      "more",
    ],
    authorizedNavigation: [
      "/(transport)",
      "/(transport)/vehicles",
      "/(transport)/live-map",
      "/(transport)/trips",
      "/(transport)/routes",
      "/(transport)/allocations",
      "/(transport)/drivers",
      "/(transport)/maintenance-fuel",
      "/(transport)/complaints-alerts",
      "/(transport)/reports",
      "/(transport)/more",
    ],
    authorizedActions: [
      "manage_vehicles",
      "manage_routes",
      "manage_drivers",
      "manage_trips",
      "record_boarding",
      "assign_students",
      "manage_documents",
      "manage_maintenance",
      "manage_fuel",
      "export_transport",
      "punch_attendance",
      "apply_leave",
    ],
    scopeLevel: "BRANCH",
    recordRestrictions: "Own employee HR self-service + assigned branch fleet, routes, allocations, trips, and pending transport expense submissions.",
  },
  TRANSPORT_DRIVER: {
    roleKey: "TRANSPORT_DRIVER",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/tasks", "/(employee)/leave", "/(employee)/more"],
    authorizedActions: ["punch_attendance", "apply_leave", "view_own_payslips"],
    scopeLevel: "SELF",
    recordRestrictions: "Strictly own employee self-service records.",
  },
  BUS_ATTENDANT: {
    roleKey: "BUS_ATTENDANT",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/tasks", "/(employee)/leave", "/(employee)/more"],
    authorizedActions: ["punch_attendance", "apply_leave"],
    scopeLevel: "SELF",
    recordRestrictions: "Strictly own employee self-service records.",
  },
  HOSTEL_WARDEN: {
    roleKey: "HOSTEL_WARDEN",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "operations_hostel", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/leave", "/(admin)/operations", "/(employee)/more"],
    authorizedActions: ["mark_hostel_attendance", "punch_attendance", "apply_leave"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Own employee HR self-service + branch hostel supervision.",
  },
  INVENTORY_MANAGER: {
    roleKey: "INVENTORY_MANAGER",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "operations_inventory", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/leave", "/(admin)/operations", "/(employee)/more"],
    authorizedActions: ["issue_stock", "stocktake", "punch_attendance", "apply_leave"],
    scopeLevel: "BRANCH",
    recordRestrictions: "Own employee HR self-service + branch inventory balances.",
  },
  INVENTORY_CLERK: {
    roleKey: "INVENTORY_CLERK",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/tasks", "/(employee)/leave", "/(employee)/more"],
    authorizedActions: ["punch_attendance", "apply_leave"],
    scopeLevel: "SELF",
    recordRestrictions: "Strictly own employee self-service records.",
  },
  PROCUREMENT_MANAGER: {
    roleKey: "PROCUREMENT_MANAGER",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/tasks", "/(employee)/leave", "/(employee)/more"],
    authorizedActions: ["punch_attendance", "apply_leave"],
    scopeLevel: "SELF",
    recordRestrictions: "Own employee self-service; admin procurement desk requires explicit grant.",
  },
  ASSET_MANAGER: {
    roleKey: "ASSET_MANAGER",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "assets", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/tasks", "/(employee)/assets", "/(employee)/more"],
    authorizedActions: ["view_assets", "punch_attendance", "apply_leave"],
    scopeLevel: "SELF",
    recordRestrictions: "Own employee self-service & assigned assets.",
  },
  FRONT_OFFICE_STAFF: {
    roleKey: "FRONT_OFFICE_STAFF",
    workspaceFamily: "EMPLOYEE",
    authorizedDashboard: "/(employee)",
    authorizedModules: ["home", "attendance", "tasks", "leave", "payslips", "documents", "assets", "more"],
    authorizedNavigation: ["/(employee)", "/(employee)/attendance", "/(employee)/tasks", "/(employee)/leave", "/(employee)/more"],
    authorizedActions: ["punch_attendance", "apply_leave", "view_own_payslips", "view_own_documents"],
    scopeLevel: "SELF",
    recordRestrictions: "Strictly own employee account link records only.",
  },
  WEBSITE_MANAGER: {
    roleKey: "WEBSITE_MANAGER",
    workspaceFamily: "ADMIN",
    authorizedDashboard: "/(admin)",
    authorizedModules: ["overview", "notifications", "settings"],
    authorizedNavigation: ["/(admin)", "/(admin)/more"],
    authorizedActions: ["manage_cms_notices"],
    scopeLevel: "SCHOOL",
    recordRestrictions: "School CMS & announcements only; student records, attendance & finance denied.",
  },
  STUDENT: {
    roleKey: "STUDENT",
    workspaceFamily: "STUDENT",
    authorizedDashboard: "/(student)",
    authorizedModules: [
      "home",
      "classes",
      "timetable",
      "subjects",
      "materials",
      "tasks",
      "homework",
      "quizzes",
      "attendance",
      "examinations",
      "results",
      "report_cards",
      "documents",
      "id_card",
      "certificates",
      "campus",
      "notices",
      "teachers",
      "search",
      "profile",
    ],
    authorizedNavigation: [
      "/(student)",
      "/(student)/learning",
      "/(student)/homework",
      "/(student)/results",
      "/(student)/profile",
    ],
    authorizedActions: [
      "view_timetable",
      "view_subjects_and_lms",
      "submit_homework",
      "save_assignment_draft",
      "attempt_quiz",
      "participate_class_discussion",
      "view_own_attendance",
      "request_attendance_correction",
      "view_examinations_and_admit_card",
      "view_published_results",
      "view_report_cards",
      "view_digital_id_card",
      "view_certificates_and_documents",
      "reserve_or_renew_library",
      "submit_service_or_profile_request",
    ],
    scopeLevel: "SELF",
    recordRestrictions:
      "Strictly active student_account_link; unpublished marks/results, unpublished LMS drafts, peer records, and staff/admin tools denied.",
  },
  PARENT: {
    roleKey: "PARENT",
    workspaceFamily: "PARENT",
    authorizedDashboard: "/(parent)",
    authorizedModules: ["home", "academics", "fees", "messages", "leave", "meetings", "documents", "transport_hostel", "more"],
    authorizedNavigation: ["/(parent)", "/(parent)/academics", "/(parent)/fees", "/(parent)/messages", "/(parent)/more"],
    authorizedActions: ["view_child_academics", "pay_child_fees", "apply_child_leave", "book_ptm"],
    scopeLevel: "LINKED_CHILD",
    recordRestrictions: "Strictly verified student_guardian_relationships with per-child academics/fees/documents flags.",
  },
};

export interface EvaluatedMobileCapabilities {
  permissions: Set<string>;
  enabledFeatures: Set<string>;
  availableWorkspaces: Set<MobileWorkspaceRole>;
  isPrincipalProfile: boolean;
  canViewStudents: boolean;
  canCreateStudents: boolean;
  canEditStudents: boolean;
  canViewAdmissions: boolean;
  canReviewAdmissions: boolean;
  canViewGuardians: boolean;
  canViewEmployees: boolean;
  canViewEmployeeSensitive: boolean;
  canViewPeople: boolean;
  canViewAttendance: boolean;
  canMarkAttendance: boolean;
  canViewLeaveApprovals: boolean;
  canDecideLeave: boolean;
  canViewAttendanceCorrections: boolean;
  canDecideAttendanceCorrections: boolean;
  canViewApprovals: boolean;
  canViewAdminApprovals: boolean;
  canViewAcademics: boolean;
  canManageAcademics: boolean;
  canViewTimetable: boolean;
  canManageSubstitutes: boolean;
  canViewHomeworkPlans: boolean;
  canReviewLessonPlans: boolean;
  canViewExams: boolean;
  canApproveResults: boolean;
  canViewFinanceDashboard: boolean;
  canCollectFees: boolean;
  canManageExpenses: boolean;
  canApproveExpenses: boolean;
  canViewPayroll: boolean;
  canViewReports: boolean;
  canExecuteReports: boolean;
  canExportReports: boolean;
  canViewFinanceReports: boolean;
  canViewPayrollReports: boolean;
  canUseOperationsDesk: boolean;
  canViewSchoolNotices: boolean;
  canViewNotices: boolean;
  canManageNotices: boolean;
  canViewCommInbox: boolean;
  canViewCalendar: boolean;
  canGenerateDocuments: boolean;
  canUseUniversalSearch: boolean;
  canViewSupport: boolean;
  canCreateSupport: boolean;
  canSwitchBranch: boolean;
  canViewTasks: boolean;
  canViewSetup: boolean;
  canViewCurriculum: boolean;
  canManageClassrooms: boolean;
  canViewAcademicReports: boolean;
  canManageAttendancePolicies: boolean;
  canFinalizeAttendance: boolean;
  canViewAutomation: boolean;
  canManageAutomation: boolean;
  canViewAnalytics: boolean;
  canManageAnalyticsDashboards: boolean;
  canCreateReports: boolean;
  canViewWebsite: boolean;
  canPublishWebsite: boolean;
  canManageCmsContent: boolean;
  canManageSchoolSettings: boolean;
  canManageBranches: boolean;
  canViewHrOrg: boolean;
  canViewHrPerformance: boolean;
  canManageCommunication: boolean;
  // Student capability flags (strictly OWN scope & active student link)
  canViewOwnStudentProfile: boolean;
  canViewOwnTimetable: boolean;
  canViewOwnHomework: boolean;
  canSubmitOwnAssignments: boolean;
  canAttemptOwnQuizzes: boolean;
  canParticipateOwnDiscussions: boolean;
  canViewOwnLms: boolean;
  canViewOwnExaminations: boolean;
  canViewOwnResults: boolean;
  canViewOwnReportCards: boolean;
  canViewOwnFeesReadOnly: boolean;
  canApplyStudentLeave: boolean;
  // Parent capability flags (strictly LINKED verified guardian relationships)
  hasLinkedGuardianRecord: boolean;
  canViewParentAcademics: boolean;
  canViewParentAttendance: boolean;
  canApplyChildLeave: boolean;
  canViewParentFees: boolean;
  canPayParentFees: boolean;
  canViewParentDocuments: boolean;
  canBookParentMeetings: boolean;
  canMessageTeachers: boolean;
  canViewParentTransport: boolean;
  canViewParentLibrary: boolean;
  canViewParentHostel: boolean;
  // Teacher capability flags (strictly ASSIGNED / CLASS / SUBJECT teacher scope)
  hasTeacherProfile: boolean;
  isClassTeacherProfile: boolean;
  canMarkTeacherAttendance: boolean;
  canCreateTeacherHomework: boolean;
  canManageTeacherHomework: boolean;
  canGradeTeacherSubmissions: boolean;
  canManageTeacherLms: boolean;
  canManageLessonPlans: boolean;
  canEnterTeacherMarks: boolean;
  canManageTeacherQuizzes: boolean;
  canViewTeacherAnalytics: boolean;
  canViewTeacherExaminations: boolean;
  canPublishClassAnnouncements: boolean;
  canManageTeacherMeetings: boolean;
  canViewTeacherPayroll: boolean;
}

export function evaluateMobileCapabilities(
  bootstrap: MobileBootstrapPayload | null,
): EvaluatedMobileCapabilities {
  const legacyBootstrap = bootstrap as unknown as {
    capabilities?: {
      permissions?: string[];
      scopedPermissions?: string[];
      enabledFeatures?: string[];
    };
    permissions?: string[];
    effectiveSchoolPermissions?: string[];
    enabledFeatures?: string[];
  } | null;
  const capabilities = legacyBootstrap?.capabilities;
  const perms = new Set(
    capabilities?.permissions ?? legacyBootstrap?.permissions ?? [],
  );
  const personalPerms = new Set([
    ...(capabilities?.permissions ?? legacyBootstrap?.permissions ?? []),
    ...(capabilities?.scopedPermissions ??
      legacyBootstrap?.effectiveSchoolPermissions ??
      []),
  ]);
  const features = new Set(
    capabilities?.enabledFeatures ?? legacyBootstrap?.enabledFeatures ?? [],
  );
  const availableWorkspaces = new Set(bootstrap?.workspaces.availableRoles ?? []);
  const ops = bootstrap?.workspaces.operationalRoles;

  const hasFeature = (key: string) => features.has(key);

  const roleKeys = new Set((bootstrap?.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set((bootstrap?.capabilities?.planVersion ? [] : bootstrap?.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
  const isExecutiveOrDeptAdmin =
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("ACCOUNTANT") ||
    roleKeys.has("HR_MANAGER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleNames.has("ACCOUNTANT") ||
    roleNames.has("HR MANAGER");
  const isPrincipalProfile =
    !isExecutiveOrDeptAdmin &&
    (roleKeys.has("PRINCIPAL") ||
      roleKeys.has("VICE_PRINCIPAL") ||
      roleKeys.has("ACADEMIC_COORDINATOR") ||
      roleKeys.has("EXAMINATION_CONTROLLER") ||
      roleNames.has("PRINCIPAL") ||
      roleNames.has("VICE PRINCIPAL") ||
      roleNames.has("ACADEMIC COORDINATOR") ||
      roleNames.has("EXAMINATION CONTROLLER"));

  const canViewStudents =
    (perms.has("students.view") || perms.has("school.students.view")) &&
    hasFeature("student-management");
  const canCreateStudents = perms.has("students.create") && hasFeature("student-management");
  const canEditStudents = perms.has("students.update") && hasFeature("student-management");
  const canViewAdmissions =
    perms.has("admissions.view") || perms.has("school.admission_applications.view");
  const canReviewAdmissions =
    perms.has("admissions.review") ||
    perms.has("admissions.approve") ||
    perms.has("admissions.convert") ||
    perms.has("school.admission_applications.review");
  const canViewGuardians = perms.has("guardians.view") || perms.has("guardians.manage");

  const canViewEmployees =
    perms.has("hr.employees.view") ||
    perms.has("employees.view") ||
    perms.has("hrms.employees.view") ||
    perms.has("staff.view");
  const canViewEmployeeSensitive =
    perms.has("employees.view_sensitive") ||
    perms.has("hr.compensation.view") ||
    perms.has("hr.bank_details.view");

  const canViewAttendance =
    (perms.has("attendance.view") || perms.has("attendance.reports") || perms.has("attendance.approve")) &&
    hasFeature("attendance");
  const canMarkAttendance =
    (perms.has("attendance.mark") || perms.has("attendance.submit") || perms.has("attendance.correct")) &&
    hasFeature("attendance");

  const canViewLeaveApprovals =
    perms.has("leave.view") || perms.has("leave.approve") || perms.has("hr.leave.view");
  const canDecideLeave = perms.has("leave.approve");
  const canViewAttendanceCorrections = canViewAttendance && (perms.has("attendance.view") || perms.has("attendance.approve") || perms.has("attendance.correct"));
  const canDecideAttendanceCorrections = perms.has("attendance.approve");

  const canViewAcademics =
    perms.has("academics.view") ||
    perms.has("classes.view") ||
    perms.has("subjects.view") ||
    perms.has("timetable.view") ||
    perms.has("examinations.view");
  const canManageAcademics =
    perms.has("classes.create") ||
    perms.has("subjects.create") ||
    perms.has("academics.assign_teachers") ||
    perms.has("academics.assign_class_teachers");
  const canViewTimetable = perms.has("timetable.view") && hasFeature("timetable");
  const canManageSubstitutes =
    perms.has("timetable.manage_substitutions") || perms.has("timetable.manage_overrides");
  const canViewHomeworkPlans =
    perms.has("homework.view") ||
    perms.has("school.lms.view") ||
    perms.has("school.lms.lesson_plans.approve");
  const canReviewLessonPlans = perms.has("school.lms.lesson_plans.approve");
  const canViewExams =
    (perms.has("examinations.view") || perms.has("school.exams.view") || perms.has("results.view")) &&
    hasFeature("examinations");
  const canApproveResults =
    perms.has("school.exams.results.approve") ||
    perms.has("school.exams.results.publish") ||
    perms.has("results.approve") ||
    perms.has("results.publish");

  const canViewFinanceDashboard =
    (perms.has("school.finance.dashboard.view") || perms.has("school.fees.view") || perms.has("fees.view")) &&
    hasFeature("fees");
  const canCollectFees =
    (perms.has("school.fees.collect") || perms.has("fees.collect")) && hasFeature("fees");
  const canManageExpenses =
    perms.has("school.finance.expenses.create") ||
    perms.has("accounts.manage_expenses") ||
    perms.has("school.finance.expenses.approve") ||
    perms.has("accounts.view");
  const canApproveExpenses =
    perms.has("school.finance.expenses.approve") || perms.has("accounts.approve");
  const canViewPayroll = perms.has("payroll.view") || perms.has("school.payroll.view");

  const canViewReports =
    (perms.has("school.reports.view") || perms.has("reports.view") || perms.has("analytics.view")) &&
    hasFeature("advanced-reports");
  const canExecuteReports =
    canViewReports &&
    (perms.has("school.reports.execute") || perms.has("school.reports.run") || perms.has("school.reports.view"));
  const canExportReports = canViewReports && perms.has("school.reports.export");
  const canViewFinanceReports =
    canViewReports &&
    (perms.has("school.analytics.finance.view") || perms.has("school.finance.reports.view"));
  const canViewPayrollReports = canViewReports && perms.has("school.analytics.payroll.view");

  const canUseOperationsDesk = Boolean(
    (ops && (ops.librarian || ops.transport || ops.hostel || ops.inventory || ops.reception)) ||
      perms.has("library.view") ||
      perms.has("transport.view") ||
      perms.has("hostel.view") ||
      perms.has("inventory.view") ||
      perms.has("visitors.view"),
  );

  const canViewNotices =
    personalPerms.has("school.cms.view") ||
    personalPerms.has("school.communication.view") ||
    personalPerms.has("communication.view");
  const canManageNotices =
    perms.has("school.cms.notices.manage") ||
    perms.has("school.announcements.create") ||
    perms.has("school.announcements.publish");
  const canViewCalendar = perms.has("school.calendar.view") || perms.has("school.cms.view");
  const canGenerateDocuments =
    perms.has("students.generate_id_card") ||
    perms.has("students.issue_certificate") ||
    perms.has("students.approve_certificate") ||
    perms.has("hr.id_cards.generate") ||
    perms.has("hr.certificates.issue");
  const canUseUniversalSearch = perms.has("school.search.use") || canViewStudents || canViewEmployees;
  const canViewSupport = perms.has("school.support.view_own") || perms.has("school.support.view_school");
  const canCreateSupport = perms.has("school.support.create");
  const canViewTasks = perms.has("school.tasks.view") || isPrincipalProfile;
  const canViewSetup =
    perms.has("settings.view") || perms.has("school.activity.view") || isPrincipalProfile;
  const canViewCurriculum = perms.has("curriculum.view") || perms.has("curriculum.manage") || canViewAcademics;
  const canManageClassrooms = perms.has("academics.manage_classrooms") || canViewAcademics;
  const canViewAcademicReports = perms.has("academics.reports") || canViewReports;
  const canManageAttendancePolicies =
    perms.has("attendance.manage_policies") || perms.has("attendance.manage_shifts") || perms.has("attendance.manage_qr");
  const canFinalizeAttendance = perms.has("attendance.finalize") || perms.has("attendance.reopen") || perms.has("attendance.approve");
  const canViewAutomation =
    hasFeature("automation") &&
    (perms.has("school.automation.view") || perms.has("automation.view"));
  const canManageAutomation =
    canViewAutomation &&
    (perms.has("school.automation.activate") ||
      perms.has("school.automation.pause") ||
      perms.has("school.automation.publish") ||
      perms.has("school.automation.test"));
  const canViewAnalytics =
    perms.has("school.analytics.view") ||
    perms.has("school.dashboards.view") ||
    perms.has("school.analytics.insights.manage") ||
    canViewReports;
  const canManageAnalyticsDashboards =
    perms.has("school.dashboards.create") ||
    perms.has("school.dashboards.publish") ||
    perms.has("school.analytics.targets.manage");
  const canCreateReports = perms.has("school.reports.create") || perms.has("school.reports.edit");
  const canViewWebsite =
    hasFeature("website-builder") &&
    (perms.has("school.website.view") ||
      perms.has("school.website.view_versions") ||
      perms.has("school.website.view_analytics") ||
      perms.has("school.cms.view"));
  const canPublishWebsite =
    canViewWebsite &&
    (perms.has("school.website.publish") ||
      perms.has("school.website.approve_publication") ||
      perms.has("school.website.rollback") ||
      perms.has("school.website.schedule_publication"));
  const canManageCmsContent =
    perms.has("school.cms.content.approve") ||
    perms.has("school.cms.content.review") ||
    perms.has("school.cms.notices.manage") ||
    perms.has("school.cms.events.manage");
  const canManageSchoolSettings =
    perms.has("school.update") ||
    perms.has("settings.update") ||
    perms.has("school.view") ||
    perms.has("settings.view");
  const canManageBranches = perms.has("branches.view") || perms.has("branches.create") || perms.has("school.workspace.switch_branch");
  const canViewHrOrg =
    perms.has("hr.view") || perms.has("employees.view") || perms.has("hr.departments.manage");
  const canViewHrPerformance =
    perms.has("hr.performance.view") || perms.has("hr.performance.review");
  const canManageCommunication =
    perms.has("communication.manage") ||
    perms.has("communication.send") ||
    perms.has("school.communication.send") ||
    perms.has("school.communication.approve") ||
    perms.has("school.communication.inbox.view");

  const hasLinkedStudentRecord =
    Boolean(bootstrap?.workspaces.identities.student?.id) && availableWorkspaces.has("STUDENT");
  const canViewOwnStudentProfile = hasLinkedStudentRecord;
  // The timetable service is available to every active student account link.
  const canViewOwnTimetable = hasLinkedStudentRecord;
  const studentAccess = studentAcademicAccess(personalPerms);
  const canViewOwnHomework = hasLinkedStudentRecord && hasFeature("homework") && studentAccess.canViewHomework;
  const canSubmitOwnAssignments = canViewOwnHomework && studentAccess.canSubmitHomework;
  const canAttemptOwnQuizzes =
    hasLinkedStudentRecord && personalPerms.has("school.lms.quizzes.attempt");
  const canParticipateOwnDiscussions =
    hasLinkedStudentRecord && personalPerms.has("school.lms.discussions.participate");
  const canViewOwnLms =
    hasLinkedStudentRecord &&
    (personalPerms.has("school.lms.view") || personalPerms.has("study_materials.view"));
  const canViewOwnExaminations = hasLinkedStudentRecord && hasFeature("examinations") && studentAccess.canViewExams;
  const canViewOwnResults = hasLinkedStudentRecord && hasFeature("examinations") && studentAccess.canViewResults;
  const canViewOwnReportCards =
    hasLinkedStudentRecord &&
    hasFeature("examinations") &&
    studentAccess.canViewReportCards;
  const canViewOwnFeesReadOnly =
    hasLinkedStudentRecord &&
    hasFeature("fees") &&
    (personalPerms.has("fees.view") || personalPerms.has("school.fees.view"));
  const canApplyStudentLeave =
    hasLinkedStudentRecord && personalPerms.has("leave.apply");

  const hasLinkedGuardianRecord =
    availableWorkspaces.has("PARENT") &&
    (bootstrap?.workspaces.identities.children.length ?? 0) > 0;
  const canViewParentAcademics =
    hasLinkedGuardianRecord &&
    (personalPerms.has("homework.view") ||
      personalPerms.has("school.lms.view") ||
      personalPerms.has("results.view") ||
      personalPerms.has("school.exams.view"));
  const canViewParentAttendance =
    hasLinkedGuardianRecord &&
    (personalPerms.has("attendance.view") || personalPerms.has("leave.view"));
  const canApplyChildLeave =
    hasLinkedGuardianRecord &&
    (personalPerms.has("leave.apply") || personalPerms.has("leave.cancel"));
  const canViewParentFees =
    hasLinkedGuardianRecord &&
    hasFeature("fees") &&
    (personalPerms.has("fees.view") ||
      personalPerms.has("school.fees.view") ||
      personalPerms.has("payments.view"));
  const canPayParentFees = canViewParentFees;
  const canViewParentDocuments =
    hasLinkedGuardianRecord &&
    (personalPerms.has("report_cards.view") ||
      personalPerms.has("school.fees.issue_receipt") ||
      personalPerms.has("students.view"));
  const canBookParentMeetings =
    hasLinkedGuardianRecord &&
    (personalPerms.has("school.parent_teacher_meetings.view") ||
      personalPerms.has("communication.send") ||
      personalPerms.has("communication.view"));
  const canMessageTeachers =
    hasLinkedGuardianRecord &&
    (personalPerms.has("communication.send") ||
      personalPerms.has("communication.view") ||
      personalPerms.has("school.communication.view"));
  const canViewParentTransport = hasLinkedGuardianRecord && hasFeature("transport");
  const canViewParentLibrary = hasLinkedGuardianRecord && hasFeature("library");
  const canViewParentHostel = hasLinkedGuardianRecord && hasFeature("hostel");

  const employeeIdentity = bootstrap?.workspaces.identities.employee as
    | ({ id: string } & { isTeacher?: boolean; isClassTeacher?: boolean })
    | null;
  const hasTeacherProfile =
    availableWorkspaces.has("TEACHER") &&
    Boolean(employeeIdentity?.id) &&
    employeeIdentity?.isTeacher !== false;
  const isClassTeacherProfile =
    hasTeacherProfile &&
    (typeof employeeIdentity?.isClassTeacher === "boolean"
      ? employeeIdentity.isClassTeacher
      : roleKeys.has("CLASS_TEACHER") ||
        roleNames.has("CLASS TEACHER") ||
        personalPerms.has("leave.approve") ||
        personalPerms.has("school.exams.promotions.recommend"));
  const canMarkTeacherAttendance =
    hasTeacherProfile &&
    (personalPerms.has("attendance.mark") ||
      personalPerms.has("attendance.submit") ||
      personalPerms.has("attendance.view"));
  const canCreateTeacherHomework = hasTeacherProfile && hasFeature("homework") &&
    ["homework.create", "school.lms.homework.create", "school.lms.assignments.create"].some(key => personalPerms.has(key));
  const canManageTeacherHomework =
    hasTeacherProfile &&
    hasFeature("homework") &&
    (personalPerms.has("homework.create") ||
      personalPerms.has("homework.view") ||
      personalPerms.has("school.lms.homework.create") ||
      personalPerms.has("school.lms.assignments.create"));
  const canGradeTeacherSubmissions =
    hasTeacherProfile &&
    (personalPerms.has("homework.review") ||
      personalPerms.has("school.lms.assignments.grade") ||
      personalPerms.has("school.lms.assignments.review"));
  const canManageTeacherLms =
    hasTeacherProfile &&
    (personalPerms.has("study_materials.create") ||
      personalPerms.has("study_materials.view") ||
      personalPerms.has("school.lms.materials.manage") ||
      personalPerms.has("school.lms.lessons.create"));
  const canManageLessonPlans =
    hasTeacherProfile && personalPerms.has("school.lms.lesson_plans.manage");
  const canEnterTeacherMarks =
    hasTeacherProfile &&
    hasFeature("examinations") &&
    (personalPerms.has("school.exams.marks.enter") ||
      personalPerms.has("marks.enter") ||
      personalPerms.has("school.exams.marks.view"));
  const canManageTeacherQuizzes =
    hasTeacherProfile &&
    (personalPerms.has("school.lms.quizzes.create") ||
      personalPerms.has("school.lms.quizzes.publish") ||
      personalPerms.has("school.lms.quizzes.review") ||
      personalPerms.has("school.lms.questions.manage"));
  const canViewTeacherAnalytics =
    hasTeacherProfile &&
    (personalPerms.has("school.analytics.academics.view") ||
      personalPerms.has("school.lms.progress.view") ||
      personalPerms.has("school.lms.reports.view"));
  const canViewTeacherExaminations =
    hasTeacherProfile &&
    hasFeature("examinations") &&
    (personalPerms.has("school.exams.view") || canEnterTeacherMarks);
  const canPublishClassAnnouncements =
    hasTeacherProfile &&
    (personalPerms.has("communication.send") ||
      personalPerms.has("school.communication.send") ||
      isClassTeacherProfile);
  const canManageTeacherMeetings =
    hasTeacherProfile &&
    (personalPerms.has("school.parent_teacher_meetings.manage") ||
      personalPerms.has("school.parent_teacher_meetings.view"));
  const canViewTeacherPayroll =
    (availableWorkspaces.has("TEACHER") || availableWorkspaces.has("EMPLOYEE")) &&
    (personalPerms.has("payroll.view") || personalPerms.has("school.payroll.view"));

  return {
    permissions: perms,
    enabledFeatures: features,
    availableWorkspaces,
    isPrincipalProfile,
    canViewStudents,
    canCreateStudents,
    canEditStudents,
    canViewAdmissions,
    canReviewAdmissions,
    canViewGuardians,
    canViewEmployees,
    canViewEmployeeSensitive,
    canViewPeople: canViewStudents || canViewEmployees || canViewGuardians,
    canViewAttendance,
    canMarkAttendance,
    canViewLeaveApprovals,
    canDecideLeave,
    canViewAttendanceCorrections,
    canDecideAttendanceCorrections,
    canViewApprovals:
      canViewLeaveApprovals ||
      canViewAttendanceCorrections ||
      canReviewAdmissions ||
      canReviewLessonPlans ||
      canApproveExpenses,
    canViewAdminApprovals:
      canViewLeaveApprovals ||
      canViewAttendanceCorrections ||
      canReviewAdmissions ||
      canReviewLessonPlans ||
      canApproveExpenses,
    canViewAcademics,
    canManageAcademics,
    canViewTimetable,
    canManageSubstitutes,
    canViewHomeworkPlans,
    canReviewLessonPlans,
    canViewExams,
    canApproveResults,
    canViewFinanceDashboard,
    canCollectFees,
    canManageExpenses,
    canApproveExpenses,
    canViewPayroll,
    canViewReports,
    canExecuteReports,
    canExportReports,
    canViewFinanceReports,
    canViewPayrollReports,
    canUseOperationsDesk,
    canViewSchoolNotices: canViewNotices,
    canViewNotices,
    canManageNotices,
    canViewCommInbox:
      personalPerms.has("school.communication.inbox.view") ||
      personalPerms.has("communication.view") ||
      personalPerms.has("school.communication.view"),
    canViewCalendar,
    canGenerateDocuments,
    canUseUniversalSearch,
    canViewSupport,
    canCreateSupport,
    canSwitchBranch: Boolean(bootstrap?.branch.canSwitchBranch),
    canViewTasks,
    canViewSetup,
    canViewCurriculum,
    canManageClassrooms,
    canViewAcademicReports,
    canManageAttendancePolicies,
    canFinalizeAttendance,
    canViewAutomation,
    canManageAutomation,
    canViewAnalytics,
    canManageAnalyticsDashboards,
    canCreateReports,
    canViewWebsite,
    canPublishWebsite,
    canManageCmsContent,
    canManageSchoolSettings,
    canManageBranches,
    canViewHrOrg,
    canViewHrPerformance,
    canManageCommunication,
    canViewOwnStudentProfile,
    canViewOwnTimetable,
    canViewOwnHomework,
    canSubmitOwnAssignments,
    canAttemptOwnQuizzes,
    canParticipateOwnDiscussions,
    canViewOwnLms,
    canViewOwnExaminations,
    canViewOwnResults,
    canViewOwnReportCards,
    canViewOwnFeesReadOnly,
    canApplyStudentLeave,
    hasLinkedGuardianRecord,
    canViewParentAcademics,
    canViewParentAttendance,
    canApplyChildLeave,
    canViewParentFees,
    canPayParentFees,
    canViewParentDocuments,
    canBookParentMeetings,
    canMessageTeachers,
    canViewParentTransport,
    canViewParentLibrary,
    canViewParentHostel,
    hasTeacherProfile,
    isClassTeacherProfile,
    canMarkTeacherAttendance,
    canCreateTeacherHomework,
    canManageTeacherHomework,
    canGradeTeacherSubmissions,
    canManageTeacherLms,
    canManageLessonPlans,
    canEnterTeacherMarks,
    canManageTeacherQuizzes,
    canViewTeacherAnalytics,
    canViewTeacherExaminations,
    canPublishClassAnnouncements,
    canManageTeacherMeetings,
    canViewTeacherPayroll,
  };
}

export function resolveMobileCapabilities(
  bootstrap: MobileBootstrapPayload | null,
  _role?: MobileWorkspaceRole,
): EvaluatedMobileCapabilities {
  return evaluateMobileCapabilities(bootstrap);
}

export function useMobileCapabilities(): EvaluatedMobileCapabilities {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  return evaluateMobileCapabilities(bootstrap);
}
