import type { AttendanceDayStatus } from "@/components/forms/learning-attendance-widgets";

export interface ParentSessionOption {
  startMonth?: string;
  endMonth?: string;
  id: string;
  name: string;
  status: string;
  isCurrent: boolean;
}

export interface ParentDashboardPayload {
  unavailableSections?: string[];
  children: Array<{
    id: string;
    fullName: string;
    admissionNumber: string;
    className: string | null;
    sectionName: string | null;
    branchName: string | null;
    isPrimary: boolean;
    canAccessAttendance: boolean;
    canAccessAcademics: boolean;
    canAccessFees: boolean;
    canAccessDocuments: boolean;
    canReceiveNotifications: boolean;
  }>;
  selectedChild: {
    id: string;
    fullName: string;
    admissionNumber: string;
    className: string | null;
    sectionName: string | null;
    branchName: string | null;
    canAccessAttendance: boolean;
    canAccessAcademics: boolean;
    canAccessFees: boolean;
    canAccessDocuments: boolean;
    canReceiveNotifications: boolean;
  } | null;
  todayAttendance: {
    status: AttendanceDayStatus | string;
    remarks: string | null;
    isLate: boolean;
    overallPercentage: number | null;
    monthPercentage: number | null;
  } | null;
  todayTimetable: ParentTimetableSlot[];
  currentMinutes?: number;
  isHoliday?: boolean;
  isWeekend?: boolean;
  holidayTitle?: string | null;
  upcomingExam: ParentExaminationItem | null;
  homeworkCount: number;
  homework: Array<{
    state?: string;
    id: string;
    title: string;
    dueAt?: string | null;
    subject?: { name: string } | null;
    submissions?: Array<{ status: string }>;
  }>;
  resultsCount: number;
  latestResults: Array<{
    id: string;
    examination?: { name: string } | null;
    percentage?: number | string | null;
    overallGrade?: string | null;
    status?: string | null;
  }>;
  feeSummary: {
    currency?: string;
    totals?: {
      totalInvoicedMinor?: string | number;
      totalCollectedMinor?: string | number;
      totalOutstandingMinor?: string | number;
      totalOverdueMinor?: string | number;
      availableCreditMinor?: string | number;
    };
  } | null;
  meetings: {
    bookings?: Array<{
      id: string;
      studentId: string;
      status: string;
      title: string;
      meetingDate: string;
      startTime: string;
      endTime: string;
      teacherName: string;
      location?: string | null;
    }>;
  } | null;
  announcements: Array<{
    id: string;
    title: string;
    content?: string;
    publishedAt?: string;
    priority?: string;
  }>;
  notices: Array<{
    id: string;
    title: string;
    summary: string | null;
    category: string;
    priority: string;
    createdAt: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    category: string;
    startAt: string;
    venue: string | null;
  }>;
  recentFeedback: Array<{
    id: string;
    assignmentId: string;
    assignmentTitle: string;
    subjectName: string;
    feedbackText: string;
    createdAt: string;
  }>;
  transportHostel?: {
    transport: {
      routeName: string;
      serviceMode: string;
      latestTripStatus: string | null;
      latestTripEvent: string | null;
      liveLocation: {
        available: boolean;
        reason?: string;
        recordedAt?: string;
        freshnessSeconds?: number;
      };
    } | null;
    hostel: {
      hostelName: string;
      roomNumber: string;
      bedCode: string;
    } | null;
  } | null;
}

export interface ParentChildProfileResponse {
  student: {
    id: string;
    name: string;
    admissionNumber: string;
    rollNumber: string | null;
    className: string | null;
    sectionName: string | null;
    academicSessionId: string | null;
    academicSessionName: string | null;
    branchName: string | null;
    dateOfBirth: string | null;
    gender: string | null;
    photoUrl: string | null;
    classTeacher: {
      employeeId: string;
      name: string;
      officialEmail: string | null;
    } | null;
  };
  school: {
    id: string;
    name: string;
    code: string;
    timezone: string;
    logoUrl: string | null;
  };
  guardian: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    occupation: string | null;
    addressSummary: string | null;
  };
  relationship: {
    id: string;
    relationshipType: string;
    isPrimaryContact: boolean;
    canAccessAcademics: boolean;
    canAccessAttendance: boolean;
    canAccessFees: boolean;
    canAccessDocuments: boolean;
    canReceiveNotifications: boolean;
  };
  availableSessions: ParentSessionOption[];
}

