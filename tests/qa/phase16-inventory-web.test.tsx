import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InventoryPortalView } from "@/features/operations/InventoryPortalSections";
import { InventoryManagerExtras } from "@/features/operations/InventoryManagerExtras";

const ITEM_ID = "10000000-0000-4000-8000-000000000001";
const WH_1 = "20000000-0000-4000-8000-000000000001";
const WH_2 = "20000000-0000-4000-8000-000000000002";
const REQ_ID = "30000000-0000-4000-8000-000000000001";
const LINE_ID = "40000000-0000-4000-8000-000000000001";
const TRF_ID = "50000000-0000-4000-8000-000000000001";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubInventoryWebApis(options?: { failWorkspacePatch?: boolean }) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url.includes("/api/v1/school/inventory/workspace")) {
      if (method === "PATCH" && options?.failWorkspacePatch) {
        return new Response(JSON.stringify({ error: { message: "Self-approval blocked by separation of duties." } }), { status: 403 });
      }
      return new Response(
        JSON.stringify({
          data: {
            overview: { totalItems: 2, activeCategories: 1, totalStores: 2, totalSuppliers: 1, totalAvailableFormatted: "100", totalReservedFormatted: "10" },
            alerts: [{ id: "a1", severity: "WARNING", title: "1 item low", detail: "Chalk Box low" }],
            records: [{ id: "rec-1", kind: "DAMAGED_LOST", title: "Damaged Microscope", status: "SUBMITTED", version: 1 }],
          },
        }),
      );
    }
    if (url.includes("/inventory/items")) return new Response(JSON.stringify({ data: { items: [{ id: ITEM_ID, sku: "STN-01", name: "Chalk Box", unitCode: "BOX", trackingType: "CONSUMABLE", batchTracked: false, reorderLevel: "10", status: "ACTIVE" }] } }));
    if (url.includes("/inventory/warehouses")) return new Response(JSON.stringify({ data: { warehouses: [{ id: WH_1, code: "MAIN", name: "Main Store", branchId: null, responsibleEmployeeId: null }, { id: WH_2, code: "HOSTEL", name: "Hostel Store", branchId: null, responsibleEmployeeId: null }] } }));
    if (url.includes("/inventory/balances")) return new Response(JSON.stringify({ data: { balances: [{ id: "bal-1", itemId: ITEM_ID, warehouseId: WH_1, batchId: null, quantity: "100", quantityMilli: "100000" }] } }));
    if (url.includes("/inventory/movements")) return new Response(JSON.stringify({ data: { movements: [] } }));
    if (url.includes("/inventory/transfers") && method === "GET") return new Response(JSON.stringify({ data: { transfers: [{ id: TRF_ID, itemId: ITEM_ID, sourceWarehouseId: WH_1, destinationWarehouseId: WH_2, quantity: "15", status: "REQUESTED", reason: "Replenish Hostel", requestedByUserId: "u1" }] } }));
    if (url.includes("/inventory/issue-requests") && method === "GET") return new Response(JSON.stringify({ data: { requests: [{ id: REQ_ID, departmentName: "Science Lab", reason: "Monthly practicals", status: "REQUESTED", lines: [{ id: LINE_ID, itemId: ITEM_ID, batchId: null, requestedQuantity: "10", approvedQuantity: null, issuedQuantity: "0" }] }] } }));
    if (url.includes("/inventory/stocktakes")) return new Response(JSON.stringify({ data: { stocktakes: [] } }));
    return new Response(JSON.stringify({ data: { ok: true } }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Phase 16 Web Inventory Portal & Extras Workflows", () => {
  it("renders issue request approval flow and dispatches PATCH /decision", async () => {
    const fetchMock = stubInventoryWebApis();
    render(<InventoryPortalView section="issues" />);
    const approveBtn = await screen.findByRole("button", { name: "Approve and reserve" });
    fireEvent.click(approveBtn);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/school/inventory/issue-requests/${REQ_ID}/decision`,
        expect.objectContaining({ method: "PATCH" }),
      );
    });
  });

  it("renders transfer approval flow and dispatches PATCH /transfers/:id/decision", async () => {
    const fetchMock = stubInventoryWebApis();
    render(<InventoryPortalView section="transfers" />);
    const approveBtn = await screen.findByRole("button", { name: "Approve" });
    fireEvent.click(approveBtn);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/school/inventory/transfers/${TRF_ID}/decision`,
        expect.objectContaining({ method: "PATCH" }),
      );
    });
  });

  it("surfaces real server error messages when InventoryManagerExtras transition is rejected", async () => {
    stubInventoryWebApis({ failWorkspacePatch: true });
    render(<InventoryManagerExtras />);
    const resolveBtn = await screen.findByRole("button", { name: "Resolve" });
    fireEvent.click(resolveBtn);
    await waitFor(() => {
      expect(screen.getByText(/Self-approval blocked by separation of duties/)).toBeTruthy();
    });
  });
});
