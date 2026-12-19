import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import type {
  TeacherAnalyticsResponse,
  TeacherAnnouncementsResponse,
  TeacherAssignmentItem,
  TeacherAttendanceHistoryResponse,
  TeacherClassesResponse,
  TeacherClassTeacherResponse,
  TeacherDashboardPayload,
  TeacherMarksExamItem,
  TeacherMarksWorkspacePayload,
  TeacherMessagesInboxResponse,
  TeacherScheduleResponse,
  TeacherStudentProfileResponse,
  TeacherStudentsResponse,
  TeacherSubmissionItem,
  TeacherTasksResponse,
  TeacherThreadDetailResponse,
} from "./teacher-types";

export const teacherKeys = {
  dashboard: (schoolId?: string, epoch?: number) =>
    ["teacher-dashboard", schoolId ?? "", epoch ?? 0] as const,
  schedule: (date?: string, epoch?: number) =>
    ["teacher-schedule", date ?? "today", epoch ?? 0] as const,
  classes: (classId?: string, epoch?: number) =>
    ["teacher-classes", classId ?? "all", epoch ?? 0] as const,
  students: (q?: string, classId?: string, sectionId?: string, epoch?: number) =>
    ["teacher-students", q ?? "", classId ?? "", sectionId ?? "", epoch ?? 0] as const,
  studentProfile: (studentId?: string, epoch?: number) =>
    ["teacher-student-profile", studentId ?? "", epoch ?? 0] as const,
  attendanceHistory: (fromDate?: string, toDate?: string, epoch?: number) =>
    ["teacher-att-history", fromDate ?? "", toDate ?? "", epoch ?? 0] as const,
  tasks: (epoch?: number) => ["teacher-tasks", epoch ?? 0] as const,
  classTeacher: (epoch?: number) => ["teacher-class-teacher", epoch ?? 0] as const,
  announcements: (epoch?: number) => ["teacher-announcements", epoch ?? 0] as const,
  messages: (epoch?: number) => ["teacher-messages", epoch ?? 0] as const,
  thread: (id?: string, epoch?: number) => ["teacher-thread", id ?? "", epoch ?? 0] as const,
  analytics: (classId?: string, subjectId?: string, epoch?: number) =>
    ["teacher-analytics", classId ?? "", subjectId ?? "", epoch ?? 0] as const,
  assignments: (epoch?: number) => ["teacher-assignments", epoch ?? 0] as const,
  submissions: (assignmentId?: string, epoch?: number) =>
    ["teacher-submissions", assignmentId ?? "all", epoch ?? 0] as const,
  marksExams: (epoch?: number) => ["teacher-marks-exams", epoch ?? 0] as const,
  marksWorkspace: (examId?: string | null, componentId?: string | null, scopeKey?: string | null, epoch?: number) =>
    ["teacher-marks-workspace", examId ?? "", componentId ?? "", scopeKey ?? "", epoch ?? 0] as const,
};

export function useTeacherDashboard() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.dashboard(schoolId, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherDashboardPayload>(MOBILE_ENDPOINTS.dashboard("teacher"), { signal }),
  });
}

export function useTeacherSchedule(dateIso?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.schedule(dateIso, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherScheduleResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherSchedule, { date: dateIso }),
        { signal },
      ),
  });
}

export function useTeacherClasses(classId?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.classes(classId, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherClassesResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherClasses, { classId }),
        { signal },
      ),
  });
}

export function useTeacherStudents(filters?: { q?: string; classId?: string; sectionId?: string }) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.students(filters?.q, filters?.classId, filters?.sectionId, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherStudentsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherStudents, {
          q: filters?.q || undefined,
          classId: filters?.classId || undefined,
          sectionId: filters?.sectionId || undefined,
        }),
        { signal },
      ),
  });
}

export function useTeacherStudentProfile(studentId?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.studentProfile(studentId, epoch),
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherStudentProfileResponse>(
        MOBILE_ENDPOINTS.teacherStudentProfile(studentId!),
        { signal },
      ),
  });
}

