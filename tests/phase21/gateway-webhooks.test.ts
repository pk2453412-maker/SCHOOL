import { createHmac, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSandboxGatewayAdapter } from "@arclivo/finance";
import { createStudentFeeCheckoutOrder, handleSchoolPaymentWebhook } from "@/server/finance/gateway.service";
import { collectStudentFeePayment, getStudentFinancialLedger } from "@/server/finance/fees.service";
import { BRANCH_A, resetMockDb, SCHOOL_A, seedMockGatewayAndStudent } from "./db-mock";

describe("Phase 21 Online Payment Gateway & Webhook Security", () => {
  const SECRET_RZP = "rzp_sandbox_secret_phase21";
  const SECRET_CF = "cf_sandbox_secret_phase21";
  let tmpStorageRoot = "";

  beforeAll(() => {
    tmpStorageRoot = mkdtempSync(join(tmpdir(), "arclivo-gw-test-"));
    process.env.STORAGE_ROOT = tmpStorageRoot;
    process.env.RAZORPAY_SCHOOL_API_SECRET = SECRET_RZP;
    process.env.CASHFREE_SCHOOL_API_SECRET = SECRET_CF;
    process.env.RAZORPAY_SCHOOL_WEBHOOK_SECRET = SECRET_RZP;
    process.env.CASHFREE_SCHOOL_WEBHOOK_SECRET = SECRET_CF;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        const href = String(url);
        const bodyObj = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        if (href.includes("razorpay.com")) {
          return new Response(
            JSON.stringify({ id: `sandbox_razorpay_${String(bodyObj.receipt ?? "ord")}` }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            order_id: `sandbox_cashfree_${String(bodyObj.order_id ?? "ord")}`,
            payment_session_id: "session_cf_sandbox_test",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    delete process.env.RAZORPAY_SCHOOL_API_SECRET;
    delete process.env.CASHFREE_SCHOOL_API_SECRET;
    delete process.env.RAZORPAY_SCHOOL_WEBHOOK_SECRET;
    delete process.env.CASHFREE_SCHOOL_WEBHOOK_SECRET;
    delete process.env.STORAGE_ROOT;
    rmSync(tmpStorageRoot, { recursive: true, force: true });
  });

  beforeEach(() => {
    resetMockDb();
  });

  function signPayload(secret: string, body: string) {
    return createHmac("sha256", secret).update(body).digest("hex");
  }

  it("blocks live gateway execution by default while allowing provider-agnostic sandbox checkout", async () => {
    const adapter = createSandboxGatewayAdapter("RAZORPAY");
    await expect(
      adapter.createCheckoutOrder({
        schoolId: SCHOOL_A,
        merchantAccountId: "merch_live",
        internalOrderId: randomUUID(),
        amountMinor: 500_000n,
        currency: "INR",
        studentAdmissionNumber: "ADM-1001",
        receiptLabel: "INV-001",
        mode: "LIVE",
      }),
    ).rejects.toThrow();

    const cfAdapter = createSandboxGatewayAdapter("CASHFREE");
    const cfOrder = await cfAdapter.createCheckoutOrder({
      schoolId: SCHOOL_A,
      merchantAccountId: "cf_merch_1",
      internalOrderId: "ord-cf-1",
      amountMinor: 350_000n,
      currency: "INR",
      studentAdmissionNumber: "ADM-1002",
      receiptLabel: "INV-002",
      mode: "SANDBOX",
      credentialSecret: SECRET_CF,
      customerPhone: "+919876543210",
    });
    expect(cfOrder.providerOrderId).toContain("sandbox_cashfree_");
    expect(cfOrder.checkoutMode).toBe("SANDBOX");
    expect((cfOrder as unknown as Record<string, unknown>).gatewaySecret).toBeUndefined();
  });

  it("creates idempotent server-priced checkout, settles valid webhook, rejects tampered signatures, prevents replay, and safely handles concurrent offline settlement", async () => {
    const studentId = randomUUID();
    const gatewayId = randomUUID();
    const invoiceId = randomUUID();
    seedMockGatewayAndStudent({
      schoolId: SCHOOL_A,
      studentId,
      gatewayId,
      invoiceId,
      invoiceAmountMinor: 500_000n, // ₹5,000.00
      webhookSecret: SECRET_RZP,
      provider: "RAZORPAY",
    });

    // 1. Server calculates outstanding & respects idempotency key
    const order1 = await createStudentFeeCheckoutOrder({
      studentId,
      invoiceId,
      provider: "RAZORPAY",
      idempotencyKey: "chk-idem-001",
    });
    const order2 = await createStudentFeeCheckoutOrder({
      studentId,
      invoiceId,
      provider: "RAZORPAY",
      idempotencyKey: "chk-idem-001",
    });
    expect(order1.id).toBe(order2.id);
    expect(order1.amountMinor).toBe("500000");

    // 2. Reject invalid HMAC signature
    const badBody = JSON.stringify({
      event: "payment.captured",
      event_id: "evt_tampered",
      payload: {
        payment: {
          entity: {
            id: "pay_bad",
            order_id: order1.providerOrderId,
            amount: 500000,
            currency: "INR",
            merchant_id: "merch_school_a",
          },
        },
      },
    });
    await expect(
      handleSchoolPaymentWebhook({
        provider: "RAZORPAY",
        endpointId: gatewayId,
        rawBody: badBody,
        signatureHeader: "0000invalid",
      }),
    ).rejects.toThrow(/signature/i);

    // 3. Reject merchant mismatch even when signed
    const badMerchBody = JSON.stringify({
      event: "payment.captured",
      event_id: "evt_wrong_merch",
      payload: {
        payment: {
          entity: {
            id: "pay_mismatched_merch",
            order_id: order1.providerOrderId,
            amount: 500000,
            currency: "INR",
            merchant_id: "merch_attacker_account",
          },
        },
      },
    });
    const badMerchRes = await handleSchoolPaymentWebhook({
      provider: "RAZORPAY",
      endpointId: gatewayId,
      rawBody: badMerchBody,
      signatureHeader: signPayload(SECRET_RZP, badMerchBody),
    });
    expect(badMerchRes.status).toBe("FAILED");
    expect(badMerchRes.reason).toMatch(/merchant/i);

    // 4. Reject underpaid amount mismatch
    const underpayBody = JSON.stringify({
      event: "payment.captured",
      event_id: "evt_underpaid",
      payload: {
        payment: {
          entity: {
            id: "pay_under",
            order_id: order1.providerOrderId,
            amount: 100000,
            currency: "INR",
            merchant_id: "merch_school_a",
          },
        },
      },
    });
    const underpayResult = await handleSchoolPaymentWebhook({
      provider: "RAZORPAY",
      endpointId: gatewayId,
      rawBody: underpayBody,
      signatureHeader: signPayload(SECRET_RZP, underpayBody),
    });
    expect(underpayResult.status).toBe("FAILED");
    expect(underpayResult.reason).toMatch(/amount/i);

    // Reset order status back to CREATED for settlement after mismatch tests
    const existingOrder = (await import("./db-mock")).dbStore.paymentOrders.get(order1.id);
    if (existingOrder) existingOrder.status = "CREATED";

    // 5. Simulate concurrent offline CASH collection settling ₹5,000 before delayed webhook arrives!
    await collectStudentFeePayment({
      studentId,
      branchId: BRANCH_A,
      amountDecimal: "5000.00",
      method: "CASH",
      idempotencyKey: "offline-cash-concurrent",
      allocations: [{ invoiceId, amountDecimal: "5000.00" }],
      verifyImmediately: true,
    });

    // 6. Delayed valid gateway webhook arrives for same order -> settles cleanly & parks surplus as advance StudentCredit (no double allocation on invoice)
    const goodBody = JSON.stringify({
      event: "payment.captured",
      event_id: "evt_valid_001",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_ok",
            order_id: order1.providerOrderId,
            amount: 500000,
            currency: "INR",
            merchant_id: "merch_school_a",
          },
        },
      },
    });
    const sig = signPayload(SECRET_RZP, goodBody);
    const settled = await handleSchoolPaymentWebhook({
      provider: "RAZORPAY",
      endpointId: gatewayId,
      rawBody: goodBody,
      signatureHeader: sig,
    });
    expect(settled.status).toBe("PROCESSED");

    // 7. Replay exact same providerEventId -> idempotent duplicate response
    const replay = await handleSchoolPaymentWebhook({
      provider: "RAZORPAY",
      endpointId: gatewayId,
      rawBody: goodBody,
      signatureHeader: sig,
    });
    expect(replay.duplicate).toBe(true);

    // Student ledger reflects exact ₹5,000 invoiced, ₹10,000 collected (offline + online), ₹5,000 excess safely held in advance credit!
    const ledger = await getStudentFinancialLedger(studentId);
    expect(ledger.totals.totalInvoicedMinor).toBe("500000");
    expect(ledger.totals.totalCollectedMinor).toBe("1000000");
    expect(ledger.totals.availableCreditMinor).toBe("500000");
    expect(ledger.totals.totalOutstandingMinor).toBe("0");
  });

  it("handles failed Cashfree payment webhooks cleanly without creating receipts or payments", async () => {
    const studentId = randomUUID();
    const gatewayId = randomUUID();
    const invoiceId = randomUUID();
    seedMockGatewayAndStudent({
      schoolId: SCHOOL_A,
      studentId,
      gatewayId,
      invoiceId,
      invoiceAmountMinor: 250_000n,
      webhookSecret: SECRET_CF,
      provider: "CASHFREE",
    });

    const order = await createStudentFeeCheckoutOrder({
      studentId,
      invoiceId,
      provider: "CASHFREE",
      idempotencyKey: "chk-cf-fail-1",
    });

    const failBody = JSON.stringify({
      id: "evt_cf_failed_1",
      type: "PAYMENT_FAILED_WEBHOOK",
      data: {
        order: { order_id: order.providerOrderId, order_amount: 2500, order_currency: "INR" },
        payment: { cf_payment_id: "cf_pay_fail", payment_amount: 2500, payment_currency: "INR" },
      },
    });
    const cfTs = "1700000000000";
    const cfSig = createHmac("sha256", SECRET_CF).update(`${cfTs}${failBody}`).digest("base64");
    const res = await handleSchoolPaymentWebhook({
      provider: "CASHFREE",
      endpointId: gatewayId,
      rawBody: failBody,
      signatureHeader: cfSig,
      webhookTimestamp: cfTs,
    });
    expect(res.status).toBe("FAILED_RECORDED");

    const ledger = await getStudentFinancialLedger(studentId);
    expect(ledger.totals.totalCollectedMinor).toBe("0");
    expect(ledger.totals.totalOutstandingMinor).toBe("250000");
  });
});
