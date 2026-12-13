/** Validates result publication prerequisites (must be explicitly approved and uncancelled). */
export function assertResultVersionPublishable(input: {
  resultVersionStatus: string;
  publicationCancelledAt?: Date | null;
  hasAuthorizedApprovals: boolean;
  scheduledFor?: Date | null;
  now?: Date;
}): void {
  if (input.publicationCancelledAt) {
    throw new Error("Cancelled result publication schedules cannot be released");
  }
  if (!input.hasAuthorizedApprovals || (input.resultVersionStatus !== "APPROVED" && input.resultVersionStatus !== "CALCULATED_APPROVED")) {
    throw new Error("Results must clear authorized approval workflow prior to publication");
  }
  if (input.scheduledFor && input.now && input.scheduledFor.getTime() > input.now.getTime()) {
    throw new Error("Scheduled release time has not yet arrived");
  }
}
