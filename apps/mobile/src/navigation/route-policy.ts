import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import { isPrincipalNavigationProfile } from "@/features/workspace/role-routes";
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
    if (!roles.has("ADMIN") || isPrincipal) return false;
    if (normalized === "/(admin)" || normalized === "/(admin)/more") return true;
    if (normalized === "/(admin)/role-workspace") return true;
    if (normalized.startsWith("/(admin)/people")) return caps.canViewPeople;
    if (normalized.startsWith("/(admin)/approvals")) return caps.canViewApprovals;
    if (normalized.startsWith("/(admin)/reports")) return caps.canViewReports;
    return false;
  }

  if (normalized.startsWith("/(principal)")) {
    if (!roles.has("ADMIN") || !isPrincipal) return false;
    if (normalized === "/(principal)" || normalized === "/(principal)/more") return true;
    if (normalized.startsWith("/(principal)/academics")) return caps.canViewAcademics;
    if (normalized.startsWith("/(principal)/approvals")) return caps.canViewApprovals;
    if (normalized.startsWith("/(principal)/reports")) return caps.canViewReports;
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
    if (normalized.startsWith("/(leadership)/approvals")) return caps.canViewApprovals;
    if (normalized.startsWith("/(leadership)/operations")) return caps.canUseOperationsDesk;
    return true;
  }

  if (normalized.startsWith("/(student)")) {
    if (!roles.has("STUDENT")) return false;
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
    if (!roles.has("EMPLOYEE")) return false;
    const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((key) => key.toUpperCase()));
    const roleNames = new Set(
      (bootstrap.workspaces.roleNames ?? []).map((name) => name.trim().toUpperCase()),
    );
    return roleKeys.has("LIBRARIAN") || roleNames.has("LIBRARIAN");
  }

  return Boolean(activeRole && roles.has(activeRole));
}

export function getFallbackRouteForUnauthenticated(): "/(auth)/login" | "/(auth)/school-select" {
  const selectedSchool = useAuthStore.getState().selectedSchool;
  return selectedSchool ? "/(auth)/login" : "/(auth)/school-select";
}
