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
    method: "GET" | "POST" | "PATCH",
    path: string,
    options: { signal?: AbortSignal; body?: unknown } = {},
  ): Promise<T> {
    assertSameOriginApiPath(path);
    const response = await fetcher(path, {
      method,
      signal: options.signal,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        accept: "application/json",
        ...(method !== "GET" ? { "content-type": "application/json" } : {}),
      },
      ...(method !== "GET" ? { body: JSON.stringify(options.body) } : {}),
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
    mobilePolicy: {
      biometricLockAllowed: boolean;
      offlineDraftsEnabled: boolean;
      lowBandwidthDefault: boolean;
      pushNotificationsEnabled: boolean;
    };
  };
  unreadNotificationCount: number;
}

export type MobileSyncOperationType = "HOMEWORK_DRAFT" | "TEACHER_ATTENDANCE_DRAFT";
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
  serverVersion?: number;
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
  dashboard: (role: "student" | "parent" | "teacher" | "employee" | "admin" | "principal") =>
    `/api/v1/mobile/dashboards/${role}` as const,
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
  studentFees: "/api/v1/school/self-service/student/fees",
  studentLibraryReserve: "/api/v1/school/self-service/student/library/reserve",
  studentLibraryRenew: (loanId: string) =>
    `/api/v1/school/self-service/student/library/loans/${encodeURIComponent(loanId)}/renew` as const,
  studentSearch: "/api/v1/school/search",
  studentRequests: "/api/v1/school/self-service/requests",
  studentCalendar: "/api/v1/school/calendar",
  studentDiscussions: "/api/v1/school/lms/discussions",
  studentNotifications: "/api/v1/school/notifications",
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
