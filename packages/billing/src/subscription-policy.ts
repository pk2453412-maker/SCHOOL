export const subscriptionStatuses = [
  "DRAFT",
  "TRIALING",
  "PENDING_PAYMENT",
  "ACTIVE",
  "PAST_DUE",
  "GRACE_PERIOD",
  "EXPIRED",
  "SUSPENDED",
  "CANCELLED",
] as const;

export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

const allowedTransitions: Record<SubscriptionStatus, readonly SubscriptionStatus[]> = {
  DRAFT: ["TRIALING", "PENDING_PAYMENT", "CANCELLED"],
  TRIALING: ["ACTIVE", "EXPIRED", "CANCELLED"],
  PENDING_PAYMENT: ["ACTIVE", "TRIALING", "EXPIRED", "CANCELLED"],
  ACTIVE: ["PAST_DUE", "GRACE_PERIOD", "SUSPENDED", "CANCELLED"],
  PAST_DUE: ["ACTIVE", "GRACE_PERIOD", "EXPIRED", "SUSPENDED", "CANCELLED"],
  GRACE_PERIOD: ["ACTIVE", "EXPIRED", "SUSPENDED", "CANCELLED"],
  EXPIRED: ["PENDING_PAYMENT", "CANCELLED"],
  SUSPENDED: ["ACTIVE", "EXPIRED", "CANCELLED"],
  CANCELLED: [],
};

export function canTransitionSubscription(
  current: SubscriptionStatus,
  next: SubscriptionStatus,
): boolean {
  if (!Object.prototype.hasOwnProperty.call(allowedTransitions, current)) return false;
  return allowedTransitions[current].includes(next);
}

export function assertSubscriptionTransition(
  current: SubscriptionStatus,
  next: SubscriptionStatus,
): void {
  if (!canTransitionSubscription(current, next)) {
    throw new Error(`Subscription transition ${current} -> ${next} is not allowed`);
  }
}
