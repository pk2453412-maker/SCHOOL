import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { verifyReceiptQrSignature } from "@arclivo/finance";
import {
  collectStudentFeePayment,
  createAndApproveOrCompleteRefund,
  decideRefundApproval,
  getReceiptAndDownloadPdf,
  getStudentFinancialLedger,
  reverseVerifiedPayment,
  verifyClaimedPayment,
} from "@/server/finance/fees.service";
import {
  BRANCH_A,
  resetMockDb,
  SCHOOL_A,
  SCHOOL_B,
  seedMockGatewayAndStudent,
  switchMockActor,
} from "./db-mock";

describe("Phase 17 Cashier Backend Collection, Verification, Receipts & Isolation", () => {
  let tmpStorageRoot = "";

  beforeAll(() => {
    tmpStorageRoot = mkdtempSync(join(tmpdir(), "arclivo-p17-cashier-"));
    process.env.STORAGE_ROOT = tmpStorageRoot;
  });

  afterAll(() => {
    delete process.env.STORAGE_ROOT;
    if (tmpStorageRoot) rmSync(tmpStorageRoot, { recursive: true, force: true });
  });

  beforeEach(() => {
    resetMockDb();
    switchMockActor({ userId: "user-cashier-a", schoolId: SCHOOL_A });
  });

  it("collects CASH with idempotency, decimal minor precision, full PDF & QR, and preserves cross-tenant isolation", async () => {
    const studentA = randomUUID();
    const invoiceId = randomUUID();
    seedMockGatewayAndStudent({
      schoolId: SCHOOL_A,
      studentId: studentA,
      gatewayId: randomUUID(),
      invoiceId,
      invoiceAmountMinor: 800_000n,
      webhookSecret: "sec-1",
    });

    const cash = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "3000.50",
      method: "CASH",
      idempotencyKey: "cash-idem-001",
      allocations: [{ invoiceId, amountDecimal: "3000.50" }],
      verifyImmediately: true,
    });
    expect(cash.payment.status).toBe("VERIFIED");
    expect(cash.payment.amountMinor).toBe("300050");
    expect(cash.receipt?.receiptNumber).toBeTruthy();

    // Idempotent duplicate tap must not create a second payment
    const duplicate = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "3000.50",
      method: "CASH",
      idempotencyKey: "cash-idem-001",
      allocations: [{ invoiceId, amountDecimal: "3000.50" }],
      verifyImmediately: true,
    });
    expect(duplicate.allocPlan).toBeNull();
    expect(duplicate.payment.id).toBe(cash.payment.id);

    const a4Pdf = await getReceiptAndDownloadPdf(cash.receipt!.id, "A4");
    const thermalPdf = await getReceiptAndDownloadPdf(cash.receipt!.id, "COMPACT_80MM");
    expect(Buffer.from(a4Pdf.base64, "base64").subarray(0, 4).toString("utf8")).toBe("%PDF");
    expect(Buffer.from(thermalPdf.base64, "base64").subarray(0, 4).toString("utf8")).toBe("%PDF");

    const ledger = await getStudentFinancialLedger(studentA);
    expect(ledger.totals.totalCollectedMinor).toBe("300050");
    expect(ledger.totals.totalOutstandingMinor).toBe("499950");

    // Cross-school actor cannot read School A student's fee ledger
    switchMockActor({ userId: "user-cashier-b", schoolId: SCHOOL_B });
    await expect(getStudentFinancialLedger(studentA)).rejects.toThrow();
  });

  it("issues full PDF+QR receipt only after verifying UPI, and blocks re-verifying FAILED/RETURNED cheque", async () => {
    const studentA = randomUUID();
    const invoiceId = randomUUID();
    seedMockGatewayAndStudent({
      schoolId: SCHOOL_A,
      studentId: studentA,
      gatewayId: randomUUID(),
      invoiceId,
      invoiceAmountMinor: 500_000n,
      webhookSecret: "sec-2",
    });

    // Pending UPI does not reduce outstanding balance or emit final receipt
    const pendingUpi = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "5000.00",
      method: "UPI",
      externalReference: "UTR-778899",
      idempotencyKey: "upi-pending-001",
      allocations: [{ invoiceId, amountDecimal: "5000.00" }],
      verifyImmediately: false,
    });
    expect(pendingUpi.payment.status).toBe("PENDING_VERIFICATION");
    expect(pendingUpi.receipt).toBeNull();

    const beforeVerify = await getStudentFinancialLedger(studentA);
    expect(beforeVerify.totals.totalCollectedMinor).toBe("0");
    expect(beforeVerify.totals.totalOutstandingMinor).toBe("500000");

    const verifiedUpi = await verifyClaimedPayment(pendingUpi.payment.id);
    expect(verifiedUpi.status).toBe("VERIFIED");
    expect(verifiedUpi.receipt?.receiptNumber).toBeTruthy();

    const qrPayload = (verifiedUpi.receipt?.snapshot as { qrPayload?: string } | undefined)?.qrPayload;
    expect(qrPayload).toBeTruthy();
    const qrParsed = JSON.parse(qrPayload!) as { r: string; d: string; sig: string };
    expect(
      verifyReceiptQrSignature({
        schoolId: SCHOOL_A,
        receiptNumber: qrParsed.r,
        issuedDate: qrParsed.d,
        cancelled: false,
        signature: qrParsed.sig,
        secret: process.env.AUTH_SECRET ?? "dev-receipt-verify-secret",
      }),
    ).toBe(true);

    const thermal = await getReceiptAndDownloadPdf(verifiedUpi.receipt!.id, "COMPACT_80MM");
    expect(Buffer.from(thermal.base64, "base64").subarray(0, 4).toString("utf8")).toBe("%PDF");

    // Bounced cheque moves DEPOSITED -> RETURNED -> FAILED and cannot be verified into a receipt later
    const cheque = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "500.00",
      method: "CHEQUE",
      chequeNumber: "445566",
      chequeBankName: "SBI Main",
      idempotencyKey: "cheque-bounce-001",
      allocations: [],
      verifyImmediately: false,
    });
    await verifyClaimedPayment(cheque.payment.id, "DEPOSITED");
    const bounced = await verifyClaimedPayment(cheque.payment.id, "RETURNED");
    expect((bounced as { chequeStatus?: string }).chequeStatus).toBe("RETURNED");
    const afterBounce = await getStudentFinancialLedger(studentA);
    expect(afterBounce.payments.find((p) => p.id === cheque.payment.id)?.status).toBe("FAILED");
    await expect(verifyClaimedPayment(cheque.payment.id)).rejects.toThrow(/Cannot verify a failed payment/i);
  });

  it("enforces dual-control refund approval and preserves original payment on reversal", async () => {
    const studentA = randomUUID();
    const invoiceId = randomUUID();
    seedMockGatewayAndStudent({
      schoolId: SCHOOL_A,
      studentId: studentA,
      gatewayId: randomUUID(),
      invoiceId,
      invoiceAmountMinor: 500_000n,
      webhookSecret: "sec-3",
    });

    const cash = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "2000.00",
      method: "CASH",
      idempotencyKey: "cash-ref-001",
      allocations: [{ invoiceId, amountDecimal: "2000.00" }],
      verifyImmediately: true,
    });

    const reqRefund = await createAndApproveOrCompleteRefund({
      paymentId: cash.payment.id,
      amountDecimal: "500.00",
      refundReason: "EXCESS_PAYMENT",
      reasonNotes: "Over-collected at counter",
      method: "BANK_TRANSFER",
      completeImmediately: false,
    });
    expect(reqRefund.status).toBe("REQUESTED");

    // Requester cannot self-approve their own refund request
    await expect(decideRefundApproval(reqRefund.id, "APPROVE")).rejects.toThrow(/self-approve/i);

    switchMockActor({ userId: "user-director-a", schoolId: SCHOOL_A });
    const approved = await decideRefundApproval(reqRefund.id, "APPROVE");
    expect(approved.status).toBe("APPROVED");

    const reversal = await reverseVerifiedPayment(cash.payment.id, "Duplicate cash entry audit");
    expect(reversal.reversedPaymentId).toBe(cash.payment.id);
    const ledger = await getStudentFinancialLedger(studentA);
    expect(ledger.payments.some((p) => p.id === cash.payment.id && p.status === "REVERSED")).toBe(true);
  });
});
