import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({ portalApi: { get, post } }));

import { PortalLocaleProvider } from "./PortalLocaleProvider";
import { ParentFinanceCenter } from "./ParentFinanceCenter";
import {
  ParentContextProvider,
  useParentContext,
} from "@/features/parent-portal/ParentContextProvider";

const students = [
  { id: "child-a", name: "Asha Rao", admissionNumber: "A-01" },
  { id: "child-b", name: "Dev Rao", admissionNumber: "A-02" },
];

function ActiveChildProbe() {
  const { activeChildId } = useParentContext();
  return createElement("span", { "data-testid": "active-child" }, activeChildId ?? "none");
}

function renderParentFinanceCenter({
  feeStudents = students,
  selectedChildId,
  resumeOrderId,
  cashfreeProviderOrderId,
}: {
  feeStudents?: typeof students;
  selectedChildId?: string;
  resumeOrderId?: string;
  cashfreeProviderOrderId?: string;
} = {}) {
  const queryClient = new QueryClient();
  const linkedStudents =
    selectedChildId && !students.some((student) => student.id === selectedChildId)
      ? [...students, { id: selectedChildId, name: "No Fee Access Child", admissionNumber: "A-03" }]
      : students;
  const children = linkedStudents.map((student, index) => ({
    id: student.id,
    relationshipId: `relationship-${student.id}`,
    relationshipType: "MOTHER",
    isPrimaryContact: index === 0,
    name: student.name,
    admissionNumber: student.admissionNumber,
    rollNumber: null,
    className: "Grade 5",
    sectionName: "A",
    branchName: "Main Campus",
    academicSessionId: "session-2026",
    academicSessionName: "2026–27",
    enrollmentStatus: "ACTIVE",
    photoUrl: null,
    permissions: {
      academics: true,
      attendance: true,
      fees: feeStudents.some((feeStudent) => feeStudent.id === student.id),
      documents: true,
      notifications: true,
    },
  }));

  if (selectedChildId) {
    window.localStorage.setItem(
      "arclivo.parent.activeChildId:parent-finance-test-school",
      selectedChildId,
    );
  }

  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        PortalLocaleProvider,
        null,
        createElement(
          ParentContextProvider,
          {
            schoolId: "parent-finance-test-school",
            initialContext: {
              guardianName: "Parent Rao",
              guardianEmail: "parent@example.test",
              guardianPhone: null,
              schoolLogoUrl: null,
              schoolTimezone: "Asia/Kolkata",
              children,
            },
          },
          createElement(
            "div",
            null,
            createElement(ParentFinanceCenter, {
              students: feeStudents,
              resumeOrderId,
              cashfreeProviderOrderId,
            }),
            createElement(ActiveChildProbe),
          ),
        ),
      ),
    ),
  );
}

