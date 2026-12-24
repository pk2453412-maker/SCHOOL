import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSchoolInvoiceCheckout } from "./school-billing-gateway.service";

const mocks = vi.hoisted(() => ({
  withTenantTransaction: vi.fn(),
  createRazorpayOrder: vi.fn(),
  fetchRazorpayPayment: vi.fn(),
  verifyRazorpayCheckoutSignature: vi.fn(),
  authorizeSchoolPermissionInTransaction: vi.fn(),
}));

vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({ withTenantTransaction: mocks.withTenantTransaction }));
vi.mock("@arclivo/permissions/server", () => ({
  authorizeSchoolPermissionInTransaction: mocks.authorizeSchoolPermissionInTransaction,
}));
vi.mock("@arclivo/billing/providers/razorpay", () => ({
  createRazorpayOrder: mocks.createRazorpayOrder,
  fetchRazorpayPayment: mocks.fetchRazorpayPayment,
  verifyRazorpayCheckoutSignature: mocks.verifyRazorpayCheckoutSignature,
}));
vi.mock("./school-billing.service", () => ({
  SchoolBillingError: class SchoolBillingError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) { super(message); }
  },
}));

const actor = {
  userId: "11111111-1111-4111-8111-111111111111",
  schoolId: "22222222-2222-4222-8222-222222222222",
  membershipId: "33333333-3333-4333-8333-333333333333",
  branchMembershipId: null,
  twoFactorVerifiedAt: null,
};

const transaction = {
  $queryRaw: vi.fn(async () => []),
  billingInvoice: {
    findFirst: vi.fn(async () => ({
      id: "44444444-4444-4444-8444-444444444444",
      invoiceNumber: "INV-TEST-001",
      issueDate: new Date("2027-01-01T00:00:00.000Z"),
      status: "PARTIALLY_PAID",
      currency: "INR",
      totalMinor: "10000",
      paidMinor: "2500",
    })),
  },
  paymentAttempt: { findFirst: vi.fn(async () => null), create: vi.fn(async () => undefined) },
  billingPayment: { create: vi.fn(async () => undefined) },
};

beforeEach(() => {
  vi.stubEnv("BILLING_GATEWAY_ENABLED", "true");
  vi.stubEnv("BILLING_MODE", "test");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_workspace");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "test-secret");
  mocks.authorizeSchoolPermissionInTransaction.mockResolvedValue({ allowed: true });
  mocks.createRazorpayOrder.mockResolvedValue({ enabled: true, data: { id: "order_test123" } });
  mocks.withTenantTransaction.mockImplementation(async (_client, _context, callback) => callback(transaction));
  vi.clearAllMocks();
  mocks.authorizeSchoolPermissionInTransaction.mockResolvedValue({ allowed: true });
  mocks.createRazorpayOrder.mockResolvedValue({ enabled: true, data: { id: "order_test123" } });
  mocks.withTenantTransaction.mockImplementation(async (_client, _context, callback) => callback(transaction));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("school billing Razorpay checkout", () => {
  it("uses the server-computed outstanding balance and stores an invoice-bound attempt", async () => {
    const result = await createSchoolInvoiceCheckout(actor, "44444444-4444-4444-8444-444444444444");
    expect(mocks.createRazorpayOrder).toHaveBeenCalledWith(expect.objectContaining({
      amountMinor: 7500n,
      currency: "INR",
    }));
    expect(transaction.billingPayment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ amountMinor: "7500", providerOrderId: "order_test123", provider: "RAZORPAY" }),
    }));
    expect(result).toEqual({
      keyId: "rzp_test_workspace", orderId: "order_test123", paymentId: expect.any(String), amountMinor: "7500", currency: "INR",
    });
  });

  it("does not create an order when the school lacks the payment permission", async () => {
    mocks.authorizeSchoolPermissionInTransaction.mockResolvedValue({ allowed: false });
    await expect(createSchoolInvoiceCheckout(actor, "44444444-4444-4444-8444-444444444444"))
      .rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(mocks.createRazorpayOrder).not.toHaveBeenCalled();
  });
});
