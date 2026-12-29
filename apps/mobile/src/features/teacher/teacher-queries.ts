import { loadTeacherRoster } from "@arclivo/portal-core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import type {
  StudentDailyRegisterResponse,
  StudentPeriodRegisterResponse,
  TeacherAnalyticsResponse,
  TeacherAnnouncementsResponse,
  TeacherAssignmentItem,
  TeacherAttendanceHistoryResponse,
  TeacherCalendarResponse,
  TeacherClassesResponse,
  TeacherClassTeacherResponse,
  TeacherDashboardPayload,
  TeacherLearningMaterialItem,
  TeacherLessonPlanAssignmentItem,
  TeacherLessonPlanItem,
  TeacherLmsClassroomItem,
  TeacherLmsRubricItem,
  TeacherMarksExamItem,
  TeacherMarksWorkspacePayload,
  TeacherMessagesInboxResponse,
  TeacherQuestionBankItem,
  TeacherQuestionItem,
  TeacherQuizItem,
  TeacherQuizResultsSummary,
  TeacherScheduleResponse,
  TeacherStudentProfileResponse,
  TeacherStudentsResponse,
  TeacherSubmissionItem,
  TeacherSyllabusItem,
  TeacherTasksResponse,
  TeacherThreadDetailResponse,
} from "./teacher-types";

export function useTeacherQueryScope() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "");
  const sessionId = useAuthStore((s) => s.bootstrap?.academicSession.currentSession?.id ?? "");
  const userId = useAuthStore((s) => s.bootstrap?.user.id ?? "");
  const employeeId = useAuthStore((s) => s.bootstrap?.workspaces.identities.employee?.id ?? "");
  const activeRole = useAuthStore((s) => s.activeRole ?? "");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return { schoolId, branchId, sessionId, userId, employeeId, activeRole, epoch };
}

function scopeTuple(scope: ReturnType<typeof useTeacherQueryScope>) {
  return [
    scope.schoolId,
    scope.branchId,
    scope.sessionId,
    scope.userId,
    scope.employeeId,
    scope.activeRole,
    scope.epoch,
  ] as const;
}

