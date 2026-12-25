import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeeCollectionDesk } from "@/features/finance/FeeManagementComponents";

const STU_ID = "10000000-0000-4000-8000-000000000001";
const BR_ID = "20000000-0000-4000-8000-000000000001";
const PAY_UPI = "30000000-0000-4000-8000-000000000001";
const REC_CASH = "40000000-0000-4000-8000-000000000001";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Phase 17 Web Cashier FeeCollectionDesk", () => {
  it("searches student, loads ledger with receipt A4/80mm links, and verifies pending UPI payments", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/v1/school/students")) {
        return new Response(
          JSON.stringify({
            data: {
              items: [
                {
                  id: STU_ID,
                  preferredDisplayName: "Aarav Sharma",
                  admissionNumber: "ADM-1001",
                  currentBranchId: BR_ID,
                },
              ],
            },
          }),
        );
      }
      if (url.includes(`/api/v1/school/fees/students/${STU_ID}/ledger`)) {
        return new Response(
          JSON.stringify({
            data: {
              currency: "INR",
              student: {
                id: STU_ID,
                admissionNumber: "ADM-1001",
                name: "Aarav Sharma",
                className: "Class 8",
                branchName: "Main Campus",
              },
              totals: {
                totalInvoicedMinor: "500000",
                totalCollectedMinor: "200000",
                availableCreditMinor: "0",
                totalOutstandingMinor: "300000",
                totalOverdueMinor: "0",
              },
              ledger: {
                rows: [
                  {
                    dateIso: "2026-04-01",
                    reference: "INV-001",
                    description: "Tuition Q1",
                    chargeMinor: "500000",
                    paymentMinor: "0",
                    creditMinor: "0",
                    adjustmentMinor: "0",
                    runningBalanceMinor: "500000",
                  },
                ],
              },
              invoices: [
                { id: "inv-1", invoiceNumber: "INV-001", outstandingMinor: "300000", derivedStatus: "PARTIALLY_PAID" },
              ],
              payments: [
                {
                  id: "pay-cash",
                  amountMinor: "200000",
                  method: "CASH",
                  status: "VERIFIED",
                  receipt: { id: REC_CASH, receiptNumber: "REC-000101" },
                },
                {
                  id: PAY_UPI,
                  amountMinor: "150000",
                  method: "UPI",
                  status: "PENDING_VERIFICATION",
                  reference: "UTR-998811",
                  receipt: null,
                },
              ],
            },
          }),
        );
      }
      if (url.includes(`/api/v1/school/fees/payments/${PAY_UPI}/verify`)) {
        expect(init?.method).toBe("POST");
        return new Response(JSON.stringify({ data: { status: "VERIFIED" } }));
      }
      return new Response(JSON.stringify({ data: { ok: true } }));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<FeeCollectionDesk defaultBranchId={BR_ID} />);
    fireEvent.change(screen.getByLabelText("Search student fee account"), { target: { value: "Aarav" } });
    fireEvent.click(screen.getByRole("button", { name: /Search Student/i }));

    const studentBtn = await screen.findByText("Aarav Sharma");
    fireEvent.click(studentBtn);

    await waitFor(() => {
      expect(screen.getByText(/REC-000101/)).toBeTruthy();
      expect(screen.getByText(/Print A4 PDF/)).toBeTruthy();
      expect(screen.getByText(/Compact 80mm/)).toBeTruthy();
      expect(screen.getByText(/Collect Payment/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Verify & Issue Receipt/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/school/fees/payments/${PAY_UPI}/verify`,
        expect.objectContaining({ method: "POST" }),
      );
    });
  });
});
