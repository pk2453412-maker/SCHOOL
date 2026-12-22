import { useQuery, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import {
  readAdminWidgetMetric,
  type AdminActivityItem,
  type AdminMobileDashboardPayload,
} from "@/features/admin/admin-api";
import { useAuthStore } from "@/stores/auth.store";

export { readAdminWidgetMetric };

export const useBranchUiStore = create<{
  hideFinancials: boolean;
  toggleHideFinancials: () => void;
}>((set) => ({
  hideFinancials: false,
  toggleHideFinancials: () => set((s) => ({ hideFinancials: !s.hideFinancials })),
}));

export function formatBranchMoney(
  minor: string | number | bigint | null | undefined,
  currency = "INR",
  language: "en" | "hi" = "en",
  hidden = false,
): string {
  if (hidden) return currency === "INR" ? "₹•••••" : `${currency} •••••`;
  return formatMinorMoney(minor, currency, language);
}

export const BRANCH_QUERY_KEYS = [
  "branch-dashboard",
  "branch-finance-dash",
  "branch-att-dash",
  "branch-daily-timetable",
  "branch-activity",
  "branch-hr-reports",
  "branch-list",
] as const;

export function invalidateBranch(qc: QueryClient) {
  for (const key of BRANCH_QUERY_KEYS) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
}

export function useBranchScope() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id ?? "";
  const branchId = bootstrap?.branch.currentBranch?.id ?? "";
  const branchName = bootstrap?.branch.currentBranch?.name ?? "";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const hasActiveBranch = Boolean(branchId);
  return {
    schoolId,
    branchId,
    branchName,
    sessionId,
    epoch,
    hasActiveBranch,
    authorizedBranches: bootstrap?.branch.authorizedBranches ?? [],
  };
}

export function useBranchDashboard(enabled = true) {
  const { schoolId, branchId, sessionId, epoch, hasActiveBranch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-dashboard", schoolId, branchId, sessionId, epoch],
    enabled: enabled && Boolean(schoolId) && hasActiveBranch,
    queryFn: ({ signal }) =>
      mobileApi.get<AdminMobileDashboardPayload>(MOBILE_ENDPOINTS.dashboard("admin"), { signal }),
  });
}

export function useBranchFinanceDashboard(enabled = true) {
  const { schoolId, branchId, epoch, hasActiveBranch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-finance-dash", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId) && hasActiveBranch,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        currency: string;
        feesCollectedTodayMinor: string;
        feesCollectedThisMonthMinor: string;
        totalOutstandingMinor: string;
        totalOverdueMinor: string;
        collectionPercentage: number;
        expensesAwaitingApprovalCount?: number;
      }>(buildQueryPath("/api/v1/school/finance/dashboard", { branchId }), { signal }),
  });
}

export function useBranchAttendanceDashboard(dateIso: string, enabled = true) {
  const { schoolId, branchId, epoch, hasActiveBranch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-att-dash", schoolId, branchId, dateIso, epoch],
    enabled: enabled && Boolean(schoolId) && hasActiveBranch,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        targetDate: string;
        studentAttendance?: {
          totalRecords?: number;
          presentCount?: number;
          absentCount?: number;
          percentage?: { value?: number | null };
        };
        staffAttendance?: {
          totalRecords?: number;
          presentCount?: number;
          absentCount?: number;
        };
        pendingCorrections?: number;
        pendingLeaves?: number;
      }>(buildQueryPath("/api/v1/school/attendance/dashboard", { date: dateIso }), { signal }),
  });
}

export function useBranchDailyTimetable(dateIso: string, enabled = true) {
  const { schoolId, branchId, epoch, hasActiveBranch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-daily-timetable", schoolId, branchId, dateIso, epoch],
    enabled: enabled && Boolean(schoolId) && hasActiveBranch,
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
          activeOverride?: { substitute_teacher_name: string | null } | null;
        }>;
      }>(buildQueryPath("/api/v1/school/timetables/daily", { date: dateIso }), { signal }),
  });
}

export function useBranchActivity(enabled = true) {
  const { schoolId, branchId, epoch, hasActiveBranch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-activity", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId) && hasActiveBranch,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: AdminActivityItem[] }>(
        "/api/v1/school/activity?page=0&pageSize=10",
        { signal },
      ),
  });
}

export function useBranchHrReports(enabled = true) {
  const { schoolId, branchId, epoch, hasActiveBranch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-hr-reports", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId) && hasActiveBranch,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        byDepartment?: Array<{ label: string; count: number }>;
        byBranch?: Array<{ label: string; count: number }>;
        expiringContracts?: Array<{ id: string; display_name?: string; end_date?: string }>;
        pendingDocumentVerifications?: number;
      }>("/api/v1/school/hr/reports", { signal }),
  });
}

export function useBranchList(enabled = true) {
  const { schoolId, epoch } = useBranchScope();
  return useQuery({
    queryKey: ["branch-list", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        branches?: Array<{
          id: string;
          name: string;
          code?: string | null;
          city?: string | null;
          address?: string | null;
          isActive?: boolean;
          status?: string | null;
        }>;
      }>("/api/v1/school/settings/branches", { signal }),
  });
}
