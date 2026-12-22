import { useQuery, type QueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import { useAuthStore } from "@/stores/auth.store";

export { formatMinorMoney };

export interface AdminMobileDashboardPayload {
  dashboard: {
    widgets?: Array<{
      widgetKey: string;
      metric?: { status: string; value?: number; displayValue?: string };
    }>;
  } | null;
  attendanceSummary?: {
    studentAttendance?: {
      presentCount?: number;
      absentCount?: number;
      totalRecords?: number;
      percentage?: { value?: number | null };
    };
    staffAttendance?: {
      presentCount?: number;
      absentCount?: number;
      totalRecords?: number;
    };
  } | null;
  financeSummary?: {
    currency?: string;
    feesCollectedThisMonthMinor?: string;
    totalOutstandingMinor?: string;
  } | null;
  pendingApprovalsCount: number;
  pendingApprovals: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
  }>;
  announcements: Array<{ id: string; title: string; summary?: string | null }>;
}

export function readAdminWidgetMetric(
  widgets: NonNullable<AdminMobileDashboardPayload["dashboard"]>["widgets"] | undefined,
  key: string,
): number | string | null {
  const m = widgets?.find((w) => w.widgetKey === key)?.metric;
  if (!m || m.status !== "AVAILABLE") return null;
  return m.displayValue ?? m.value ?? null;
}

export interface AdminActivityItem {
  id: string;
  action: string;
  summary?: string | null;
  entityType?: string | null;
  actorName?: string | null;
  branchName?: string | null;
  createdAt: string;
}

export interface AdminSessionRecord {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  isLocked?: boolean;
  status?: string;
}

export interface AdminClassRecord {
  id: string;
  branch_id: string;
  academic_session_id: string;
  grade_level_id?: string;
  name: string;
  code: string;
  branch_name: string;
  grade_name: string;
  sectionCount: number;
  enrolledCount: number;
  max_capacity: number;
  status: string;
}

export interface AdminSectionRecord {
  id: string;
  branch_id: string;
  academic_session_id: string;
  academic_class_id: string;
  class_name?: string;
  code: string;
  name: string;
  max_capacity: number;
  status?: string;
}

export interface AdminSubjectRecord {
  id: string;
  code: string;
  name: string;
  short_name?: string;
  category?: string;
  has_theory?: boolean;
  has_practical?: boolean;
  is_active?: boolean;
}

export interface AdminTeacherAssignmentRecord {
  id: string;
  branch_id: string;
  academic_session_id: string;
  employee_id: string;
  teacher_name: string;
  employee_code: string;
  academic_class_id: string;
  class_name: string;
  section_id: string | null;
  section_name: string | null;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  assignment_role: string;
  required_weekly_periods: number;
  status: string;
}

export const ADMIN_QUERY_KEYS = [
  "admin-dashboard",
  "admin-att-dash",
  "admin-daily-timetable",
  "admin-activity",
  "admin-hr-reports",
  "admin-academic-sessions",
  "admin-academics-classes",
  "admin-academics-sections",
  "admin-academics-subjects",
  "admin-teacher-assignments",
] as const;

export function invalidateAdmin(qc: QueryClient) {
  for (const key of ADMIN_QUERY_KEYS) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
}

export function useAdminScopeKey() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return { schoolId, branchId, sessionId, epoch };
}

export function useAdminDashboard(enabled = true) {
  const { schoolId, branchId, sessionId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-dashboard", schoolId, branchId, sessionId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AdminMobileDashboardPayload>(MOBILE_ENDPOINTS.dashboard("admin"), { signal }),
  });
}

