import { describe, expect, it } from "vitest";
import {
  createRazorpayOrder,
  createRazorpayPaymentLink,
  cancelRazorpayPaymentLink,
  fetchRazorpayPayment,
  fetchRazorpayRefund,
} from "./provider";
import { parseRazorpayPaymentSnapshot } from "./payment";
import { parseRazorpayPaymentLinkSnapshot } from "./payment-link";

describe("Razorpay provider fail-open boundaries", () => {
  it("returns disabled without making a provider call", async () => {
    await expect(createRazorpayOrder({
      amountMinor: 49900n,
      currency: "INR",
      internalReference: "INV-000001",
    }, {
      BILLING_GATEWAY_ENABLED: "false",
      BILLING_MODE: "test",
    })).resolves.toEqual({ enabled: false, reason: "DISABLED" });
  });

  it("rejects live mode and validates provider identifiers", async () => {
    await expect(fetchRazorpayPayment("pay_test123", {
      BILLING_GATEWAY_ENABLED: "true",
      BILLING_MODE: "live",
      RAZORPAY_KEY_ID: "rzp_test",
      RAZORPAY_KEY_SECRET: "secret",
    })).resolves.toEqual({ enabled: false, reason: "LIVE_MODE_NOT_AUTHORIZED" });
    await expect(fetchRazorpayPayment("client_supplied", {})).rejects.toThrow("Invalid Razorpay payment identifier");
    await expect(fetchRazorpayRefund("rfnd_test123", {})).resolves.toEqual({ enabled: false, reason: "DISABLED" });
  });

  it("rejects invalid order amounts and currencies", async () => {
    await expect(createRazorpayOrder({
      amountMinor: 0n,
      currency: "INR",
      internalReference: "INV-000001",
    }, {})).rejects.toThrow(RangeError);
    await expect(createRazorpayOrder({
      amountMinor: 49900n,
      currency: "inr",
      internalReference: "INV-000001",
    }, {})).rejects.toThrow(TypeError);
  });

  it("keeps payment links disabled outside configured test mode and rejects invalid provider ids", async () => {
    await expect(createRazorpayPaymentLink({
      amountMinor: 5000n, currency: "INR", referenceId: "invoice-test", description: "School subscription invoice",
    }, { BILLING_GATEWAY_ENABLED: "true", BILLING_MODE: "live" })).resolves.toEqual({
      enabled: false, reason: "LIVE_MODE_NOT_AUTHORIZED",
    });
    await expect(cancelRazorpayPaymentLink("client_supplied", {})).rejects.toThrow("Invalid Razorpay payment link identifier");
    await expect(createRazorpayPaymentLink({
      amountMinor: 0n, currency: "INR", referenceId: "invoice-test", description: "School subscription invoice",
    }, {})).rejects.toThrow(RangeError);
  });
});

describe("Razorpay payment reconciliation snapshots", () => {
  const captured = {
    id: "pay_test123",
    order_id: "order_test123",
    amount: 125000,
    currency: "INR",
    status: "captured",
    method: "upi",
  };

  it("accepts only complete provider snapshots with exact minor-unit amounts", () => {
    expect(parseRazorpayPaymentSnapshot(captured)).toEqual({
      id: "pay_test123",
      orderId: "order_test123",
      amountMinor: 125000n,
      currency: "INR",
      status: "CAPTURED",
      method: "RAZORPAY_UPI",
    });
    expect(() => parseRazorpayPaymentSnapshot({ ...captured, amount: 1.25 })).toThrow(RangeError);
    expect(() => parseRazorpayPaymentSnapshot({ ...captured, status: "created" })).toThrow(TypeError);
    expect(() => parseRazorpayPaymentSnapshot({ ...captured, order_id: "client_order" })).toThrow(TypeError);
  });
});

describe("Razorpay hosted payment link snapshots", () => {
  const created = {
    id: "plink_test123", short_url: "https://rzp.io/i/test123", status: "created",
    amount: 125000, amount_paid: 0, currency: "INR", expire_by: 1_900_000_000,
  };

  it("accepts a provider hosted URL and keeps minor-unit precision", () => {
    expect(parseRazorpayPaymentLinkSnapshot(created)).toEqual({
      id: "plink_test123", shortUrl: "https://rzp.io/i/test123", status: "CREATED",
      amountMinor: 125000n, amountPaidMinor: 0n, currency: "INR", expiresAt: new Date(1_900_000_000_000),
    });
    expect(() => parseRazorpayPaymentLinkSnapshot({ ...created, short_url: "https://example.com/pay" })).toThrow(TypeError);
    expect(() => parseRazorpayPaymentLinkSnapshot({ ...created, status: "created", amount: 12.5 })).toThrow(RangeError);
  });
});
