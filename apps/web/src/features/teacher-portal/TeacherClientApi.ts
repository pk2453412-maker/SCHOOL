import { portalApi } from "@arclivo/api-client";

import type { TeacherDashboardPayload } from "@arclivo/portal-core";
export type { TeacherDashboardPayload } from "@arclivo/portal-core";

import type { TeacherScheduleState } from "@arclivo/portal-core";

export interface TeacherSchedulePeriod {
  id: string;
  periodId?: string;
  kind: "REGULAR" | "CANCELLED" | "SUBSTITUTE" | "REASSIGNED" | "RESCHEDULED";
  isSubstitute: boolean;
  isReassignedAway?: boolean;
  isRescheduled?: boolean;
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
  originalTeacherName?: string | null;
  substituteTeacherName?: string | null;
  originalRoomCode?: string | null;
  isCurrent?: boolean;
}

export interface TeacherScheduleBreakSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
}

export interface TeacherScheduleExamSlot {
  id: string;
  examinationId: string;
  examinationName: string;
  subjectName: string;
  className: string;
  sectionName: string | null;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  roomCode: string | null;
}

export interface TeacherScheduleResponse {
  dateIso: string;
  todayDate: string;
  weekStartIso: string;
  weekEndIso: string;
  schoolTimezone: string;
  currentMinutesOfDay: number;
  academicSessionId: string | null;
  academicSessionName: string | null;
  isArchivedSession: boolean;
  branchId: string | null;
  branchName: string | null;
  hasTeachingAssignment: boolean;
  scheduleState: TeacherScheduleState;
  currentPeriodId: string | null;
  nextPeriodId: string | null;
  currentPeriod: TeacherSchedulePeriod | null;
  nextPeriod: TeacherSchedulePeriod | null;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWorkingOverride: boolean;
  workingOverrideTitle: string | null;
  isWeekend: boolean;
  todayPeriods: TeacherSchedulePeriod[];
  freePeriodsToday: Array<{
    id: string;
    label: string;
    startTime: string;
    endTime: string;
    startMinute: number;
    endMinute: number;
  }>;
  breakSlotsToday: TeacherScheduleBreakSlot[];
  examSchedulesToday: TeacherScheduleExamSlot[];
  weekDays: Array<{
    dateIso: string;
    weekday: number;
    isHoliday: boolean;
    holidayTitle: string | null;
    isWorkingOverride: boolean;
    workingOverrideTitle: string | null;
    isWeekend: boolean;
    periods: TeacherSchedulePeriod[];
    freePeriods: Array<{
      id: string;
      label: string;
      startTime: string;
      endTime: string;
      startMinute?: number;
      endMinute?: number;
    }>;
    breakSlots?: TeacherScheduleBreakSlot[];
    examSchedules?: TeacherScheduleExamSlot[];
  }>;
}

export interface TeacherClassStudentRow {
  studentId: string;
  enrollmentId: string;
  name: string;
  admissionNumber: string;
  rollNumber: string | null;
  className: string;
  sectionName: string | null;
  attendancePercentage: number | null;
}

export interface TeacherClassDetail {
  academicClassId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  branchId: string;
  branchName: string;
  academicSessionId: string;
  isClassTeacher: boolean;
  subjects: Array<{
    subjectId: string;
    subjectName: string;
    subjectCode: string;
  }>;
  studentCount: number;
  nextLesson?: {
    dateIso: string;
    startTime: string;
    endTime: string;
    subjectName: string;
    roomCode: string | null;
  } | null;
  todayPeriods?: TeacherSchedulePeriod[];
  studentsTotalCount?: number;
  rosterPagination?: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    hasMore: boolean;
  };
  students: TeacherClassStudentRow[];
  digitalClassrooms: Array<{
    id: string;
    title: string;
    subjectId: string;
    subjectName: string;
    subjectCode?: string;
    classSectionId?: string | null;
    sectionName?: string | null;
  }>;
}

export interface TeacherPortalContextMeta {
  schoolName: string;
  schoolTimezone: string;
  todayDate: string;
  academicSessionId: string | null;
  academicSessionName: string | null;
  isArchivedSession: boolean;
  availableSessions: Array<{ id: string; name: string; status: string; isArchived: boolean }>;
  branchId: string | null;
  branchName: string | null;
  authorizedBranches: Array<{ id: string; name: string; code: string | null }>;
  canSwitchBranch: boolean;
}

