export interface StudentAcademicSessionItem {
  id: string;
  name: string;
  code: string;
  status: string;
  isCurrent: boolean;
  isLocked: boolean;
  isArchived: boolean;
  className: string;
  sectionName: string | null;
  rollNumber: string | null;
  enrollmentStatus: string;
}

export interface StudentGuardianSummary {
  fullName: string;
  relationship: string;
  isPrimaryContact: boolean;
  preferredContactMethod: string;
}

export interface StudentExtendedProfile {
  studentId: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolTimezone: string;
  hasSchoolLogo: boolean;
  schoolLogoUrl: string | null;
  hasPhoto: boolean;
  photoUrl: string | null;
  name: string;
  admissionNumber: string;
  rollNumber: string | null;
  studentStatus: string;
  admissionDate: string;
  branchId: string | null;
  branchName: string | null;
  academicSessionId: string | null;
  academicSession: string | null;
  isArchivedSession: boolean;
  availableSessions: StudentAcademicSessionItem[];
  classId: string | null;
  className: string | null;
  sectionId: string | null;
  sectionName: string | null;
  enrollmentStatus: string | null;
  email: string | null;
  username: string | null;
  bloodGroup: string | null;
  guardians: StudentGuardianSummary[];
}

export interface StudentTimetableSlot {
  id: string;
  periodOrder: number;
  periodLabel: string;
  slotType: string;
  isBreak: boolean;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  subjectId: string | null;
  subjectName: string;
  subjectCode: string | null;
  colorHex: string | null;
  teacherId: string | null;
  teacherName: string | null;
  roomCode: string | null;
  roomName: string | null;
  activityType: string;
  isCurrentPeriod: boolean;
  onlineJoinUrl?: string | null;
  activeOverride: {
    overrideType: string;
    reason: string;
    substituteTeacherName: string | null;
  } | null;
  start_time: string;
  end_time: string;
  subject_name: string;
  teacher_name: string | null;
  room_code: string | null;
}

export interface StudentExamSlotOnDay {
  id: string;
  examinationId: string;
  examinationName: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  startMinute: number;
  endMinute: number;
  durationMinutes: number;
  roomName: string | null;
  roomCode: string | null;
}

export interface StudentTimetableDay {
  date: string;
  weekday: number;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: StudentTimetableSlot[];
  examSchedules: StudentExamSlotOnDay[];
}

export interface StudentTimetableResponse {
  date: string;
  weekday: number;
  timezone: string;
  currentTime: string;
  currentMinutesOfDay: number;
  className: string | null;
  sectionName: string | null;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: StudentTimetableSlot[];
  examSchedules: StudentExamSlotOnDay[];
  weekDays: StudentTimetableDay[];
}

export type StudentScheduleState =
  | "HOLIDAY"
  | "WEEKEND"
  | "EXAM_PERIOD"
  | "BEFORE_SCHOOL"
  | "IN_SCHOOL"
  | "AFTER_SCHOOL"
  | "NO_CLASSES";

export interface StudentHomeworkSubmission {
  id: string;
  status: string;
  textResponse?: string | null;
  externalRefUrl?: string | null;
  submittedAt: string | null;
  isLate?: boolean;
  attachments?: Array<{
    id: string;
    fileAssetId: string;
    fileAsset?: {
      id: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
    } | null;
  }>;
  grade: {
    obtainedMarks: string | number | null;
    maxMarksSnapshot: string | number | null;
    letterGrade: string | null;
    isFeedbackPublished?: boolean;
  } | null;
  feedbacks: Array<{
    id: string;
    feedbackText: string;
    createdAt: string;
    fileAsset?: {
      id: string;
      originalFilename: string;
      mimeType: string;
    } | null;
  }>;
}

export interface StudentHomeworkItem {
  id: string;
  title: string;
  instructions: string;
  assignmentType: string;
  isDailyHomework: boolean;
  submissionMode: string;
  assignedDate?: string | null;
  dueAt: string | null;
  availableFrom: string | null;
  maxMarks: number | string | null;
  allowLateSubmission: boolean;
  allowResubmission: boolean;
  subject: { id: string; name: string; code: string };
  academicClass: { id: string; name: string };
  attachments?: Array<{
    id: string;
    label: string;
    fileAssetId: string;
    fileAsset?: {
      id: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
    } | null;
  }>;
  submissions: StudentHomeworkSubmission[];
}

