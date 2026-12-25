import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export interface HrCountRow {
  label: string;
  count: number;
}

export interface HrReportsPayload {
  reportType?: string;
  capacity?: {
    activeEmployees?: number;
    maxEmployees?: number | null;
    utilizationPct?: number | null;
  } | null;
  byDepartment: HrCountRow[];
  byCategory: HrCountRow[];
  byBranch: HrCountRow[];
  byEmploymentType: HrCountRow[];
  byStatus: HrCountRow[];
  expiringContracts: Array<{
    id: string;
    contract_number?: string;
    end_date?: string;
    employee_code?: string;
    display_name?: string;
  }>;
  pendingDocumentVerifications: number;
  pendingOnboardings: number;
}

export interface HrDepartmentItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  branch_id?: string | null;
  head_employee_id?: string | null;
  is_active?: boolean;
  employee_count?: number;
}

export interface HrDesignationItem {
  id: string;
  code: string;
  name: string;
  category_key?: string;
  hierarchy_level?: number;
  is_teaching_role?: boolean;
  is_active?: boolean;
  employee_count?: number;
}

export interface HrCategoryItem {
  id: string;
  key: string;
  name: string;
  is_teaching?: boolean;
  is_active?: boolean;
}

export interface HrMetadataPayload {
  categories: HrCategoryItem[];
  departments: HrDepartmentItem[];
  designations: HrDesignationItem[];
}

export interface HrEmployeeRow {
  id: string;
  employee_code?: string;
  display_name?: string;
  first_name?: string;
  last_name?: string;
  category_key?: string;
  employment_type?: string;
  joining_date?: string | null;
  status?: string;
  is_teacher?: boolean;
  official_email?: string | null;
  personal_phone?: string | null;
  branch_name?: string | null;
  department_name?: string | null;
  designation_name?: string | null;
}

export interface HrEmployeesListPayload {
  items: HrEmployeeRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface HrAttendanceDashboardPayload {
  targetDate: string;
  staffAttendance?: {
    totalRecords?: number;
    presentCount?: number;
    absentCount?: number;
    lateCount?: number;
    leaveCount?: number;
  };
  pendingCorrections?: number;
  pendingLeaves?: number;
}

export interface HrEmployeeAttendanceRow {
  employeeId: string;
  employeeCode: string;
  displayName: string;
  isTeacher?: boolean;
  departmentName?: string | null;
  status: string;
  firstCheckInAt?: string | null;
  lastCheckOutAt?: string | null;
  workedMinutes?: number;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  lateMinutes?: number;
  workingMinutes?: number;
}

export interface HrEmployeeAttendancePayload {
  attendanceDate: string;
  page?: number;
  pageSize?: number;
  totalEmployees: number;
  summary?: {
    presentCount: number;
    lateCount: number;
    absentCount: number;
    leaveCount: number;
    notMarkedCount: number;
    incompleteCheckoutCount: number;
  };
  incompleteCheckoutCount: number;
  rows: HrEmployeeAttendanceRow[];
}

export interface HrWorkShiftItem {
  id: string;
  name: string;
  code?: string;
  startTime?: string;
  start_time?: string;
  endTime?: string;
  end_time?: string;
  graceMinutes?: number;
  grace_minutes?: number;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface HrLeaveTypeItem {
  id: string;
  code: string;
  name: string;
  isPaid: boolean;
  allowHalfDay?: boolean;
  applicableAudience?: string;
  requiresDocument?: boolean;
}

export interface HrLeaveApplicationItem {
  id: string;
  status: string;
  applicantKind?: string;
  startDate: string;
  endDate: string;
  totalDaysHundredths?: number;
  unitDuration?: string;
  generalReason?: string | null;
  employee?: {
    id: string;
    employeeCode?: string;
    displayName?: string;
  } | null;
  leaveType?: {
    id: string;
    code?: string;
    name?: string;
  } | null;
  createdAt?: string;
}

export interface HrAttendanceCorrectionItem {
  id: string;
  status: string;
  attendanceDate?: string;
  requestedStatus?: string;
  currentStatus?: string;
  reason?: string | null;
  employee?: {
    id: string;
    employeeCode?: string;
    displayName?: string;
  } | null;
  createdAt?: string;
}

export interface HrAssetItem {
  id: string;
  assetCode?: string;
  asset_code?: string;
  name: string;
  category?: string | null;
  status: string;
  condition?: string | null;
  assignedToName?: string | null;
}

export const HR_QUERY_KEYS = [
  "hr-reports",
  "hr-metadata",
  "hr-employees",
  "hr-att-dashboard",
  "hr-att-employees",
  "hr-shifts",
  "hr-corrections",
  "hr-leave-apps",
  "hr-leave-types",
  "hr-assets",
  "hr-onboarding",
  "hr-recruitment-dashboard",
  "hr-workforce-report",
] as const;

export function invalidateHr(qc: QueryClient) {
  for (const key of HR_QUERY_KEYS) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
}

export function useHrScopeKey() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return { schoolId, branchId, epoch };
}

export function useHrReports(enabled = true) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-reports", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<HrReportsPayload>("/api/v1/school/hr/reports", { signal }),
  });
}