export interface ParentTimetableSlot {
  id: string;
  periodOrder: number;
  periodLabel: string;
  isBreak: boolean;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  subjectId: string | null;
  subjectName: string;
  subjectCode: string;
  teacherName: string | null;
  roomName: string | null;
  isCancelled: boolean;
  overrideReason: string | null;
  isCurrentPeriod: boolean;
}

export interface ParentTimetableResponse {
  dateIso: string;
  todayDate: string;
  className: string;
  sectionName: string | null;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: ParentTimetableSlot[];
  weekDays: Array<{
    dateIso: string;
    weekday: number;
    isHoliday: boolean;
    holidayTitle: string | null;
    isWeekend: boolean;
    slots: ParentTimetableSlot[];
  }>;
}

export interface ParentAttendanceDetailResponse {
  studentId: string;
  studentName: string;
  month: string;
  todayDate: string;
  todayStatus: AttendanceDayStatus;
  todayRemarks: string | null;
  todayIsLate: boolean;
  availableSessions: ParentSessionOption[];
  academicSessionId: string;
  monthSummary: {
    halfDay?: number;
    present: number;
    absent: number;
    leave: number;
    late: number;
    unmarked: number;
    percentage: number | null;
  };
  overallPercentage: number | null;
  days: Array<{
    date: string;
    status: AttendanceDayStatus;
    isLate?: boolean;
    lateMinutes?: number | null;
    remarks?: string | null;
  }>;
  holidays: Array<{
    title: string;
    startDate: string;
    endDate: string;
    isWorkingOverride: boolean;
  }>;
}

export interface ParentLeaveOverviewResponse {
  categories?: Array<{ id: string; code: string; name: string; allowHalfDay?: boolean }>;
  leaveTypes?: Array<{ id: string; code: string; name: string; allowHalfDay?: boolean }>;
  applications: Array<{
    id: string;
    studentId?: string;
    studentName?: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    unitDuration?: string;
    calculatedDays?: number;
    reason: string;
    status: string;
    schoolResponse?: string | null;
  }>;
}

export interface ParentAcademicsResponse {
  studentId: string;
  academicSessionId: string;
  availableSessions: ParentSessionOption[];
  subjects: Array<{
    id: string;
    name: string;
    code: string;
    teacherName: string | null;
    syllabusCompletionPercent: number | null;
    latestPercentage: number | null;
    latestGrade: string | null;
  }>;
  assignmentStats: {
    total: number;
    submitted: number;
    reviewed: number;
    overdue: number;
  };
  recentRemarks: Array<{
    id: string;
    role: string;
    text: string;
  }>;
  publishedResultsTrend: Array<{
    status?: string;
    examinationId: string;
    examinationName: string;
    percentage: number;
    overallGrade: string | null;
    obtainedMarksTotal: number;
    maxMarksTotal: number;
    startDate: string;
  }>;
}

export interface ParentHomeworkListItem {
  id: string;
  title: string;
  assignmentType?: string;
  submissionMode?: string;
  maxMarks?: number | string | null;
  assignedDate?: string | null;
  dueAt?: string | null;
  subject?: { id?: string; name: string; code?: string } | null;
  createdByEmployee?: { displayName: string } | null;
  submissions?: Array<{
    id: string;
    status: string;
    submittedAt?: string | null;
    isLate?: boolean;
    grade?: {
      obtainedMarks?: number | string | null;
      letterGrade?: string | null;
      isFeedbackPublished?: boolean;
    } | null;
  }>;
}

export interface ParentHomeworkDetail {
  id: string;
  title: string;
  instructions: string;
  assignmentType: string;
  submissionMode: string;
  maxMarks: number | null;
  assignedDate: string;
  dueAt: string;
  allowLateSubmission: boolean;
  subject: { id: string; name: string; code: string };
  teacherName: string | null;
  attachments: Array<{
    fileAssetId: string;
    filename: string;
    mimeType: string;
    downloadUrl: string;
  }>;
  submission: {
    status: string;
    submittedAt: string | null;
    isLate: boolean;
    textResponse: string | null;
    externalRefUrl: string | null;
    attachments: Array<{
      fileAssetId: string;
      filename: string;
      mimeType: string;
      downloadUrl: string;
    }>;
    publishedGrade: {
      obtainedMarks: number | null;
      maxMarks: number | null;
      letterGrade: string | null;
      publishedAt: string | null;
    } | null;
    publishedFeedback: Array<{
      id: string;
      text: string;
      createdAt: string;
    }>;
  } | null;
}

