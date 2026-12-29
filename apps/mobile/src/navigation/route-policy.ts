import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import {
  canUseLibraryDesk,
  isAccountantBootstrap,
  isHrBootstrap,
  isPrincipalNavigationProfile,
} from "@/features/workspace/role-routes";
import {
  isPureVicePrincipalRole,
  isVicePrincipalAuthorized,
} from "@/features/vice-principal/vp-api";
import {
  isAcademicCoordinatorAuthorized,
  isPureAcademicCoordinatorRole,
} from "@/features/coordinator/coordinator-api";
import {
  isPureReceptionistRole,
  isReceptionistAuthorized,
} from "@/features/receptionist/receptionist-api";
import {
  isPureTransportManagerRole,
  isTransportManagerAuthorized,
} from "@/features/transport-manager/transport-api";
import { evaluateMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export type ProtectedRouteGroup =
  | "ADMIN"
  | "PRINCIPAL"
  | "LEADERSHIP"
  | "STUDENT"
  | "PARENT"
  | "TEACHER"
  | "EMPLOYEE"
  | "LIBRARIAN"
  | "ACCOUNTANT"
  | "HR"
  | "OWNER"
  | "BRANCH"
  | "VICE_PRINCIPAL"
  | "ACADEMIC_COORDINATOR"
  | "RECEPTIONIST"
  | "TRANSPORT_MANAGER"
  | "ROLES"
  | "SHARED"
  | "WORKSPACE";

export function isRouteAuthorizedForSession(
  pathname: string,
  bootstrap: MobileBootstrapPayload | null,
  activeRole: MobileWorkspaceRole | null,
): boolean {
  const normalized = pathname.trim().split(/[?#]/, 1)[0];
  if (!bootstrap) {
    return normalized.startsWith("/(auth)/activate");
  }

  if (bootstrap.capabilities?.planVersion && !bootstrap.capabilities.enabledFeatures.includes("mobile-app")) return false;
  const caps = evaluateMobileCapabilities(bootstrap);
  const roles = new Set(bootstrap.workspaces.availableRoles);
  const isPrincipal = isPrincipalNavigationProfile(bootstrap);

  if (normalized.startsWith("/(platform)")) {
    return false;
  }

  if (normalized === "/(shared)/operations") return caps.canUseOperationsDesk;
  if (normalized.startsWith("/(shared)") || normalized.startsWith("/(workspace)")) {
    return true;
  }

  if (normalized.startsWith("/(admin)")) {
    if (normalized.startsWith("/(admin)/operations") && caps.canUseOperationsDesk) {
      return true;
    }
    if (
      !roles.has("ADMIN") ||
      isPrincipal ||
      isPureVicePrincipalRole(bootstrap) ||
      isPureAcademicCoordinatorRole(bootstrap) ||
      isPureReceptionistRole(bootstrap) ||
      isPureTransportManagerRole(bootstrap)
    ) {
      return false;
    }
    if (normalized === "/(admin)" || normalized === "/(admin)/more" || normalized === "/(admin)/manage") return true;
    if (normalized === "/(admin)/role-workspace") return true;
    if (normalized.startsWith("/(admin)/people")) return caps.canViewPeople;
    if (normalized.startsWith("/(admin)/approvals")) return caps.canViewApprovals;
    if (normalized.startsWith("/(admin)/reports")) return caps.canViewReports;
    return false;
  }

  if (normalized.startsWith("/(principal)")) {
    if (
      !roles.has("ADMIN") ||
      !isPrincipal ||
      isPureVicePrincipalRole(bootstrap) ||
      isPureAcademicCoordinatorRole(bootstrap) ||
      isPureReceptionistRole(bootstrap) ||
      isPureTransportManagerRole(bootstrap)
    ) {
      return false;
    }
    if (
      normalized === "/(principal)" ||
      normalized === "/(principal)/more" ||
      normalized === "/(principal)/portal-pages"
    ) return true;
    if (normalized.startsWith("/(principal)/academics") || normalized.startsWith("/(principal)/syllabus")) {
      return caps.canViewAcademics || caps.canViewHomeworkPlans;
    }
    if (normalized.startsWith("/(principal)/people")) {
      return caps.canViewPeople || caps.canViewStudents || caps.canViewEmployees;
    }
    if (normalized.startsWith("/(principal)/approvals")) return caps.canViewApprovals;
    if (normalized.startsWith("/(principal)/reports")) return caps.canViewReports;
    return false;
  }

  if (normalized.startsWith("/(vice-principal)")) {
    if (!isVicePrincipalAuthorized(bootstrap)) return false;
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    if (
      normalized === "/(vice-principal)" ||
      normalized === "/(vice-principal)/operations" ||
      normalized === "/(vice-principal)/more"
    ) {
      return true;
    }
    if (normalized.startsWith("/(vice-principal)/departments")) {
      return perms.has("hr.view") || perms.has("hr.departments.manage") || caps.canUseOperationsDesk;
    }
    if (normalized.startsWith("/(vice-principal)/substitutions")) {
      return caps.canManageSubstitutes;
    }
    if (normalized.startsWith("/(vice-principal)/teachers")) {
      return perms.has("teachers.view") || caps.canViewEmployees;
    }
    if (normalized.startsWith("/(vice-principal)/students")) {
      return caps.canViewStudents;
    }
    if (
      normalized.startsWith("/(vice-principal)/academics") ||
      normalized.startsWith("/(vice-principal)/syllabus")
    ) {
      return caps.canViewAcademics || caps.canViewTimetable || caps.canViewHomeworkPlans || caps.canViewExams;
    }
    if (normalized.startsWith("/(vice-principal)/exams")) {
      return caps.canViewExams;
    }
    if (normalized.startsWith("/(vice-principal)/approvals")) {
      return caps.canViewApprovals;
    }
    if (normalized.startsWith("/(vice-principal)/reports")) {
      return (
        caps.canViewReports ||
        perms.has("academics.reports") ||
        perms.has("attendance.reports") ||
        perms.has("school.lms.reports.view") ||
        perms.has("school.exams.reports.view")
      );
    }
    return false;
  }

  if (normalized.startsWith("/(academic-coordinator)")) {
    if (!isAcademicCoordinatorAuthorized(bootstrap)) return false;
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    if (
      normalized === "/(academic-coordinator)" ||
      normalized === "/(academic-coordinator)/more"
    ) {
      return true;
    }
    if (normalized.startsWith("/(academic-coordinator)/academics")) {
      return caps.canViewAcademics || caps.canViewHomeworkPlans;
    }
    if (normalized.startsWith("/(academic-coordinator)/schedule")) {
      return caps.canViewTimetable || caps.canViewCalendar;
    }
    if (normalized.startsWith("/(academic-coordinator)/progress")) {
      return (
        caps.canViewAcademics ||
        perms.has("school.lms.view") ||
        perms.has("curriculum.view") ||
        perms.has("school.lms.progress.view") ||
        perms.has("school.lms.reports.view")
      );
    }
    if (normalized.startsWith("/(academic-coordinator)/lesson-plans")) {
      return (
        caps.canViewHomeworkPlans ||
        perms.has("school.lms.view") ||
        perms.has("school.lms.lesson_plans.approve") ||
        perms.has("school.lms.lesson_plans.manage") ||
        perms.has("homework.view") ||
        perms.has("homework.review")
      );
    }
    if (normalized.startsWith("/(academic-coordinator)/syllabus")) {
      return (
        perms.has("school.lms.view") ||
        perms.has("curriculum.view") ||
        perms.has("academics.view") ||
        perms.has("classes.view")
      );
    }
    if (normalized.startsWith("/(academic-coordinator)/timetables")) {
      return caps.canViewTimetable;
    }
    if (normalized.startsWith("/(academic-coordinator)/lms-resources")) {
      return (
        perms.has("school.lms.view") ||
        perms.has("school.lms.assignments.review") ||
        perms.has("school.lms.progress.view") ||
        perms.has("homework.view") ||
        perms.has("homework.review")
      );
    }
    if (normalized.startsWith("/(academic-coordinator)/question-bank")) {
      return (
        perms.has("school.lms.questions.manage") ||
        perms.has("school.lms.quizzes.create") ||
        perms.has("school.lms.quizzes.publish") ||
        perms.has("school.lms.view")
      );
    }
    if (normalized.startsWith("/(academic-coordinator)/reports")) {
      return (
        caps.canViewReports ||
        caps.canViewExams ||
        perms.has("academics.reports") ||
        perms.has("classes.view") ||
        perms.has("attendance.reports") ||
        perms.has("attendance.view") ||
        perms.has("school.lms.reports.view") ||
        perms.has("school.lms.progress.view")
      );
    }
    return false;
  }

  if (normalized.startsWith("/(receptionist)")) {
    if (!isReceptionistAuthorized(bootstrap)) return false;
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    if (normalized === "/(receptionist)" || normalized === "/(receptionist)/more") {
      return true;
    }
    if (
      normalized.startsWith("/(receptionist)/visitors") ||
      normalized.startsWith("/(receptionist)/appointments") ||
      normalized.startsWith("/(receptionist)/pickup-releases") ||
      normalized.startsWith("/(receptionist)/lost-found")
    ) {
      return perms.has("visitors.view") || perms.has("visitors.create");
    }
    if (normalized.startsWith("/(receptionist)/enquiries")) {
      return (
        perms.has("school.admission_enquiries.view") ||
        perms.has("school.contact_enquiries.view") ||
        perms.has("school.admission_applications.view") ||
        perms.has("school.communication.inbox.view")
      );
    }
    if (normalized.startsWith("/(receptionist)/directory")) {
      return perms.has("school.search.use") || perms.has("visitors.view");
    }
    if (normalized.startsWith("/(receptionist)/reports")) {
      return (
        caps.canViewReports ||
        perms.has("visitors.view") ||
        perms.has("school.admission_enquiries.view") ||
        perms.has("school.contact_enquiries.view")
      );
    }
    return false;
  }

  if (normalized.startsWith("/(transport)")) {
    if (!isTransportManagerAuthorized(bootstrap)) return false;
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    if (
      normalized === "/(transport)" ||
      normalized === "/(transport)/more" ||
      normalized.startsWith("/(transport)/my-workspace") ||
      normalized.startsWith("/(transport)/settings") ||
      normalized.startsWith("/(transport)/notifications")
    ) {
      return true;
    }
    if (normalized.startsWith("/(transport)/fleet")) {
      return (
        perms.has("transport.view") ||
        perms.has("transport.manage_vehicles") ||
        perms.has("transport.manage_drivers") ||
        perms.has("transport.manage_maintenance") ||
        perms.has("transport.manage_fuel") ||
        perms.has("transport.manage_documents")
      );
    }
    if (normalized.startsWith("/(transport)/vehicles") || normalized.startsWith("/(transport)/vehicle-docs")) {
      return perms.has("transport.view") || perms.has("transport.manage_vehicles") || perms.has("transport.manage_documents");
    }
    if (normalized.startsWith("/(transport)/live-map")) {
      return perms.has("transport.view") || perms.has("transport.track") || perms.has("transport.manage_routes") || perms.has("transport.manage_trips");
    }
    if (normalized.startsWith("/(transport)/trips")) {
      return perms.has("transport.view") || perms.has("transport.manage_trips") || perms.has("transport.record_attendance");
    }
    if (normalized.startsWith("/(transport)/routes") || normalized.startsWith("/(transport)/stops")) {
      return perms.has("transport.view") || perms.has("transport.manage_routes");
    }
    if (normalized.startsWith("/(transport)/allocations") || normalized.startsWith("/(transport)/requests")) {
      return perms.has("transport.view") || perms.has("transport.assign_students");
    }
    if (
      normalized.startsWith("/(transport)/drivers") ||
      normalized.startsWith("/(transport)/driver-attendance") ||
      normalized.startsWith("/(transport)/conductors")
    ) {
      return perms.has("transport.view") || perms.has("transport.manage_drivers");
    }
    if (normalized.startsWith("/(transport)/maintenance-fuel") || normalized.startsWith("/(transport)/maintenance")) {
      return perms.has("transport.view") || perms.has("transport.manage_maintenance") || perms.has("transport.manage_fuel");
    }
    if (normalized.startsWith("/(transport)/fuel")) {
      return perms.has("transport.view") || perms.has("transport.manage_fuel");
    }
    if (
      normalized.startsWith("/(transport)/complaints-alerts") ||
      normalized.startsWith("/(transport)/emergency") ||
      normalized.startsWith("/(transport)/incidents") ||
      normalized.startsWith("/(transport)/expenses") ||
      normalized.startsWith("/(transport)/fees") ||
      normalized.startsWith("/(transport)/events") ||
      normalized.startsWith("/(transport)/communication")
    ) {
      return perms.has("transport.view");
    }
    if (normalized.startsWith("/(transport)/reports")) {
      return perms.has("transport.view") || perms.has("transport.export");
    }
    return false;
  }

  if (normalized.startsWith("/(leadership)")) {
    if (!roles.has("ADMIN")) return false;
    const permissionSet = new Set(bootstrap.capabilities.permissions);
    if (normalized === "/(leadership)/hr") {
      return permissionSet.has("hr.reports.view");
    }
    if (normalized.startsWith("/(leadership)/hr-onboarding")) {
      return permissionSet.has("hr.onboarding.manage");
    }
    if (normalized.startsWith("/(leadership)/hr-recruitment")) {
      return permissionSet.has("hr.recruitment.view");
    }
    if (normalized.startsWith("/(leadership)/payroll")) {
      return permissionSet.has("payroll.view") || permissionSet.has("school.payroll.view");
    }
    if (normalized.startsWith("/(leadership)/website")) {
      return permissionSet.has("school.website.view");
    }
    if (normalized.startsWith("/(leadership)/finance/reports")) {
      return (
        permissionSet.has("school.finance.reports.view") ||
        permissionSet.has("school.analytics.finance.view") ||
        caps.canViewFinanceReports ||
        caps.canViewFinanceDashboard
      );
    }
    if (normalized.startsWith("/(leadership)/admissions/enquiries")) {
      return permissionSet.has("school.admission_enquiries.view") || caps.canViewAdmissions;
    }
    if (normalized.startsWith("/(leadership)/operations") && caps.canUseOperationsDesk) {
      return true;
    }
    if (normalized.startsWith("/(leadership)/finance/collect")) return caps.canCollectFees;
    if (normalized.startsWith("/(leadership)/finance/expenses")) return caps.canManageExpenses;
    if (normalized.startsWith("/(leadership)/finance")) {
      return caps.canViewFinanceDashboard || caps.canCollectFees || caps.canManageExpenses;
    }
    if (normalized.startsWith("/(leadership)/admissions")) return caps.canViewAdmissions;
    if (normalized.startsWith("/(leadership)/guardians")) return caps.canViewGuardians;
    if (normalized.startsWith("/(leadership)/students/create")) return caps.canCreateStudents;
    if (normalized.startsWith("/(leadership)/students")) return caps.canViewStudents;
    if (normalized.startsWith("/(leadership)/employees")) return caps.canViewEmployees;
    if (normalized.startsWith("/(leadership)/attendance")) return caps.canViewAttendance;
    if (normalized.startsWith("/(leadership)/academics")) return caps.canViewAcademics;
    if (normalized.startsWith("/(leadership)/examinations")) return caps.canViewExams;
    if (normalized.startsWith("/(leadership)/notices")) return caps.canViewNotices;
    if (normalized.startsWith("/(leadership)/calendar")) return caps.canViewCalendar;
    if (normalized.startsWith("/(leadership)/documents")) return caps.canGenerateDocuments;
    if (normalized.startsWith("/(leadership)/search")) return caps.canUseUniversalSearch;
    if (normalized.startsWith("/(leadership)/support")) return caps.canViewSupport;
    if (normalized.startsWith("/(leadership)/principal/tasks")) return caps.canViewTasks;
    if (normalized.startsWith("/(leadership)/principal/setup")) return caps.canViewSetup;
    if (normalized.startsWith("/(leadership)/principal/analytics")) return caps.canViewAnalytics;
    if (
      normalized.startsWith("/(leadership)/principal/transfers") ||
      normalized.startsWith("/(leadership)/principal/student-reports")
    ) {
      return caps.canViewStudents;
    }
    if (
      normalized.startsWith("/(leadership)/principal/hr-org") ||
      normalized.startsWith("/(leadership)/principal/hr-teachers")
    ) {
      return caps.canViewEmployees || caps.canViewHrOrg;
    }
    if (normalized.startsWith("/(leadership)/principal/hr-performance")) {
      return caps.canViewHrPerformance || caps.canViewEmployees;
    }
    if (normalized.startsWith("/(leadership)/principal/academics-extended")) {
      return caps.canViewAcademics || caps.canViewCurriculum || caps.canViewAcademicReports;
    }
    if (normalized.startsWith("/(leadership)/principal/lms")) {
      return caps.canViewHomeworkPlans || caps.canViewAcademics;
    }
    if (normalized.startsWith("/(leadership)/principal/attendance-ops")) {
      return caps.canViewAttendance || caps.canViewAttendanceCorrections || caps.canManageAttendancePolicies;
    }
    if (normalized.startsWith("/(leadership)/principal/exams-center")) {
      return caps.canViewExams;
    }
    if (normalized.startsWith("/(leadership)/principal/communication")) {
      return caps.canViewNotices || caps.canManageCommunication || caps.canViewCommInbox;
    }
    if (normalized.startsWith("/(leadership)/principal/automation")) {
      return caps.canViewAutomation;
    }
    if (normalized.startsWith("/(leadership)/principal/website-cms")) {
      return caps.canViewWebsite;
    }
    if (normalized.startsWith("/(leadership)/principal/school-settings")) {
      return caps.canManageSchoolSettings || caps.canManageBranches || caps.canViewSupport;
    }
    if (normalized.startsWith("/(leadership)/approvals")) return caps.canViewApprovals;
    if (normalized.startsWith("/(leadership)/operations")) return caps.canUseOperationsDesk;
    return true;
  }

  if (normalized.startsWith("/(accountant)")) {
    return (
      roles.has("ADMIN") &&
      (isAccountantBootstrap(bootstrap) ||
        caps.canViewFinanceDashboard ||
        caps.canCollectFees ||
        caps.canManageExpenses)
    );
  }

  if (normalized.startsWith("/(hr)")) {
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    return (
      (roles.has("ADMIN") || roles.has("EMPLOYEE")) &&
      (isHrBootstrap(bootstrap) ||
        perms.has("hr.view") ||
        perms.has("hr.reports.view") ||
        perms.has("hr.onboarding.manage") ||
        perms.has("hr.recruitment.view") ||
        perms.has("employees.view") ||
        perms.has("school.employees.view"))
    );
  }

  if (normalized.startsWith("/(owner)")) {
    if (!roles.has("ADMIN")) return false;
    const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
    const roleNames = new Set((bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
    return (
      roleKeys.has("SCHOOL_OWNER") ||
      roleKeys.has("OWNER") ||
      roleNames.has("SCHOOL OWNER") ||
      roleKeys.has("SCHOOL_ADMIN") ||
      roleNames.has("SCHOOL ADMIN")
    );
  }

  if (normalized.startsWith("/(branch)")) {
    if (!roles.has("ADMIN")) return false;
    const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
    const roleNames = new Set((bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
    return (
      roleKeys.has("BRANCH_ADMIN") ||
      roleNames.has("BRANCH ADMIN") ||
      roleKeys.has("SCHOOL_OWNER") ||
      roleNames.has("SCHOOL OWNER") ||
      roleKeys.has("SCHOOL_ADMIN") ||
      roleNames.has("SCHOOL ADMIN")
    );
  }

  if (normalized.startsWith("/(roles)")) {
    if (!roles.has("ADMIN") && !roles.has("EMPLOYEE")) return false;
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    if (normalized === "/(roles)/my-workspace") return true;
    if (normalized.startsWith("/(roles)/school-owner")) return roles.has("ADMIN");
    if (normalized.startsWith("/(roles)/branch-admin")) return roles.has("ADMIN");
    if (normalized.startsWith("/(roles)/vice-principal")) return roles.has("ADMIN");
    if (normalized.startsWith("/(roles)/academic-coordinator")) return roles.has("ADMIN");
    if (normalized.startsWith("/(roles)/exams")) {
      if (isPureVicePrincipalRole(bootstrap) || isPureAcademicCoordinatorRole(bootstrap)) {
        return false;
      }
      return (
        (roles.has("ADMIN") || roles.has("EMPLOYEE")) &&
        (perms.has("examinations.view") || perms.has("school.exams.view") || isPrincipal)
      );
    }
    if (normalized.startsWith("/(roles)/reception")) {
      return Boolean(bootstrap.workspaces.operationalRoles.reception) || perms.has("visitors.view") || roles.has("ADMIN");
    }
    if (normalized.startsWith("/(roles)/transport") || normalized.startsWith("/(roles)/driver")) {
      return Boolean(bootstrap.workspaces.operationalRoles.transport) || perms.has("transport.view") || perms.has("transport.manage_trips");
    }
    if (normalized.startsWith("/(roles)/hostel")) {
      return Boolean(bootstrap.workspaces.operationalRoles.hostel) || perms.has("hostel.view") || perms.has("hostel.mark_attendance");
    }
    if (normalized.startsWith("/(roles)/inventory")) {
      return (
        Boolean(bootstrap.workspaces.operationalRoles.inventory) ||
        perms.has("inventory.view") ||
        perms.has("inventory.issue") ||
        perms.has("procurement.view") ||
        perms.has("assets.view")
      );
    }
    return false;
  }

  if (normalized.startsWith("/(student)")) {
    if (!roles.has("STUDENT")) return false;
    if (!caps.canViewOwnStudentProfile) return false;
    if (normalized.startsWith("/(student)/homework")) return caps.canViewOwnHomework;
    if (normalized.startsWith("/(student)/results")) return caps.canViewOwnResults;
    if (normalized.startsWith("/(student)/examinations")) return caps.canViewOwnExaminations;
    if (normalized.startsWith("/(student)/fees")) return caps.canViewOwnFeesReadOnly;
    return true;
  }
  if (normalized.startsWith("/(parent)")) {
    if (!roles.has("PARENT")) return false;
    if (normalized.startsWith("/(parent)/fees") || normalized.startsWith("/(parent)/payment-return")) {
      return caps.canViewParentFees;
    }
    if (normalized.startsWith("/(parent)/leave")) return caps.canApplyChildLeave || caps.canViewParentAttendance;
    if (normalized.startsWith("/(parent)/attendance")) return caps.canViewParentAttendance;
    if (normalized.startsWith("/(parent)/meetings")) return caps.canBookParentMeetings;
    if (normalized.startsWith("/(parent)/messages") || normalized.startsWith("/(parent)/conversations")) {
      return caps.canMessageTeachers;
    }
    return true;
  }
  if (normalized.startsWith("/(teacher)")) {
    if (!roles.has("TEACHER")) return false;
    if (normalized.startsWith("/(teacher)/class-teacher")) return caps.isClassTeacherProfile;
    if (normalized.startsWith("/(teacher)/attendance")) return caps.canMarkTeacherAttendance || caps.isClassTeacherProfile;
    if (normalized.startsWith("/(teacher)/marks")) return caps.canEnterTeacherMarks;
    if (normalized.startsWith("/(teacher)/lesson-plans")) return caps.canManageLessonPlans;
    if (normalized.startsWith("/(teacher)/quizzes")) return caps.canManageTeacherQuizzes;
    return true;
  }
  if (normalized.startsWith("/(employee)")) {
    if (!roles.has("EMPLOYEE")) return false;
    if (normalized.startsWith("/(employee)/payslips")) return caps.canViewTeacherPayroll;
    return true;
  }
  if (normalized.startsWith("/(librarian)")) {
    if(!canUseLibraryDesk(bootstrap))return false;
    if (bootstrap.capabilities?.planVersion && normalized.startsWith("/(librarian)/book-edit")) return bootstrap.capabilities.permissions.includes("library.manage_books");
    return true;
  }

  return Boolean(activeRole && roles.has(activeRole));
}

export function getFallbackRouteForUnauthenticated(): "/(auth)/login" | "/(auth)/school-select" {
  const selectedSchool = useAuthStore.getState().selectedSchool;
  return selectedSchool ? "/(auth)/login" : "/(auth)/school-select";
}