export function useHrMetadata(enabled = true) {
  const { schoolId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-metadata", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<HrMetadataPayload>("/api/v1/school/hr/metadata", { signal }),
  });
}

export function useHrEmployees(
  params: {
    search?: string;
    categoryKey?: string;
    status?: string;
    isTeacher?: boolean;
    page?: number;
    pageSize?: number;
  },
  enabled = true,
) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-employees", schoolId, branchId, epoch, params],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<HrEmployeesListPayload>(
        buildQueryPath("/api/v1/school/employees", {
          search: params.search?.trim() || undefined,
          categoryKey: params.categoryKey || undefined,
          status: params.status || undefined,
          isTeacher: params.isTeacher ? "true" : undefined,
          page: params.page ?? 0,
          pageSize: params.pageSize ?? 30,
        }),
        { signal },
      ),
  });
}

export function useCreateHrEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      branchId: string;
      firstName: string;
      middleName?: string | null;
      lastName: string;
      officialEmail?: string | null;
      personalPhone?: string | null;
      categoryKey: string;
      employmentType:
        | "PERMANENT"
        | "PROBATION"
        | "CONTRACTUAL"
        | "PART_TIME"
        | "TEMPORARY"
        | "VISITING"
        | "INTERN"
        | "OTHER";
      joiningDate: string;
      departmentId?: string | null;
      designationId?: string | null;
      initialStatus?: "DRAFT" | "ONBOARDING" | "ACTIVE";
    }) => mobileApi.post("/api/v1/school/employees", payload),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      code: string;
      name: string;
      description?: string | null;
      branchId?: string | null;
    }) => mobileApi.post("/api/v1/school/departments", payload),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useCreateDesignation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      code: string;
      name: string;
      categoryKey: string;
      hierarchyLevel: number;
      isTeachingRole: boolean;
    }) => mobileApi.post("/api/v1/school/designations", payload),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useHrAttendanceDashboard(dateIso: string, enabled = true) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-att-dashboard", schoolId, branchId, dateIso, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<HrAttendanceDashboardPayload>(
        buildQueryPath("/api/v1/school/attendance/dashboard", { date: dateIso }),
        { signal },
      ),
  });
}

export function useHrEmployeeAttendance(
  dateIso: string,
  page = 0,
  pageSize = 50,
  enabled = true,
) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-att-employees", schoolId, branchId, dateIso, page, pageSize, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<HrEmployeeAttendancePayload>(
        buildQueryPath("/api/v1/school/attendance/employees", {
          date: dateIso,
          page,
          pageSize,
        }),
        { signal },
      ),
  });
}

export function formatIsoTimeInTimeZone(
  value: string | null | undefined,
  timeZone?: string | null,
): string | null {
  if (!value) return null;
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  };
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat(
      "en-GB",
      timeZone ? { ...options, timeZone } : options,
    );
  } catch {
    formatter = new Intl.DateTimeFormat("en-GB", options);
  }
  const parts = new Map(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  const hour = parts.get("hour");
  const minute = parts.get("minute");
  return hour && minute ? hour + ":" + minute : null;
}

export function useHrShifts(enabled = true) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-shifts", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ shifts: HrWorkShiftItem[] }>("/api/v1/school/attendance/shifts", { signal }),
  });
}