export const teacherKeys = {
  dashboard: (scope: ReturnType<typeof useTeacherQueryScope>) =>
    ["teacher-dashboard", ...scopeTuple(scope)] as const,
  schedule: (date?: string, epoch?: number) =>
    ["teacher-schedule", date ?? "today", epoch ?? 0] as const,
  calendar: (month?: string, epoch?: number) =>
    ["teacher-calendar", month ?? "current", epoch ?? 0] as const,
  classes: (
    params?:
      | string
      | {
          classId?: string;
          sectionId?: string | null;
          branchId?: string | null;
          subjectId?: string | null;
          q?: string;
          sort?: "roll" | "name";
          page?: number;
          pageSize?: number;
          includeStudents?: boolean;
        },
    epoch?: number,
  ) => {
    const norm = typeof params === "string" ? { classId: params } : (params ?? {});
    return [
      "teacher-classes",
      norm.classId ?? "all",
      norm.sectionId ?? "",
      norm.branchId ?? "",
      norm.subjectId ?? "",
      norm.q ?? "",
      norm.sort ?? "roll",
      norm.page ?? 1,
      norm.pageSize ?? 25,
      norm.includeStudents ?? (norm.classId ? true : false),
      epoch ?? 0,
    ] as const;
  },
  students: (
    filters?: {
      q?: string;
      classId?: string;
      sectionId?: string;
      subjectId?: string;
      branchId?: string;
      page?: number;
      pageSize?: number;
    },
    epoch?: number,
  ) =>
    [
      "teacher-students",
      filters?.q ?? "",
      filters?.classId ?? "",
      filters?.sectionId ?? "",
      filters?.subjectId ?? "",
      filters?.branchId ?? "",
      filters?.page ?? 1,
      filters?.pageSize ?? 25,
      epoch ?? 0,
    ] as const,
  studentProfile: (studentId?: string, epoch?: number) =>
    ["teacher-student-profile", studentId ?? "", epoch ?? 0] as const,
  dailyRegister: (
    params?: {
      branchId?: string;
      academicSessionId?: string;
      academicClassId?: string;
      sectionId?: string | null;
      attendanceDate?: string;
    },
    epoch?: number,
  ) =>
    [
      "teacher-student-register",
      params?.branchId ?? "",
      params?.academicSessionId ?? "",
      params?.academicClassId ?? "",
      params?.sectionId ?? "",
      params?.attendanceDate ?? "",
      epoch ?? 0,
    ] as const,
  periodRegister: (
    params?: {
      branchId?: string;
      academicSessionId?: string;
      academicClassId?: string;
      sectionId?: string | null;
      timetableEntryId?: string;
      attendanceDate?: string;
    },
    epoch?: number,
  ) =>
    [
      "teacher-period-register",
      params?.branchId ?? "",
      params?.academicSessionId ?? "",
      params?.academicClassId ?? "",
      params?.sectionId ?? "",
      params?.timetableEntryId ?? "",
      params?.attendanceDate ?? "",
      epoch ?? 0,
    ] as const,
  attendanceHistory: (
    filters?: {
      fromDate?: string;
      toDate?: string;
      classId?: string;
      sectionId?: string;
      status?: string;
      page?: number;
      pageSize?: number;
    },
    epoch?: number,
  ) =>
    [
      "teacher-att-history",
      filters?.fromDate ?? "",
      filters?.toDate ?? "",
      filters?.classId ?? "",
      filters?.sectionId ?? "",
      filters?.status ?? "",
      filters?.page ?? 1,
      filters?.pageSize ?? 30,
      epoch ?? 0,
    ] as const,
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
  classrooms: (epoch?: number) => ["teacher-classrooms", epoch ?? 0] as const,
  rubrics: (epoch?: number) => ["teacher-rubrics", epoch ?? 0] as const,
  lessonPlans: (epoch?: number) => ["teacher-lesson-plans", epoch ?? 0] as const,
  materials: (subjectId?: string, epoch?: number) =>
    ["teacher-materials", subjectId ?? "all", epoch ?? 0] as const,
  syllabuses: (epoch?: number) => ["teacher-syllabuses", epoch ?? 0] as const,
  questionBanks: (epoch?: number) => ["teacher-question-banks", epoch ?? 0] as const,
  questions: (epoch?: number) => ["teacher-question-bank", epoch ?? 0] as const,
  quizzes: (epoch?: number) => ["teacher-quizzes", epoch ?? 0] as const,
  quizResults: (quizId?: string, epoch?: number) =>
    ["teacher-quiz-results", quizId ?? "", epoch ?? 0] as const,
  marksExams: (epoch?: number) => ["teacher-marks-exams", epoch ?? 0] as const,
  marksWorkspace: (examId?: string | null, componentId?: string | null, scopeKey?: string | null, epoch?: number) =>
    ["teacher-marks-workspace", examId ?? "", componentId ?? "", scopeKey ?? "", epoch ?? 0] as const,
};

export function useTeacherDashboard() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: teacherKeys.dashboard(scope),
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherDashboardPayload>(MOBILE_ENDPOINTS.dashboard("teacher"), { signal }),
  });
}

export function useTeacherSchedule(dateIso?: string, options?: { enabled?: boolean }) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.schedule(dateIso, scope.epoch), ...scopeTuple(scope)],
    enabled: options?.enabled ?? true,
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherScheduleResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherSchedule, { date: dateIso }),
        { signal },
      ),
  });
}

export function useTeacherCalendar(monthIso?: string) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.calendar(monthIso, scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherCalendarResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherCalendar, { month: monthIso || undefined }),
        { signal },
      ),
  });
}