export function useAdminAttendanceDashboard(dateIso: string, enabled = true) {
  const { schoolId, branchId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-att-dash", schoolId, branchId, dateIso, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        targetDate: string;
        studentAttendance?: {
          totalRecords?: number;
          presentCount?: number;
          absentCount?: number;
          lateCount?: number;
          leaveCount?: number;
          percentage?: { value?: number | null };
        };
        staffAttendance?: {
          totalRecords?: number;
          presentCount?: number;
          absentCount?: number;
          lateCount?: number;
          leaveCount?: number;
        };
        pendingCorrections?: number;
        pendingLeaves?: number;
      }>(buildQueryPath("/api/v1/school/attendance/dashboard", { date: dateIso }), { signal }),
  });
}

export function useAdminDailyTimetable(dateIso: string, enabled = true) {
  const { schoolId, branchId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-daily-timetable", schoolId, branchId, dateIso, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        dateIso: string;
        slots: Array<{
          id: string;
          start_time: string;
          end_time: string;
          subject_name: string;
          class_name: string;
          section_name: string | null;
          teacher_name: string;
          room_code: string | null;
          activeOverride?: {
            substitute_teacher_name: string | null;
            override_type: string;
          } | null;
        }>;
      }>(buildQueryPath("/api/v1/school/timetables/daily", { date: dateIso }), { signal }),
  });
}

export function useAdminActivity(enabled = true) {
  const { schoolId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-activity", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: AdminActivityItem[] }>(
        "/api/v1/school/activity?page=0&pageSize=8",
        { signal },
      ),
  });
}

export function useAdminHrReports(enabled = true) {
  const { schoolId, branchId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-hr-reports", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        expiringContracts?: Array<{ id: string; display_name?: string; end_date?: string }>;
        pendingDocumentVerifications?: number;
        pendingOnboardings?: number;
      }>("/api/v1/school/hr/reports", { signal }),
  });
}

export function useAdminSessions(enabled = true) {
  const { schoolId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-academic-sessions", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ sessions: AdminSessionRecord[] }>("/api/v1/school/settings/academic-sessions", {
        signal,
      }),
  });
}

export function useAdminClasses(sessionIdOverride?: string, enabled = true) {
  const { schoolId, branchId, sessionId, epoch } = useAdminScopeKey();
  const effectiveSession = sessionIdOverride ?? (sessionId === "NONE" ? undefined : sessionId);
  return useQuery({
    queryKey: ["admin-academics-classes", schoolId, branchId, effectiveSession ?? "ALL", epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AdminClassRecord[]>(
        buildQueryPath("/api/v1/school/academics/classes", {
          academicSessionId: effectiveSession,
        }),
        { signal },
      ),
  });
}

export function useAdminSections(classId?: string, sessionIdOverride?: string, enabled = true) {
  const { schoolId, branchId, sessionId, epoch } = useAdminScopeKey();
  const effectiveSession = sessionIdOverride ?? (sessionId === "NONE" ? undefined : sessionId);
  return useQuery({
    queryKey: ["admin-academics-sections", schoolId, branchId, effectiveSession ?? "ALL", classId ?? "ALL", epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AdminSectionRecord[]>(
        buildQueryPath("/api/v1/school/academics/sections", {
          academicSessionId: effectiveSession,
          academicClassId: classId,
        }),
        { signal },
      ),
  });
}

export function useAdminSubjects(enabled = true) {
  const { schoolId, epoch } = useAdminScopeKey();
  return useQuery({
    queryKey: ["admin-academics-subjects", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ subjects?: AdminSubjectRecord[] }>("/api/v1/school/academics/subjects", {
        signal,
      }),
  });
}

export function useAdminTeacherAssignments(sessionIdOverride?: string, enabled = true) {
  const { schoolId, branchId, sessionId, epoch } = useAdminScopeKey();
  const effectiveSession = sessionIdOverride ?? (sessionId === "NONE" ? undefined : sessionId);
  return useQuery({
    queryKey: ["admin-teacher-assignments", schoolId, branchId, effectiveSession ?? "ALL", epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<AdminTeacherAssignmentRecord[]>(
        buildQueryPath("/api/v1/school/academics/teachers", {
          academicSessionId: effectiveSession,
        }),
        { signal },
      ),
  });
}
