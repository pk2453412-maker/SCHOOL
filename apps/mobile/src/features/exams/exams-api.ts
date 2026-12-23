import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { buildExamCsvExport } from "@arclivo/examinations/controller";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export interface ExamCapabilities {
  canView: boolean;
  canConfigure: boolean;
  canCreate: boolean;
  canSchedule: boolean;
  canManageSeating: boolean;
  canManageInvigilators: boolean;
  canMarkAttendance: boolean;
  canEnterMarks: boolean;
  canApproveResults: boolean;
  canPublishResults: boolean;
  canManageReportCards: boolean;
  canExport: boolean;
}

export function createExamCapabilities(permissions: string[] | undefined): ExamCapabilities {
  const perms = new Set(permissions ?? []);
  return {
    canView: perms.has("examinations.view") || perms.has("school.exams.view"),
    canConfigure: perms.has("school.exams.configure") || perms.has("examinations.manage"),
    canCreate: perms.has("examinations.create") || perms.has("school.exams.create"),
    canSchedule: perms.has("examinations.schedule") || perms.has("school.exams.schedule"),
    canManageSeating: perms.has("school.exams.manage_seating") || perms.has("examinations.manage"),
    canManageInvigilators: perms.has("school.exams.manage_invigilators") || perms.has("examinations.manage"),
    canMarkAttendance: perms.has("school.exams.mark_attendance") || perms.has("examinations.manage"),
    canEnterMarks: perms.has("marks.enter") || perms.has("school.exams.marks.enter"),
    canApproveResults: perms.has("examinations.approve_results") || perms.has("results.approve"),
    canPublishResults: perms.has("examinations.publish_results") || perms.has("results.publish"),
    canManageReportCards: perms.has("report_cards.generate") || perms.has("examinations.approve_results"),
    canExport: perms.has("examinations.view") || perms.has("reports.export"),
  };
}

export interface ExamControllerRecordItem {
  id: string;
  examinationId: string | null;
  academicClassId: string | null;
  subjectId: string | null;
  roomId: string | null;
  kind: string;
  title: string;
  status: string;
  priority: string;
  confidential: boolean;
  assignedUserId: string | null;
  dueAt: string | null;
  payload: Record<string, unknown>;
  version: number;
  actorUserId: string;
  createdAt: string;
  updatedAt: string;
  events?: Array<{ id: string; action: string; actorUserId: string; payload: Record<string, unknown>; createdAt: string }>;
}

export interface ExamControllerWorkspaceData {
  examinations: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
    startDate: string;
    endDate: string;
    branch?: { id: string; name: string } | null;
    academicSession?: { id: string; name: string } | null;
    examinationType?: { code: string; name: string } | null;
    _count?: {
      candidates: number;
      schedules: number;
      marksSubmissions: number;
      admitCards: number;
      seats: number;
      recheckingApplications: number;
    };
  }>;
  activeExamId: string | null;
  overview: {
    totalExaminations: number;
    upcomingExaminations: number;
    ongoingExaminations: number;
    completedExaminations: number;
    registeredStudents: number;
    eligibleStudents: number;
    examinationRooms: number;
    assignedInvigilators: number;
    pendingMarksSubmissions: number;
    unverifiedMarksSubmissions: number;
    pendingCorrections: number;
    openRechecking: number;
    paperCounts: { submitted: number; approved: number; returned: number };
  };
  seatingCapacity: { totalAvailableSeats: number; shortage: number; sufficient: boolean };
  publicationReadiness: { ready: boolean; blockingReasons: string[] };
  todaySchedules: Array<{
    id: string;
    examDate: string;
    startMinute: number;
    endMinute: number;
    examination: { id: string; name: string };
    academicClass: { name: string };
    subject: { name: string; code: string };
    examinationRoom?: { classroom?: { name: string } | null } | null;
  }>;
  alerts: Array<{
    id: string;
    category: string;
    severity: "INFO" | "WARNING" | "URGENT";
    title: string;
    detail: string;
    targetRoute: string;
  }>;
  records: ExamControllerRecordItem[];
  employeeSelfSummary?: { id: string; employeeCode: string; displayName: string; status: string } | null;
}

export function useExamCapabilities() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  return useMemo(() => createExamCapabilities(bootstrap?.capabilities.permissions), [bootstrap?.capabilities.permissions]);
}

export function useExamControllerWorkspace(examinationId?: string) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school?.id ?? "";
  return useQuery({
    queryKey: ["exam", "controller", schoolId, examinationId ?? "auto"],
    enabled: Boolean(schoolId),
    queryFn: () =>
      mobileApi.get<ExamControllerWorkspaceData>(
        buildQueryPath(MOBILE_ENDPOINTS.examController, { examinationId }),
      ),
  });
}