export function useTeacherClasses(
  params?:
    | string
    | {
        classId?: string;
        sectionId?: string | null;
        branchId?: string | null;
        subjectId?: string | null;
        q?: string;
        sort?: "roll" | "name";
        page?: number;
        pageSize?: number;
        includeStudents?: boolean;
      },
) {
  const scope = useTeacherQueryScope();
  const norm = typeof params === "string" ? { classId: params } : (params ?? {});
  return useQuery({
    queryKey: [...teacherKeys.classes(norm, scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherClassesResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherClasses, {
          classId: norm.classId,
          sectionId: norm.sectionId ?? undefined,
          branchId: norm.branchId ?? undefined,
          subjectId: norm.subjectId ?? undefined,
          q: norm.q || undefined,
          sort: norm.sort,
          page: norm.page,
          pageSize: norm.pageSize,
          includeStudents:
            norm.includeStudents === undefined ? undefined : String(norm.includeStudents),
        }),
        { signal },
      ),
  });
}

export function useTeacherRoster(filters: { classId?: string; sectionId?: string }, enabled: boolean) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: ["teacher-roster", filters, ...scopeTuple(scope)],
    enabled: Boolean(filters.classId && enabled),
    queryFn: ({ signal }) =>
      loadTeacherRoster<TeacherStudentsResponse["students"][number]>((page, pageSize) =>
        mobileApi.get<TeacherStudentsResponse>(
          buildQueryPath(MOBILE_ENDPOINTS.teacherStudents, { ...filters, page, pageSize }),
          { signal },
        ),
      ),
  });
}

export function useTeacherStudents(
  filters?: {
    q?: string;
    classId?: string;
    sectionId?: string;
    subjectId?: string;
    branchId?: string;
    page?: number;
    pageSize?: number;
  },
  options?: { enabled?: boolean },
) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.students(filters, scope.epoch), ...scopeTuple(scope)],
    enabled: options?.enabled ?? true,
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherStudentsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherStudents, {
          q: filters?.q || undefined,
          classId: filters?.classId || undefined,
          sectionId: filters?.sectionId || undefined,
          subjectId: filters?.subjectId || undefined,
          branchId: filters?.branchId || undefined,
          page: filters?.page,
          pageSize: filters?.pageSize,
        }),
        { signal },
      ),
  });
}

export function useTeacherStudentProfile(studentId?: string) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.studentProfile(studentId, scope.epoch), ...scopeTuple(scope)],
    enabled: Boolean(studentId),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherStudentProfileResponse>(
        MOBILE_ENDPOINTS.teacherStudentProfile(studentId!),
        { signal },
      ),
  });
}

export function useTeacherDailyRegister(params: {
  branchId?: string;
  academicSessionId?: string;
  academicClassId?: string;
  sectionId?: string | null;
  attendanceDate?: string;
}) {
  const scope = useTeacherQueryScope();
  const enabled = Boolean(
    params.branchId &&
      params.academicSessionId &&
      params.academicClassId &&
      params.attendanceDate,
  );
  return useQuery({
    queryKey: [...teacherKeys.dailyRegister(params, scope.epoch), ...scopeTuple(scope)],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<StudentDailyRegisterResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.attendanceStudents, {
          branchId: params.branchId!,
          academicSessionId: params.academicSessionId!,
          academicClassId: params.academicClassId!,
          sectionId: params.sectionId || undefined,
          attendanceDate: params.attendanceDate!,
        }),
        { signal },
      ),
  });
}

export function useTeacherPeriodRegister(params: {
  branchId?: string;
  academicSessionId?: string;
  academicClassId?: string;
  sectionId?: string | null;
  timetableEntryId?: string | null;
  attendanceDate?: string;
}) {
  const scope = useTeacherQueryScope();
  const enabled = Boolean(
    params.branchId &&
      params.academicSessionId &&
      params.academicClassId &&
      params.timetableEntryId &&
      params.attendanceDate,
  );
  return useQuery({
    queryKey: [
      ...teacherKeys.periodRegister(
        {
          ...params,
          timetableEntryId: params.timetableEntryId ?? undefined,
        },
        scope.epoch,
      ),
      ...scopeTuple(scope),
    ],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<StudentPeriodRegisterResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.attendancePeriods, {
          branchId: params.branchId!,
          academicSessionId: params.academicSessionId!,
          academicClassId: params.academicClassId!,
          sectionId: params.sectionId || undefined,
          timetableEntryId: params.timetableEntryId!,
          attendanceDate: params.attendanceDate!,
        }),
        { signal },
      ),
  });
}

