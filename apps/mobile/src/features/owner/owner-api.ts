import { useQuery, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { mobileApi } from "@/api/session-client";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import { useAuthStore } from "@/stores/auth.store";
import type { SchoolStorageSummary } from "@arclivo/portal-core";

export type OwnerReportingPeriod = "TODAY" | "THIS_MONTH" | "THIS_SESSION";

export const useOwnerUiStore = create<{
  hideFinancials: boolean;
  reportingPeriod: OwnerReportingPeriod;
  toggleHideFinancials: () => void;
  setReportingPeriod: (p: OwnerReportingPeriod) => void;
}>((set) => ({
  hideFinancials: false,
  reportingPeriod: "THIS_MONTH",
  toggleHideFinancials: () => set((s) => ({ hideFinancials: !s.hideFinancials })),
  setReportingPeriod: (reportingPeriod) => set({ reportingPeriod }),
}));

export function formatOwnerMoney(
  minor: string | number | bigint | null | undefined,
  currency = "INR",
  language: "en" | "hi" = "en",
  hidden = false,
): string {
  if (hidden) return currency === "INR" ? "₹•••••" : `${currency} •••••`;
  return formatMinorMoney(minor, currency, language);
}

/**
 * Safely computes percentage change against a previous period.
 * Returns null if previous is zero or non-finite to avoid NaN/Infinity.
 */
export function computeSafePctChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export interface OwnerAdminDashboardPayload {
  dashboard: {
    widgets?: Array<{
      widgetKey: string;
      metric?: { status: string; value?: number; displayValue?: string };
    }>;
  } | null;
  attendanceSummary?: {
    studentAttendance?: {
      presentCount?: number;
      totalRecords?: number;
      percentage?: { value?: number | null };
    };
    staffAttendance?: {
      presentCount?: number;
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

export function readOwnerWidgetMetric(
  widgets: NonNullable<OwnerAdminDashboardPayload["dashboard"]>["widgets"] | undefined,
  key: string,
): number | string | null {
  const m = widgets?.find((w) => w.widgetKey === key)?.metric;
  if (!m || m.status !== "AVAILABLE") return null;
  return m.displayValue ?? m.value ?? null;
}

export interface OwnerBranchItem {
  id: string;
  name: string;
  code?: string | null;
  city?: string | null;
  address?: string | null;
  isActive?: boolean;
  is_active?: boolean;
  status?: string | null;
  principalName?: string | null;
  studentCount?: number;
  employeeCount?: number;
}

export interface OwnerActivityItem {
  id: string;
  action: string;
  summary?: string | null;
  entityType?: string | null;
  description?: string | null;
  actorName?: string | null;
  branchName?: string | null;
  createdAt: string;
}

export interface OwnerInsightItem {
  id: string;
  title: string;
  explanation?: string | null;
  summary?: string | null;
  suggestedAction?: string | null;
  measuredValueText?: string | null;
  severity?: string | null;
  status?: string | null;
  category?: string | null;
  detectedAt?: string | null;
  createdAt?: string | null;
}

export interface OwnerBillingOverview {
  storage?: SchoolStorageSummary;
  subscription: {
    id?: string;
    status?: string | null;
    billingCycle?: string | null;
    currency?: string | null;
    agreedPriceMinor?: string | null;
    snapshot?: Record<string, unknown> | null;
    currentPeriodEnd?: string | null;
    renewalAt?: string | null;
    trialEndsAt?: string | null;
  } | null;
  invoices?: Array<{
    id: string;
    invoiceNumber?: string | null;
    status?: string | null;
    totalMinor?: string | null;
    currency?: string | null;
    dueDate?: string | null;
  }>;
  usageCounters?: Array<Record<string, unknown>>;
  profile?: Record<string, unknown> | null;
}

export const OWNER_QUERY_KEYS = [
  "owner-admin-dash",
  "owner-finance-dash",
  "owner-finance-reports",
  "owner-outstanding",
  "owner-branches",
  "owner-hr-reports",
  "owner-att-dash",
  "owner-activity",
  "owner-insights",
  "owner-billing",
] as const;

export function invalidateOwner(qc: QueryClient) {
  for (const key of OWNER_QUERY_KEYS) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
}

export function useOwnerScopeKey() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "NONE");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return { schoolId, branchId, sessionId, epoch };
}

export function useOwnerAdminDashboard(enabled = true) {
  const { schoolId, branchId, sessionId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-admin-dash", schoolId, branchId, sessionId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<OwnerAdminDashboardPayload>("/api/v1/mobile/dashboards/admin", { signal }),
  });
}

export function useOwnerFinanceDashboard(enabled = true) {
  const { schoolId, branchId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-finance-dash", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        currency: string;
        feesCollectedTodayMinor: string;
        feesCollectedThisMonthMinor: string;
        totalOutstandingMinor: string;
        totalOverdueMinor: string;
        collectionPercentage: number;
        schoolIncomeMinor?: string;
        schoolExpensesMinor?: string;
        netSurplusOrDeficitMinor?: string;
        cashBalanceMinor?: string;
        bankBalanceMinor?: string;
        accountsPayableMinor?: string;
        latestPayrollTotalMinor?: string;
        pendingSalaryPaymentsMinor?: string;
        expensesAwaitingApprovalCount?: number;
        pendingPaymentVerificationCount?: number;
        pendingRefundCount?: number;
      }>("/api/v1/school/finance/dashboard", { signal }),
  });
}

