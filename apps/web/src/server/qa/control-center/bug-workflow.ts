export const QA_BUG_STATUSES = [
  "NEW", "UNDER_REVIEW", "CONFIRMED", "REPAIR_PROPOSED", "IN_PROGRESS",
  "AWAITING_VERIFICATION", "RESOLVED", "REOPENED", "DEFERRED",
] as const;

export const QA_BUG_TRANSITIONS: Readonly<Record<(typeof QA_BUG_STATUSES)[number], readonly (typeof QA_BUG_STATUSES)[number][]>> = {
  NEW: ["UNDER_REVIEW", "DEFERRED"],
  UNDER_REVIEW: ["CONFIRMED", "DEFERRED"],
  CONFIRMED: ["REPAIR_PROPOSED", "IN_PROGRESS", "DEFERRED"],
  REPAIR_PROPOSED: ["IN_PROGRESS", "DEFERRED"],
  IN_PROGRESS: ["AWAITING_VERIFICATION", "REOPENED", "DEFERRED"],
  AWAITING_VERIFICATION: ["RESOLVED", "REOPENED"],
  RESOLVED: ["REOPENED"],
  REOPENED: ["UNDER_REVIEW", "IN_PROGRESS", "DEFERRED"],
  DEFERRED: ["UNDER_REVIEW", "IN_PROGRESS"],
};

export function canTransitionQaBug(current: string, next: string): boolean {
  return QA_BUG_STATUSES.includes(current as (typeof QA_BUG_STATUSES)[number]) &&
    QA_BUG_TRANSITIONS[current as (typeof QA_BUG_STATUSES)[number]].includes(next as (typeof QA_BUG_STATUSES)[number]);
}
