import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { OperationsDesk, type OperationSection } from "./OperationsDesk";
const request = vi.hoisted(() => vi.fn());
vi.mock("../LibraryClientApi", () => ({ libraryFetch: request, formatShortDate: () => "" }));
vi.mock("../LibraryCamera", () => ({ LibraryCamera: () => null }));
function mount(section: OperationSection, permissions: string[] = []) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PortalLocaleProvider>
        <OperationsDesk
          section={section}
          permissions={["library.view", ...permissions]}
          scope="school"
        />
      </PortalLocaleProvider>
    </QueryClientProvider>,
  );
}
const writes = () => request.mock.calls.filter(([, options]) => options?.method);
describe("Library operations", () => {
  beforeEach(() => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    request.mockReset().mockImplementation(async (path: string, options?: { method: string }) => {
      if (path.endsWith("/libraries")) return { libraries: [{ id: "lib", name: "Main" }] };
      if (path.includes("/stock-verification"))
        return options?.method
          ? {
              summary: { verifiedCount: 1 },
              unknownCodes: [],
              duplicateScans: [],
              missingPending: [],
              locationMismatches: [],
            }
          : { sessions: [] };
      if (path.includes("/notifications"))
        return {
          items: [{ id: "n", title: "Ready", createdAt: "2026-01-02" }],
          unreadCount: 1,
          total: 1,
        };
      return {
        items: [
          {
            id: "loan",
            bookTitle: "A Book",
            membershipNo: "M1",
            elapsedDays: 2,
            estimatedFineMinor: "20",
            currencyCode: "INR",
          },
        ],
        currencyCode: "INR",
        aging: { days1to7: 1, days8to30: 0, days31Plus: 0 },
        totalEstimatedMinor: "20",
      };
    });
  });
  afterEach(() => vi.restoreAllMocks());
  it("does not offer returns without permission", async () => {
    mount("overdue");
    await screen.findByText("A Book");
    expect(screen.queryByText("Return")).toBeNull();
  });
  it("passes the observed condition on overdue return", async () => {
    mount("overdue", ["library.return"]);
    const condition = await screen.findByRole("combobox", { name: "Condition" });
    expect(condition).toBeRequired();
    expect(condition).toHaveValue("");
    fireEvent.change(condition, { target: { value: "DAMAGED" } });
    fireEvent.click(screen.getByText("Return"));
    await waitFor(() =>
      expect(writes()[0]).toEqual([
        "/api/v1/school/library/loans/loan/return",
        { method: "POST", body: { condition: "DAMAGED" } },
      ]),
    );
  });
  it("requires fresh review after editing a stock session", async () => {
    mount("stock-verification", ["library.manage_books"]);
    fireEvent.change(await screen.findByLabelText("Session title"), { target: { value: "Check" } });
    const input = screen.getByLabelText(/Barcode or accession/);
    fireEvent.change(input, { target: { value: "AC-1" } });
    fireEvent.click(screen.getByText("Review scans"));
    await screen.findByText("Save verification");
    expect(writes()[0]?.[1].body.commitAudit).toBe(false);
    fireEvent.change(input, { target: { value: "AC-2" } });
    expect(screen.queryByText("Save verification")).toBeNull();
  });
  it("marks only the selected library notification as read", async () => {
    mount("notifications");
    fireEvent.click(await screen.findByText("Mark as read"));
    expect(request.mock.calls[0]?.[0]).toContain("category=library");
    expect(writes()[0]?.[0]).toBe("/api/v1/school/notifications/n/read");
  });
});
