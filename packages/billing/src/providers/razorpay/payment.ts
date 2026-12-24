export interface RazorpayPaymentSnapshot {
  id: string;
  orderId: string;
  amountMinor: bigint;
  currency: string;
  status: "AUTHORIZED" | "CAPTURED" | "FAILED";
  method: string;
}

export function parseRazorpayPaymentSnapshot(value: unknown): RazorpayPaymentSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Razorpay payment response is invalid");
  }
  const data = value as Record<string, unknown>;
  const status = data.status;
  if (typeof data.id !== "string" || !/^pay_[A-Za-z0-9]+$/.test(data.id) ||
      typeof data.order_id !== "string" || !/^order_[A-Za-z0-9]+$/.test(data.order_id) ||
      typeof data.currency !== "string" || !/^[A-Z]{3}$/.test(data.currency) ||
      typeof data.method !== "string" || data.method.length > 32) {
    throw new TypeError("Razorpay payment response is incomplete");
  }
  const amount = typeof data.amount === "number" && Number.isSafeInteger(data.amount)
    ? BigInt(data.amount)
    : typeof data.amount === "string" && /^[1-9][0-9]{0,18}$/.test(data.amount)
      ? BigInt(data.amount)
      : 0n;
  if (amount < 1n || amount > 9_223_372_036_854_775_807n) {
    throw new RangeError("Razorpay payment amount is outside the supported minor-unit range");
  }
  if (status !== "authorized" && status !== "captured" && status !== "failed") {
    throw new TypeError("Razorpay payment state is not supported for reconciliation");
  }
  return {
    id: data.id,
    orderId: data.order_id,
    amountMinor: amount,
    currency: data.currency,
    status: status === "authorized" ? "AUTHORIZED" : status === "captured" ? "CAPTURED" : "FAILED",
    method: `RAZORPAY_${data.method.toUpperCase()}`,
  };
}
