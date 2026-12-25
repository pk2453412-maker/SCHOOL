import { portalApi } from "@arclivo/api-client";

export interface TeacherDashboardPayload {
  todayDate: string;
  isClassTeacher: boolean;
  currentPeriod?: {
    id: string;
    startTime: string;
    endTime: string;
    startMinute: number;
    endMinute: number;
    subjectName: string;
    className: string;
    sectionName: string | null;
    roomCode: string | null;
    isSubstitute?: boolean;
  } | null;
  nextPeriod: {
    id: string;
    startTime: string;
    endTime: string;
    startMinute: number;
    endMinute: number;
    subjectName: string;
    className: string;
    sectionName: string | null;
    roomCode: string | null;
    isSubstitute?: boolean;
  } | null;
  todayPeriods: Array<{
    id: string;
    startTime: string;
    endTime: string;
    startMinute?: number;
    endMinute?: number;
    subjectName: string;
    className: string;
    sectionName: string | null;
    roomCode: string | null;
    isSubstitute?: boolean;
  }>;
  assignedClasses: Array<{
    id: string;
    branchId: string;
    academicClassId: string;
    className: string;
    sectionId: string | null;
    sectionName: string | null;
    subjectId: string | null;
    subjectName: string;
  }>;
  digitalClassroomsCount: number;
  pendingAttendanceDrafts: number;
  pendingHomeworkReviews: number;
  pendingMarksCount: number;
  upcomingExams: Array<{
    id: string;
    name: string;
    status: string;
    startDate: string;
  }>;
  assignmentsCount: number;
  lessonPlansCount: number;
  meetingRequestsCount: number;
  announcements: Array<{
    id: string;
    title: string;
    content?: string;
    publishedAt?: string;
    priority?: string;
  }>;
}

export interface TeacherSchedulePeriod {
  id: string;
  kind: "REGULAR" | "CANCELLED" | "SUBSTITUTE";
  isSubstitute: boolean;
  periodOrder: number;
  periodLabel: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  academicClassId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  subjectId: string;
  subjectName: string;
  roomCode: string | null;
  roomName: string | null;
  overrideReason?: string | null;
  isCurrent?: boolean;
}

export interface TeacherScheduleResponse {
  dateIso: string;
  todayDate: string;
  isHoliday: boolean;
  holidayTitle: string | null;
  todayPeriods: TeacherSchedulePeriod[];
  freePeriodsToday: Array<{
    id: string;
    label: string;
    startTime: string;
    endTime: string;
    startMinute: number;
    endMinute: number;
  }>;
  weekDays: Array<{
    dateIso: string;
    weekday: number;
    isHoliday: boolean;
    holidayTitle: string | null;
    periods: TeacherSchedulePeriod[];
    freePeriods: Array<{
      id: string;
      label: string;
      startTime: string;
      endTime: string;
    }>;
  }>;
}

export interface TeacherClassDetail {
  academicClassId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  branchId: string;
  academicSessionId: string;
  isClassTeacher: boolean;
  subjects: Array<{
    subjectId: string;
    subjectName: string;
    subjectCode: string;
  }>;
  studentCount: number;
  students: Array<{
    studentId: string;
    enrollmentId: string;
    name: string;
    admissionNumber: string;
    rollNumber: string | null;
    className: string;
    sectionName: string | null;
  }>;
  digitalClassrooms: Array<{
    id: string;
    title: string;
    subjectId: string;
    subjectName: string;
  }>;
}

export interface TeacherClassesResponse {
  isClassTeacher: boolean;
  classes: TeacherClassDetail[];
}

export interface TeacherStudentsResponse {
  students: Array<{
    id: string;
    enrollmentId: string;
    name: string;
    admissionNumber: string;
    className: string;
    sectionName: string | null;
    rollNumber: string | null;
    attendancePercentage: number | null;
  }>;
}

