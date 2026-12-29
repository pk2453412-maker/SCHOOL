import type { StudentCorrectionStatus } from "@arclivo/portal-core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { writeSafeOfflineCache } from "@/offline/safe-cache";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";
import type {
  StudentAcademicsResponse,
  StudentAttendanceResponse,
  StudentCampusResponse,
  StudentDashboardData,
  StudentExaminationItem,
  StudentExtendedProfile,
  StudentFeesResponse,
  StudentHomeworkItem,
  StudentIdCardAndCertsResponse,
  StudentLessonDetail,
  StudentNoticeItem,
  StudentEventItem,
  StudentResultsResponse,
  StudentTimetableResponse,
} from "./student-types";

export const studentKeys = {
  all: ["student"] as const,
  dashboard: () => ["student", "dashboard"] as const,
  profile: (academicSessionId?: string | null) =>
    ["student", "profile", academicSessionId ?? "current"] as const,
  timetable: (date?: string) => ["student", "timetable", date ?? "today"] as const,
  academics: (academicSessionId?: string | null) =>
    ["student", "academics", academicSessionId ?? "current"] as const,
  lesson: (lessonId: string) => ["student", "lesson", lessonId] as const,
  homework: () => ["student", "homework"] as const,
  quizzes: () => ["student", "quizzes"] as const,
  attendance: (yearMonth?: string, academicSessionId?: string | null) =>
    ["student", "attendance", yearMonth ?? "current", academicSessionId ?? "current"] as const,
  examinations: (academicSessionId?: string | null) =>
    ["student", "examinations", academicSessionId ?? "current"] as const,
  results: (academicSessionId?: string | null) =>
    ["student", "results", academicSessionId ?? "current"] as const,
  documents: () => ["student", "documents"] as const,
  idCardAndCerts: () => ["student", "id-card-certs"] as const,
  campus: () => ["student", "campus"] as const,
  notices: () => ["student", "notices"] as const,
  fees: () => ["student", "fees"] as const,
  discussions: (classroomId?: string) =>
    ["student", "discussions", classroomId ?? "all"] as const,
  requests: () => ["student", "requests"] as const,
};

// Keep resource prefixes intact for invalidation, but never reuse another student's data.
export function useStudentQueryKey(key: readonly unknown[]) {
  const school = useAuthStore((s) => s.bootstrap?.school.id);
  const user = useAuthStore((s) => s.bootstrap?.user.id);
  const student = useAuthStore((s) => s.bootstrap?.workspaces.identities.student?.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return scopedStudentKey(key, school, user, student, epoch);
}

export function scopedStudentKey(
  key: readonly unknown[], school: string | undefined, user: string | undefined,
  student: string | undefined, epoch: number,
) {
  return [...key, school, user, student, epoch] as const;
}

export function useStudentDashboard() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const userId = useAuthStore((s) => s.bootstrap?.user.id);
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.dashboard()),
    queryFn: async ({ signal }) => {
      const data = await mobileApi.get<StudentDashboardData>(MOBILE_ENDPOINTS.dashboard("student"), {
        signal,
      });
      if (schoolId && userId) {
        void writeSafeOfflineCache({
          category: "timetable_non_sensitive",
          schoolId,
          userId,
          data: { todayDate: data.todayDate, slots: data.todayClasses },
        }).catch(() => undefined);
        void writeSafeOfflineCache({
          category: "school_notices_summary",
          schoolId,
          userId,
          data: data.announcements.slice(0, 5).map((n) => ({
            id: n.id,
            title: n.title,
            publishedAt: n.publishedAt,
          })),
        }).catch(() => undefined);
      }
      return data;
    },
  });
}

export function useStudentProfile(academicSessionId?: string | null) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.profile(academicSessionId)),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ profile: StudentExtendedProfile }>(
          buildQueryPath(MOBILE_ENDPOINTS.studentProfile, {
            academicSessionId: academicSessionId ?? undefined,
          }),
          { signal },
        )
        .then((r) => r.profile),
  });
}

export function useStudentTimetable(dateIso?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const userId = useAuthStore((s) => s.bootstrap?.user.id);
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.timetable(dateIso)),
    queryFn: async ({ signal }) => {
      const data = await mobileApi
        .get<{ timetable: StudentTimetableResponse }>(
          buildQueryPath(MOBILE_ENDPOINTS.studentTimetable, { date: dateIso }),
          { signal },
        )
        .then((r) => r.timetable);
      if (schoolId && userId) {
        void writeSafeOfflineCache({
          category: "timetable_non_sensitive",
          schoolId,
          userId,
          data: { date: data.date, slots: data.slots },
        }).catch(() => undefined);
      }
      return data;
    },
  });
}

export function useStudentAcademics(academicSessionId?: string | null) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.academics(academicSessionId)),
    queryFn: ({ signal }) =>
      mobileApi.get<StudentAcademicsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.studentAcademics, {
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useStudentLessonDetail(lessonId: string) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.lesson(lessonId)),
    enabled: Boolean(lessonId),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ lesson: StudentLessonDetail }>(MOBILE_ENDPOINTS.studentLessonDetail(lessonId), {
          signal,
        })
        .then((r) => r.lesson),
  });
}

