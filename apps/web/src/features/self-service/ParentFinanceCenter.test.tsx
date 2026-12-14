import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({ portalApi: { get } }));

import { PortalLocaleProvider } from "./PortalLocaleProvider";
import { ParentFinanceCenter } from "./ParentFinanceCenter";

const students = [
  { id: "child-a", name: "Asha Rao", admissionNumber: "A-01" },
  { id: "child-b", name: "Dev Rao", admissionNumber: "A-02" },
];
const parentFinanceProps: Parameters<typeof ParentFinanceCenter>[0] = {
  students,
};

describe("parent fee history", () => {
  beforeEach(() => {
    get.mockReset();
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
    render(
      createElement(
        PortalLocaleProvider,
        null,
        createElement(ParentFinanceCenter, parentFinanceProps),
      ),
    );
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
  });
});