export interface StudentNoticeItem {
  id: string;
  source: "ANNOUNCEMENT" | "NOTICE";
  title: string;
  summary: string;
  content: string;
  category: string;
  priority: string;
  requiresAck: boolean;
  isAcknowledged: boolean;
  publishedAt: string;
  attachments: string[];
}

export interface StudentEventItem {
  id: string;
  title: string;
  summary: string;
  category: string;
  venue: string | null;
  timezone: string;
  startAt: string;
  endAt: string | null;
  featured: boolean;
}

export interface StudentResultItem {
  id: string;
  examinationId: string;
  obtainedMarksTotal: number | string;
  maxMarksTotal: number | string;
  percentage: number | string;
  overallGrade: string | null;
  gpa?: number | null;
  status: string;
  rankInClass?: number | null;
  rankInSection?: number | null;
  examination: {
    id: string;
    code: string;
    name: string;
    status: string;
    termName?: string | null;
    examTypeName?: string | null;
    startDate?: string;
    rankingEnabled?: boolean;
  };
  academicClass: { id: string; name: string };
  remarks?: Array<{ id: string; role: string; text: string }>;
  subjectResults: Array<{
    id: string;
    subject: { id: string; code: string; name: string; colorHex?: string };
    obtainedMarks: number | string;
    maxMarks: number | string;
    percentage?: number | string;
    grade: string | null;
    status?: string;
    remark?: string | null;
  }>;
}

export interface StudentDashboardData {
  profile: StudentExtendedProfile;
  schoolTimezone: string;
  todayDate: string;
  currentTime: string;
  scheduleState: StudentScheduleState;
  todayHolidayName: string | null;
  activeExamPeriod: { id: string; name: string; startDate: string; endDate: string } | null;
  nextClass: StudentTimetableSlot | null;
  todayClasses: StudentTimetableSlot[];
  todayExamSchedules: StudentExamSlotOnDay[];
  pendingHomeworkCount: number;
  pendingHomework: StudentHomeworkItem[];
  upcomingExaminations: Array<{
    id: string;
    title: string;
    startDate: string;
    endDate: string;
    bucket?: string;
    hasAdmitCard?: boolean;
  }>;
  upcomingEvents: StudentEventItem[];
  attendanceSummary: {
    todayStatus: string;
    recordedDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    lateDays: number;
    unmarkedDays: number;
    percentage: number | null;
  };
  publishedResultsCount: number;
  latestResults: StudentResultItem[];
  announcements: StudentNoticeItem[];
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    category: string;
    status: string;
    actionHref?: string | null;
    createdAt: string;
  }>;
  unreadNotificationCount: number;
  libraryReminders: Array<{ id: string; title: string; dueAt: string; status: string }>;
  hasTransport: boolean;
  hasHostel: boolean;
  hasFeesAccess: boolean;
  unavailableSections?: string[];
}

export interface StudentSubjectItem {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: string;
  colorHex: string;
  description: string | null;
  teachers: Array<{ id: string; name: string; officialEmail: string | null }>;
  courseId: string | null;
  coursesCount: number;
  publishedLessonsCount: number;
  studentCompletedLessonsCount: number;
  materialsCount: number;
  pendingAssignmentsCount: number;
  totalAssignmentsCount: number;
  quizzesCount: number;
  syllabus: {
    id: string;
    title: string;
    teacherReportedPct: number | null;
    chapters: Array<{
      id: string;
      chapterNumber: number;
      title: string;
      description: string | null;
      teacherStatus: string;
      teacherCompletedTopics: number;
      totalTopics: number;
      topics: Array<{ id: string; title: string }>;
    }>;
  } | null;
}

export interface StudentCourseItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  subjectId: string;
  subject: { id: string; name: string; code: string };
  lessons: Array<{
    id: string;
    title: string;
    summary: string | null;
    displayOrder: number;
    chapterId: string | null;
    publishedAt: string | null;
    opened: boolean;
    completed: boolean;
  }>;
}

export interface StudentMaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialKind: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  chapterId: string | null;
  chapterTitle: string | null;
  externalUrl: string | null;
  fileAssetId: string | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  publishedAt: string | null;
  streamUrl: string | null;
}

