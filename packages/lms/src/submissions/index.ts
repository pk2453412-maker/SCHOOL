import { classifySubmissionTiming } from "../assignments/index";
import { sanitizeLmsRichText, sanitizeExternalResourceUrl } from "../lessons/index";
import type { SubmissionLifecycleStatus } from "../types/index";

export interface BuiltSubmissionRevision {
  revisionNumber: number;
  nextStatus: SubmissionLifecycleStatus;
  responseText: string;
  externalRefUrl: string | null;
  attachmentAssetIds: string[];
  submittedAt: Date | null;
  isLate: boolean;
}

export class SubmissionValidationError extends Error {}

export function buildSubmissionRevision(input: {
  action: "SAVE_DRAFT" | "SUBMIT" | "RESUBMIT";
  previousRevisionNumber: number;
  currentStatus: SubmissionLifecycleStatus;
  responseText?: string;
  externalRefUrl?: string | null;
  attachmentAssetIds: readonly string[];
  now: Date;
  dueAt: Date;
  extendedDueAt?: Date | null;
  gracePeriodMinutes: number;
  allowLateSubmission: boolean;
  allowResubmission: boolean;
}): BuiltSubmissionRevision {
  if (
    (input.action === "SAVE_DRAFT" || input.action === "SUBMIT") &&
    input.currentStatus !== "NOT_STARTED" &&
    input.currentStatus !== "DRAFT"
  ) {
    throw new SubmissionValidationError(
      "This work was already submitted; use the authorized resubmission workflow.",
    );
  }

  if (
    input.action === "RESUBMIT" &&
    ["NOT_STARTED", "DRAFT", "EXCUSED"].includes(input.currentStatus)
  ) {
    throw new SubmissionValidationError("There is no submitted work to resubmit.");
  }

  const cleanText = sanitizeLmsRichText(input.responseText ?? "").slice(0, 30000);
  const cleanUrl = sanitizeExternalResourceUrl(input.externalRefUrl);
  const uniqueAttachments = [...new Set(input.attachmentAssetIds)];

  if (input.externalRefUrl?.trim() && (!cleanUrl || cleanUrl.length > 500)) {
    throw new SubmissionValidationError("Enter a valid web link of up to 500 characters.");
  }
  if (
    input.action !== "SAVE_DRAFT" &&
    !cleanText.trim() &&
    !cleanUrl &&
    !uniqueAttachments.length
  ) {
    throw new SubmissionValidationError(
      "Add an answer, a link or an attachment before submitting.",
    );
  }
  if (input.action === "SAVE_DRAFT") {
    return {
      revisionNumber: input.previousRevisionNumber + 1,
      nextStatus: "DRAFT",
      responseText: cleanText,
      externalRefUrl: cleanUrl,
      attachmentAssetIds: uniqueAttachments,
      submittedAt: null,
      isLate: false,
    };
  }

  if (input.action === "RESUBMIT") {
    if (!input.allowResubmission && input.currentStatus !== "RETURNED") {
      throw new SubmissionValidationError(
        "Resubmission is only allowed when enabled or when teacher returns work for correction.",
      );
    }
  }

  const timing = classifySubmissionTiming({
    submittedAt: input.now,
    dueAt: input.dueAt,
    extendedDueAt: input.extendedDueAt,
    gracePeriodMinutes: input.gracePeriodMinutes,
    allowLateSubmission: input.allowLateSubmission,
  });

  if (timing === "REJECTED_PAST_DEADLINE") {
    throw new SubmissionValidationError(
      "Submission rejected because the configured assignment deadline and grace period have passed.",
    );
  }

  const isLate = timing === "LATE_ALLOWED";
  const nextStatus: SubmissionLifecycleStatus =
    input.action === "RESUBMIT" ? "RESUBMITTED" : isLate ? "SUBMITTED_LATE" : "SUBMITTED";

  return {
    revisionNumber: input.previousRevisionNumber + 1,
    nextStatus,
    responseText: cleanText,
    externalRefUrl: cleanUrl,
    attachmentAssetIds: uniqueAttachments,
    submittedAt: input.now,
    isLate,
  };
}