export function useCreateHrShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      code?: string;
      branchId?: string | null;
      startTime: string;
      endTime: string;
      graceMinutes: number;
    }) => mobileApi.post("/api/v1/school/attendance/shifts", payload),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useHrLeaveApplications(status?: string, enabled = true) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-leave-apps", schoolId, branchId, status ?? "ALL", epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items: HrLeaveApplicationItem[] }>(
        buildQueryPath("/api/v1/school/leave/applications", {
          applicantKind: "EMPLOYEE",
          status: status && status !== "ALL" ? status : undefined,
        }),
        { signal },
      ),
  });
}

export function useDecideHrLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      action: "APPROVE" | "REJECT" | "REQUEST_CHANGES";
      comments?: string;
    }) =>
      mobileApi.post(`/api/v1/school/leave/applications/${encodeURIComponent(vars.id)}/decide`, {
        action: vars.action,
        comments: vars.comments?.trim() || undefined,
      }),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useHrLeaveTypes(enabled = true) {
  const { schoolId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-leave-types", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items: HrLeaveTypeItem[] }>("/api/v1/school/leave/types", { signal }),
  });
}

export function useHrAttendanceCorrections(status?: string, enabled = true) {
  const { schoolId, branchId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-corrections", schoolId, branchId, status ?? "PENDING", epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items: HrAttendanceCorrectionItem[] }>(
        buildQueryPath("/api/v1/school/attendance/corrections", {
          status: status && status !== "ALL" ? status : undefined,
        }),
        { signal },
      ),
  });
}

export function useDecideAttendanceCorrection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      action: "APPROVE" | "REJECT";
      comments?: string;
    }) =>
      mobileApi.post(
        `/api/v1/school/attendance/corrections/${encodeURIComponent(vars.id)}/decide`,
        {
          action: vars.action,
          comments: vars.comments?.trim() || undefined,
        },
      ),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useHrAssets(enabled = true) {
  const { schoolId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-assets", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ assets: HrAssetItem[] }>("/api/v1/school/assets?limit=60", { signal }),
  });
}

export function getIsoCalendarDateInTimeZone(date: Date, timeZone?: string | null): string {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  };
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat(
      "en-CA",
      timeZone ? { ...options, timeZone } : options,
    );
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", options);
  }

  const parts = new Map(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  const year = parts.get("year");
  const month = parts.get("month");
  const day = parts.get("day");
  if (!year || !month || !day) return date.toISOString().slice(0, 10);
  return `${year}-${month}-${day}`;
}

export function formatLeaveDays(hundredths?: number | null): string {
  if (typeof hundredths !== "number" || !Number.isFinite(hundredths)) return "—";
  const days = hundredths / 100;
  return Number.isInteger(days) ? `${days}d` : `${days.toFixed(1)}d`;
}

export interface HrOrgChartNode {
  id: string;
  employee_code?: string;
  display_name?: string;
  designation_name?: string | null;
  department_name?: string | null;
  manager_employee_id?: string | null;
  direct_reports_count?: number;
}

export function useHrOrgChart(enabled = true) {
  const { schoolId, epoch } = useHrScopeKey();
  return useQuery({
    queryKey: ["hr-org-chart", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ nodes?: HrOrgChartNode[]; items?: HrOrgChartNode[]; employees?: HrOrgChartNode[] }>(
        "/api/v1/school/hr/organization-chart",
        { signal },
      ),
  });
}

export function useAssignHrShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      employeeId: string;
      workShiftId: string;
      effectiveFrom: string;
    }) =>
      mobileApi.post("/api/v1/school/attendance/shifts", {
        mode: "ASSIGN",
        ...payload,
      }),
    onSuccess: () => invalidateHr(qc),
  });
}

export function useIssueEmployeeIdCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      employeeId: string;
      orientation: "PORTRAIT" | "LANDSCAPE";
      expiresAt?: string | null;
      includeQrCode: boolean;
    }) =>
      mobileApi.post(`/api/v1/school/employees/${encodeURIComponent(vars.employeeId)}/id-card`, {
        orientation: vars.orientation,
        expiresAt: vars.expiresAt ?? null,
        includeQrCode: vars.includeQrCode,
      }),
    onSuccess: () => {
      invalidateHr(qc);
      void qc.invalidateQueries({ queryKey: ["leadership-employee-detail"] });
    },
  });
}

