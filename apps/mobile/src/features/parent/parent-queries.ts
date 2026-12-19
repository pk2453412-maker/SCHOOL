import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { writeSafeOfflineCache } from "@/offline/safe-cache";
import { clearParentChildQueryCache } from "@/features/workspace/parent-child-query-cache";
import { useAuthStore } from "@/stores/auth.store";
import type {
  ParentAcademicsResponse,
  ParentAttendanceDetailResponse,
  ParentCalendarResponse,
  ParentChildProfileResponse,
  ParentDashboardPayload,
  ParentDocumentsResponse,
  ParentExaminationsResponse,
  ParentFeeLedgerPayload,
  ParentFeeStructureResponse,
  ParentHomeworkDetail,
  ParentHomeworkListItem,
  ParentLeaveOverviewResponse,
  ParentLibraryResponse,
  ParentMeetingsResponse,
  ParentMessagesOverviewResponse,
  ParentMessageThreadResponse,
  ParentTimetableResponse,
  ParentTransportHostelResponse,
} from "./parent-types";

export const parentKeys = {
  dashboard: (schoolId?: string, userId?: string, studentId?: string | null, epoch?: number) =>
    ["parent-dashboard", schoolId ?? "", userId ?? "", studentId ?? "none", epoch ?? 0] as const,
  profile: (studentId?: string | null, academicSessionId?: string | null, epoch?: number) =>
    ["parent-profile", studentId ?? "none", academicSessionId ?? "current", epoch ?? 0] as const,
  timetable: (studentId?: string | null, date?: string, epoch?: number) =>
    ["parent-timetable", studentId ?? "none", date ?? "today", epoch ?? 0] as const,
  attendance: (
    studentId?: string | null,
    month?: string,
    academicSessionId?: string | null,
    epoch?: number,
  ) =>
    [
      "parent-attendance-detail",
      studentId ?? "none",
      month ?? "current",
      academicSessionId ?? "current",
      epoch ?? 0,
    ] as const,
  leave: (studentId?: string | null, epoch?: number) =>
    ["parent-leave", studentId ?? "none", epoch ?? 0] as const,
  academics: (studentId?: string | null, academicSessionId?: string | null, epoch?: number) =>
    ["parent-academics-overview", studentId ?? "none", academicSessionId ?? "current", epoch ?? 0] as const,
  homeworkList: (studentId?: string | null, epoch?: number) =>
    ["parent-homework-list", studentId ?? "none", epoch ?? 0] as const,
  homeworkDetail: (studentId?: string | null, assignmentId?: string, epoch?: number) =>
    ["parent-homework-detail", studentId ?? "none", assignmentId ?? "", epoch ?? 0] as const,
  examinations: (studentId?: string | null, academicSessionId?: string | null, epoch?: number) =>
    ["parent-examinations", studentId ?? "none", academicSessionId ?? "current", epoch ?? 0] as const,
  feeLedger: (studentId?: string | null, epoch?: number) =>
    ["parent-fee-ledger", studentId ?? "none", epoch ?? 0] as const,
  feeStructure: (studentId?: string | null, academicSessionId?: string | null, epoch?: number) =>
    ["parent-fee-structure", studentId ?? "none", academicSessionId ?? "current", epoch ?? 0] as const,
  messages: (studentId?: string | null, epoch?: number) =>
    ["parent-messages", studentId ?? "none", epoch ?? 0] as const,
  thread: (studentId?: string | null, conversationId?: string, epoch?: number) =>
    ["parent-thread", studentId ?? "none", conversationId ?? "", epoch ?? 0] as const,
  meetings: (studentId?: string | null, epoch?: number) =>
    ["parent-meetings", studentId ?? "none", epoch ?? 0] as const,
  library: (studentId?: string | null, epoch?: number) =>
    ["parent-library", studentId ?? "none", epoch ?? 0] as const,
  transportHostel: (studentId?: string | null, epoch?: number) =>
    ["parent-transport-hostel", studentId ?? "none", epoch ?? 0] as const,
  documents: (studentId?: string | null, epoch?: number) =>
    ["parent-documents", studentId ?? "none", epoch ?? 0] as const,
  calendar: (studentId?: string | null, month?: string, epoch?: number) =>
    ["parent-calendar", studentId ?? "none", month ?? "current", epoch ?? 0] as const,
};

