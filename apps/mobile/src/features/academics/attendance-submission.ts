/** Submit the exact register returned by the draft save. */
export async function submitAttendanceAfterDraftSaved(
  saveDraft: () => Promise<string | null>,
  submit: (sessionId: string) => Promise<void>,
): Promise<boolean> {
  const sessionId = await saveDraft();
  if (!sessionId) return false;
  await submit(sessionId);
  return true;
}

export type AttendanceSaveErrorKind =
  | "OFFLINE_ELIGIBLE"
  | "CONFLICT"
  | "AUTH"
  | "VALIDATION"
  | "SERVER";

export interface ClassifiedAttendanceSaveError {
  kind: AttendanceSaveErrorKind;
  offlineEligible: boolean;
  isConflict: boolean;
  status: number;
  code: string;
  message: string;
  serverVersion: number | null;
  submissionState: string | null;
}

export function classifyAttendanceSaveError(err: unknown): ClassifiedAttendanceSaveError {
  const record = (err && typeof err === "object" ? err : {}) as {
    status?: number;
    code?: string;
    message?: string;
    name?: string;
    details?: { serverVersion?: number; submissionState?: string };
  };
  const status = typeof record.status === "number" ? record.status : -1;
  const code = typeof record.code === "string" ? record.code.toUpperCase() : "";
  const message =
    err instanceof Error && err.message
      ? err.message
      : "Unable to save attendance. Check your connection and try again.";

  const serverVersion =
    typeof record.details?.serverVersion === "number" ? record.details.serverVersion : null;
  const submissionState =
    typeof record.details?.submissionState === "string" ? record.details.submissionState : null;

  if (
    status === 409 ||
    code === "VERSION_CONFLICT" ||
    code === "SESSION_FINALIZED" ||
    code === "SESSION_ALREADY_SUBMITTED" ||
    code === "ATTENDANCE_ALREADY_SUBMITTED" ||
    code === "ALREADY_SUBMITTED" ||
    code === "PERIOD_LOCKED" ||
    code === "SESSION_ARCHIVED"
  ) {
    return {
      kind: "CONFLICT",
      offlineEligible: false,
      isConflict: true,
      status,
      code: code || "CONFLICT",
      message,
      serverVersion,
      submissionState,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    code === "SESSION_EXPIRED" ||
    code === "FORBIDDEN" ||
    code === "TEACHER_CLASS_FORBIDDEN"
  ) {
    return {
      kind: "AUTH",
      offlineEligible: false,
      isConflict: false,
      status,
      code: code || "FORBIDDEN",
      message,
      serverVersion,
      submissionState,
    };
  }

  if (
    (status >= 400 && status < 500 && status !== 408 && status !== 429 && status !== 499) ||
    code === "VALIDATION_ERROR" ||
    code === "INVALID_ENROLLMENT" ||
    code === "INVALID_DATE" ||
    code === "EMPTY_REGISTER" ||
    code === "DUPLICATE_STUDENT" ||
    code === "INVALID_JSON"
  ) {
    return {
      kind: "VALIDATION",
      offlineEligible: false,
      isConflict: false,
      status,
      code: code || "VALIDATION_ERROR",
      message,
      serverVersion,
      submissionState,
    };
  }

  const lowerMsg = message.toLowerCase();
  const isNetworkPattern =
    status === 0 ||
    status === 408 ||
    status === 499 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    code === "NETWORK_ERROR" ||
    code === "REQUEST_TIMEOUT" ||
    code === "REQUEST_ABORTED" ||
    record.name === "AbortError" ||
    lowerMsg.includes("network") ||
    lowerMsg.includes("timeout") ||
    lowerMsg.includes("timed out") ||
    lowerMsg.includes("offline") ||
    lowerMsg.includes("unable to reach") ||
    lowerMsg.includes("failed to fetch");

  if (isNetworkPattern) {
    return {
      kind: "OFFLINE_ELIGIBLE",
      offlineEligible: true,
      isConflict: false,
      status: status === -1 ? 0 : status,
      code: code || "NETWORK_ERROR",
      message,
      serverVersion,
      submissionState,
    };
  }

  return {
    kind: "SERVER",
    offlineEligible: false,
    isConflict: false,
    status,
    code: code || "SERVER_ERROR",
    message,
    serverVersion,
    submissionState,
  };
}

export interface RegisterStatusCounts {
  totalEligible: number;
  markedCount: number;
  unmarkedCount: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  halfDayCount: number;
  approvedLeaveCount: number;
  excusedAbsenceCount: number;
  notRequiredCount: number;
}

export function computeRegisterStatusCounts(statuses: ReadonlyArray<string>): RegisterStatusCounts {
  let markedCount = 0;
  let unmarkedCount = 0;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let halfDayCount = 0;
  let approvedLeaveCount = 0;
  let excusedAbsenceCount = 0;
  let notRequiredCount = 0;

  for (const status of statuses) {
    if (status === "NOT_MARKED") {
      unmarkedCount += 1;
      continue;
    }
    markedCount += 1;
    switch (status) {
      case "PRESENT":
        presentCount += 1;
        break;
      case "ABSENT":
        absentCount += 1;
        break;
      case "LATE":
        lateCount += 1;
        break;
      case "HALF_DAY":
        halfDayCount += 1;
        break;
      case "APPROVED_LEAVE":
        approvedLeaveCount += 1;
        break;
      case "EXCUSED_ABSENCE":
        excusedAbsenceCount += 1;
        break;
      case "NOT_REQUIRED":
        notRequiredCount += 1;
        break;
    }
  }

  return {
    totalEligible: statuses.length,
    markedCount,
    unmarkedCount,
    presentCount,
    absentCount,
    lateCount,
    halfDayCount,
    approvedLeaveCount,
    excusedAbsenceCount,
    notRequiredCount,
  };
}