export interface ParentExaminationItem {
  id: string;
  name: string;
  code: string;
  status: string;
  termName: string | null;
  examTypeName: string | null;
  startDate: string;
  endDate: string;
  instructions: string | null;
  schedules: Array<{
    id: string;
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    examDate: string;
    startMinute: number;
    endMinute: number;
    sessionSlot: string;
    roomName: string | null;
    instructions: string | null;
  }>;
  admitCard: {
    id: string;
    cardNumber: string;
    downloadUrl: string;
  } | null;
  publishedResult: {
    status?: string;
    obtainedMarksTotal: number;
    maxMarksTotal: number;
    percentage: number;
    overallGrade: string | null;
    subjectResults: Array<{
      subjectId: string;
      status?: string;
      isMissingAssessment?: boolean;
      subjectName: string;
      obtainedMarks: number;
      maxMarks: number;
      grade: string | null;
      remarks: string | null;
    }>;
  } | null;
  reportCard: {
    id: string;
    reportCardNumber: string;
    issuedAt: string;
    pdfUrl: string;
  } | null;
}

export interface ParentExaminationsResponse {
  academicSessionId: string;
  availableSessions: ParentSessionOption[];
  examinations: ParentExaminationItem[];
}

export interface ParentFeeLedgerPayload {
  currency: string;
  student: {
    id: string;
    admissionNumber: string;
    name: string;
    className: string;
    sectionName: string | null;
    branchName: string;
  };
  totals: {
    totalInvoicedMinor: string | number;
    totalCollectedMinor: string | number;
    availableCreditMinor: string | number;
    totalOutstandingMinor: string | number;
    totalOverdueMinor: string | number;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    billingPeriodKey?: string | null;
    dueDate: string;
    subtotalMinor?: string | number;
    discountMinor?: string | number;
    totalMinor?: string | number;
    paidMinor: string | number;
    outstandingMinor: string | number;
    derivedStatus?: string;
    status: string;
    daysOverdue?: number;
  }>;
  payments: Array<{
    id: string;
    paymentNumber?: string;
    amountMinor: string | number;
    method?: string;
    status: string;
    verifiedAt?: string | null;
    claimedAt?: string | null;
    receipt?: {
      id: string;
      receiptNumber: string;
      cancelledAt?: string | null;
      issuedAt?: string;
    } | null;
  }>;
  onlinePaymentOrders?: Array<{
    id: string;
    provider: "RAZORPAY" | "CASHFREE";
    providerOrderId: string | null;
    providerPaymentId?: string | null;
    amountMinor: string | number;
    currency: string;
    status: string;
    createdAt: string;
    expiresAt: string;
  }>;
  onlinePaymentProviders?: Array<"RAZORPAY" | "CASHFREE">;
}

export interface ParentFeeStructureResponse {
  studentId: string;
  assignments: Array<{
    id: string;
    status: string;
    structureName: string;
    currency: string;
    effectiveFrom: string;
    effectiveTo: string | null;
    items: Array<{
      id: string;
      categoryId: string;
      categoryName: string;
      categoryCode: string;
      amountMinor: string;
      optional: boolean;
      refundPolicy: string;
    }>;
    installments: Array<{
      id: string;
      label: string;
      dueDate: string;
      amountMinor: string;
      gracePeriodDays: number;
      lateFeeEligible: boolean;
    }>;
    lateFeeRule: {
      name: string;
      calculationKind: string;
      fixedAmountMinor: string | null;
      dailyAmountMinor: string | null;
      basisPoints: number | null;
      gracePeriodDays: number;
    } | null;
  }>;
  concessions: Array<{
    id: string;
    name: string;
    discountKind: string;
    amountMinor: string | null;
    basisPoints: number | null;
  }>;
}

export interface ParentMessagesOverviewResponse {
  studentId: string;
  teachers: Array<{
    employeeId: string;
    name: string;
    roleLabel: string;
    subjects: string[];
    officialEmail: string | null;
  }>;
  threads: Array<{
    id: string;
    subject: string | null;
    status: string;
    teacherName: string;
    teacherEmployeeId: string | null;
    lastMessagePreview: string;
    lastMessageAt: string;
    lastFromSchool: boolean;
  }>;
}