export function useSwitchParentChild() {
  const qc = useQueryClient();
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);

  return async (nextStudentId: string) => {
    if (!nextStudentId || nextStudentId === selectedChildId) return;
    const prevId = selectedChildId;
    setSelectedChildId(nextStudentId);
    if (prevId) {
      await clearParentChildQueryCache(qc, prevId);
    }
    await qc.cancelQueries({
      predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("parent-"),
    });
  };
}

export function useParentDashboard(studentId?: string | null) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const userId = useAuthStore((s) => s.bootstrap?.user.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  return useQuery({
    queryKey: parentKeys.dashboard(schoolId, userId, studentId, epoch),
    queryFn: async ({ signal }) => {
      const data = await mobileApi.get<ParentDashboardPayload>(
        buildQueryPath(MOBILE_ENDPOINTS.dashboard("parent"), {
          studentId: studentId ?? undefined,
        }),
        { signal },
      );
      if (schoolId && userId && data.notices.length > 0) {
        void writeSafeOfflineCache({
          category: "school_notices_summary",
          schoolId,
          userId,
          data: data.notices.slice(0, 5).map((n) => ({
            id: n.id,
            title: n.title,
            publishedAt: n.createdAt,
          })),
        }).catch(() => undefined);
      }
      return data;
    },
  });
}

export function useParentChildProfile(studentId?: string | null, academicSessionId?: string | null) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.profile(studentId, academicSessionId, epoch),
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentChildProfileResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentProfile, {
          studentId: studentId!,
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useParentTimetable(studentId?: string | null, dateIso?: string, enabled = true) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const userId = useAuthStore((s) => s.bootstrap?.user.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  return useQuery({
    queryKey: parentKeys.timetable(studentId, dateIso, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: async ({ signal }) => {
      const data = await mobileApi.get<ParentTimetableResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentTimetable, {
          studentId: studentId!,
          date: dateIso,
        }),
        { signal },
      );
      if (schoolId && userId) {
        void writeSafeOfflineCache({
          category: "timetable_non_sensitive",
          schoolId,
          userId,
          data: { studentId, date: data.dateIso, slots: data.slots },
        }).catch(() => undefined);
      }
      return data;
    },
  });
}

export function useParentAttendanceDetail(
  studentId?: string | null,
  month?: string,
  academicSessionId?: string | null,
  enabled = true,
) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.attendance(studentId, month, academicSessionId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentAttendanceDetailResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentAttendanceDetail, {
          studentId: studentId!,
          month,
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useParentLeaveOverview(studentId?: string | null) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.leave(studentId, epoch),
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentLeaveOverviewResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentLeave, { studentId: studentId! }),
        { signal },
      ),
  });
}

export function useSubmitParentLeave(studentId?: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      leaveTypeId: string;
      startDate: string;
      endDate: string;
      unitDuration: "FULL_DAY" | "FIRST_HALF" | "SECOND_HALF";
      reason: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.parentLeave, {
        studentId: studentId!,
        ...payload,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-leave"] });
      void qc.invalidateQueries({ queryKey: ["parent-attendance-detail"] });
      void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
    },
  });
}

export function useWithdrawParentLeave(studentId?: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { applicationId: string; action: "WITHDRAW" | "CANCEL" }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.parentLeave, {
        studentId: studentId!,
        ...payload,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-leave"] });
      void qc.invalidateQueries({ queryKey: ["parent-attendance-detail"] });
    },
  });
}

export function useParentAcademicsOverview(
  studentId?: string | null,
  academicSessionId?: string | null,
  enabled = true,
) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.academics(studentId, academicSessionId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentAcademicsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentAcademics, {
          studentId: studentId!,
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useParentHomeworkList(studentId?: string | null, enabled = true) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.homeworkList(studentId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ assignments?: ParentHomeworkListItem[] }>(
          buildQueryPath(MOBILE_ENDPOINTS.parentHomework, { studentId: studentId! }),
          { signal },
        )
        .then((r) => r.assignments ?? []),
  });
}