export function useExamCreationOptions() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  return useQuery({
    queryKey: ["exam", "creation-options", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<Record<string, unknown>>(MOBILE_ENDPOINTS.examCreationOptions),
  });
}

export function useExamLogistics(examinationId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  return useQuery({
    queryKey: ["exam", "halls", schoolId, examinationId ?? "auto"],
    enabled: Boolean(schoolId),
    queryFn: () =>
      mobileApi.get<{
        schedules: unknown[];
        rooms: unknown[];
        classrooms: unknown[];
        invigilators: unknown[];
        employees: unknown[];
        admitCards: unknown[];
        seats: unknown[];
      }>(buildQueryPath(MOBILE_ENDPOINTS.examHalls, { examinationId })),
  });
}

export function useExamDetail(examinationId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  return useQuery({
    queryKey: ["exam", "detail", schoolId, examinationId ?? ""],
    enabled: Boolean(schoolId && examinationId),
    queryFn: () => mobileApi.get<Record<string, unknown>>(MOBILE_ENDPOINTS.examinationDetail(examinationId!)),
  });
}

export function useExamMarks(examinationId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  return useQuery({
    queryKey: ["exam", "marks", schoolId, examinationId ?? ""],
    enabled: Boolean(schoolId && examinationId),
    queryFn: () => mobileApi.get<Record<string, unknown>>(MOBILE_ENDPOINTS.examMarks(examinationId!)),
  });
}

export function useExamAnalytics(examinationId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  return useQuery({
    queryKey: ["exam", "analytics", schoolId, examinationId ?? "auto"],
    enabled: Boolean(schoolId),
    queryFn: () =>
      mobileApi.get<Record<string, unknown>>(buildQueryPath(MOBILE_ENDPOINTS.examAnalytics, { examinationId })),
  });
}

export function useExamCorrectionsAndRechecking() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  const corrections = useQuery({
    queryKey: ["exam", "corrections", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<{ corrections: unknown[] }>(MOBILE_ENDPOINTS.examCorrections),
  });
  const rechecking = useQuery({
    queryKey: ["exam", "rechecking", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<{ applications: unknown[] }>(MOBILE_ENDPOINTS.examRechecking),
  });
  return { corrections, rechecking };
}

export function useExamReportCardsAndGrading(examinationId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  const scales = useQuery({
    queryKey: ["exam", "grading-scales", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<{ scales: unknown[] }>(MOBILE_ENDPOINTS.examGradingScales),
  });
  const cards = useQuery({
    queryKey: ["exam", "report-cards", schoolId, examinationId ?? "auto"],
    enabled: Boolean(schoolId),
    queryFn: () =>
      mobileApi.get<{ reportCards: unknown[]; templates?: unknown[] }>(
        buildQueryPath(MOBILE_ENDPOINTS.examReportCards, { examinationId }),
      ),
  });
  const templates = useQuery({
    queryKey: ["exam", "report-card-templates", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<{ templates: unknown[] }>(MOBILE_ENDPOINTS.examReportCardTemplates),
  });
  return { scales, cards, templates };
}

export function useExamSupplementaryAndPromotions() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  const supplementary = useQuery({
    queryKey: ["exam", "supplementary", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<Record<string, unknown>>(MOBILE_ENDPOINTS.examSupplementary),
  });
  const promotions = useQuery({
    queryKey: ["exam", "promotions", schoolId],
    enabled: Boolean(schoolId),
    queryFn: () => mobileApi.get<Record<string, unknown>>(MOBILE_ENDPOINTS.examPromotions),
  });
  return { supplementary, promotions };
}

export function useExamControllerMutation(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      mobileApi.post<Record<string, unknown>>(MOBILE_ENDPOINTS.examController, {
        ...payload,
        idempotencyKey: payload.idempotencyKey ?? createIdempotencyKey("exam"),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["exam"] });
      onDone?.();
    },
  });
}

export function exportControllerOverviewCsv(data: ExamControllerWorkspaceData): string {
  return buildExamCsvExport({
    headers: ["Examination", "Code", "Status", "Start Date", "End Date", "Candidates", "Admit Cards"],
    rows: data.examinations.map((e) => [
      e.name,
      e.code,
      e.status,
      e.startDate.slice(0, 10),
      e.endDate.slice(0, 10),
      e._count?.candidates ?? 0,
      e._count?.admitCards ?? 0,
    ]),
  });
}
