import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "./signature";

describe("Razorpay signature verification", () => {
  it("verifies Checkout signatures using the server order ID", () => {
    const keySecret = "test-key-secret";
    const serverOrderId = "order_server_123";
    const paymentId = "pay_456";
    const signature = createHmac("sha256", keySecret)
      .update(`${serverOrderId}|${paymentId}`)
      .digest("hex");

    expect(verifyRazorpayCheckoutSignature({
      serverOrderId,
      paymentId,
      signature,
      keySecret,
    })).toBe(true);
    expect(verifyRazorpayCheckoutSignature({
      serverOrderId: "order_client_tampered",
      paymentId,
      signature,
      keySecret,
    })).toBe(false);
    expect(verifyRazorpayCheckoutSignature({
      serverOrderId,
      paymentId,
      signature: "invalid",
      keySecret,
    })).toBe(false);
  });

  it("verifies webhooks against the exact raw body bytes", () => {
    const webhookSecret = "test-webhook-secret";
    const rawBody = '{"event":"order.paid","payload":{}}';
    const signature = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

    expect(verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret })).toBe(true);
    expect(verifyRazorpayWebhookSignature({
      rawBody: '{"event": "order.paid","payload":{}}',
      signature,
      webhookSecret,
    })).toBe(false);
    expect(verifyRazorpayWebhookSignature({
      rawBody,
      signature: "0".repeat(64),
      webhookSecret,
    })).toBe(false);
  });
});