export function useIssueEmployeeCertificate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      employeeId: string;
      certificateType:
        | "APPOINTMENT_LETTER"
        | "JOINING_LETTER"
        | "CONFIRMATION_LETTER"
        | "EXPERIENCE_CERTIFICATE"
        | "RELIEVING_LETTER"
        | "PROMOTION_LETTER"
        | "SALARY_REVISION_LETTER"
        | "EMPLOYMENT_VERIFICATION";
      signatoryName: string;
      signatoryTitle: string;
      remarks?: string | null;
      issueImmediately?: boolean;
    }) =>
      mobileApi.post(
        `/api/v1/school/employees/${encodeURIComponent(vars.employeeId)}/certificates`,
        {
          certificateType: vars.certificateType,
          signatoryName: vars.signatoryName,
          signatoryTitle: vars.signatoryTitle,
          remarks: vars.remarks ?? null,
          issueImmediately: vars.issueImmediately ?? true,
        },
      ),
    onSuccess: () => {
      invalidateHr(qc);
      void qc.invalidateQueries({ queryKey: ["leadership-employee-detail"] });
    },
  });
}

export function useTransferEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      employeeId: string;
      actionKind: "BRANCH_TRANSFER" | "DEPARTMENT_TRANSFER" | "PROMOTION";
      toBranchId?: string | null;
      toDepartmentId?: string | null;
      toDesignationId?: string | null;
      effectiveDate: string;
      reason: string;
    }) =>
      mobileApi.post(`/api/v1/school/employees/${encodeURIComponent(vars.employeeId)}/transfer`, {
        actionKind: vars.actionKind,
        toBranchId: vars.toBranchId ?? null,
        toDepartmentId: vars.toDepartmentId ?? null,
        toDesignationId: vars.toDesignationId ?? null,
        effectiveDate: vars.effectiveDate,
        reason: vars.reason,
      }),
    onSuccess: () => {
      invalidateHr(qc);
      void qc.invalidateQueries({ queryKey: ["leadership-employee-detail"] });
    },
  });
}

export function useInitiateEmployeeSeparation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      employeeId: string;
      separationType: "RESIGNATION" | "RETIREMENT" | "CONTRACT_ENDED" | "TERMINATION" | "OTHER";
      noticeDate: string;
      lastWorkingDate: string;
      reason: string;
    }) =>
      mobileApi.post(
        `/api/v1/school/employees/${encodeURIComponent(vars.employeeId)}/separation`,
        {
          separationType: vars.separationType,
          noticeDate: vars.noticeDate,
          lastWorkingDate: vars.lastWorkingDate,
          reason: vars.reason,
          finalizeAccessRevocationNow: false,
        },
      ),
    onSuccess: () => {
      invalidateHr(qc);
      void qc.invalidateQueries({ queryKey: ["leadership-employee-detail"] });
    },
  });
}

/**
 * Pure BigInt helper verifying exact net salary without floating-point drift.
 */
export function computeNetSalaryMinor(input: {
  basicMinor: bigint;
  allowancesMinor: bigint;
  bonusMinor: bigint;
  deductionsMinor: bigint;
}): { grossMinor: bigint; netMinor: bigint } {
  const grossMinor = input.basicMinor + input.allowancesMinor + input.bonusMinor;
  const netMinor = grossMinor - input.deductionsMinor;
  return { grossMinor, netMinor };
}

/**
 * Pure integer-minutes working duration calculator matching @arclivo/attendance rules.
 */
export function computeWorkedMinutes(input: {
  checkInMinutes: number;
  checkOutMinutes: number;
  unpaidBreakMinutes: number;
}): number {
  const raw =
    input.checkOutMinutes >= input.checkInMinutes
      ? input.checkOutMinutes - input.checkInMinutes
      : 24 * 60 - input.checkInMinutes + input.checkOutMinutes;
  return Math.max(0, raw - Math.max(0, input.unpaidBreakMinutes));
}
