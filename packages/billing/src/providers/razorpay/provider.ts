export interface RazorpayOrderRequest {
  amountMinor: bigint;
  currency: string;
  internalReference: string;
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
