import type { RecheckingStatus } from "../types/index";

const ALLOWED_RECHECKING_TRANSITIONS: Record<RecheckingStatus, readonly RecheckingStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "CLOSED"],
  UNDER_REVIEW: ["REVIEW_COMPLETED", "NO_CHANGE", "CORRECTION_APPROVED"],
  REVIEW_COMPLETED: ["NO_CHANGE", "CORRECTION_APPROVED", "CLOSED"],
  NO_CHANGE: ["CLOSED"],
  CORRECTION_APPROVED: ["CLOSED"],
  CLOSED: [],
};

export function assertValidRecheckingTransition(from: RecheckingStatus, to: RecheckingStatus): void {
  if (from === to) return;
  if (!ALLOWED_RECHECKING_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid rechecking status transition: ${from} -> ${to}`);
  }
}
