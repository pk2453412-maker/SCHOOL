import { describe, expect, it, vi, afterEach } from "vitest";
import { getReceiptAndDownloadPdf, getStudentFinancialLedger } from "@/server/finance/fees.service";

const { tx } = vi.hoisted(() => ({
  tx: {
    student: { findFirst: vi.fn() },
    studentFeeInvoice: { findMany: vi.fn() },
    feePayment: { findMany: vi.fn() },
    studentCredit: { findMany: vi.fn() },
    studentFeeConcession: { findMany: vi.fn() },
    studentScholarship: { findMany: vi.fn() },
    paymentOrder: { findMany: vi.fn() },
    paymentGatewayAccount: { findMany: vi.fn() },
    feeReceipt: { findFirst: vi.fn(), update: vi.fn() },
  },
}));
vi.mock("@/server/finance/accounting.service", () => ({}));
vi.mock("@/server/communication/outbox-writer", () => ({}));
vi.mock("@/server/finance/finance-auth", () => ({
  FinanceServiceError: class extends Error {},
  assertLinkedStudentScope: vi.fn(),
  assertFinanceBranchAuthorized: vi.fn(),
  runFinanceTransaction: (_: unknown, callback: (tx: unknown, scope: unknown) => unknown) =>
    callback(tx, {
      schoolId: "school",
      accessMode: "LINKED_GUARDIAN",
      timezone: "Asia/Kolkata",
      currency: "INR",
    }),
}));

describe("Parent fee ledger", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });
  it("counts verified allocations and credits exactly once and waits until the next school day to flag overdue", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-01T18:29:59Z"));
    tx.student.findFirst.mockResolvedValue({ id: "child", enrollments: [] });
    for (const model of [
      tx.studentCredit,
      tx.studentFeeConcession,
      tx.studentScholarship,
      tx.paymentOrder,
      tx.paymentGatewayAccount,
    ])
      model.findMany.mockResolvedValue([]);
    tx.feePayment.findMany.mockResolvedValue([
      {
        status: "VERIFIED",
        amountMinor: 2000n,
        verifiedAt: new Date("2026-03-25"),
        id: "paid",
        method: "CARD",
      },
      { status: "PENDING", amountMinor: 7500n },
    ]);
    tx.studentFeeInvoice.findMany.mockResolvedValue([
      {
        invoiceNumber: "one",
        billingPeriodKey: "April",
        dueDate: new Date("2026-04-01"),
        status: "PARTIALLY_PAID",
        subtotalMinor: 10000n,
        totalMinor: 9500n,
        discountMinor: 500n,
        adjustmentMinor: 0n,
        paymentAllocations: [{ amountMinor: 2000n }],
        creditAllocations: [{ amountMinor: 500n }],
      },
    ]);
    const today = await getStudentFinancialLedger("child");
    expect(today.totals).toMatchObject({
      totalOutstandingMinor: "7000",
      totalOverdueMinor: "0",
      totalCollectedMinor: "2000",
    });
    expect(today.invoices[0]?.derivedStatus).toBe("PARTIALLY_PAID");
    vi.setSystemTime(new Date("2026-04-01T18:30:01Z"));
    const tomorrow = await getStudentFinancialLedger("child");
    expect(tomorrow.totals.totalOverdueMinor).toBe("7000");
    expect(tomorrow.invoices[0]?.derivedStatus).toBe("OVERDUE");
  });
  it.each([
    ["VERIFIED", new Date()],
    ["PENDING", null],
  ])("declines invalid receipts before recording a reprint for %s", async (status, cancelledAt) => {
    tx.feeReceipt.findFirst.mockResolvedValue({
      id: "receipt",
      cancelledAt,
      payment: { studentId: "child", status },
    });
    await expect(getReceiptAndDownloadPdf("receipt")).rejects.toThrow("No verified receipt");
    expect(tx.feeReceipt.update).not.toHaveBeenCalled();
  });
});