export interface TeacherClassesResponse {
  isClassTeacher: boolean;
  ambiguousSections: TeacherClassDetail[];
  selectedClass: TeacherClassDetail | null;
  classes: TeacherClassDetail[];
  summary: {
    assignedClassesCount: number;
    totalStudentsCount: number;
    assignedSubjectsCount: number;
    homeroomClassesCount: number;
  };
  context: TeacherPortalContextMeta;
}

export type TeacherClassSummary = TeacherClassesResponse["classes"][number];
export type TeacherStudentDirectoryItem = TeacherStudentsResponse["students"][number];

export interface TeacherStudentsResponse {
  students: Array<{
    id: string;
    enrollmentId: string;
    name: string;
    admissionNumber: string;
    className: string;
    sectionName: string | null;
    branchId: string;
    branchName: string;
    rollNumber: string | null;
    attendancePercentage: number | null;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    hasMore: boolean;
  };
  summary: {
    totalStudentsCount: number;
    assignedClassesCount: number;
    assignedSubjectsCount: number;
  };
  filterOptions: {
    classes: Array<{ id: string; name: string }>;
    sections: Array<{ id: string; name: string; classId: string; className: string }>;
    subjects: Array<{ id: string; name: string; code: string }>;
    branches: Array<{ id: string; name: string; code: string | null }>;
  };
  context: {
    academicSessionId: string | null;
    academicSessionName: string | null;
    availableSessions: Array<{ id: string; name: string; status: string; isArchived: boolean }>;
    branchId: string | null;
    branchName: string | null;
  };
}