export interface TeacherStudentProfileResponse {
  student: {
    id: string;
    name: string;
    admissionNumber: string;
    className: string;
    sectionName: string | null;
    rollNumber: string | null;
    academicSessionName: string;
    status: string;
  };
  isClassTeacherForStudent: boolean;
  attendanceSummary: {
    presentDays: number;
    absentDays: number;
    totalMarked: number;
    percentage: number | null;
    recentDays: Array<{
      date: string;
      status: string;
      remarks: string | null;
    }>;
  };
  homeworkProgress: Array<{
    id: string;
    assignmentId: string;
    title: string;
    subjectName: string;
    status: string;
    submittedAt: string | null;
    obtainedMarks: number | null;
    maxMarks: number | null;
  }>;
  publishedExamPerformance: Array<{
    examinationId: string;
    examinationName: string;
    percentage: number | null;
    overallGrade: string | null;
    subjectScores: Array<{
      subjectName: string;
      obtainedMarks: number;
      maxMarks: number;
      grade: string | null;
    }>;
  }>;
  teacherRemarks: Array<{
    id: string;
    role: string;
    text: string;
    status: string;
  }>;
}

export interface TeacherAttendanceHistoryResponse {
  sessions: Array<{
    id: string;
    attendanceDate: string;
    recordingMode: string;
    submissionState: string;
    classId: string;
    className: string;
    sectionId: string | null;
    sectionName: string | null;
    totalEligible: number;
    markedCount: number;
    submittedAt: string | null;
    finalizedAt: string | null;
  }>;
  corrections: Array<{
    id: string;
    targetDomain: string;
    attendanceDate: string;
    previousStatus: string;
    requestedStatus: string;
    reason: string;
    status: string;
  }>;
}

export interface TeacherTasksResponse {
  todayDate: string;
  totalCount: number;
  tasks: Array<{
    id: string;
    category: "ATTENDANCE" | "HOMEWORK" | "MARKS" | "LESSON_PLAN" | "LEAVE" | "MEETING";
    title: string;
    subtitle: string;
    status: string;
    dueDate: string | null;
    priority: "HIGH" | "NORMAL";
    route: string;
  }>;
}

export interface TeacherClassTeacherResponse {
  homeroomSections: Array<{
    academicClassId: string;
    className: string;
    sectionId: string | null;
    sectionName: string | null;
    branchId: string;
    academicSessionId: string;
    todaySession: {
      id: string;
      submissionState: string;
      markedCount: number;
      totalEligible: number;
    } | null;
  }>;
  students: Array<{
    id: string;
    enrollmentId: string;
    branchId: string;
    academicSessionId: string;
    name: string;
    admissionNumber: string;
    className: string;
    sectionName: string | null;
    rollNumber: string | null;
    latestRemark: string | null;
    promotionStatus: string | null;
  }>;
  pendingLeaveRequests: Array<{
    id: string;
    studentId: string | null;
    studentName: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    calculatedDays: number;
    reason: string | null;
    status: string;
  }>;
  examinations: Array<{
    id: string;
    name: string;
    status: string;
    startDate: string;
  }>;
  remarksCount: number;
}

export interface TeacherAnnouncementsResponse {
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    priority: string;
    status: string;
    publishedAt: string | null;
    createdAt: string;
    targetClassIds: string[];
  }>;
}

export interface TeacherMessagesInboxResponse {
  threads: Array<{
    id: string;
    subject: string | null;
    status: string;
    studentName: string | null;
    parentName: string;
    lastMessagePreview: string;
    lastMessageAt: string;
    unreadCount: number;
  }>;
}

export interface TeacherThreadDetailResponse {
  id: string;
  subject: string | null;
  status: string;
  parentName: string;
  messages: Array<{
    id: string;
    senderKind: "PARENT" | "TEACHER";
    senderLabel: string;
    body: string;
    sentAt: string;
  }>;
}

export interface TeacherAnalyticsResponse {
  subjects: Array<{
    academicClassId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    averageExamPercentage: number | null;
    syllabusCompletionPercentage: number | null;
  }>;
  assignmentCompletion: {
    total: number;
    submitted: number;
    graded: number;
  };
  attendanceRatePercent: number | null;
}

export interface TeacherMarksExamItem {
  id: string;
  code: string;
  name: string;
  status: string;
  startDate?: string;
  branch?: { id: string; name: string };
  academicSession?: { id: string; name: string };
}

/**
 * Maps mobile teacher task routes into dedicated web portal routes.
 */