export function useInvalidateTeacherAttendance() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["teacher-student-register"] });
    void qc.invalidateQueries({ queryKey: ["teacher-period-register"] });
    void qc.invalidateQueries({ queryKey: ["teacher-att-history"] });
    void qc.invalidateQueries({ queryKey: ["teacher-class-teacher"] });
    void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
    void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
    void qc.invalidateQueries({ queryKey: ["teacher-classes"] });
    void qc.invalidateQueries({ queryKey: ["teacher-students"] });
    void qc.invalidateQueries({ queryKey: ["teacher-student-profile"] });
    void qc.invalidateQueries({ queryKey: ["student-attendance"] });
    void qc.invalidateQueries({ queryKey: ["parent-attendance"] });
  };
}

export function useTeacherAttendanceHistory(filters?: {
  fromDate?: string;
  toDate?: string;
  classId?: string;
  sectionId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  enabled?: boolean;
}) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.attendanceHistory(filters, scope.epoch), ...scopeTuple(scope)],
    enabled: filters?.enabled ?? true,
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherAttendanceHistoryResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherAttendanceHistory, {
          from: filters?.fromDate || undefined,
          to: filters?.toDate || undefined,
          classId: filters?.classId || undefined,
          sectionId: filters?.sectionId || undefined,
          status: filters?.status || undefined,
          page: filters?.page,
          pageSize: filters?.pageSize,
        }),
        { signal },
      ),
  });
}

export function useTeacherTasks() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.tasks(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherTasksResponse>(MOBILE_ENDPOINTS.teacherTasks, { signal }),
  });
}

export function useTeacherClassTeacherOverview() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.classTeacher(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherClassTeacherResponse>(MOBILE_ENDPOINTS.teacherClassTeacher, { signal }),
  });
}

export function useSaveClassTeacherRemark() {
  const invalidateAttendance = useInvalidateTeacherAttendance();
  return useMutation({
    mutationFn: (payload: {
      studentId: string;
      examinationId: string;
      remarkText: string;
      publishImmediately: boolean;
    }) => mobileApi.post(MOBILE_ENDPOINTS.teacherClassTeacher, payload),
    onSuccess: () => {
      invalidateAttendance();
    },
  });
}

export function useDecideStudentLeave() {
  const invalidateAttendance = useInvalidateTeacherAttendance();
  return useMutation({
    mutationFn: (payload: {
      applicationId: string;
      action: "APPROVE" | "REJECT" | "REQUEST_CHANGES";
      comments?: string;
    }) => mobileApi.patch(MOBILE_ENDPOINTS.teacherClassTeacher, payload),
    onSuccess: () => {
      invalidateAttendance();
    },
  });
}

export function useTeacherAnnouncements() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.announcements(scope.epoch), ...scopeTuple(scope)],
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
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.messages(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherMessagesInboxResponse>(MOBILE_ENDPOINTS.teacherMessages, { signal }),
  });
}

export function useTeacherThreadDetail(conversationId?: string) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.thread(conversationId, scope.epoch), ...scopeTuple(scope)],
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
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.analytics(classId, subjectId, scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherAnalyticsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.teacherAnalytics, { classId, subjectId }),
        { signal },
      ),
  });
}

export function useTeacherAssignments() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.assignments(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ assignments?: TeacherAssignmentItem[] }>(MOBILE_ENDPOINTS.lmsAssignments, {
          signal,
        })
        .then((r) => r.assignments ?? []),
  });
}

export function useTeacherLmsClassrooms() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.classrooms(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ classrooms?: TeacherLmsClassroomItem[] }>(MOBILE_ENDPOINTS.lmsClassrooms, {
          signal,
        })
        .then((r) => r.classrooms ?? []),
  });
}