export function useTrackLessonProgress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, action }: { lessonId: string; action: "OPENED" | "COMPLETED" }) =>
      mobileApi.post(MOBILE_ENDPOINTS.studentLessonProgress(lessonId), { action }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: studentKeys.lesson(vars.lessonId) });
      void qc.invalidateQueries({ queryKey: ["student", "academics"] });
    },
  });
}

export function useStudentHomework() {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.homework()),
    enabled: useMobileCapabilities().canViewOwnHomework,
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ assignments: StudentHomeworkItem[] }>(buildQueryPath(MOBILE_ENDPOINTS.studentHomework, { includeResponse: "1" }), { signal })
        .then((r) => r.assignments),
  });
}

export function useStudentQuizzes() {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.quizzes()),
    queryFn: ({ signal }) =>
      mobileApi.get<{
        quizzes: Array<{
          id: string;
          title: string;
          instructions?: string | null;
          quizType: string;
          status: string;
          maxMarks: number | string;
          durationMinutes: number;
          attemptLimit: number;
          availableFrom?: string | null;
          availableUntil?: string | null;
          subject: { id: string; name: string; code: string };
          academicClass: { id: string; name: string };
          attempts: Array<{
            id: string;
            attemptNumber: number;
            status: string;
            startedAt: string;
            deadlineAt: string;
            submittedAt?: string | null;
            resultPublished: boolean;
          }>;
        }>;
      }>(MOBILE_ENDPOINTS.studentQuizzes, { signal }).then((r) => r.quizzes),
  });
}

export function useStudentAttendance(yearMonth?: string, academicSessionId?: string | null) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.attendance(yearMonth, academicSessionId)),
    queryFn: ({ signal }) =>
      mobileApi.get<StudentAttendanceResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.studentAttendance, {
          yearMonth,
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useSubmitAttendanceCorrection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      attendanceDate: string;
      academicSessionId?: string;
      requestedStatus: StudentCorrectionStatus;
      reason: string;
    }) => mobileApi.post(MOBILE_ENDPOINTS.studentAttendanceCorrection, payload),
    onSuccess: () => {
      return qc.invalidateQueries({ queryKey: ["student", "attendance"] });
    },
  });
}

export function useStudentExaminations(academicSessionId?: string | null) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.examinations(academicSessionId)),
    enabled: useMobileCapabilities().canViewOwnExaminations,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        academicSessionId: string | null;
        isArchivedSession: boolean;
        todayDate: string;
        examinations: StudentExaminationItem[];
      }>(
        buildQueryPath(MOBILE_ENDPOINTS.studentExaminations, {
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useStudentResults(academicSessionId?: string | null) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.results(academicSessionId)),
    enabled: useMobileCapabilities().canViewOwnResults,
    queryFn: ({ signal }) =>
      mobileApi.get<StudentResultsResponse>(
        buildQueryPath(MOBILE_ENDPOINTS.studentResults, {
          academicSessionId: academicSessionId ?? undefined,
        }),
        { signal },
      ),
  });
}

export function useStudentDocuments() {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.documents()),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{
          documents: Array<{
            id: string;
            title: string;
            category: string;
            status: string;
            createdAt: string;
            fileAssetId: string;
            fileName: string;
          }>;
        }>(MOBILE_ENDPOINTS.studentDocuments, { signal })
        .then((r) => r.documents),
  });
}

export function useStudentIdCardAndCerts() {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.idCardAndCerts()),
    queryFn: ({ signal }) =>
      mobileApi.get<StudentIdCardAndCertsResponse>(MOBILE_ENDPOINTS.studentIdCard, { signal }),
  });
}

export function useStudentCampus() {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.campus()),
    queryFn: ({ signal }) =>
      mobileApi.get<StudentCampusResponse>(MOBILE_ENDPOINTS.studentCampus, { signal }),
  });
}

export function useReserveLibraryBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { editionId: string; libraryId: string }) =>
      mobileApi.post(MOBILE_ENDPOINTS.studentLibraryReserve, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: studentKeys.campus() });
    },
  });
}

export function useRenewLibraryLoan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (loanId: string) => mobileApi.post(MOBILE_ENDPOINTS.studentLibraryRenew(loanId), {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: studentKeys.campus() });
    },
  });
}

export function useStudentNotices() {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.notices()),
    queryFn: ({ signal }) =>
      mobileApi.get<{ notices: StudentNoticeItem[]; events: StudentEventItem[] }>(
        MOBILE_ENDPOINTS.studentNotices,
        { signal },
      ),
  });
}

export function useStudentFees(enabled = true) {
  return useQuery({
    queryKey: useStudentQueryKey(studentKeys.fees()),
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<StudentFeesResponse>(MOBILE_ENDPOINTS.studentFees, { signal }),
  });
}