export interface StudentTeacherItem {
  id: string;
  name: string;
  officialEmail: string | null;
  isClassTeacher: boolean;
  className: string;
  sectionName: string | null;
  subjects: Array<{ id: string; name: string; code: string }>;
}

export interface StudentAcademicsResponse {
  academicSessionId: string | null;
  isArchivedSession: boolean;
  className: string | null;
  sectionName: string | null;
  subjects: StudentSubjectItem[];
  teachers: StudentTeacherItem[];
  courses: StudentCourseItem[];
  materials: StudentMaterialItem[];
}

export interface StudentLessonDetail {
  id: string;
  title: string;
  summary: string | null;
  courseId: string;
  courseTitle: string;
  subject: { id: string; name: string; code: string };
  chapter: { id: string; title: string; chapterNumber: number } | null;
  topic: { id: string; title: string } | null;
  publishedAt: string | null;
  revisionNumber: number;
  blocks: Array<{
    id?: string;
    type?: string;
    blockType?: string;
    title?: string;
    text?: string;
    body?: string;
    content?: string;
    url?: string;
    caption?: string;
  }>;
  resources: Array<{
    id: string;
    title: string;
    resourceKind: string;
    externalUrl: string | null;
    fileAssetId: string | null;
    fileName: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
    durationSeconds: number | null;
  }>;
  progress: {
    opened: boolean;
    firstOpenedAt: string | null;
    completed: boolean;
    completedAt: string | null;
  };
  prevLessonId: string | null;
  prevLessonTitle: string | null;
  nextLessonId: string | null;
  nextLessonTitle: string | null;
}

export interface StudentAttendanceResponse {
  academicSessionId: string | null;
  isArchivedSession: boolean;
  yearMonth: string;
  todayDate: string;
  todayStatus: string;
  policyName: string;
  correctionWindowDays: number;
  canStudentApplyLeave: boolean;
  overall: {
    percentage: number | null;
    recordedDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    lateDays: number;
    halfDays: number;
    unmarkedDays: number;
  };
  monthly: {
    percentage: number | null;
    calendarDays: Array<{
      date: string;
      weekday: number;
      status: string;
      recordId: string | null;
      isLate: boolean;
      lateMinutes: number;
      remarks: string | null;
      holidayTitle: string | null;
      canRequestCorrection: boolean;
    }>;
  };
  recent: Array<{
    id: string;
    date: string;
    status: string;
    isLate: boolean;
    lateMinutes: number;
    remarks: string | null;
  }>;
  corrections: Array<{
    id: string;
    attendanceDate: string;
    previousStatus: string;
    requestedStatus: string;
    reason: string;
    status: string;
    reviewNotes: string | null;
    createdAt: string;
  }>;
  leaves: Array<{
    id: string;
    leaveTypeName: string;
    startDate: string;
    endDate: string;
    unitDuration: string;
    reason: string | null;
    status: string;
    createdAt: string;
  }>;
}

export interface StudentExaminationItem {
  id: string;
  code: string;
  name: string;
  status: string;
  bucket: "UPCOMING" | "ACTIVE" | "COMPLETED";
  startDate: string;
  endDate: string;
  termName: string | null;
  examTypeName: string | null;
  instructions: string | null;
  eligible: boolean;
  seatNumber: string | null;
  seatHall: string | null;
  admitCard: {
    id: string;
    cardNumber: string;
    issuedAt: string;
    pdfUrl: string;
  } | null;
  hasPublishedResult: boolean;
  subjects: Array<{
    id: string;
    name: string;
    code: string;
    maxMarks: number;
    passingMarks: number;
  }>;
  schedule: Array<{
    id: string;
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    examDate: string;
    startMinute: number;
    endMinute: number;
    durationMinutes: number;
    sessionSlot: string;
    roomName: string | null;
    roomCode: string | null;
    instructions: string | null;
  }>;
  preparation: {
    syllabuses: Array<{
      id: string;
      title: string;
      subjectName: string;
      chapters: Array<{ id: string; chapterNumber: number; title: string }>;
    }>;
    materials: Array<{
      id: string;
      title: string;
      materialKind: string;
      subjectId: string;
      fileAssetId: string | null;
    }>;
    practiceQuizzes: Array<{
      id: string;
      title: string;
      subjectId: string;
      durationMinutes: number;
      maxMarks: number;
    }>;
  };
}

