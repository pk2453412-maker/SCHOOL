import type { TeacherScheduleState } from "@arclivo/portal-core";
export type { TeacherDashboardPayload } from "@arclivo/portal-core";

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

export interface TeacherLmsClassroomItem {
  id: string;
  code?: string;
  title: string;
  academicSessionId: string;
  academicClassId: string;
  classSectionId: string | null;
  subjectId: string;
  status: string;
  subject?: { id: string; name: string; code: string } | null;
  academicClass?: { id: string; name: string } | null;
  classSection?: { id: string; name: string } | null;
}

export interface TeacherLmsRubricItem {
  id: string;
  title: string;
  description: string | null;
  totalMaxMarks: number | string;
  criteria: Array<{
    id: string;
    title: string;
    maxMarks: number | string;
    displayOrder: number;
  }>;
}

export interface TeacherAssignmentItem {
  id: string;
  title: string;
  instructions?: string;
  assignmentType?: string;
  submissionMode?: string;
  status: string;
  assignedDate?: string;
  availableFrom?: string | null;
  dueAt: string;
  maxMarks?: number | string | null;
  allowLateSubmission?: boolean;
  gracePeriodMinutes?: number;
  allowResubmission?: boolean;
  feedbackVisible?: boolean;
  branchId?: string;
  academicSessionId?: string;
  academicClassId?: string;
  classroomId?: string | null;
  subjectId?: string;
  rubricId?: string | null;
  schoolTimezone?: string;
  submittedCount?: number;
  pendingReviewCount?: number;
  returnedCount?: number;
  gradedCount?: number;
  subject?: { id?: string; name: string; code?: string } | null;
  academicClass?: { id?: string; name: string } | null;
  classroom?: {
    id?: string;
    title?: string;
    classSectionId?: string | null;
    classSection?: { id?: string; name: string } | null;
  } | null;
  rubric?: TeacherLmsRubricItem | null;
  attachments?: Array<{
    id: string;
    fileAssetId: string;
    label: string;
    fileAsset?: { id: string; originalFilename: string; mimeType: string; sizeBytes?: number | string } | null;
  }>;
  audiences?: Array<{
    id: string;
    audienceType: string;
    targetId: string | null;
    studentIdsJson: unknown;
    extendedDueAt: string | null;
  }>;
  _count?: { submissions?: number };
}

export interface TeacherSubmissionItem {
  id: string;
  assignmentId: string;
  studentId?: string;
  status: string;
  submittedAt?: string | null;
  updatedAt?: string;
  isLate?: boolean;
  revisionNumber?: number;
  textResponse?: string | null;
  externalRefUrl?: string | null;
  assignment?: {
    id: string;
    title: string;
    maxMarks?: number | string | null;
    assignmentType?: string;
    submissionMode?: string;
    allowResubmission?: boolean;
    dueAt?: string;
    subjectId?: string;
    subject?: { name: string; code?: string } | null;
    academicClass?: { name: string } | null;
    classroom?: { classSectionId?: string | null; classSection?: { name: string } | null } | null;
    rubric?: TeacherLmsRubricItem | null;
  };
  student?: {
    id: string;
    firstName?: string;
    lastName?: string;
    admissionNumber?: string;
  };
  attachments?: Array<{
    id?: string;
    fileAssetId: string;
    label?: string;
    fileAsset?: { id: string; originalFilename: string; mimeType: string; sizeBytes?: number | string } | null;
  }>;
  revisions?: Array<{
    id: string;
    revisionNumber: number;
    textResponse: string | null;
    attachmentIds: unknown;
    statusAtSave: string;
    savedAt: string;
  }>;
  grade?: {
    id?: string;
    gradeStatus?: string;
    obtainedMarks?: number | string | null;
    maxMarksSnapshot?: number | string | null;
    letterGrade?: string | null;
    isFeedbackPublished?: boolean;
    rubricScoresJson?: Array<{ criterionId: string; marks: number; comment?: string }>;
  } | null;
  feedbacks?: Array<{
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
      answerPayloadJson: {
        selectedOptionIds?: string[];
        textResponse?: string | null;
        numericResponse?: number | null;
      } | null;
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

export interface TeacherMarksExamItem {
  id: string;
  code: string;
  name: string;
  status: string;
  startDate?: string;
  branch?: { id: string; name: string };
  academicSession?: { id: string; name: string };
}

export interface TeacherMarksWorkspacePayload {
  examination: { id: string; code: string; name: string; status: string };
  subjects: Array<{
    id: string;
    academicClassId: string;
    subjectId: string;
    className?: string;
    subjectName?: string;
    subject?: { id: string; name: string; code?: string };
    academicClass?: { id: string; name: string };
    components?: Array<{
      id: string;
      name: string;
      maxMarks: number | string;
      code?: string;
    }>;
  }>;
  activeComponentId: string | null;
  submissionStatus: string;
  submissionScopes: Array<{
    key: string;
    classSectionId: string | null;
    sectionName: string | null;
    teachingGroupId: string | null;
    teachingGroupName: string | null;
  }>;
  activeSubmissionScope: string | null;
  roster: Array<{
    studentId: string;
    admissionNumber: string;
    examRollNumber: string | null;
    studentName: string;
    className: string;
    sectionName: string | null;
    obtainedMarks: number | null;
    graceMarks: number;
    attendanceStatus: import("@arclivo/portal-core").TeacherMarkStatus;
    remarks: string | null;
    isLocked: boolean;
    marksEntryId: string | null;
  }>;
}
