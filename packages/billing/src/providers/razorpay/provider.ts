export interface RazorpayOrderRequest {
  amountMinor: bigint;
  currency: string;
  internalReference: string;
  notes?: Readonly<Record<string, string>>;
}

export interface RazorpayPaymentLinkRequest {
  amountMinor: bigint;
  currency: string;
  referenceId: string;
  description: string;
  expiresAt?: Date;
  notes?: Readonly<Record<string, string>>;
}

export type RazorpayProviderResult<T> =
  | {
      enabled: false;
      reason: "DISABLED" | "LIVE_MODE_NOT_AUTHORIZED";
    }
  | {
      enabled: true;
      data: T;
    };

function validateAmountMinor(amountMinor: bigint): void {
  if (amountMinor < 1n || amountMinor > 9_223_372_036_854_775_807n) {
    throw new RangeError("Razorpay amount must be a positive PostgreSQL BIGINT minor-unit value");
  }
}

function validateConfiguration(source: NodeJS.ProcessEnv) {
  if (source.BILLING_GATEWAY_ENABLED !== "true") {
    return { enabled: false as const, reason: "DISABLED" as const };
  }
  if (source.BILLING_MODE !== "test") {
    return { enabled: false as const, reason: "LIVE_MODE_NOT_AUTHORIZED" as const };
  }
  const keyId = source.RAZORPAY_KEY_ID?.trim();
  const keySecret = source.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay test-mode key configuration is incomplete");
  }
  return { enabled: true as const, keyId, keySecret };
}

async function razorpayRequest<T>(
  source: NodeJS.ProcessEnv,
  path: string,
  init: RequestInit,
): Promise<RazorpayProviderResult<T>> {
  const configuration = validateConfiguration(source);
  if (!configuration.enabled) return configuration;
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Basic ${Buffer.from(`${configuration.keyId}:${configuration.keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Razorpay API request failed with status ${response.status}`);
  }
  return { enabled: true, data: await response.json() as T };
}

export async function createRazorpayOrder(
  input: RazorpayOrderRequest,
  source: NodeJS.ProcessEnv = process.env,
): Promise<RazorpayProviderResult<unknown>> {
  validateAmountMinor(input.amountMinor);
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new TypeError("Razorpay currency must be uppercase");
  if (!input.internalReference.trim()) throw new TypeError("Internal reference is required");
  return razorpayRequest(source, "/orders", {
    method: "POST",
    body: JSON.stringify({
      amount: input.amountMinor.toString(),
      currency: input.currency,
      receipt: input.internalReference,
      notes: input.notes ? Object.fromEntries(Object.entries(input.notes).slice(0, 15)) : undefined,
    }),
  });
}

export async function fetchRazorpayPayment(
  paymentId: string,
  source: NodeJS.ProcessEnv = process.env,
): Promise<RazorpayProviderResult<unknown>> {
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) throw new TypeError("Invalid Razorpay payment identifier");
  return razorpayRequest(source, `/payments/${paymentId}`, { method: "GET" });
}

export async function fetchRazorpayRefund(
  refundId: string,
  source: NodeJS.ProcessEnv = process.env,
): Promise<RazorpayProviderResult<unknown>> {
  if (!/^rfnd_[A-Za-z0-9]+$/.test(refundId)) throw new TypeError("Invalid Razorpay refund identifier");
  return razorpayRequest(source, `/refunds/${refundId}`, { method: "GET" });
}

export async function createRazorpayPaymentLink(
  input: RazorpayPaymentLinkRequest,
  source: NodeJS.ProcessEnv = process.env,
): Promise<RazorpayProviderResult<unknown>> {
  validateAmountMinor(input.amountMinor);
  if (input.amountMinor > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Razorpay payment link amount exceeds the exact provider integer range");
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new TypeError("Razorpay currency must be uppercase");
  if (!input.referenceId.trim() || input.referenceId.length > 40) throw new TypeError("Payment link reference is invalid");
  if (!input.description.trim() || input.description.length > 2048) throw new TypeError("Payment link description is invalid");
  if (input.expiresAt && (!Number.isFinite(input.expiresAt.getTime()) || input.expiresAt.getTime() <= Date.now() ||
      input.expiresAt.getTime() > Date.now() + 180 * 86_400_000)) {
    throw new TypeError("Razorpay payment link expiry must be within the next six months");
  }
  return razorpayRequest(source, "/payment_links", {
    method: "POST",
    body: JSON.stringify({
      amount: Number(input.amountMinor),
      currency: input.currency,
      reference_id: input.referenceId,
      description: input.description,
      accept_partial: false,
      reminder_enable: false,
      notify: { sms: false, email: false },
      ...(input.expiresAt ? { expire_by: Math.floor(input.expiresAt.getTime() / 1000) } : {}),
      notes: input.notes ? Object.fromEntries(Object.entries(input.notes).slice(0, 15)) : undefined,
    }),
  });
}

export async function cancelRazorpayPaymentLink(
  paymentLinkId: string,
  source: NodeJS.ProcessEnv = process.env,
): Promise<RazorpayProviderResult<unknown>> {
  if (!/^plink_[A-Za-z0-9]+$/.test(paymentLinkId)) throw new TypeError("Invalid Razorpay payment link identifier");
  return razorpayRequest(source, `/payment_links/${paymentLinkId}/cancel`, { method: "POST", body: "{}" });
}