export function useOwnerFinanceReports(enabled = true) {
  const { schoolId, branchId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-finance-reports", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>("/api/v1/school/finance/reports", { signal }),
  });
}

export function useOwnerOutstanding(enabled = true) {
  const { schoolId, branchId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-outstanding", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        currency: string;
        totalOutstandingMinor: string;
        items: Array<{
          invoiceId: string;
          invoiceNumber: string;
          studentId: string;
          studentName: string;
          admissionNumber: string;
          outstandingMinor: string;
          daysOverdue: number;
          status: string;
        }>;
      }>("/api/v1/school/fees/outstanding", { signal }),
  });
}

export function useOwnerBranches(enabled = true) {
  const { schoolId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-branches", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ branches: OwnerBranchItem[] }>("/api/v1/school/settings/branches", {
        signal,
      }),
  });
}

export function useOwnerHrReports(enabled = true) {
  const { schoolId, branchId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-hr-reports", schoolId, branchId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        byDepartment: Array<{ label: string; count: number }>;
        byBranch: Array<{ label: string; count: number }>;
        byStatus: Array<{ label: string; count: number }>;
        byEmploymentType: Array<{ label: string; count: number }>;
        expiringContracts: Array<{ id: string; display_name?: string; end_date?: string }>;
        pendingDocumentVerifications: number;
        pendingOnboardings: number;
      }>("/api/v1/school/hr/reports", { signal }),
  });
}

export function useOwnerAttendanceDashboard(dateIso: string, enabled = true) {
  const { schoolId, branchId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-att-dash", schoolId, branchId, dateIso, epoch],
    enabled: enabled && Boolean(schoolId),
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
          leaveCount?: number;
        };
        pendingCorrections?: number;
        pendingLeaves?: number;
      }>(`/api/v1/school/attendance/dashboard?date=${encodeURIComponent(dateIso)}`, { signal }),
  });
}

export function useOwnerActivity(enabled = true) {
  const { schoolId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-activity", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: OwnerActivityItem[]; events?: OwnerActivityItem[] }>(
        "/api/v1/school/activity?page=0&pageSize=25",
        { signal },
      ),
  });
}

export function useOwnerInsights(enabled = true) {
  const { schoolId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-insights", schoolId, epoch],
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ insights?: OwnerInsightItem[]; items?: OwnerInsightItem[] }>(
        "/api/v1/school/analytics/insights",
        { signal },
      ),
  });
}

export function useOwnerBillingOverview(enabled = true) {
  const { schoolId, epoch } = useOwnerScopeKey();
  return useQuery({
    queryKey: ["owner-billing", schoolId, epoch],
    refetchInterval: 60_000,
    enabled: enabled && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<OwnerBillingOverview>("/api/v1/school/billing/overview", { signal }),
  });
}
