import { createHmac, timingSafeEqual } from "node:crypto";
import type { CurrencyCode } from "../types/index";

export class GatewayNotConfiguredError extends Error {
  constructor(message = "Online school payment gateway execution is disabled by configuration") {
    super(message);
    this.name = "GatewayNotConfiguredError";
  }
}

export interface CreateCheckoutOrderRequest {
  schoolId: string;
  merchantAccountId: string;
  internalOrderId: string;
  amountMinor: bigint;
  currency: CurrencyCode;
  studentAdmissionNumber: string;
  receiptLabel: string;
  mode: "SANDBOX" | "LIVE";
  credentialSecret?: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  returnUrl?: string;
}

export interface CreateCheckoutOrderResult {
  provider: string;
  providerOrderId: string;
  checkoutMode: "SANDBOX" | "LIVE";
  amountMinor: bigint;
  currency: CurrencyCode;
  status: "CREATED";
  checkoutSessionId?: string;
  checkoutKey?: string;
}

export interface VerifiedWebhookPayload {
  providerEventId: string;
  eventType: "payment.captured" | "payment.failed" | "refund.processed";
  providerOrderId: string;
  providerPaymentId: string;
  amountMinor: bigint;
  currency: CurrencyCode;
  merchantId?: string | null;
}

export interface PaymentGatewayAdapter {
  provider: string;
  isLiveExecutionEnabled: boolean;
  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean;
  parseWebhookEvent(rawBody: string): VerifiedWebhookPayload;
  createCheckoutOrder(input: CreateCheckoutOrderRequest): Promise<CreateCheckoutOrderResult>;
}

