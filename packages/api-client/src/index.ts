export type PortalApiEnvelope<T> = {
  data: T | null;
  error: { code: string; message: string } | null;
};

export class PortalApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "PortalApiError";
  }
}

function assertSameOriginApiPath(path: string): void {
  if (!path.startsWith("/api/v1/") || path.startsWith("//")) {
    throw new TypeError("Portal API requests must use a same-origin /api/v1/ path.");
  }
  const parsed = new URL(path, "https://arclivo.invalid");
  if (parsed.origin !== "https://arclivo.invalid") {
    throw new TypeError("Portal API requests must remain on the current origin.");
  }
}

export function createPortalApiClient(fetcher: typeof fetch = fetch) {
  async function request<T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    options: { signal?: AbortSignal; body?: unknown } = {},
  ): Promise<T> {
    assertSameOriginApiPath(path);
    const hasBody = method !== "GET" && options.body !== undefined;
    const response = await fetcher(path, {
      method,
      signal: options.signal,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        accept: "application/json",
        ...(hasBody ? { "content-type": "application/json" } : {}),
      },
      ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
    });
    let envelope: PortalApiEnvelope<T> | null = null;
    try {
      envelope = (await response.json()) as PortalApiEnvelope<T>;
    } catch {
      // Convert non-JSON and empty API errors into a stable client error.
    }
    if (!response.ok || !envelope || envelope.error || envelope.data === null) {
      throw new PortalApiError(
        envelope?.error?.message ?? "The request could not be completed.",
        response.status,
        envelope?.error?.code ?? "API_REQUEST_FAILED",
      );
    }
    return envelope.data;
  }

  return {
    get<T>(path: string, options?: { signal?: AbortSignal }) {
      return request<T>("GET", path, options);
    },
    post<T>(path: string, body: unknown, options?: { signal?: AbortSignal }) {
      return request<T>("POST", path, { ...options, body });
    },
    patch<T>(path: string, body: unknown, options?: { signal?: AbortSignal }) {
      return request<T>("PATCH", path, { ...options, body });
    },
    delete<T>(path: string, options?: { signal?: AbortSignal }) {
      return request<T>("DELETE", path, options);
    },
    async download(path: string, options?: { signal?: AbortSignal }) {
      assertSameOriginApiPath(path);
      const response = await fetcher(path, {
        method: "GET",
        signal: options?.signal,
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) {
        throw new PortalApiError(
          "The private download could not be completed.",
          response.status,
          "DOWNLOAD_FAILED",
        );
      }
      return response.blob();
    },
  };
}

export const portalApi = createPortalApiClient();

export const MOBILE_API_VERSION = "1.0" as const;

export type MobilePlatform = "ANDROID" | "IOS";
export type MobileReleaseChannel = "development" | "preview" | "production";
export type MobileWorkspaceRole = "STUDENT" | "PARENT" | "TEACHER" | "EMPLOYEE" | "ADMIN";
export type MobileSupportedLocale = "en" | "hi";

