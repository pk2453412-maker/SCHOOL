export const billingStatuses = {
  subscriptions: ["renewing", "DRAFT", "TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD", "EXPIRED", "SUSPENDED", "CANCELLED"],
  invoices: ["outstanding", "DRAFT", "ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE", "VOID"],
  payments: ["pending", "CREATED", "AUTHORIZED", "CAPTURED", "FAILED", "CANCELLED", "REVERSED", "REFUNDED"],
  refunds: ["in-progress", "REQUESTED", "APPROVED", "PROCESSING", "COMPLETED", "FAILED", "CANCELLED"],
} as const;

export function billingStatusLabel(status: string) {
  if (status === "renewing") return "Renewing in 30 days";
  if (status === "outstanding") return "Outstanding";
  if (status === "in-progress") return "In progress";
  if (status === "pending") return "Awaiting verification";
  return status.charAt(0) + status.slice(1).replaceAll("_", " ").toLowerCase();
}
