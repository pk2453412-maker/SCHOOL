import { describe, expect, it } from "vitest";
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  fetchRazorpayRefund,
} from "./provider";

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
});
