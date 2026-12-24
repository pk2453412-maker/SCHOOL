export interface RazorpayPaymentLinkSnapshot {
  id: string;
  shortUrl: string;
  status: "CREATED" | "PAID" | "PARTIALLY_PAID" | "CANCELLED" | "EXPIRED";
  amountMinor: bigint;
  amountPaidMinor: bigint;
  currency: string;
  expiresAt: Date | null;
}

function amount(value: unknown, name: string, allowZero = false): bigint {
  const parsed = typeof value === "number" && Number.isSafeInteger(value)
    ? BigInt(value)
    : typeof value === "string" && /^(0|[1-9][0-9]{0,18})$/.test(value)
      ? BigInt(value)
      : -1n;
  if (parsed < (allowZero ? 0n : 1n) || parsed > 9_223_372_036_854_775_807n) {
    throw new RangeError(`Razorpay payment link ${name} is outside the supported minor-unit range`);
  }
  return parsed;
}

export function parseRazorpayPaymentLinkSnapshot(value: unknown): RazorpayPaymentLinkSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Razorpay payment link response is invalid");
  }
  const data = value as Record<string, unknown>;
  const status = data.status;
  const statusMap = {
    created: "CREATED", paid: "PAID", partially_paid: "PARTIALLY_PAID", cancelled: "CANCELLED", expired: "EXPIRED",
  } as const;
  if (typeof data.id !== "string" || !/^plink_[A-Za-z0-9]+$/.test(data.id) ||
      typeof data.short_url !== "string" || typeof data.currency !== "string" || !/^[A-Z]{3}$/.test(data.currency) ||
      typeof status !== "string" || !Object.hasOwn(statusMap, status)) {
    throw new TypeError("Razorpay payment link response is incomplete");
  }
  let shortUrl: URL;
  try { shortUrl = new URL(data.short_url); }
  catch { throw new TypeError("Razorpay payment link URL is invalid"); }
  if (shortUrl.protocol !== "https:" || shortUrl.hostname !== "rzp.io" || shortUrl.username || shortUrl.password) {
    throw new TypeError("Razorpay payment link URL is not a trusted hosted URL");
  }
  const expiresAt = data.expire_by === null || data.expire_by === undefined ? null :
    typeof data.expire_by === "number" && Number.isSafeInteger(data.expire_by) && data.expire_by > 0
      ? new Date(data.expire_by * 1000) : null;
  if (data.expire_by !== null && data.expire_by !== undefined && !expiresAt) {
    throw new TypeError("Razorpay payment link expiry is invalid");
  }
  return {
    id: data.id,
    shortUrl: shortUrl.toString(),
    status: statusMap[status as keyof typeof statusMap],
    amountMinor: amount(data.amount, "amount"),
    amountPaidMinor: amount(data.amount_paid ?? 0, "paid amount", true),
    currency: data.currency,
    expiresAt,
  };
}
