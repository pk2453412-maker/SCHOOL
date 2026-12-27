import { it, describe, expect, vi, beforeEach } from "vitest";
import { createStudentFeeCheckoutOrder } from "@/server/finance/gateway.service";
const { tx } = vi.hoisted(() => ({
  tx: {
    paymentOrder: { findFirst: vi.fn(), create: vi.fn() },
    studentFeeInvoice: { findFirst: vi.fn() },
  },
}));
vi.mock("@/server/finance/finance-auth", () => ({
  FinanceServiceError: class extends Error {},
  assertLinkedStudentScope: vi.fn(),
  runFinanceTransaction: (_: unknown, callback: (tx: unknown, scope: unknown) => unknown) =>
    callback(tx, { schoolId: "school", actorId: "guardian", currency: "INR" }),
}));
vi.mock("@/server/finance/fees.service", () => ({ collectOrRecordStudentFeePaymentInTx: vi.fn() }));
vi.mock("../../packages/database/src/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("../../packages/database/src/tenant", () => ({ withTenantTransaction: vi.fn() }));
const order = {
  id: "old",
  studentId: "child",
  initiatedByUserId: "guardian",
  providerOrderId: "test",
  invoiceIds: ["invoice"],
  amountMinor: 150n,
  status: "CREATED",
  expiresAt: new Date("2099-01-01"),
  currency: "INR",
  gatewayAccount: {
    provider: "RAZORPAY",
    merchantAccountId: "key",
    mode: "SANDBOX",
    enabled: true,
  },
};
const input = { studentId: "child", resumeOrderId: "old" };
describe("Checkout resumption", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tx.paymentOrder.findFirst.mockResolvedValue(order);
    tx.studentFeeInvoice.findFirst.mockResolvedValue({
      totalMinor: 300n,
      paymentAllocations: [{ amountMinor: 50n }],
      creditAllocations: [{ amountMinor: 100n }],
    });
  });
  it("uses the saved order and the guardian identity", async () => {
    const result = await createStudentFeeCheckoutOrder(input);
    expect(result).toMatchObject({
      id: "old",
      amountMinor: "150",
      checkout: { providerOrderId: "test" },
    });
    expect(tx.paymentOrder.findFirst.mock.calls[0]?.[0].where).toMatchObject({
      studentId: "child",
      initiatedByUserId: "guardian",
      id: "old",
    });
    expect(tx.paymentOrder.create).not.toHaveBeenCalled();
  });
  it("rejects a changed balance or a reused key for a different amount", async () => {
    tx.paymentOrder.findFirst.mockResolvedValue({ ...order, amountMinor: 151n });
    await expect(createStudentFeeCheckoutOrder(input)).rejects.toThrow("balance changed");
    await expect(
      createStudentFeeCheckoutOrder({
        studentId: "child",
        invoiceId: "invoice",
        provider: "RAZORPAY",
        amountMinor: "100",
        idempotencyKey: "same-key",
      }),
    ).rejects.toThrow("different payment");
  });
  it.each([
    { status: "CAPTURED" },
    { expiresAt: new Date(0) },
    { studentId: "other" },
    { initiatedByUserId: "other" },
  ])("never starts another checkout on a rejected return %o", async (change) => {
    tx.paymentOrder.findFirst.mockResolvedValue({ ...order, ...change });
    await expect(createStudentFeeCheckoutOrder(input)).rejects.toThrow();
    expect(tx.paymentOrder.create).not.toHaveBeenCalled();
  });
});
