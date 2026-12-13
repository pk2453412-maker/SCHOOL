export interface InboxMessageSafetyCheck {
  isInternalNote?: boolean;
  visibility?: string;
}

export function assertExternalDispatchExcludesInternalNotes(input: InboxMessageSafetyCheck): void {
  if (input.isInternalNote || input.visibility === "INTERNAL_STAFF_ONLY") {
    throw new Error(
      "SECURITY_VIOLATION: Internal staff notes must never be dispatched via external communication channels.",
    );
  }
}

export interface ContactEndpointResolution {
  resolutionStatus: "VERIFIED" | "UNRESOLVED" | "AMBIGUOUS" | "RESTRICTED";
  matchedSchoolCount?: number;
  linkedStudentIds?: string[];
}

export function evaluateInboxPrivacyExposure(resolution: ContactEndpointResolution): {
  allowStudentContextDisplay: boolean;
  requiresManualVerification: boolean;
  warning: string | null;
} {
  if (resolution.resolutionStatus === "VERIFIED") {
    return {
      allowStudentContextDisplay: true,
      requiresManualVerification: false,
      warning: null,
    };
  }
  return {
    allowStudentContextDisplay: false,
    requiresManualVerification: true,
    warning:
      "Unverified or ambiguous contact endpoint: private student records stay hidden until authorized staff verifies identity.",
  };
}

export function isConversationSlaBreached(input: {
  slaDueAt?: Date | string | null;
  status: string;
  now?: Date;
}): boolean {
  if (!input.slaDueAt || input.status === "RESOLVED" || input.status === "CLOSED") {
    return false;
  }
  const due = input.slaDueAt instanceof Date ? input.slaDueAt : new Date(input.slaDueAt);
  if (Number.isNaN(due.getTime())) return false;
  return (input.now ?? new Date()).getTime() > due.getTime();
}