export function mapTeacherTaskRouteToWeb(route: string): string {
  const clean = route.replace(/^\/\(teacher\)\//, "/");
  if (clean.startsWith("/attendance")) return "/portal/teacher/attendance";
  if (clean.startsWith("/submission-review") || clean.startsWith("/homework")) return "/portal/teacher/homework";
  if (clean.startsWith("/marks")) return "/portal/teacher/marks";
  if (clean.startsWith("/lesson-plans")) return "/portal/teacher/lesson-plans";
  if (clean.startsWith("/class-teacher")) return "/portal/teacher/class-teacher";
  if (clean.startsWith("/meetings")) return "/portal/teacher/meetings";
  if (clean.startsWith("/schedule")) return "/portal/teacher/schedule";
  if (clean.startsWith("/classes")) return "/portal/teacher/classes";
  return "/portal/teacher/tasks";
}

export const teacherWebApi = {
  dashboard: (signal?: AbortSignal) =>
    portalApi.get<TeacherDashboardPayload>("/api/v1/mobile/dashboards/teacher", { signal }),
  schedule: (date?: string, signal?: AbortSignal) =>
    portalApi.get<TeacherScheduleResponse>(
      `/api/v1/school/self-service/teacher/schedule${date ? `?date=${encodeURIComponent(date)}` : ""}`,
      { signal },
    ),
  classes: (classId?: string, signal?: AbortSignal) =>
    portalApi.get<TeacherClassesResponse>(
      `/api/v1/school/self-service/teacher/classes${classId ? `?classId=${encodeURIComponent(classId)}` : ""}`,
      { signal },
    ),
  students: (params?: { q?: string; classId?: string; sectionId?: string }, signal?: AbortSignal) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.classId) qs.set("classId", params.classId);
    if (params?.sectionId) qs.set("sectionId", params.sectionId);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return portalApi.get<TeacherStudentsResponse>(`/api/v1/school/self-service/teacher/students${suffix}`, { signal });
  },
  studentProfile: (studentId: string, signal?: AbortSignal) =>
    portalApi.get<TeacherStudentProfileResponse>(
      `/api/v1/school/self-service/teacher/students/${encodeURIComponent(studentId)}`,
      { signal },
    ),
  attendanceHistory: (signal?: AbortSignal) =>
    portalApi.get<TeacherAttendanceHistoryResponse>(
      "/api/v1/school/self-service/teacher/attendance/history",
      { signal },
    ),
  tasks: (signal?: AbortSignal) =>
    portalApi.get<TeacherTasksResponse>("/api/v1/school/self-service/teacher/tasks", { signal }),
  classTeacher: (signal?: AbortSignal) =>
    portalApi.get<TeacherClassTeacherResponse>("/api/v1/school/self-service/teacher/class-teacher", { signal }),
  saveClassTeacherRemark: (payload: {
    studentId: string;
    examinationId: string;
    remarkText: string;
    publishImmediately: boolean;
  }) => portalApi.post("/api/v1/school/self-service/teacher/class-teacher", payload),
  decideStudentLeave: (payload: {
    applicationId: string;
    action: "APPROVE" | "REJECT" | "REQUEST_CHANGES";
    comments?: string;
  }) => portalApi.patch("/api/v1/school/self-service/teacher/class-teacher", payload),
  announcements: (signal?: AbortSignal) =>
    portalApi.get<TeacherAnnouncementsResponse>("/api/v1/school/self-service/teacher/announcements", { signal }),
  publishAnnouncement: (payload: {
    academicClassId: string;
    sectionId?: string | null;
    title: string;
    content: string;
    priority: "NORMAL" | "IMPORTANT" | "EMERGENCY";
    publishNow: boolean;
  }) => portalApi.post("/api/v1/school/self-service/teacher/announcements", payload),
  messages: (signal?: AbortSignal) =>
    portalApi.get<TeacherMessagesInboxResponse>("/api/v1/school/self-service/teacher/messages", { signal }),
  thread: (conversationId: string, signal?: AbortSignal) =>
    portalApi.get<TeacherThreadDetailResponse>(
      `/api/v1/school/self-service/teacher/messages/${encodeURIComponent(conversationId)}`,
      { signal },
    ),
  replyThread: (conversationId: string, body: string) =>
    portalApi.post(`/api/v1/school/self-service/teacher/messages/${encodeURIComponent(conversationId)}`, { body }),
  analytics: (signal?: AbortSignal) =>
    portalApi.get<TeacherAnalyticsResponse>("/api/v1/school/self-service/teacher/analytics", { signal }),
  marksExaminations: (signal?: AbortSignal) =>
    portalApi.get<{ examinations: TeacherMarksExamItem[] }>(
      "/api/v1/school/self-service/teacher/marks/examinations",
      { signal },
    ),
};