export interface ParentMessageThreadResponse {
  id: string;
  subject: string | null;
  status: string;
  teacherName: string;
  messages: Array<{
    id: string;
    senderKind: "PARENT" | "TEACHER";
    senderLabel: string;
    body: string;
    sentAt: string;
  }>;
}

export interface ParentMeetingsResponse {
  children: Array<{ id: string; name: string; admissionNumber: string }>;
  slots: Array<{
    id: string;
    meetingId: string;
    title: string;
    meetingDate: string;
    location: string | null;
    teacherName: string;
    startTime: string;
    endTime: string;
  }>;
  bookings: Array<{
    id: string;
    meetingId: string;
    studentId: string;
    status: string;
    title: string;
    meetingDate: string;
    location: string | null;
    teacherName: string;
    startTime: string;
    endTime: string;
    createdAt: string;
    canCancel: boolean;
    notes?: string | null;
  }>;
}

export interface ParentLibraryResponse {
  studentId: string;
  hasMembership: boolean;
  loans: Array<{
    id: string;
    bookTitle: string;
    barcode: string;
    status: string;
    issuedAt: string;
    dueAt: string;
    returnedAt: string | null;
    isOverdue: boolean;
    fineQuotedMinor: string;
    renewalCount: number;
    canRenew: boolean;
  }>;
}

export interface ParentTransportHostelResponse {
  studentId: string;
  transport: {
    available: boolean;
    routeName: string;
    routeCode: string;
    vehicleNumber: string | null;
    vehicleName: string | null;
    pickupPoint: string | null;
    pickupTime: string | null;
    dropoffPoint: string | null;
    dropoffTime: string | null;
    serviceMode: string;
    latestTripStatus: string | null;
    recentEvents: Array<{
      id: string;
      eventType: string;
      occurredAt: string;
    }>;
    liveTracking: {
      available: boolean;
      recordedAt?: string;
      reason?: string;
    };
  } | null;
  hostel: {
    available: boolean;
    allocationId: string;
    hostelName: string;
    buildingName: string | null;
    roomNumber: string;
    bedCode: string;
    leaveRequests: Array<{
      id: string;
      destination: string;
      reason: string;
      departureAt: string;
      returnBy: string;
      status: string;
      decisionReason: string | null;
    }>;
    attendanceSummary?: Array<{ date: string; session: string; status: string }>;
    messMenu?: Array<{
      id: string;
      title: string;
      date: string | null;
      meal: string | null;
      items: string | null;
    }>;
    hostelNotices?: Array<{ id: string; title: string; createdAt: string; priority: string }>;
  } | null;
}

export interface ParentDocumentsResponse {
  studentId: string;
  idCard: {
    id: string;
    cardNumber: string;
    status: string;
    studentName: string;
    admissionNumber: string;
    className: string | null;
    sectionName: string | null;
    rollNumber: string | null;
    schoolName: string;
    issuedAt: string;
    expiresAt: string | null;
    hasPdf: boolean;
    pdfUrl: string | null;
  } | null;
  certificates: Array<{
    id: string;
    title: string;
    certificateType: string;
    certificateNumber: string;
    issuedAt: string;
    mimeType: string;
    pdfUrl: string | null;
  }>;
  reportCards: Array<{
    id: string;
    title: string;
    issuedAt: string;
    mimeType: string;
    pdfUrl: string;
  }>;
  admitCards: Array<{
    id: string;
    title: string;
    issuedAt: string;
    mimeType: string;
    pdfUrl: string;
  }>;
  feeReceipts: Array<{
    id: string;
    title: string;
    amountMinor: string;
    issuedAt: string;
    mimeType: string;
    pdfUrl: string;
  }>;
  documents: Array<{
    id: string;
    title: string;
    category: string;
    createdAt: string;
    fileAssetId: string;
    mimeType: string;
    downloadUrl: string;
  }>;
}

export interface ParentCalendarResponse {
  month: string;
  todayDate: string;
  items: Array<{
    id: string;
    kind: "HOLIDAY" | "EVENT" | "EXAMINATION" | "PTM";
    title: string;
    startDate: string;
    endDate: string;
    subtitle: string | null;
  }>;
}