export function useTeacherAttendanceHistory(filters?: { fromDate?: string; toDate?: string }) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.attendanceHistory(filters?.fromDate, filters?.toDate, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherAttendanceHistoryResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherAttendanceHistory, {
          fromDate: filters?.fromDate,
          toDate: filters?.toDate,
        }),
        { signal },
      ),
  });
}

export function useTeacherTasks() {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.tasks(epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherTasksResponse>(MOBILE_ENDPOINTS.teacherTasks, { signal }),
  });
}

export function useTeacherClassTeacherOverview() {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.classTeacher(epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherClassTeacherResponse>(MOBILE_ENDPOINTS.teacherClassTeacher, { signal }),
  });
}

export function useSaveClassTeacherRemark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      studentId: string;
      examinationId: string;
      remarkText: string;
      publishImmediately: boolean;
    }) => mobileApi.post(MOBILE_ENDPOINTS.teacherClassTeacher, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["teacher-class-teacher"] });
    },
  });
}

export function useTeacherAnnouncements() {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.announcements(epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherAnnouncementsResponse>(MOBILE_ENDPOINTS.teacherAnnouncements, {
        signal,
      }),
  });
}

export function usePublishTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      academicClassId: string;
      sectionId?: string | null;
      title: string;
      content: string;
      priority: "NORMAL" | "IMPORTANT" | "EMERGENCY";
      publishNow: boolean;
    }) => mobileApi.post(MOBILE_ENDPOINTS.teacherAnnouncements, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["teacher-announcements"] });
      void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
    },
  });
}

export function useTeacherMessagesInbox() {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.messages(epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherMessagesInboxResponse>(MOBILE_ENDPOINTS.teacherMessages, { signal }),
  });
}

export function useTeacherThreadDetail(conversationId?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.thread(conversationId, epoch),
    enabled: Boolean(conversationId),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherThreadDetailResponse>(
        MOBILE_ENDPOINTS.teacherMessageThread(conversationId!),
        { signal },
      ),
  });
}

export function useSendTeacherReply(conversationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      mobileApi.post(MOBILE_ENDPOINTS.teacherMessageThread(conversationId!), { body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["teacher-messages"] });
      if (conversationId) {
        void qc.invalidateQueries({ queryKey: ["teacher-thread", conversationId] });
      }
    },
  });
}

export function useTeacherAnalytics(classId?: string, subjectId?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.analytics(classId, subjectId, epoch),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherAnalyticsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherAnalytics, { classId, subjectId }),
        { signal },
      ),
  });
}

export function useTeacherAssignments() {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.assignments(epoch),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ assignments?: TeacherAssignmentItem[] }>("/api/v1/school/lms/assignments", {
          signal,
        })
        .then((r) => r.assignments ?? []),
  });
}

export function useTeacherSubmissions(assignmentId?: string) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.submissions(assignmentId, epoch),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ submissions?: TeacherSubmissionItem[] }>(
          buildQueryPath("/api/v1/school/lms/submissions", { assignmentId }),
          { signal },
        )
        .then((r) => r.submissions ?? []),
  });
}

export function useTeacherMarksExams() {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.marksExams(epoch),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ examinations?: TeacherMarksExamItem[] }>(MOBILE_ENDPOINTS.teacherMarksExaminations, {
          signal,
        })
        .then((r) => r.examinations ?? []),
  });
}

export function useTeacherMarksWorkspace(
  examId?: string | null,
  componentId?: string | null,
  scopeKey?: string | null,
) {
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: teacherKeys.marksWorkspace(examId, componentId, scopeKey, epoch),
    enabled: Boolean(examId),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherMarksWorkspacePayload>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherMarksWorkspace(examId!), {
          componentId: componentId ?? undefined,
          scopeKey: scopeKey ?? undefined,
        }),
        { signal },
      ),
  });
}