export interface StudentResultsResponse {
  academicSessionId: string | null;
  isArchivedSession: boolean;
  availableSessions: StudentAcademicSessionItem[];
  results: StudentResultItem[];
  reportCards: Array<{
    id: string;
    issuedAt: string;
    examination: { id: string; name: string; code: string; startDate: string };
    resultVersion: { isPublished: boolean };
    pdfUrl: string;
  }>;
}

export interface StudentIdCardAndCertsResponse {
  idCard: {
    id: string;
    cardNumber: string;
    status: string;
    qrReferenceCode: string;
    orientation: "PORTRAIT" | "LANDSCAPE";
    primaryColorHex: string;
    accentColorHex: string;
    headerText: string;
    footerText: string;
    schoolName: string;
    schoolLogoUrl: string | null;
    studentName: string;
    admissionNumber: string;
    rollNumber: string | null;
    className: string | null;
    sectionName: string | null;
    branchName: string | null;
    academicSession: string | null;
    photoUrl: string | null;
    issuedAt: string;
    expiresAt: string | null;
    hasPdf: boolean;
    pdfUrl: string | null;
  } | null;
  certificates: Array<{
    id: string;
    certificateNumber: string;
    certificateType: string;
    status: string;
    signatoryName: string;
    signatoryTitle: string;
    issuedDate: string | null;
    hasPdf: boolean;
    pdfUrl: string | null;
  }>;
  certificateRequests: Array<{
    id: string;
    subject: string;
    description: string;
    status: string;
    resolutionNotes: string | null;
    createdAt: string;
  }>;
}

export interface StudentCampusResponse {
  library: {
    memberId: string | null;
    loans: Array<{
      id: string;
      title: string;
      barcode: string;
      issuedAt: string;
      dueAt: string;
      status: string;
      isOverdue: boolean;
      renewalCount: number;
      maxRenewals: number;
      canRenew: boolean;
    }>;
    reservations: Array<{
      id: string;
      editionId: string;
      title: string;
      status: string;
      queuePosition: number;
      createdAt: string;
    }>;
    catalog: Array<{
      id: string;
      title: string;
      authors: string | null;
      categoryName: string | null;
      isbn13: string | null;
      editionId: string | null;
      libraryId: string | null;
      editionCount: number;
      totalCopies: number;
      availableCopies: number;
      canReserve: boolean;
    }>;
  };
  transport: {
    routeName: string;
    routeCode: string;
    vehicleNo: string | null;
    vehicleName: string | null;
    serviceMode: string;
    pickupStopName: string | null;
    dropStopName: string | null;
    pickupTime: string | null;
    dropTime: string | null;
    recentTrips: Array<{ id: string; tripDate: string; direction: string; status: string }>;
    lastTrackingUpdate: string | null;
  } | null;
  hostel: {
    hostelName: string;
    roomNumber: string;
    bedCode: string;
    leaveRequests: Array<{
      id: string;
      reason: string;
      status: string;
      departureAt: string;
      returnBy: string;
    }>;
    attendanceSummary?: Array<{ date: string; session: string; status: string }>;
    messMenu?: Array<{ id: string; title: string; date: string | null; meal: string | null; items: string | null }>;
    hostelNotices?: Array<{ id: string; title: string; createdAt: string; priority: string }>;
  } | null;
}

export interface StudentFeesResponse {
  allowedByPolicy: boolean;
  reason: string | null;
  currency: string;
  outstandingMinor: number;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    billingPeriodKey: string;
    currency: string;
    dueDate: string;
    totalMinor: number;
    paidMinor: number;
    balanceMinor: number;
    status: string;
  }>;
  payments: Array<{
    id: string;
    amountMinor: number;
    currency: string;
    method: string;
    status: string;
    claimedAt: string;
  }>;
  receipts: Array<{
    id: string;
    receiptNumber: string;
    issuedAt: string;
    hasPdf: boolean;
  }>;
}

export interface PersonalPlannerTask {
  id: string;
  userId: string;
  schoolId: string;
  title: string;
  subjectLabel?: string;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

export interface LocalHomeworkDraft {
  assignmentId: string;
  userId: string;
  schoolId: string;
  responseText: string;
  externalRefUrl: string;
  attachmentAssetIds: string[];
  attachmentNames: Array<{ id: string; name: string }>;
  updatedAt: string;
  pendingSync: boolean;
}