export function verifyHmacSha256(rawBody: string, signature: string, secret: string): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const cleanSig = signature.trim().toLowerCase();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(cleanSig, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export const disabledGatewayAdapter: PaymentGatewayAdapter = {
  provider: "disabled",
  isLiveExecutionEnabled: false,
  verifyWebhookSignature() {
    return false;
  },
  parseWebhookEvent() {
    throw new GatewayNotConfiguredError();
  },
  async createCheckoutOrder() {
    throw new GatewayNotConfiguredError();
  },
};

export function createSandboxGatewayAdapter(provider: "RAZORPAY" | "CASHFREE"): PaymentGatewayAdapter {
  return {
    provider,
    isLiveExecutionEnabled: false,
    verifyWebhookSignature(rawBody, signature, secret) {
      return verifyHmacSha256(rawBody, signature, secret);
    },
    parseWebhookEvent(rawBody) {
      const parsed = JSON.parse(rawBody) as Record<string, unknown>;
      if (provider === "RAZORPAY") {
        const entity = (parsed as { payload?: { payment?: { entity?: Record<string, unknown> } } })
          .payload?.payment?.entity;
        const eventName = String(parsed.event ?? "");
        const mappedType: VerifiedWebhookPayload["eventType"] =
          eventName === "payment.captured"
            ? "payment.captured"
            : eventName === "refund.processed"
              ? "refund.processed"
              : "payment.failed";
        return {
          providerEventId: String(parsed.event_id ?? entity?.id ?? parsed.id ?? ""),
          eventType: mappedType,
          providerOrderId: String(entity?.order_id ?? ""),
          providerPaymentId: String(entity?.id ?? ""),
          amountMinor: BigInt(Number(entity?.amount ?? 0)),
          currency: String(entity?.currency ?? "INR").toUpperCase() as CurrencyCode,
          merchantId: entity?.merchant_id ? String(entity.merchant_id) : null,
        };
      }

      // Cashfree v3 webhook envelope
      const data = (parsed.data ?? {}) as {
        order?: { order_id?: string; order_amount?: number; order_currency?: string };
        payment?: { cf_payment_id?: string | number; payment_amount?: number; payment_currency?: string };
      };
      const eventName = String(parsed.type ?? "");
      const mappedType: VerifiedWebhookPayload["eventType"] =
        eventName.includes("SUCCESS")
          ? "payment.captured"
          : eventName.includes("REFUND")
            ? "refund.processed"
            : "payment.failed";
      const amtMajor = Number(data.payment?.payment_amount ?? data.order?.order_amount ?? 0);
      return {
        providerEventId: String(parsed.id ?? data.payment?.cf_payment_id ?? ""),
        eventType: mappedType,
        providerOrderId: String(data.order?.order_id ?? ""),
        providerPaymentId: String(data.payment?.cf_payment_id ?? ""),
        amountMinor: BigInt(Math.round(amtMajor * 100)),
        currency: String(data.payment?.payment_currency ?? data.order?.order_currency ?? "INR").toUpperCase() as CurrencyCode,
        merchantId: null,
      };
    },
    async createCheckoutOrder(input) {
      if (input.mode === "LIVE" && process.env.FINANCE_GATEWAY_ENABLED !== "true") {
        throw new GatewayNotConfiguredError("Live payment execution is disabled until merchant verification and FINANCE_GATEWAY_ENABLED=true");
      }
      if (!input.credentialSecret) throw new GatewayNotConfiguredError("A gateway API secret must be configured in the server environment before checkout is available.");
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);
      try {
        if (provider === "RAZORPAY") {
          if (!Number.isSafeInteger(Number(input.amountMinor))) throw new GatewayNotConfiguredError("Payment amount exceeds the supported provider limit.");
          const response = await fetch("https://api.razorpay.com/v1/orders", {
            method: "POST",
            headers: {
              authorization: `Basic ${Buffer.from(`${input.merchantAccountId}:${input.credentialSecret}`).toString("base64")}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              amount: Number(input.amountMinor), currency: input.currency,
              receipt: input.internalOrderId.slice(0, 40),
              notes: { school_id: input.schoolId, admission_number: input.studentAdmissionNumber, invoice: input.receiptLabel },
            }),
            signal: controller.signal,
          });
          const result = await response.json() as { id?: string; error?: { description?: string } };
          if (!response.ok || !result.id) throw new GatewayNotConfiguredError(response.ok ? "The gateway did not return an order." : `Razorpay order creation failed (${response.status}): ${result.error?.description ?? "provider rejected the request"}`);
          return { provider, providerOrderId: result.id, checkoutMode: input.mode, amountMinor: input.amountMinor, currency: input.currency, status: "CREATED", checkoutKey: input.merchantAccountId };
        }

        const customerPhone = input.customerPhone?.replace(/\D/g, "") ?? "";
        if (customerPhone.length < 10) throw new GatewayNotConfiguredError("A parent or guardian phone number is required for Cashfree checkout.");
        const baseUrl = input.mode === "LIVE" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
        const response = await fetch(`${baseUrl}/orders`, {
          method: "POST",
          headers: {
            "x-client-id": input.merchantAccountId,
            "x-client-secret": input.credentialSecret,
            "x-api-version": "2025-01-01",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            order_id: input.internalOrderId.replace(/-/g, "").slice(0, 45),
            order_amount: Number(input.amountMinor) / 100,
            order_currency: input.currency,
            customer_details: { customer_id: input.schoolId.slice(0, 50), customer_phone: customerPhone, ...(input.customerEmail ? { customer_email: input.customerEmail } : {}) },
            order_note: `${input.receiptLabel} · ${input.studentAdmissionNumber}`.slice(0, 250),
            ...(input.returnUrl ? { order_meta: { return_url: input.returnUrl } } : {}),
          }),
          signal: controller.signal,
        });
        const result = await response.json() as { order_id?: string; payment_session_id?: string; message?: string };
        if (!response.ok || !result.order_id || !result.payment_session_id) throw new GatewayNotConfiguredError(response.ok ? "Cashfree did not return checkout session details." : `Cashfree order creation failed (${response.status}): ${result.message ?? "provider rejected the request"}`);
        return { provider, providerOrderId: result.order_id, checkoutSessionId: result.payment_session_id, checkoutMode: input.mode, amountMinor: input.amountMinor, currency: input.currency, status: "CREATED" };
      } catch (error) {
        if (error instanceof GatewayNotConfiguredError) throw error;
        if (controller.signal.aborted) throw new GatewayNotConfiguredError("Payment gateway request timed out. Please retry.");
        throw new GatewayNotConfiguredError("Payment gateway is unavailable. Please retry later.");
      } finally { clearTimeout(timeout); }
    },
  };
}

export function validateWebhookAgainstOrder(input: {
  webhook: VerifiedWebhookPayload;
  expectedSchoolId: string;
  actualSchoolId: string;
  expectedAmountMinor: bigint;
  expectedCurrency: CurrencyCode;
  expectedMerchantId?: string | null;
}): { ok: boolean; reason?: string } {
  if (input.expectedSchoolId !== input.actualSchoolId) {
    return { ok: false, reason: "Tenant mismatch on payment order" };
  }
  if (
    input.expectedMerchantId &&
    input.webhook.merchantId &&
    input.expectedMerchantId !== input.webhook.merchantId
  ) {
    return { ok: false, reason: "Merchant identifier mismatch on webhook payload" };
  }
  if (input.webhook.currency !== input.expectedCurrency) {
    return {
      ok: false,
      reason: `Currency mismatch: expected ${input.expectedCurrency}, received ${input.webhook.currency}`,
    };
  }
  if (input.webhook.amountMinor !== input.expectedAmountMinor) {
    return {
      ok: false,
      reason: `Amount mismatch: expected ${input.expectedAmountMinor}, received ${input.webhook.amountMinor}`,
    };
  }
  return { ok: true };
}
