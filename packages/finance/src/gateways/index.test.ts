import { afterEach, describe, expect, it, vi } from "vitest";
import { createSandboxGatewayAdapter, GatewayNotConfiguredError } from "./index";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const request = {
  schoolId: "school-1",
  merchantAccountId: "test-key-id",
  internalOrderId: "e91f5312-9431-41b5-9a0d-bb48312a23cf",
  amountMinor: 12_345n,
  currency: "INR" as const,
  studentAdmissionNumber: "ADM-42",
  receiptLabel: "INV-42",
  mode: "SANDBOX" as const,
  credentialSecret: "server-only-test-secret",
  customerEmail: "parent@example.test",
  customerPhone: "+91 9876543210",
};

describe("school payment gateway checkout adapters", () => {
  it("requires configured server credentials instead of returning a synthetic sandbox order", async () => {
    const adapter = createSandboxGatewayAdapter("RAZORPAY");
    await expect(adapter.createCheckoutOrder({ ...request, credentialSecret: undefined })).rejects.toBeInstanceOf(GatewayNotConfiguredError);
  });

  it("creates a Razorpay test order and exposes only the public checkout key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "order_test_42" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createSandboxGatewayAdapter("RAZORPAY").createCheckoutOrder(request);
    expect(result).toMatchObject({ provider: "RAZORPAY", providerOrderId: "order_test_42", checkoutKey: "test-key-id", checkoutMode: "SANDBOX" });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    expect(new Headers(init.headers).get("authorization")).toMatch(/^Basic /);
    expect(String(init.body)).toContain('"amount":12345');
    expect(String(init.body)).not.toContain("server-only-test-secret");
  });

  it("creates a Cashfree test order with its checkout session ID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ order_id: "cf_order_42", payment_session_id: "session_test_secret" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createSandboxGatewayAdapter("CASHFREE").createCheckoutOrder(request);
    expect(result).toMatchObject({ provider: "CASHFREE", providerOrderId: "cf_order_42", checkoutSessionId: "session_test_secret", checkoutMode: "SANDBOX" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://sandbox.cashfree.com/pg/orders");
    expect(new Headers(init.headers).get("x-client-id")).toBe("test-key-id");
    expect(new Headers(init.headers).get("x-client-secret")).toBe("server-only-test-secret");
    expect(JSON.parse(String(init.body))).toMatchObject({ order_amount: 123.45, order_currency: "INR" });
  });

  it("rejects Cashfree checkout when an eligible phone number is unavailable", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(createSandboxGatewayAdapter("CASHFREE").createCheckoutOrder({ ...request, customerPhone: null })).rejects.toThrow(/phone number is required/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