describe("parent fee history", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    window.localStorage.removeItem("arclivo.parent.activeChildId:parent-finance-test-school");
    get.mockImplementation((path: string) =>
      Promise.resolve({
        currency: "INR",
        totals: { totalOutstandingMinor: "25000", totalOverdueMinor: "5000" },
        invoices: [
          {
            id: "invoice-1",
            invoiceNumber: "INV-001",
            dueDate: "2026-12-01T00:00:00.000Z",
            paidMinor: "10000",
            outstandingMinor: "25000",
            derivedStatus: "OVERDUE",
          },
          {
            id: "invoice-draft",
            invoiceNumber: "DRAFT-PRIVATE",
            dueDate: "2027-01-01T00:00:00.000Z",
            paidMinor: "0",
            outstandingMinor: "10000",
            derivedStatus: "DRAFT",
          },
        ],
        payments: [
          {
            id: "payment-1",
            status: "VERIFIED",
            method: "ONLINE",
            amountMinor: "10000",
            verifiedAt: "2026-11-30T00:00:00.000Z",
            receipt: {
              id: path.includes("child-b") ? "receipt-b" : "receipt-a",
              receiptNumber: "REC-001",
            },
          },
        ],
        onlinePaymentOrders: [],
        onlinePaymentProviders: [],
      }),
    );
  });

  it("loads only the selected child's ledger and displays its verified receipt link", async () => {
    renderParentFinanceCenter();
    expect(await screen.findByText("INV-001 · OVERDUE")).toBeTruthy();
    expect(screen.queryByText(/DRAFT-PRIVATE/)).toBeNull();
    expect(screen.getByRole("link", { name: "Receipt" }).getAttribute("href")).toBe(
      "/api/v1/school/fees/receipts/receipt-a/pdf",
    );

    fireEvent.change(screen.getByLabelText("Child"), { target: { value: "child-b" } });
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        "/api/v1/school/fees/students/child-b/ledger",
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    expect(screen.getByTestId("active-child").textContent).toBe("child-b");
  });

  it("opens the globally selected child ledger by default", async () => {
    renderParentFinanceCenter({ selectedChildId: "child-b" });

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/api/v1/school/fees/students/child-b/ledger",
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    expect(screen.getByTestId("active-child").textContent).toBe("child-b");
  });

  it("does not select another child's ledger when the active child lacks fee access", async () => {
    renderParentFinanceCenter({
      feeStudents: [students[0]!],
      selectedChildId: "child-no-fees",
    });

    expect(await screen.findByText("Select a child with fee access to view fees.")).toBeTruthy();
    expect(screen.getByTestId("active-child").textContent).toBe("child-no-fees");
    expect(screen.queryByRole("button", { name: "Pay online" })).toBeNull();
    expect(get.mock.calls.every(([path]) => !String(path).includes("child-no-fees"))).toBe(true);
  });

  it("does not replace the selected child's ledger with a late response from the previous child", async () => {
    let resolveChildA!: (value: unknown) => void;
    let resolveChildB!: (value: unknown) => void;
    get.mockImplementation(
      (path: string) =>
        new Promise<unknown>((resolve) => {
          if (path.includes("child-a")) resolveChildA = resolve;
          else if (path.includes("child-b")) resolveChildB = resolve;
        }),
    );
    const makeLedger = (receiptId: string) => ({
      currency: "INR",
      totals: { totalOutstandingMinor: "0", totalOverdueMinor: "0" },
      invoices: [],
      payments: [
        {
          id: `payment-${receiptId}`,
          status: "VERIFIED",
          method: "ONLINE",
          amountMinor: "10000",
          verifiedAt: "2026-12-01T00:00:00.000Z",
          receipt: { id: receiptId, receiptNumber: `REC-${receiptId}` },
        },
      ],
      onlinePaymentOrders: [],
      onlinePaymentProviders: [],
    });

    renderParentFinanceCenter();
    await waitFor(() => expect(resolveChildA).toBeTypeOf("function"));
    fireEvent.change(screen.getByLabelText("Fees child"), { target: { value: "child-b" } });
    await waitFor(() => expect(resolveChildB).toBeTypeOf("function"));

    resolveChildB(makeLedger("receipt-b"));
    expect((await screen.findByRole("link", { name: "Receipt" })).getAttribute("href")).toBe(
      "/api/v1/school/fees/receipts/receipt-b/pdf",
    );

    resolveChildA(makeLedger("receipt-a"));
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Receipt" }).getAttribute("href")).toBe(
        "/api/v1/school/fees/receipts/receipt-b/pdf",
      ),
    );
  });

  it("submits partial amounts once, keeps the same retry key and rejects overpayment", async () => {
    const data = await get("child-a");
    get.mockResolvedValue({ ...data, onlinePaymentProviders: ["RAZORPAY"] });
    post.mockRejectedValue(new Error("Gateway unavailable"));
    renderParentFinanceCenter();
    fireEvent.click(await screen.findByText("Pay online"));
    const input = screen.getByLabelText(/Amount to Pay/);
    const submit = screen.getByRole("button", { name: /Proceed to Pay/ });
    fireEvent.change(input, { target: { value: "250.01" } });
    expect(submit.hasAttribute("disabled")).toBe(true);
    fireEvent.change(input, { target: { value: "101.01" } });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await screen.findByText("Gateway unavailable");
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      studentId: "child-a",
      invoiceId: "invoice-1",
      amountMinor: "10101",
    });
    fireEvent.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]?.[1].idempotencyKey).toBe(post.mock.calls[0]?.[1].idempotencyKey);
  });
  it("resumes the selected child's order without creating a second checkout", async () => {
    const data = await get("child-a");
    get.mockResolvedValue({
      ...data,
      onlinePaymentOrders: [
        {
          id: "android",
          status: "CREATED",
          provider: "RAZORPAY",
          currency: "INR",
          amountMinor: "100",
          expiresAt: "2099-01-01",
        },
      ],
    });
    post.mockResolvedValue({
      order: { id: "android", amountMinor: "100", checkout: { localSandboxSimulation: true } },
    });
    renderParentFinanceCenter({ resumeOrderId: "android" });
    fireEvent.click(await screen.findByText("Continue checkout"));
    await screen.findByText("Simulate paid");
    expect(post).toHaveBeenCalledWith("/api/v1/school/payments/checkout", {
      studentId: "child-a",
      resumeOrderId: "android",
    });
  });
  it("ignores another child's Cashfree return and hides cancelled receipts", async () => {
    const data = await get("child-a");
    data.payments[0].receipt.cancelledAt = "2026-01-02";
    get.mockResolvedValue(data);
    renderParentFinanceCenter({ cashfreeProviderOrderId: "unrelated" });
    await screen.findByText(/Order unavailable for this child/);
    expect(post).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Receipt" })).toBeNull();
  });

  it("verifies Cashfree for the matching order and refreshes the ledger once", async () => {
    const data = await get("child-a");
    const order = {
      id: "local",
      status: "CREATED",
      provider: "CASHFREE",
      providerOrderId: "cash",
      currency: "INR",
      amountMinor: "125",
      expiresAt: "2099-01-01",
    };
    get
      .mockResolvedValueOnce({ ...data, onlinePaymentOrders: [order] })
      .mockResolvedValue({ ...data, onlinePaymentOrders: [{ ...order, status: "CAPTURED" }] });
    post.mockResolvedValue({ id: "local", status: "CAPTURED" });
    renderParentFinanceCenter({ cashfreeProviderOrderId: "cash" });
    await screen.findByText(/CASHFREE · INR 1.25 · Payment verified/);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/api/v1/school/payments/verify", {
      provider: "CASHFREE",
      providerOrderId: "cash",
      orderId: "local",
    });
  });
  it("shows the test order's server status even if the requested outcome differs", async () => {
    const data = await get("child-a");
    get.mockResolvedValue({ ...data, onlinePaymentProviders: ["RAZORPAY"] });
    post
      .mockResolvedValueOnce({
        order: { id: "local", amountMinor: "25000", checkout: { localSandboxSimulation: true } },
      })
      .mockResolvedValueOnce({ status: "FAILED" });
    renderParentFinanceCenter();
    fireEvent.click(await screen.findByText("Pay online"));
    fireEvent.click(screen.getByRole("button", { name: /Proceed to Pay/ }));
    fireEvent.click(await screen.findByText("Simulate paid"));
    await screen.findByText(/Sandbox · Payment failed/);
    expect(screen.queryByText(/Payment verified and recorded/)).toBeNull();
  });
});