export interface TeacherStudentProfileResponse {
  student: {
    id: string;
    name: string;
    admissionNumber: string;
    className: string;
    sectionName: string | null;
    branchId: string;
    branchName: string;
    rollNumber: string | null;
    academicSessionId: string;
    academicSessionName: string;
    status: string;
    authorizedSubjects: Array<{ id: string; name: string; code: string }>;
  };
  isClassTeacherForStudent: boolean;
  attendanceSummary: {
    presentDays: number;
    absentDays: number;
    lateDays: number;
    halfDays: number;
    approvedLeaveDays: number;
    unmarkedDays: number;
    eligibleDays: number;
    totalMarked: number;
    percentage: number | null;
    policyName: string | null;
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

export interface StudentAttendanceRosterEntry {
  recordId: string | null;
  studentId: string;
  studentEnrollmentId: string;
  admissionNumber: string;
  studentName: string;
  rollNumber: string | null;
  status:
    | "NOT_MARKED"
    | "PRESENT"
    | "ABSENT"
    | "LATE"
    | "HALF_DAY"
    | "APPROVED_LEAVE"
    | "EXCUSED_ABSENCE"
    | "NOT_REQUIRED";
  isLate: boolean;
  lateMinutes: number;
  remarks: string | null;
  hasApprovedLeave: boolean;
  leaveTypeName?: string | null;
  hasLeaveConflict?: boolean;
  percentageSummary?: {
    status: "AVAILABLE" | "UNAVAILABLE";
    percentage?: number;
    eligibleDays: number;
    unmarkedDays: number;
    isProvisional?: boolean;
  };
}

export interface StudentDailyRegisterResponse {
  isHoliday: boolean;
  policy: {
    id: string | null;
    name?: string;
    recordingMethod:
      | "DAILY_ONLY"
      | "PERIOD_ONLY"
      | "DAILY_AND_PERIOD"
      | "POLICY_DERIVED_FROM_PERIODS";
    lateThresholdMinutes: number;
    halfDayThresholdMinutes: number;
    correctionWindowDays: number;
  };
  session: {
    id: string;
    submissionState: string;
    submittedAt: string | null;
    finalizedAt: string | null;
    updatedAt?: string;
    version: number;
    revisionToken?: string;
  } | null;
  summary: {
    totalEligible: number;
    markedCount: number;
    unmarkedCount: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    halfDayCount: number;
    approvedLeaveCount: number;
    excusedAbsenceCount?: number;
    notRequiredCount?: number;
  };
  roster: StudentAttendanceRosterEntry[];
}

export interface StudentPeriodRegisterResponse {
  isHoliday: boolean;
  timetableEntryId: string;
  timetableVersionId: string;
  subjectId: string;
  teachingGroupId: string | null;
  policy: StudentDailyRegisterResponse["policy"];
  session: StudentDailyRegisterResponse["session"];
  summary: StudentDailyRegisterResponse["summary"];
  roster: StudentAttendanceRosterEntry[];
}

export interface TeacherAttendanceHistoryResponse {
  sessions: Array<{
    id: string;
    branchId: string;
    academicSessionId: string;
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
    targetRecordId: string;
    attendanceDate: string;
    previousStatus: string;
    requestedStatus: string;
    reason: string;
    status: string;
    reviewNotes: string | null;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    hasMore: boolean;
  };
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
  totalStudentsCount: number;
  todayDate: string;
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
      breakdown?: {
        presentCount: number;
        absentCount: number;
        lateCount: number;
        halfDayCount: number;
        approvedLeaveCount: number;
        unmarkedCount: number;
      } | null;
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
    admissionNumber: string | null;
    className: string | null;
    sectionName: string | null;
    leaveType: string;
    startDate: string;
    endDate: string;
    calculatedDays: number;
    reason: string | null;
    status: string;
    currentStep: number;
    totalSteps: number;
    submittedAt: string;
  }>;
  examinations: Array<{
    id: string;
    name: string;
    status: string;
    startDate: string;
  }>;
  remarks: Array<{
    id: string;
    studentId: string;
    examinationId: string;
    remarkText: string;
    status: string;
    updatedAt: string;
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
  const [rawPath, queryString] = route.split("?");
  const clean = (rawPath ?? route).replace(/^\/\(teacher\)\//, "/");
  const params = new URLSearchParams(queryString ?? "");
  const assignmentId = params.get("assignmentId");
  if (clean.startsWith("/attendance")) return "/portal/teacher/attendance";
  if (clean.startsWith("/submission-review")) {
    return assignmentId
      ? `/portal/teacher/homework?tab=submissions&assignmentId=${encodeURIComponent(assignmentId)}`
      : "/portal/teacher/homework?tab=submissions";
  }
  if (clean.startsWith("/homework/")) {
    const id = clean.slice("/homework/".length).split("/")[0];
    return id ? `/portal/teacher/homework?assignmentId=${encodeURIComponent(id)}` : "/portal/teacher/homework";
  }
  if (clean.startsWith("/homework")) return "/portal/teacher/homework";
  if (clean.startsWith("/marks")) return "/portal/teacher/marks";
  if (clean.startsWith("/lesson-plans")) return "/portal/teacher/lesson-plans";
  if (clean.startsWith("/class-teacher")) return "/portal/teacher/class-teacher";
  if (clean.startsWith("/meetings")) return "/portal/teacher/meetings";
  if (clean.startsWith("/schedule")) return "/portal/teacher/schedule";
  if (clean.startsWith("/classes")) return "/portal/teacher/classes";
  return "/portal/teacher/tasks";
}

export interface TeacherLmsClassroomItem {
  id: string;
  code: string;
  title: string;
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  classSectionId: string | null;
  subjectId: string;
  subject: { id: string; name: string; code: string } | null;
  academicClass: { id: string; name: string } | null;
  classSection: { id: string; name: string } | null;
}

export interface TeacherLmsRubricItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  totalMaxMarks: number | string;
  criteria: Array<{
    id: string;
    title: string;
    description: string | null;
    maxMarks: number | string;
    displayOrder: number;
  }>;
}

export interface TeacherLmsAssignmentItem {
  id: string;
  title: string;
  instructions: string;
  status: string;
  assignmentType: string;
  submissionMode: string;
  maxMarks: number | string | null;
  assignedDate: string;
  availableFrom: string | null;
  dueAt: string;
  allowLateSubmission: boolean;
  gracePeriodMinutes: number;
  allowResubmission: boolean;
  feedbackVisible: boolean;
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  classroomId: string | null;
  subjectId: string;
  rubricId: string | null;
  schoolTimezone?: string;
  submittedCount?: number;
  pendingReviewCount?: number;
  returnedCount?: number;
  gradedCount?: number;
  subject: { id: string; name: string; code: string } | null;
  academicClass: { id: string; name: string } | null;
  classroom?: {
    id?: string;
    title?: string;
    classSectionId: string | null;
    classSection?: { id: string; name: string } | null;
  } | null;
  rubric?: TeacherLmsRubricItem | null;
  attachments?: Array<{
    id: string;
    fileAssetId: string;
    label: string;
    fileAsset?: { id: string; originalFilename: string; mimeType: string; sizeBytes: number | string } | null;
  }>;
  audiences?: Array<{
    id: string;
    audienceType: string;
    targetId: string | null;
    studentIdsJson: unknown;
    extendedDueAt: string | null;
  }>;
  _count?: { submissions: number };
}

export interface TeacherLmsSubmissionItem {
  id: string;
  assignmentId: string;
  studentId: string;
  status: string;
  textResponse: string | null;
  externalRefUrl: string | null;
  revisionNumber: number;
  submittedAt: string | null;
  updatedAt?: string;
  isLate: boolean;
  assignment: {
    id: string;
    title: string;
    maxMarks: number | string | null;
    assignmentType: string;
    submissionMode?: string;
    allowResubmission?: boolean;
    dueAt: string;
    subjectId: string;
    subject?: { name: string; code: string } | null;
    academicClass?: { name: string } | null;
    classroom?: { classSectionId: string | null; classSection?: { name: string } | null } | null;
    rubric?: TeacherLmsRubricItem | null;
  };
  student: { id: string; firstName: string; lastName: string; admissionNumber: string };
  attachments: Array<{
    id: string;
    fileAssetId: string;
    label: string;
    fileAsset: { id: string; originalFilename: string; mimeType: string; sizeBytes?: number | string } | null;
  }>;
  revisions: Array<{
    id: string;
    revisionNumber: number;
    textResponse: string | null;
    attachmentIds: unknown;
    statusAtSave: string;
    savedAt: string;
  }>;
  grade: {
    id: string;
    gradeStatus: string;
    obtainedMarks: number | string | null;
    maxMarksSnapshot: number | string | null;
    letterGrade: string | null;
    isFeedbackPublished: boolean;
    rubricScoresJson?: Array<{ criterionId: string; marks: number; comment?: string }>;
  } | null;
  feedbacks: Array<{
    id: string;
    feedbackText: string;
    isPublished: boolean;
    createdAt: string;
  }>;
}

export interface TeacherLessonPlanItem {
  id: string;
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  classSectionId: string | null;
  subjectId: string;
  planGranularity: string;
  plannedDate: string;
  title: string;
  objectives: string | null;
  teachingMethod: string | null;
  assessmentNotes: string | null;
  status: string;
  reviewerComments: string | null;
  completedAt: string | null;
  subject: { id: string; name: string; code: string };
  academicClass: { id: string; name: string };
  classSection?: { id: string; name: string } | null;
  activities: Array<{ id: string; title: string; durationMins: number }>;
}

export interface TeacherLessonPlanAssignmentItem {
  id: string;
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  sectionId: string | null;
  subjectId: string;
  academicClass: { name: string };
  section: { name: string } | null;
  subject: { code: string; name: string };
  branch: { name: string };
  academicSession: { name: string };
}

export interface TeacherSyllabusItem {
  id: string;
  title: string;
  status: string;
  academicSessionId: string;
  academicClassId: string;
  subjectId: string;
  subject: { id: string; name: string; code: string } | null;
  academicClass: { id: string; name: string } | null;
  completionSummary: {
    completionPercentage: number;
    completedChapters: number;
    totalChapters: number;
    completedTopics: number;
    totalTopics: number;
  };
  versions: Array<{
    id: string;
    chapters: Array<{
      id: string;
      chapterNumber: number;
      title: string;
      topics: Array<{ id: string; topicOrder: number; title: string }>;
      progressRecords: Array<{
        id: string;
        status: string;
        completedTopics: number;
        totalTopics: number;
        completionPctBps: number;
        teachingNotes: string | null;
      }>;
    }>;
  }>;
}

export interface TeacherLearningMaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialKind: string;
  subjectId: string;
  classroomId: string | null;
  status: string;
  publishedAt: string | null;
  externalUrl: string | null;
  fileAssetId: string | null;
  subject: { id: string; name: string; code: string } | null;
  fileAsset: {
    id: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number | string;
  } | null;
}

export interface TeacherQuestionBankItem {
  id: string;
  code: string;
  title: string;
  academicClassId: string;
  subjectId: string;
  academicClass?: { id: string; name: string } | null;
  subject?: { id: string; name: string; code: string } | null;
  _count?: { questions: number };
}

export interface TeacherQuestionItem {
  id: string;
  bankId: string;
  questionType: string;
  difficulty: string;
  visibility: string;
  bank: { id: string; title: string; subjectId: string };
  versions: Array<{
    id: string;
    versionNumber: number;
    promptText: string;
    maxMarks: number | string;
    negativeMarks: number | string;
    options: Array<{ id: string; optionCode: string; optionText: string; isCorrect: boolean }>;
  }>;
}

export interface TeacherQuizItem {
  id: string;
  code: string;
  title: string;
  instructions: string | null;
  quizType: string;
  status: string;
  maxMarks: number | string;
  passingMarks: number | string;
  durationMinutes: number;
  attemptLimit: number;
  availableFrom: string | null;
  availableUntil: string | null;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  releaseAnswersMode: string;
  negativeMarking: boolean;
  academicClassId: string;
  subjectId: string;
  subject: { id: string; name: string; code: string } | null;
  academicClass: { id: string; name: string } | null;
  _count?: { attempts: number };
}

export interface TeacherQuizResultsSummary {
  quiz: {
    id: string;
    title: string;
    status: string;
    quizType: string;
    maxMarks: number;
    durationMinutes: number;
    attemptLimit: number;
    subject: { id: string; name: string; code: string };
    academicClass: { id: string; name: string };
    classSection: { name: string } | null;
  };
  summary: {
    totalEligibleStudents: number;
    uniqueStudentsStarted: number;
    uniqueStudentsSubmitted: number;
    totalAttempts: number;
    submittedAttempts: number;
    gradedAttempts: number;
    pendingManualCount: number;
    missingStudentsCount: number;
    completionPct: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
  };
  attempts: Array<{
    id: string;
    attemptNumber: number;
    status: string;
    startedAtIso: string;
    submittedAtIso: string | null;
    student: { id: string; firstName: string; lastName: string; admissionNumber: string };
    result: {
      objectiveMarks: number;
      subjectiveMarks: number;
      totalMarks: number;
      maxMarks: number;
      percentage: number;
      passed: boolean;
      pendingManualReview: boolean;
      resultPublished: boolean;
    } | null;
    answers: Array<{
      attemptQuestionId: string;
      displayOrder: number;
      questionType: string;
      promptText: string;
      maxMarks: number;
      isAutoGraded: boolean;
      awardedMarks: number | null;
      teacherComment: string | null;
      answerPayloadJson: { selectedOptionIds?: string[]; textResponse?: string | null; numericResponse?: number | null } | null;
    }>;
  }>;
}

export interface TeacherCalendarItem {
  id: string;
  date: string;
  endDate: string | null;
  type: "HOLIDAY" | "WORKING_OVERRIDE" | "EVENT" | "EXAM";
  title: string;
  meta: string;
  branchName: string | null;
}

export interface TeacherCalendarResponse {
  monthIso: string;
  todayDate: string;
  schoolTimezone: string;
  schoolName: string;
  branchName: string | null;
  academicSessionName: string | null;
  items: TeacherCalendarItem[];
}

export const teacherWebApi = {
  dashboard: (signal?: AbortSignal) =>
    portalApi.get<TeacherDashboardPayload>("/api/v1/mobile/dashboards/teacher", { signal }),
  schedule: (date?: string, signal?: AbortSignal) =>
    portalApi.get<TeacherScheduleResponse>(
      `/api/v1/school/self-service/teacher/schedule${date ? `?date=${encodeURIComponent(date)}` : ""}`,
      { signal },
    ),
  calendar: (month?: string, signal?: AbortSignal) =>
    portalApi.get<TeacherCalendarResponse>(
      `/api/v1/school/self-service/teacher/calendar${month ? `?month=${encodeURIComponent(month)}` : ""}`,
      { signal },
    ),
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
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (typeof params === "string") {
      if (params) qs.set("classId", params);
    } else if (params) {
      if (params.classId) qs.set("classId", params.classId);
      if (params.sectionId) qs.set("sectionId", params.sectionId);
      if (params.branchId) qs.set("branchId", params.branchId);
      if (params.subjectId) qs.set("subjectId", params.subjectId);
      if (params.q) qs.set("q", params.q);
      if (params.sort) qs.set("sort", params.sort);
      if (params.page) qs.set("page", String(params.page));
      if (params.pageSize) qs.set("pageSize", String(params.pageSize));
      if (params.includeStudents !== undefined) {
        qs.set("includeStudents", String(params.includeStudents));
      }
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return portalApi.get<TeacherClassesResponse>(
      `/api/v1/school/self-service/teacher/classes${suffix}`,
      { signal },
    );
  },
  students: (
    params?: {
      q?: string;
      classId?: string;
      sectionId?: string;
      subjectId?: string;
      branchId?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.classId) qs.set("classId", params.classId);
    if (params?.sectionId) qs.set("sectionId", params.sectionId);
    if (params?.subjectId) qs.set("subjectId", params.subjectId);
    if (params?.branchId) qs.set("branchId", params.branchId);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return portalApi.get<TeacherStudentsResponse>(
      `/api/v1/school/self-service/teacher/students${suffix}`,
      { signal },
    );
  },
  studentProfile: (studentId: string, signal?: AbortSignal) =>
    portalApi.get<TeacherStudentProfileResponse>(
      `/api/v1/school/self-service/teacher/students/${encodeURIComponent(studentId)}`,
      { signal },
    ),
  switchSession: (academicSessionId: string) =>
    portalApi.post("/api/v1/school/workspace/switch-session", { academicSessionId }),
  switchBranch: (branchId: string) =>
    portalApi.post("/api/v1/school/workspace/switch-branch", { branchId }),
  attendanceHistory: (
    params?: {
      classId?: string;
      sectionId?: string | null;
      academicSessionId?: string | null;
      branchId?: string | null;
      status?: string | null;
      from?: string;
      to?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params?.classId) qs.set("classId", params.classId);
    if (params?.sectionId) qs.set("sectionId", params.sectionId);
    if (params?.academicSessionId) qs.set("academicSessionId", params.academicSessionId);
    if (params?.branchId) qs.set("branchId", params.branchId);
    if (params?.status) qs.set("status", params.status);
    if (params?.from) qs.set("from", params.from);
    if (params?.to) qs.set("to", params.to);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return portalApi.get<TeacherAttendanceHistoryResponse>(
      `/api/v1/school/self-service/teacher/attendance/history${suffix}`,
      { signal },
    );
  },
  dailyAttendanceRegister: (
    params: {
      branchId: string;
      academicSessionId: string;
      academicClassId: string;
      sectionId?: string | null;
      attendanceDate: string;
    },
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams({
      branchId: params.branchId,
      academicSessionId: params.academicSessionId,
      academicClassId: params.academicClassId,
      attendanceDate: params.attendanceDate,
    });
    if (params.sectionId) qs.set("sectionId", params.sectionId);
    return portalApi.get<StudentDailyRegisterResponse>(
      `/api/v1/school/attendance/students?${qs.toString()}`,
      { signal },
    );
  },
  saveDailyAttendanceBatch: (payload: {
    branchId: string;
    academicSessionId: string;
    academicClassId: string;
    sectionId?: string | null;
    attendanceDate: string;
    source?: "MANUAL_TEACHER" | "QR_CHALLENGE" | "OFFLINE_SYNC";
    submitImmediately: boolean;
    expectedVersion?: number;
    expectedRevisionToken?: string;
    records: Array<{
      studentId: string;
      studentEnrollmentId: string;
      status: StudentAttendanceRosterEntry["status"];
      lateMinutes?: number;
      remarks?: string;
    }>;
  }) =>
    portalApi.post<{
      session: { id: string; submissionState: string; updatedAt: string; markedCount: number };
      alertsQueued: number;
    }>("/api/v1/school/attendance/students/bulk", {
      source: "MANUAL_TEACHER",
      ...payload,
    }),
  transitionAttendanceSession: (payload: {
    sessionId: string;
    action: "SUBMIT" | "FINALIZE" | "REOPEN";
    reason?: string;
    expectedVersion?: number;
    expectedRevisionToken?: string;
  }) =>
    portalApi.post<{ session: { id: string; submissionState: string }; alertsQueued: number }>(
      "/api/v1/school/attendance/students/submit",
      payload,
    ),
  periodAttendanceRegister: (
    params: {
      branchId: string;
      academicSessionId: string;
      academicClassId: string;
      sectionId?: string | null;
      timetableEntryId: string;
      attendanceDate: string;
    },
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams({
      branchId: params.branchId,
      academicSessionId: params.academicSessionId,
      academicClassId: params.academicClassId,
      timetableEntryId: params.timetableEntryId,
      attendanceDate: params.attendanceDate,
    });
    if (params.sectionId) qs.set("sectionId", params.sectionId);
    return portalApi.get<StudentPeriodRegisterResponse>(
      `/api/v1/school/attendance/periods?${qs.toString()}`,
      { signal },
    );
  },
  savePeriodAttendanceBatch: (payload: {
    branchId: string;
    academicSessionId: string;
    academicClassId: string;
    sectionId?: string | null;
    teachingGroupId?: string | null;
    timetableEntryId: string;
    timetableVersionId: string;
    subjectId: string;
    attendanceDate: string;
    submitImmediately?: boolean;
    expectedVersion?: number;
    expectedRevisionToken?: string;
    records: Array<{
      studentId: string;
      studentEnrollmentId: string;
      status: StudentAttendanceRosterEntry["status"];
      lateMinutes?: number;
      remarks?: string;
    }>;
  }) => portalApi.post<{ session: { id: string }; markedCount: number }>("/api/v1/school/attendance/periods", payload),
  createAttendanceCorrection: (payload: {
    branchId: string;
    targetDomain: "STUDENT_DAILY" | "STUDENT_PERIOD";
    targetRecordId: string;
    attendanceDate: string;
    requestedStatus: string;
    reason: string;
  }) => portalApi.post<{ id: string; status: string }>("/api/v1/school/attendance/corrections", payload),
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
  lmsClassrooms: (signal?: AbortSignal) =>
    portalApi.get<{ classrooms: TeacherLmsClassroomItem[] }>("/api/v1/school/lms/classrooms", { signal }),
  createDigitalClassroom: (payload: {
    academicSessionId: string;
    academicClassId: string;
    classSectionId?: string | null;
    subjectId: string;
    title: string;
  }) => portalApi.post<{ classroom: TeacherLmsClassroomItem }>("/api/v1/school/lms/classrooms", payload),
  lmsAssignments: (assignmentType?: string, signal?: AbortSignal) =>
    portalApi.get<{ assignments: TeacherLmsAssignmentItem[] }>(
      assignmentType
        ? `/api/v1/school/lms/assignments?assignmentType=${encodeURIComponent(assignmentType)}`
        : "/api/v1/school/lms/assignments",
      { signal },
    ),
  createAssignment: (payload: Record<string, unknown>) =>
    portalApi.post<{ assignment: TeacherLmsAssignmentItem }>("/api/v1/school/lms/assignments", payload),
  updateAssignment: (id: string, payload: Record<string, unknown>) =>
    portalApi.patch<{ assignment: TeacherLmsAssignmentItem }>(
      `/api/v1/school/lms/assignments/${encodeURIComponent(id)}`,
      payload,
    ),
  deleteAssignmentDraft: (id: string) =>
    portalApi.delete<{ deletedId: string }>(`/api/v1/school/lms/assignments/${encodeURIComponent(id)}`),
  publishAssignment: (id: string) =>
    portalApi.post<{ assignment: TeacherLmsAssignmentItem }>(
      `/api/v1/school/lms/assignments/${encodeURIComponent(id)}/publish`,
      {},
    ),
  transitionAssignment: (id: string, payload: { action: string; dueAtIso?: string; studentIds?: string[] }) =>
    portalApi.post<{ assignment: TeacherLmsAssignmentItem }>(
      `/api/v1/school/lms/assignments/${encodeURIComponent(id)}`,
      payload,
    ),
  lmsSubmissions: (assignmentId?: string, signal?: AbortSignal) =>
    portalApi.get<{ submissions: TeacherLmsSubmissionItem[] }>(
      assignmentId
        ? `/api/v1/school/lms/submissions?assignmentId=${encodeURIComponent(assignmentId)}`
        : "/api/v1/school/lms/submissions",
      { signal },
    ),
  gradeSubmission: (
    submissionId: string,
    payload: {
      action: "MARK_REVIEWED" | "RETURN_FOR_CORRECTION" | "GRADE_DRAFT" | "PUBLISH_FEEDBACK";
      obtainedMarks?: number | null;
      feedbackText?: string;
      criterionScores?: Array<{ criterionId: string; marks: number; comment?: string }>;
    },
  ) => portalApi.post(`/api/v1/school/lms/submissions/${encodeURIComponent(submissionId)}/grade`, payload),
  lmsRubrics: (signal?: AbortSignal) =>
    portalApi.get<{ rubrics: TeacherLmsRubricItem[] }>("/api/v1/school/lms/rubrics", { signal }),
  createRubric: (payload: {
    title: string;
    description?: string;
    totalMaxMarks: number;
    criteria: Array<{ title: string; maxMarks: number }>;
  }) => portalApi.post<{ rubric: TeacherLmsRubricItem }>("/api/v1/school/lms/rubrics", payload),
  uploadLmsFile: async (
    file: File,
    bucket: "assignments" | "notes" | "worksheets" | "videos" | "audio",
  ) => {
    const form = new FormData();
    form.set("bucket", bucket);
    form.set("file", file);
    const res = await fetch("/api/v1/school/lms/files/upload", { method: "POST", body: form });
    const json = (await res.json()) as {
      data?: { fileAssetId: string; originalName: string; mimeType: string; sizeBytes: number };
      error?: { message?: string };
    };
    if (!res.ok || !json.data?.fileAssetId) {
      throw new Error(json.error?.message ?? "Upload failed.");
    }
    return json.data;
  },
  teacherLessonPlans: (signal?: AbortSignal) =>
    portalApi.get<{ lessonPlans: TeacherLessonPlanItem[]; assignments: TeacherLessonPlanAssignmentItem[] }>(
      "/api/v1/school/self-service/teacher/lesson-plans",
      { signal },
    ),
  createLessonPlan: (payload: Record<string, unknown>) =>
    portalApi.post<{ lessonPlan: TeacherLessonPlanItem }>(
      "/api/v1/school/self-service/teacher/lesson-plans",
      payload,
    ),
  updateLessonPlan: (id: string, payload: Record<string, unknown>) =>
    portalApi.patch<{ lessonPlan: TeacherLessonPlanItem }>(
      `/api/v1/school/self-service/teacher/lesson-plans/${encodeURIComponent(id)}`,
      payload,
    ),
  reviewLessonPlan: (id: string, action: "SUBMIT" | "COMPLETE" | "RESCHEDULE") =>
    portalApi.post<{ lessonPlan: TeacherLessonPlanItem }>(
      `/api/v1/school/self-service/teacher/lesson-plans/${encodeURIComponent(id)}/review`,
      { action },
    ),
  syllabuses: (signal?: AbortSignal) =>
    portalApi.get<{ syllabuses: TeacherSyllabusItem[] }>("/api/v1/school/lms/syllabus", { signal }),
  updateSyllabusProgress: (payload: {
    syllabusChapterId: string;
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "REVIEW_REQUIRED";
    completedTopicsCount: number;
    totalTopicsCount: number;
    notes?: string;
  }) => portalApi.post("/api/v1/school/lms/syllabus/progress", payload),
  materials: (subjectId?: string, signal?: AbortSignal) =>
    portalApi.get<{ materials: TeacherLearningMaterialItem[] }>(
      subjectId
        ? `/api/v1/school/lms/materials?subjectId=${encodeURIComponent(subjectId)}`
        : "/api/v1/school/lms/materials",
      { signal },
    ),
  createMaterial: (payload: Record<string, unknown>) =>
    portalApi.post<{ material: TeacherLearningMaterialItem }>("/api/v1/school/lms/materials", payload),
  updateMaterial: (id: string, payload: Record<string, unknown>) =>
    portalApi.patch<{ material: TeacherLearningMaterialItem }>(
      `/api/v1/school/lms/materials/${encodeURIComponent(id)}`,
      payload,
    ),
  questionBanks: (signal?: AbortSignal) =>
    portalApi.get<{ questionBanks: TeacherQuestionBankItem[] }>("/api/v1/school/lms/question-banks", { signal }),
  createQuestionBank: (payload: { academicClassId: string; subjectId: string; title: string }) =>
    portalApi.post<{ questionBank: TeacherQuestionBankItem }>("/api/v1/school/lms/question-banks", payload),
  questionBankQuestions: (signal?: AbortSignal) =>
    portalApi.get<{ questions: TeacherQuestionItem[] }>("/api/v1/school/lms/question-bank", { signal }),
  createQuestion: (payload: Record<string, unknown>) =>
    portalApi.post("/api/v1/school/lms/question-bank", payload),
  quizzes: (signal?: AbortSignal) =>
    portalApi.get<{ quizzes: TeacherQuizItem[] }>("/api/v1/school/lms/quizzes", { signal }),
  createQuiz: (payload: Record<string, unknown>) =>
    portalApi.post("/api/v1/school/lms/quizzes", payload),
  publishQuiz: (id: string) =>
    portalApi.post<{ quiz: TeacherQuizItem }>(`/api/v1/school/lms/quizzes/${encodeURIComponent(id)}/publish`, {}),
  quizResults: (id: string, signal?: AbortSignal) =>
    portalApi.get<TeacherQuizResultsSummary>(`/api/v1/school/lms/quizzes/${encodeURIComponent(id)}/results`, { signal }),
  gradeAndReleaseQuiz: (
    id: string,
    payload: {
      attemptId: string;
      grades?: Array<{ attemptQuestionId: string; awardedMarks: number; teacherComment?: string }>;
      publishResults: boolean;
    },
  ) => portalApi.post(`/api/v1/school/lms/quizzes/${encodeURIComponent(id)}/results`, payload),
};