export function useTeacherLmsRubrics() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.rubrics(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ rubrics?: TeacherLmsRubricItem[] }>(MOBILE_ENDPOINTS.lmsRubrics, {
          signal,
        })
        .then((r) => r.rubrics ?? []),
  });
}

export function useTeacherSubmissions(assignmentId?: string) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.submissions(assignmentId, scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ submissions?: TeacherSubmissionItem[] }>(
          buildQueryPath(MOBILE_ENDPOINTS.lmsSubmissions, { assignmentId }),
          { signal },
        )
        .then((r) => r.submissions ?? []),
  });
}

export function useTeacherLessonPlans() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.lessonPlans(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        lessonPlans?: TeacherLessonPlanItem[];
        assignments?: TeacherLessonPlanAssignmentItem[];
      }>(MOBILE_ENDPOINTS.teacherLessonPlans, { signal }),
  });
}

export function useTeacherMaterials(subjectId?: string) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.materials(subjectId, scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ materials?: TeacherLearningMaterialItem[] }>(
          buildQueryPath(MOBILE_ENDPOINTS.lmsMaterials, { subjectId }),
          { signal },
        )
        .then((r) => r.materials ?? []),
  });
}

export function useTeacherSyllabuses() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.syllabuses(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ syllabuses?: TeacherSyllabusItem[] }>(MOBILE_ENDPOINTS.lmsSyllabus, { signal })
        .then((r) => r.syllabuses ?? []),
  });
}

export function useTeacherQuestionBanks() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.questionBanks(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ questionBanks?: TeacherQuestionBankItem[] }>(MOBILE_ENDPOINTS.lmsQuestionBanks, {
          signal,
        })
        .then((r) => r.questionBanks ?? []),
  });
}

export function useTeacherQuestions() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.questions(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ questions?: TeacherQuestionItem[] }>(MOBILE_ENDPOINTS.lmsQuestionBank, { signal })
        .then((r) => r.questions ?? []),
  });
}

export function useTeacherQuizzes() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.quizzes(scope.epoch), ...scopeTuple(scope)],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ quizzes?: TeacherQuizItem[] }>(MOBILE_ENDPOINTS.lmsQuizzes, { signal })
        .then((r) => r.quizzes ?? []),
  });
}

export function useTeacherQuizResults(quizId?: string) {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.quizResults(quizId, scope.epoch), ...scopeTuple(scope)],
    enabled: Boolean(quizId),
    queryFn: ({ signal }) =>
      mobileApi.get<TeacherQuizResultsSummary>(MOBILE_ENDPOINTS.lmsQuizResults(quizId!), {
        signal,
      }),
  });
}

export function useInvalidateTeacherLms() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
    void qc.invalidateQueries({ queryKey: ["teacher-submissions"] });
    void qc.invalidateQueries({ queryKey: ["teacher-classrooms"] });
    void qc.invalidateQueries({ queryKey: ["teacher-rubrics"] });
    void qc.invalidateQueries({ queryKey: ["teacher-lesson-plans"] });
    void qc.invalidateQueries({ queryKey: ["teacher-materials"] });
    void qc.invalidateQueries({ queryKey: ["teacher-syllabuses"] });
    void qc.invalidateQueries({ queryKey: ["teacher-question-banks"] });
    void qc.invalidateQueries({ queryKey: ["teacher-question-bank"] });
    void qc.invalidateQueries({ queryKey: ["teacher-quizzes"] });
    void qc.invalidateQueries({ queryKey: ["teacher-quiz-results"] });
    void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
    void qc.invalidateQueries({ queryKey: ["teacher-tasks"] });
  };
}

export function useTeacherMarksExams() {
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [...teacherKeys.marksExams(scope.epoch), ...scopeTuple(scope)],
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
  const scope = useTeacherQueryScope();
  return useQuery({
    queryKey: [
      ...teacherKeys.marksWorkspace(examId, componentId, scopeKey, scope.epoch),
      ...scopeTuple(scope),
    ],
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
