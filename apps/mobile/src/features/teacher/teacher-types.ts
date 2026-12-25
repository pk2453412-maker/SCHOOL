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

export interface TeacherAssignmentItem {
  id: string;
  title: string;
  instructions?: string;
  assignmentType?: string;
  submissionMode?: string;
  status: string;
  dueAt: string;
  maxMarks?: number | string | null;
  subject?: { id?: string; name: string; code?: string } | null;
  academicClass?: { id?: string; name: string } | null;
  _count?: { submissions?: number };
}

export interface TeacherSubmissionItem {
  id: string;
  assignmentId: string;
  status: string;
  submittedAt?: string | null;
  isLate?: boolean;
  textResponse?: string | null;
  externalRefUrl?: string | null;
  assignment?: {
    id: string;
    title: string;
    maxMarks?: number | string | null;
    assignmentType?: string;
    dueAt?: string;
  };
  student?: {
    id: string;
    firstName?: string;
    lastName?: string;
    admissionNumber?: string;
  };
  attachments?: Array<{
    fileAssetId: string;
    fileAsset?: { id: string; originalFilename: string; mimeType: string };
  }>;
  grade?: {
    obtainedMarks?: number | string | null;
    letterGrade?: string | null;
    isFeedbackPublished?: boolean;
  } | null;
  feedbacks?: Array<{
    id: string;
    feedbackText: string;
    isPublished: boolean;
    createdAt: string;
  }>;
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
    attendanceStatus: "PRESENT" | "ABSENT" | "EXEMPT" | "MALPRACTICE";
    remarks: string | null;
    isLocked: boolean;
    marksEntryId: string | null;
  }>;
}