export function useParentHomeworkDetail(
  studentId?: string | null,
  assignmentId?: string,
  enabled = true,
) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.homeworkDetail(studentId, assignmentId, epoch),
    enabled: Boolean(studentId && assignmentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentHomeworkDetail>(
        buildQueryPath(MOBILE_ENDPOINTS.parentHomeworkDetail(assignmentId!), {
          studentId: studentId!,
        }),
        { signal },
      ),
  });
}

export function useParentExaminationsOverview(
  studentId?: string | null,
  academicSessionId?: string | null,
  enabled = true,
) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.examinations(studentId, academicSessionId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentExaminationsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentExaminations, {
          studentId: studentId!,
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useParentFeeLedger(studentId?: string | null, enabled = true) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.feeLedger(studentId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentFeeLedgerPayload>(MOBILE_ENDPOINTS.parentFeeLedger(studentId!), {
        signal,
      }),
  });
}

export function useParentFeeStructure(
  studentId?: string | null,
  academicSessionId?: string | null,
  enabled = true,
) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.feeStructure(studentId, academicSessionId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentFeeStructureResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentFeeStructure, {
          studentId: studentId!,
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useParentMessagesOverview(studentId?: string | null, enabled = true) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.messages(studentId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentMessagesOverviewResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentMessages, { studentId: studentId! }),
        { signal },
      ),
  });
}

export function useParentThreadDetail(studentId?: string | null, conversationId?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.thread(studentId, conversationId, epoch),
    enabled: Boolean(studentId && conversationId),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentMessageThreadResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentMessageThread(conversationId!), {
          studentId: studentId!,
        }),
        { signal },
      ),
  });
}

export function useSendParentTeacherMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      studentId: string;
      conversationId?: string;
      teacherEmployeeId?: string;
      subject?: string;
      message: string;
      attachmentUrls?: string[];
    }) => mobileApi.post<{ conversationId: string; messageId: string }>(MOBILE_ENDPOINTS.parentMessages, payload),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["parent-messages"] });
      if (vars.conversationId) {
        void qc.invalidateQueries({ queryKey: ["parent-thread", vars.studentId, vars.conversationId] });
      }
    },
  });
}

export function useParentMeetingsOverview(studentId?: string | null) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.meetings(studentId, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentMeetingsResponse>(MOBILE_ENDPOINTS.parentMeetings, { signal }),
  });
}

export function useBookParentMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { studentId: string; slotId: string }) =>
      mobileApi.post(MOBILE_ENDPOINTS.parentMeetings, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-meetings"] });
      void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
    },
  });
}

export function useRescheduleParentMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, slotId }: { bookingId: string; slotId: string }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.parentMeetingById(bookingId), {
        action: "RESCHEDULE",
        slotId,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-meetings"] });
    },
  });
}

export function useCancelParentMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason?: string }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.parentMeetingById(bookingId), {
        status: "CANCELLED_BY_PARENT",
        reason,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-meetings"] });
      void qc.invalidateQueries({ queryKey: ["parent-dashboard"] });
    },
  });
}

export function useParentLibraryOverview(studentId?: string | null) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.library(studentId, epoch),
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentLibraryResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentLibrary, { studentId: studentId! }),
        { signal },
      ),
  });
}

export function useRenewParentLibraryLoan(studentId?: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (loanId: string) =>
      mobileApi.post(MOBILE_ENDPOINTS.parentLibraryRenew(loanId), {
        studentId: studentId!,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-library"] });
    },
  });
}

export function useParentTransportHostel(studentId?: string | null) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.transportHostel(studentId, epoch),
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentTransportHostelResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentTransportHostel, { studentId: studentId! }),
        { signal },
      ),
  });
}

export function useSubmitParentHostelLeave(studentId?: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      destination: string;
      reason: string;
      departureAt: string;
      returnBy: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.parentHostelLeave, {
        studentId: studentId!,
        ...payload,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parent-transport-hostel"] });
    },
  });
}

export function useParentDocuments(studentId?: string | null, enabled = true) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.documents(studentId, epoch),
    enabled: Boolean(studentId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentDocumentsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentDocuments, { studentId: studentId! }),
        { signal },
      ),
  });
}

export function useParentCalendar(studentId?: string | null, month?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: parentKeys.calendar(studentId, month, epoch),
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<ParentCalendarResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.parentCalendar, {
          studentId: studentId!,
          month,
        }),
        { signal },
      ),
  });
}