export interface PaginatedResult<T> {
  items: T[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
}

export interface MobilePublicConfig {
  platform: MobilePlatform;
  channel: MobileReleaseChannel;
  supportedApiVersion: string;
  minSupportedVersion: string;
  recommendedVersion: string;
  latestBuildNumber: number;
  maintenance: {
    enabled: boolean;
    message: string | null;
    affectedServices: string[];
  };
  approvedUrls: {
    portalOrigin: string;
    privacyPolicyUrl: string;
    supportUrl: string;
    statusUrl: string;
  };
  supportedLocales: readonly MobileSupportedLocale[];
}

export interface MobileTokenBundle {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  absoluteExpiresAt: string;
}

export interface MobileAuthSessionInfo {
  sessionId: string;
  userId: string;
  schoolId: string | null;
  membershipId: string | null;
  branchId: string | null;
  roleNames: string[];
  locale: string;
}

export interface MobileAuthResponse {
  authenticated: boolean;
  requiresTwoFactor?: boolean;
  challengeToken?: string;
  tokens?: MobileTokenBundle;
  session?: MobileAuthSessionInfo;
}

export interface MobileOperationalRoles {
  librarian: boolean;
  transport: boolean;
  hostel: boolean;
  inventory: boolean;
  reception: boolean;
}

export interface MobileBootstrapPayload {
  user: {
    id: string;
    fullName: string;
    email: string | null;
    initials: string;
    twoFactorVerified: boolean;
    requiresTwoFactor: boolean;
    sessionId: string;
    sessionExpiresAt: string;
  };
  school: {
    id: string;
    name: string;
    shortName: string | null;
    code: string;
    slug: string;
    status: string;
    logoUrl: string | null;
    accentColorHex: string | null;
    darkAccentColorHex: string | null;
    defaultLanguage: MobileSupportedLocale;
    timezone: string;
    currency: string;
  };
  branch: {
    currentBranch: { id: string; name: string; code: string | null } | null;
    authorizedBranches: Array<{ id: string; name: string; code: string | null }>;
    canSwitchBranch: boolean;
    canViewAllBranches: boolean;
  };
  academicSession: {
    currentSession: { id: string; name: string; isCurrent: boolean } | null;
    availableSessions: Array<{ id: string; name: string; isCurrent: boolean }>;
    isHistorical: boolean;
    isLocked: boolean;
  };
  workspaces: {
    schools: Array<{
      schoolId: string;
      schoolName: string;
      schoolCode: string;
      shortName: string | null;
      logoUrl: string | null;
      membershipId: string;
      roleNames: string[];
      isCurrent: boolean;
    }>;
    availableRoles: MobileWorkspaceRole[];
    operationalRoles: MobileOperationalRoles;
    identities: {
      student: { id: string; admissionNumber: string; className?: string | null; sectionName?: string | null } | null;
      employee: { id: string; employeeCode: string; designation?: string | null; department?: string | null } | null;
      children: Array<{
        id: string;
        fullName: string;
        admissionNumber: string;
        className?: string | null;
        sectionName?: string | null;
        can_access_academics: boolean;
        can_access_attendance?: boolean;
        can_access_documents?: boolean;
        can_access_fees: boolean;
        can_receive_notices: boolean;
        is_primary: boolean;
      }>;
    };
    roleNames: string[];
    roleKeys?: string[];
  };
  capabilities: {
    permissions: string[];
    scopedPermissions?: string[];
    enabledFeatures: string[];
    policyVersion?: number;
    planVersion?: number;
    mobilePolicy: {
      biometricLockAllowed: boolean;
      offlineDraftsEnabled: boolean;
      lowBandwidthDefault: boolean;
      pushNotificationsEnabled: boolean;
    };
  };
  unreadNotificationCount: number;
}

export type MobileSyncOperationType =
  | "HOMEWORK_DRAFT"
  | "TEACHER_ATTENDANCE_DRAFT"
  | "TRANSPORT_PRETRIP_DRAFT"
  | "TRANSPORT_PASSENGER_BATCH"
  | "DRIVER_OFFLINE_RECORD"
  | "EXAM_ATTENDANCE_DRAFT"
  | "EXAM_MARKS_DRAFT"
  | "EXAM_CONTROLLER_DRAFT"
  | "INVENTORY_COUNT_DRAFT"
  | "INVENTORY_MAINTENANCE_DRAFT"
  | "INVENTORY_MANAGER_DRAFT";
export type MobileSyncOperationState =
  | "LOCAL_DRAFT"
  | "PENDING_SYNC"
  | "SYNCING"
  | "SYNCED"
  | "CONFLICT"
  | "REJECTED"
  | "CANCELLED";

export interface MobileSyncOperationRequest {
  localOperationId: string;
  idempotencyKey: string;
  operationType: MobileSyncOperationType;
  resourceId: string;
  expectedVersion: number;
  clientCreatedAt: string;
  payload: Record<string, unknown>;
}

export interface MobileSyncOperationOutcome {
  localOperationId: string;
  idempotencyKey: string;
  status: Exclude<MobileSyncOperationState, "LOCAL_DRAFT" | "PENDING_SYNC" | "SYNCING">;
  serverVersion?: number | null;
  code?: string;
  message?: string;
  conflictReason?: string;
  rejectedReason?: string;
  syncedAt?: string;
}

export type MobileQrKind =
  | "AUTO"
  | "LIBRARY_COPY"
  | "ASSET"
  | "STUDENT_ID"
  | "EMPLOYEE_ID"
  | "VISITOR_PASS"
  | "GATE_PASS";

export interface MobileQrVerificationResult {
  verified: boolean;
  kind: MobileQrKind | "UNKNOWN";
  requiresStaffIdentityCheck: boolean;
  notice?: string;
  record: Record<string, unknown> | null;
}

export const MOBILE_ENDPOINTS = {
  discoverSchool: "/api/auth/discover",
  config: "/api/v1/mobile/config",
  login: "/api/v1/mobile/auth/login",
  twoFactor: "/api/v1/mobile/auth/two-factor",
  refresh: "/api/v1/mobile/auth/refresh",
  logout: "/api/v1/mobile/auth/logout",
  acceptInvitation: "/api/v1/mobile/auth/accept-invitation",
  requestRecovery: "/api/v1/mobile/auth/recovery/request",
  confirmRecovery: "/api/v1/mobile/auth/recovery/confirm",
  me: "/api/v1/mobile/me",
  workspaces: "/api/v1/mobile/workspaces",
  switchSchool: "/api/v1/school/workspace/switch-school",
  switchBranch: "/api/v1/school/workspace/switch-branch",
  switchSession: "/api/v1/school/workspace/switch-session",
  schoolSetup: "/api/v1/school/setup",
  sessions: "/api/v1/school/settings/security/sessions",
  registerDevice: "/api/v1/mobile/devices/register",
  revokeDevice: "/api/v1/mobile/devices/revoke",
  registerPush: "/api/v1/mobile/push/register",
  unregisterPush: "/api/v1/mobile/push/unregister",
  sync: "/api/v1/mobile/sync",
  diagnostics: "/api/v1/mobile/diagnostics",
  verifyQr: "/api/v1/mobile/qr/verify",
  notificationsMe: "/api/v1/me/notifications",
  documentsMe: "/api/v1/me/documents",
  dashboard: (
    role:
      | "student"
      | "parent"
      | "teacher"
      | "employee"
      | "admin"
      | "principal"
      | "vice-principal"
      | "academic-coordinator"
      | "receptionist"
      | "transport-manager",
  ) => `/api/v1/mobile/dashboards/${role}` as const,
  transportVehicles: "/api/v1/school/transport/vehicles",
  transportVehicleById: (vehicleId: string) =>
    `/api/v1/school/transport/vehicles/${encodeURIComponent(vehicleId)}` as const,
  transportVehicleDocuments: "/api/v1/school/transport/vehicle-documents",
  transportVehicleDocumentById: (documentId: string) =>
    `/api/v1/school/transport/vehicle-documents/${encodeURIComponent(documentId)}` as const,
  transportRoutes: "/api/v1/school/transport/routes",
  transportRouteReplaceVehicle: (routeId: string) =>
    `/api/v1/school/transport/routes/${encodeURIComponent(routeId)}/replace-vehicle` as const,
  transportAllocations: "/api/v1/school/transport/allocations",
  transportAllocationCancel: (allocationId: string) =>
    `/api/v1/school/transport/allocations/${encodeURIComponent(allocationId)}/cancel` as const,
  transportTrips: "/api/v1/school/transport/trips",
  transportTripStatus: (tripId: string) =>
    `/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/status` as const,
  transportTripPassengers: (tripId: string) =>
    `/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/passengers` as const,
  transportExpenses: "/api/v1/school/transport/expenses",
  transportTelemetry: "/api/v1/school/transport/telemetry",
  transportEligibleStudents: "/api/v1/school/operations/eligible-students",
  transportStops: "/api/v1/school/transport/stops",
  transportRouteStops: (routeId: string) =>
    `/api/v1/school/transport/routes/${encodeURIComponent(routeId)}/stops` as const,
  transportAllocationById: (allocationId: string) =>
    `/api/v1/school/transport/allocations/${encodeURIComponent(allocationId)}` as const,
  transportTripChecklist: (tripId: string) =>
    `/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/checklist` as const,
  transportTripDelay: (tripId: string) =>
    `/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/delay` as const,
  transportTripReconciliation: (tripId: string) =>
    `/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/reconciliation` as const,
  transportTripStopProgress: (tripId: string) =>
    `/api/v1/school/transport/trips/${encodeURIComponent(tripId)}/stop-progress` as const,
  transportFuelLogs: "/api/v1/school/transport/fuel-logs",
  transportMaintenance: "/api/v1/school/transport/maintenance",
  transportMaintenanceById: (recordId: string) =>
    `/api/v1/school/transport/maintenance/${encodeURIComponent(recordId)}` as const,
  transportStaff: "/api/v1/school/transport/staff",
  transportSubstitutions: "/api/v1/school/transport/substitutions",
  transportEmergencies: "/api/v1/school/transport/emergencies",
  transportEmergencyById: (alertId: string) =>
    `/api/v1/school/transport/emergencies/${encodeURIComponent(alertId)}` as const,
  transportIncidents: "/api/v1/school/transport/incidents",
  transportIncidentById: (incidentId: string) =>
    `/api/v1/school/transport/incidents/${encodeURIComponent(incidentId)}` as const,
  transportComplaints: "/api/v1/school/transport/complaints",
  transportComplaintById: (complaintId: string) =>
    `/api/v1/school/transport/complaints/${encodeURIComponent(complaintId)}` as const,
  transportRequests: "/api/v1/school/transport/requests",
  transportRequestById: (requestId: string) =>
    `/api/v1/school/transport/requests/${encodeURIComponent(requestId)}` as const,
  transportCommunication: "/api/v1/school/transport/communication",
  transportReports: "/api/v1/school/transport/reports",
  transportFees: "/api/v1/school/transport/fees",
  transportFiles: "/api/v1/school/transport/files",
  transportFileById: (fileAssetId: string) =>
    `/api/v1/school/transport/files/${encodeURIComponent(fileAssetId)}` as const,
  studentCampus: "/api/v1/mobile/student/campus",
  studentHomeworkUpload: (assignmentId: string) =>
    `/api/v1/mobile/student/homework/${encodeURIComponent(assignmentId)}/upload` as const,
  studentProfile: "/api/v1/school/self-service/student/profile",
  studentTimetable: "/api/v1/school/self-service/student/timetable",
  studentAcademics: "/api/v1/school/self-service/student/academics",
  studentLessonDetail: (lessonId: string) =>
    `/api/v1/school/self-service/student/lessons/${encodeURIComponent(lessonId)}` as const,
  studentLessonProgress: (lessonId: string) =>
    `/api/v1/school/lms/lessons/${encodeURIComponent(lessonId)}/publish` as const,
  studentHomework: "/api/v1/school/self-service/student/homework",
  studentHomeworkSubmit: (assignmentId: string) =>
    `/api/v1/school/lms/assignments/${encodeURIComponent(assignmentId)}/submit` as const,
  studentHomeworkAttachment: (fileAssetId: string) =>
    `/api/v1/school/self-service/student/homework/attachments/${encodeURIComponent(fileAssetId)}` as const,
  studentQuizzes: "/api/v1/school/self-service/student/quizzes",
  studentQuizStart: (quizId: string) =>
    `/api/v1/school/lms/quizzes/${encodeURIComponent(quizId)}/start` as const,
  studentQuizAutosave: (attemptId: string) =>
    `/api/v1/school/lms/quiz-attempts/${encodeURIComponent(attemptId)}/autosave` as const,
  studentQuizSubmit: (attemptId: string) =>
    `/api/v1/school/lms/quiz-attempts/${encodeURIComponent(attemptId)}/submit` as const,
  studentQuizResult: (attemptId: string) =>
    `/api/v1/school/self-service/student/quizzes/attempts/${encodeURIComponent(attemptId)}/result` as const,
  studentAttendance: "/api/v1/school/self-service/student/attendance",
  studentAttendanceCorrection: "/api/v1/school/self-service/student/attendance/correction",
  studentExaminations: "/api/v1/school/self-service/student/examinations",
  studentAdmitCardPdf: (admitCardId: string) =>
    `/api/v1/school/self-service/student/examinations/admit-cards/${encodeURIComponent(admitCardId)}/pdf` as const,
  studentResults: "/api/v1/school/self-service/student/results",
  studentReportCards: "/api/v1/school/self-service/student/report-cards",
  studentReportCardPdf: (reportCardId: string) =>
    `/api/v1/school/self-service/student/report-cards/${encodeURIComponent(reportCardId)}/pdf` as const,
  studentDocuments: "/api/v1/school/self-service/student/documents",
  studentDocumentFile: (fileAssetId: string) =>
    `/api/v1/school/self-service/student/documents/${encodeURIComponent(fileAssetId)}` as const,
  studentIdCard: "/api/v1/school/self-service/student/id-card",
  studentIdCardPdf: "/api/v1/school/self-service/student/id-card/pdf",
  studentCertificatePdf: (certificateId: string) =>
    `/api/v1/school/self-service/student/certificates/${encodeURIComponent(certificateId)}/pdf` as const,
  studentPhoto: "/api/v1/school/self-service/student/photo",
  studentSchoolLogo: "/api/v1/school/self-service/student/school-logo",
  studentNotices: "/api/v1/school/self-service/student/notices",
  studentNoticeAcknowledge: "/api/v1/school/communication/announcements",
  commAnnouncements: "/api/v1/school/communication/announcements",
  studentFees: "/api/v1/school/self-service/student/fees",
  studentLibraryReserve: "/api/v1/school/self-service/student/library/reserve",
  studentLibraryRenew: (loanId: string) =>
    `/api/v1/school/self-service/student/library/loans/${encodeURIComponent(loanId)}/renew` as const,
  studentSearch: "/api/v1/school/search",
  studentRequests: "/api/v1/school/self-service/requests",
  studentCalendar: "/api/v1/school/calendar",
  studentDiscussions: "/api/v1/school/lms/discussions",
  studentNotifications: "/api/v1/school/notifications",
  // Parent Phase 5 endpoints (strictly LINKED verified guardian relationships)
  parentProfile: "/api/v1/school/self-service/parent/profile",
  parentAssets: "/api/v1/school/self-service/parent/assets",
  parentTimetable: "/api/v1/school/self-service/parent/timetable",
  parentAcademics: "/api/v1/school/self-service/parent/academics",
  parentAttendance: "/api/v1/school/self-service/parent/attendance",
  parentAttendanceDetail: "/api/v1/school/self-service/parent/attendance/detail",
  parentLeave: "/api/v1/school/self-service/parent/leave",
  parentHomework: "/api/v1/school/self-service/parent/homework",
  parentHomeworkDetail: (assignmentId: string) =>
    `/api/v1/school/self-service/parent/homework/${encodeURIComponent(assignmentId)}` as const,
  parentExaminations: "/api/v1/school/self-service/parent/examinations",
  parentResults: "/api/v1/school/self-service/parent/results",
  parentReportCards: "/api/v1/school/self-service/parent/report-cards",
  parentReportCardPdf: (reportCardId: string) =>
    `/api/v1/school/self-service/parent/report-cards/${encodeURIComponent(reportCardId)}/pdf` as const,
  parentAdmitCardPdf: (admitCardId: string) =>
    `/api/v1/school/examinations/admit-cards/${encodeURIComponent(admitCardId)}/pdf` as const,
  parentFeeLedger: (studentId: string) =>
    `/api/v1/school/fees/students/${encodeURIComponent(studentId)}/ledger` as const,
  parentFeeStructure: "/api/v1/school/self-service/parent/fees/structure",
  parentFeeCheckout: "/api/v1/school/payments/checkout",
  parentFeeVerify: "/api/v1/school/payments/verify",
  parentFeeSandbox: "/api/v1/school/payments/sandbox",
  parentFeeReceiptPdf: (receiptId: string) =>
    `/api/v1/school/fees/receipts/${encodeURIComponent(receiptId)}/pdf` as const,
  parentMeetings: "/api/v1/school/self-service/parent/meetings",
  parentMeetingById: (bookingId: string) =>
    `/api/v1/school/self-service/parent/meetings/${encodeURIComponent(bookingId)}` as const,
  parentMessages: "/api/v1/school/self-service/parent/messages",
  parentMessageThread: (conversationId: string) =>
    `/api/v1/school/self-service/parent/messages/${encodeURIComponent(conversationId)}` as const,
  parentLibrary: "/api/v1/school/self-service/parent/library",
  parentLibraryRenew: (loanId: string) =>
    `/api/v1/school/self-service/parent/library/loans/${encodeURIComponent(loanId)}/renew` as const,
  parentTransportHostel: "/api/v1/school/self-service/parent/transport-hostel",
  parentHostelLeave: "/api/v1/school/self-service/parent/hostel/leave",
  parentCalendar: "/api/v1/school/self-service/parent/calendar",
  parentDocuments: "/api/v1/school/self-service/parent/documents",
  parentDocumentFile: (fileAssetId: string) =>
    `/api/v1/school/self-service/parent/documents/${encodeURIComponent(fileAssetId)}` as const,
  parentIdCardPdf: "/api/v1/school/self-service/parent/documents/id-card/pdf",
  parentCertificatePdf: (certId: string) =>
    `/api/v1/school/self-service/parent/documents/certificates/${encodeURIComponent(certId)}/pdf` as const,
  // Teacher Phase 5 endpoints (strictly ASSIGNED / CLASS / SUBJECT employee scope)
  teacherSchedule: "/api/v1/school/self-service/teacher/schedule",
  teacherCalendar: "/api/v1/school/self-service/teacher/calendar",
  teacherClasses: "/api/v1/school/self-service/teacher/classes",
  teacherStudents: "/api/v1/school/self-service/teacher/students",
  teacherStudentProfile: (studentId: string) =>
    `/api/v1/school/self-service/teacher/students/${encodeURIComponent(studentId)}` as const,
  teacherAttendanceHistory: "/api/v1/school/self-service/teacher/attendance/history",
  teacherTasks: "/api/v1/school/self-service/teacher/tasks",
  teacherClassTeacher: "/api/v1/school/self-service/teacher/class-teacher",
  teacherAnnouncements: "/api/v1/school/self-service/teacher/announcements",
  teacherMessages: "/api/v1/school/self-service/teacher/messages",
  teacherMessageThread: (conversationId: string) =>
    `/api/v1/school/self-service/teacher/messages/${encodeURIComponent(conversationId)}` as const,
  teacherAnalytics: "/api/v1/school/self-service/teacher/analytics",
  teacherLessonPlans: "/api/v1/school/self-service/teacher/lesson-plans",
  teacherLessonPlanDetail: (id: string) =>
    `/api/v1/school/self-service/teacher/lesson-plans/${encodeURIComponent(id)}` as const,
  teacherLessonPlanReview: (id: string) =>
    `/api/v1/school/self-service/teacher/lesson-plans/${encodeURIComponent(id)}/review` as const,
  lmsClassrooms: "/api/v1/school/lms/classrooms",
  lmsAssignments: "/api/v1/school/lms/assignments",
  lmsAssignmentDetail: (id: string) =>
    `/api/v1/school/lms/assignments/${encodeURIComponent(id)}` as const,
  lmsAssignmentPublish: (id: string) =>
    `/api/v1/school/lms/assignments/${encodeURIComponent(id)}/publish` as const,
  lmsSubmissions: "/api/v1/school/lms/submissions",
  lmsSubmissionGrade: (id: string) =>
    `/api/v1/school/lms/submissions/${encodeURIComponent(id)}/grade` as const,
  lmsRubrics: "/api/v1/school/lms/rubrics",
  lmsMaterials: "/api/v1/school/lms/materials",
  lmsMaterialDetail: (id: string) =>
    `/api/v1/school/lms/materials/${encodeURIComponent(id)}` as const,
  lmsFilesUpload: "/api/v1/school/lms/files/upload",
  lmsFileStream: (fileAssetId: string) =>
    `/api/v1/school/lms/files/${encodeURIComponent(fileAssetId)}` as const,
  lmsSyllabus: "/api/v1/school/lms/syllabus",
  lmsSyllabusProgress: "/api/v1/school/lms/syllabus/progress",
  lmsQuestionBanks: "/api/v1/school/lms/question-banks",
  lmsQuestionBank: "/api/v1/school/lms/question-bank",
  lmsQuizzes: "/api/v1/school/lms/quizzes",
  lmsQuizPublish: (id: string) =>
    `/api/v1/school/lms/quizzes/${encodeURIComponent(id)}/publish` as const,
  lmsQuizResults: (id: string) =>
    `/api/v1/school/lms/quizzes/${encodeURIComponent(id)}/results` as const,
  teacherMarksExaminations: "/api/v1/school/self-service/teacher/marks/examinations",
  teacherMarksWorkspace: (examinationId: string) =>
    `/api/v1/school/self-service/teacher/marks/${encodeURIComponent(examinationId)}` as const,
  teacherMarksBulk: (examinationId: string) =>
    `/api/v1/school/self-service/teacher/marks/${encodeURIComponent(examinationId)}/bulk` as const,
  teacherMeetings: "/api/v1/school/self-service/teacher/meetings",
  teacherSearch: "/api/v1/school/self-service/teacher/search",
  attendanceStudents: "/api/v1/school/attendance/students",
  attendanceStudentsBulk: "/api/v1/school/attendance/students/bulk",
  attendanceStudentsSubmit: "/api/v1/school/attendance/students/submit",
  attendancePeriods: "/api/v1/school/attendance/periods",
  attendanceCorrections: "/api/v1/school/attendance/corrections",
  employeeProfile: "/api/v1/school/self-service/employee/profile",
  employeeAttendance: "/api/v1/school/self-service/employee/attendance",
  employeePunch: "/api/v1/school/attendance/employees/punch",
  employeeLeave: "/api/v1/school/self-service/employee/leave",
  employeePayslips: "/api/v1/school/self-service/employee/payslips",
  employeeDocuments: "/api/v1/school/self-service/employee/documents",
  employeeTasks: "/api/v1/school/self-service/employee/tasks",
  employeeAssets: "/api/v1/school/self-service/employee/assets",
  // Driver Phase 11 endpoints
  driverWorkspace: "/api/v1/school/transport/driver",
  driverTripOperations: (tripId: string) =>
    `/api/v1/school/transport/driver/trips/${encodeURIComponent(tripId)}/operations` as const,
  driverTripStatus: (tripId: string) =>
    `/api/v1/school/transport/driver/trips/${encodeURIComponent(tripId)}/status` as const,
  driverTripLocation: (tripId: string) =>
    `/api/v1/school/transport/driver/trips/${encodeURIComponent(tripId)}/location` as const,
  driverTripStudentCard: (tripId: string) =>
    `/api/v1/school/transport/driver/trips/${encodeURIComponent(tripId)}/student-card` as const,
  driverTripDelay: (tripId: string) =>
    `/api/v1/school/transport/driver/trips/${encodeURIComponent(tripId)}/delay` as const,
  driverDutyLeaveOrChange: (tripId: string) =>
    `/api/v1/school/transport/driver/duties/${encodeURIComponent(tripId)}/leave-or-change` as const,
  driverAttendance: "/api/v1/school/transport/driver/attendance",
  driverCommunication: "/api/v1/school/transport/driver/communication",
  driverDocuments: "/api/v1/school/transport/driver/documents",
  driverFiles: "/api/v1/school/transport/driver/files",
  driverOdometer: "/api/v1/school/transport/driver/odometer",
  driverNotificationsRead: "/api/v1/school/transport/driver/notifications/read",
  driverProfile: "/api/v1/school/transport/driver/profile",
  driverLostFound: "/api/v1/school/transport/driver/lost-found",
  driverSafetyTraining: "/api/v1/school/transport/driver/safety-training",
  mobileSync: "/api/v1/mobile/sync",
  // Hostel Warden Phase 12 endpoints
  hostelWorkspace: "/api/v1/school/hostel/workspace",
  hostelHostels: "/api/v1/school/hostel/hostels",
  hostelRooms: "/api/v1/school/hostel/rooms",
  hostelAllocations: "/api/v1/school/hostel/allocations",
  hostelAllocationComplete: (allocationId: string) =>
    `/api/v1/school/hostel/allocations/${encodeURIComponent(allocationId)}/complete` as const,
  hostelAttendance: "/api/v1/school/hostel/attendance",
  hostelWorkspaceAttendance: "/api/v1/school/hostel/workspace/attendance",
  hostelLeaveRequests: "/api/v1/school/hostel/leave-requests",
  hostelLeaveDecision: (requestId: string) =>
    `/api/v1/school/hostel/leave-requests/${encodeURIComponent(requestId)}/decision` as const,
  hostelGatePasses: "/api/v1/school/hostel/gate-passes",
  hostelGatePassRelease: (passId: string) =>
    `/api/v1/school/hostel/gate-passes/${encodeURIComponent(passId)}/release` as const,
  hostelGatePassReturn: (passId: string) =>
    `/api/v1/school/hostel/gate-passes/${encodeURIComponent(passId)}/return` as const,
  hostelBuilding: "/api/v1/school/hostel/workspace/building",
  hostelBuildingUpdate: "/api/v1/school/hostel/workspace/building-update",
  hostelFloor: "/api/v1/school/hostel/workspace/floor",
  hostelFloorUpdate: "/api/v1/school/hostel/workspace/floor-update",
  hostelRoomUpdate: "/api/v1/school/hostel/workspace/room-update",
  hostelAddBed: "/api/v1/school/hostel/workspace/add-bed",
  hostelBedStatus: "/api/v1/school/hostel/workspace/bed-status",
  hostelCheckIn: "/api/v1/school/hostel/workspace/check-in",
  hostelCheckout: "/api/v1/school/hostel/workspace/checkout",
  hostelTransfer: "/api/v1/school/hostel/workspace/transfer",
  hostelTransferReturn: "/api/v1/school/hostel/workspace/transfer-return",
  hostelConsentRequest: "/api/v1/school/hostel/workspace/consent-request",
  hostelStudentCard: "/api/v1/school/hostel/workspace/student-card",
  hostelIntegrations: "/api/v1/school/hostel/workspace/integrations",
  hostelFiles: "/api/v1/school/hostel/workspace/files",
  hostelAssignments: "/api/v1/school/hostel/workspace/assignments",
  parentHostelConsent: "/api/v1/school/self-service/parent/hostel/consent",
  examController: "/api/v1/school/examinations/controller",
  examDashboard: "/api/v1/school/examinations/analytics",
  examCreationOptions: "/api/v1/school/examinations/creation-options",
  examinations: "/api/v1/school/examinations",
  examinationDetail: (examId: string) => `/api/v1/school/examinations/${encodeURIComponent(examId)}` as const,
  examSchedule: (examId: string) => `/api/v1/school/examinations/${encodeURIComponent(examId)}/schedule` as const,
  examPublishSchedule: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/publish-schedule` as const,
  examEligibility: "/api/v1/school/examinations/eligibility",
  examHalls: "/api/v1/school/examinations/halls",
  examSeating: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/generate-seating` as const,
  examInvigilators: "/api/v1/school/examinations/invigilators",
  examAdmitCardsGenerate: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/generate-admit-cards` as const,
  examAdmitCardPdf: (cardId: string) =>
    `/api/v1/school/examinations/admit-cards/${encodeURIComponent(cardId)}/pdf` as const,
  examAttendance: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/attendance` as const,
  examMarks: (examId: string) => `/api/v1/school/examinations/${encodeURIComponent(examId)}/marks` as const,
  examMarksBulk: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/marks/bulk` as const,
  examMarksImport: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/marks/import` as const,
  examMarksSubmit: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/marks/submit` as const,
  examCorrections: "/api/v1/school/examinations/corrections",
  examCorrectionApprove: (id: string) =>
    `/api/v1/school/examinations/corrections/${encodeURIComponent(id)}/approve` as const,
  examGraceMarks: "/api/v1/school/examinations/grace-marks",
  examGradingScales: "/api/v1/school/examinations/grading-scales",
  examTerms: "/api/v1/school/examinations/terms",
  examTypes: "/api/v1/school/examinations/types",
  examResultsCalculate: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/results/calculate` as const,
  examResultsApprove: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/results/approve` as const,
  examResultsPublish: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/results/publish` as const,
  examReportCards: "/api/v1/school/examinations/report-cards",
  examReportCardsGenerate: (examId: string) =>
    `/api/v1/school/examinations/${encodeURIComponent(examId)}/report-cards/generate` as const,
  examReportCardTemplates: "/api/v1/school/examinations/report-cards/templates",
  examReportCardPdf: (cardId: string) =>
    `/api/v1/school/examinations/report-cards/${encodeURIComponent(cardId)}/pdf` as const,
  examRechecking: "/api/v1/school/examinations/rechecking",
  examSupplementary: "/api/v1/school/examinations/supplementary",
  examPromotions: "/api/v1/school/examinations/promotions",
  examAnalytics: "/api/v1/school/examinations/analytics",
  examReports: "/api/v1/school/examinations/reports",
  questionBank: "/api/v1/school/lms/question-bank",
  inventoryWorkspace: "/api/v1/school/inventory/workspace",
  inventoryItems: "/api/v1/school/inventory/items",
  inventoryWarehouses: "/api/v1/school/inventory/warehouses",
  inventoryBalances: "/api/v1/school/inventory/balances",
  inventoryMovements: "/api/v1/school/inventory/movements",
  inventoryBatches: "/api/v1/school/inventory/batches",
  inventoryIssueRequests: "/api/v1/school/inventory/issue-requests",
  inventoryIssueDecision: (requestId: string) =>
    `/api/v1/school/inventory/issue-requests/${encodeURIComponent(requestId)}/decision` as const,
  inventoryIssueLine: (requestId: string, lineId: string) =>
    `/api/v1/school/inventory/issue-requests/${encodeURIComponent(requestId)}/lines/${encodeURIComponent(lineId)}/issue` as const,
  inventoryTransfers: "/api/v1/school/inventory/transfers",
  inventoryTransferDecision: (transferId: string) =>
    `/api/v1/school/inventory/transfers/${encodeURIComponent(transferId)}/decision` as const,
  inventoryTransferDispatch: (transferId: string) =>
    `/api/v1/school/inventory/transfers/${encodeURIComponent(transferId)}/dispatch` as const,
  inventoryTransferReceive: (transferId: string) =>
    `/api/v1/school/inventory/transfers/${encodeURIComponent(transferId)}/receive` as const,
  inventoryStocktakes: "/api/v1/school/inventory/stocktakes",
  inventoryStocktakeCount: (stocktakeId: string, itemId: string) =>
    `/api/v1/school/inventory/stocktakes/${encodeURIComponent(stocktakeId)}/items/${encodeURIComponent(itemId)}/count` as const,
  inventoryStocktakeDecision: (stocktakeId: string) =>
    `/api/v1/school/inventory/stocktakes/${encodeURIComponent(stocktakeId)}/decision` as const,
  inventoryReorderRules: "/api/v1/school/inventory/reorder-rules",
  inventoryExpiring: "/api/v1/school/inventory/reports/expiring",
  procurementRequisitions: "/api/v1/school/procurement/requisitions",
  procurementRequisitionDecision: (requisitionId: string) =>
    `/api/v1/school/procurement/requisitions/${encodeURIComponent(requisitionId)}/decision` as const,
  procurementQuotations: "/api/v1/school/procurement/quotations",
  procurementOrders: "/api/v1/school/procurement/purchase-orders",
  procurementReceipts: "/api/v1/school/procurement/goods-receipts",
  procurementReturns: "/api/v1/school/procurement/purchase-returns",
  procurementReturnDecision: (returnId: string) =>
    `/api/v1/school/procurement/purchase-returns/${encodeURIComponent(returnId)}/decision` as const,
  assets: "/api/v1/school/assets",
  assetAssignments: "/api/v1/school/assets/assignments",
  assetReturn: (assignmentId: string) =>
    `/api/v1/school/assets/assignments/${encodeURIComponent(assignmentId)}/return` as const,
  assetWorkOrders: "/api/v1/school/assets/work-orders",
  assetWorkOrderUpdate: (workOrderId: string) =>
    `/api/v1/school/assets/work-orders/${encodeURIComponent(workOrderId)}` as const,
} as const;

export function createIdempotencyKey(prefix = "mob"): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16) || "mob";
  const uuid =
    typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${uuid}`;
}

export function buildQueryPath(
  basePath: string,
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string | number | boolean] =>
      entry[1] !== undefined && entry[1] !== null && entry[1] !== "",
  );
  if (entries.length === 0) {
    return basePath;
  }
  const search = new URLSearchParams();
  for (const [key, value] of entries) {
    search.set(key, String(value));
  }
  return `${basePath}?${search.toString()}`;
}

export function compareSemverVersions(current: string, target: string): -1 | 0 | 1 {
  const parse = (v: string) =>
    v
      .split("-")[0]
      .split(".")
      .map((part) => {
        const n = Number.parseInt(part.replace(/[^0-9]/g, ""), 10);
        return Number.isFinite(n) ? n : 0;
      });
  const a = parse(current);
  const b = parse(target);
  const maxLen = Math.max(a.length, b.length, 3);
  for (let i = 0; i < maxLen; i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left < right) return -1;
    if (left > right) return 1;
  }
  return 0;
}
