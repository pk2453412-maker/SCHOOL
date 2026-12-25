// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, getQueriesForElement, waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

const fetchStub = vi.hoisted(() => {
  const fn = vi.fn<typeof fetch>(async (input) => {
    throw new Error(`Unmocked fetch in Phase 14 test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("@react-native-community/netinfo", () => {
  const online = { isConnected: true, isInternetReachable: true };
  return { default: { fetch: async () => online }, useNetInfo: () => online };
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("expo-camera", () => ({
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned?: (e: { data: string }) => void }) =>
    React.createElement(
      "div",
      { "data-testid": "expo-camera" },
      React.createElement("button", { type: "button", onClick: () => onBarcodeScanned?.({ data: "INV:STN-101" }) }, "Simulate Scan"),
    ),
  useCameraPermissions: () => [{ granted: true }, vi.fn(async () => ({ granted: true }))],
}));

vi.mock("lucide-react-native", () => {
  const Icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get(_t, prop) {
        if (prop === "then" || typeof prop === "symbol") return undefined;
        return Icon;
      },
      has(_t, prop) {
        return prop !== "then" && typeof prop !== "symbol";
      },
      getOwnPropertyDescriptor() {
        return { enumerable: true, configurable: true };
      },
    },
  );
});

vi.mock("expo-router", () => ({
  Tabs: Object.assign(({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children), {
    Screen: ({ name }: { name: string }) => React.createElement("span", { "data-tab-name": name }),
  }),
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { createInventoryCapabilities } from "@/features/inventory/inventory-api";
import { InventoryHomeScreen } from "@/features/inventory/screens/InventoryHomeScreen";
import { InventoryStockScreen } from "@/features/inventory/screens/InventoryStockScreen";
import { InventoryScanFlowScreen } from "@/features/inventory/screens/InventoryScanFlowScreen";
import { InventoryRequestsScreen } from "@/features/inventory/screens/InventoryRequestsScreen";
import { InventoryProcurementScreen } from "@/features/inventory/screens/InventoryProcurementScreen";
import { InventoryAssetsAuditScreen } from "@/features/inventory/screens/InventoryAssetsAuditScreen";
import { InventoryMoreAndAccountScreen } from "@/features/inventory/screens/InventoryMoreAndAccountScreen";
import { assertInventoryOfflineActionAllowed, loadInventoryDrafts, queueInventoryDraft } from "@/features/inventory/inventory-offline";

function makeInventoryBootstrap(): MobileBootstrapPayload {
  return {
    user: { id: "u-inv", fullName: "Ramesh Kulkarni", email: "store@arclivo.test", initials: "RK" },
    school: {
      id: "10000000-0000-4000-8000-000000000001",
      name: "Arclivo Public School",
      shortName: "Arclivo",
      code: "APS-001",
      slug: "arclivo-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#0F766E",
      darkAccentColorHex: "#2DD4BF",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "b-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "b-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "s-1", name: "2026-27", isCurrent: true },
      availableSessions: [{ id: "s-1", name: "2026-27", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["EMPLOYEE"],
      activeRole: "EMPLOYEE",
      roleKeys: ["INVENTORY_MANAGER"],
      roleNames: ["Inventory Manager"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: true, reception: false },
    },
    capabilities: {
      enabledFeatures: ["inventory", "procurement", "assets", "hr"],
      permissions: [
        "inventory.view",
        "inventory.create",
        "inventory.update",
        "inventory.receive",
        "inventory.issue",
        "inventory.approve_issues",
        "inventory.transfer",
        "inventory.approve_transfers",
        "inventory.stocktake",
        "inventory.export",
        "procurement.view",
        "procurement.create",
        "assets.view",
        "assets.create",
        "assets.assign",
        "assets.manage_work_orders",
      ],
      schoolWidePermissions: [],
    },
    notifications: { unreadCount: 2 },
  } as unknown as MobileBootstrapPayload;
}

const mockWorkspace = {
  activeWarehouseId: "wh-1",
  overview: {
    totalItems: 12,
    activeCategories: 4,
    totalStores: 2,
    totalSuppliers: 3,
    totalAvailableFormatted: "130",
    totalReservedFormatted: "25",
    assetValuationMinor: "5000000",
    totalAssets: 8,
    assignedAssets: 5,
    availableAssets: 3,
    maintenanceAssets: 0,
    todayReceivedCount: 2,
    todayIssuedCount: 3,
    pendingPurchaseOrders: 1,
    pendingRequisitions: 1,
    pendingIssueRequests: 1,
    pendingTransfers: 0,
    openWorkOrders: 1,
  },
  lowStockAlerts: [
    { itemId: "it-1", itemName: "Whiteboard Marker", sku: "STN-101", available: "4", reorderLevel: "10", status: "LOW_STOCK" },
  ],
  alerts: [
    { id: "al-1", category: "LOW_STOCK", severity: "WARNING", title: "1 item below reorder threshold", detail: "STN-101 low", targetRoute: "/(roles)/inventory-low-stock" },
  ],
  categories: [{ id: "cat-1", code: "STN", name: "Stationery", status: "ACTIVE" }],
  items: [{ id: "it-1", sku: "STN-101", name: "Whiteboard Marker", unitCode: "PCS", trackingType: "CONSUMABLE", reorderLevel: "10", available: "4", batchTracked: false, status: "ACTIVE" }],
  warehouses: [{ id: "wh-1", code: "MAIN-ST", name: "Central Store", branchId: "b-1", isActive: true }],
  storageLocations: [{ id: "loc-1", code: "RACK-A1", name: "Stationery Rack A1", warehouseId: "wh-1" }],
  vendors: [{ id: "v-1", vendorCode: "SUP-01", name: "Vidya Supplies", phone: "+919999999911", paymentTermsDays: 30 }],
  balances: [],
  movements: [],
  transfers: [
    {
      id: "trf-1",
      itemId: "it-1",
      sourceWarehouseId: "wh-1",
      destinationWarehouseId: "wh-2",
      quantity: "12",
      status: "REQUESTED",
      reason: "Science wing replenishment",
    },
  ],
  issueRequests: [
    {
      id: "ir-1",
      departmentName: "Physics Lab",
      reason: "Board markers for semester",
      status: "REQUESTED",
      warehouseId: "wh-1",
      lines: [
        {
          id: "irl-1",
          itemId: "it-1",
          batchId: null,
          requestedQuantity: "5",
          approvedQuantity: null,
          issuedQuantity: "0",
        },
      ],
    },
  ],
  stocktakes: [
    {
      id: "st-1",
      reference: "AUD-2026-Q4",
      warehouseId: "wh-1",
      status: "IN_PROGRESS",
      items: [
        {
          id: "stl-1",
          itemId: "it-1",
          batchKey: "UNTRACKED",
          systemQuantity: "4",
          countedQuantity: null,
        },
      ],
    },
  ],
  reorderRules: [],
  batches: [],
  requisitions: [],
  orders: [],
  receipts: [],
  returns: [],
  assets: [{ id: "ast-1", assetCode: "IT-01", name: "Smart Board", status: "AVAILABLE", condition: "GOOD", location: "Room 101", warrantyUntil: "2028-01-01" }],
  assignments: [],
  workOrders: [],
  records: [],
  employeeSelfSummary: { id: "emp-inv", employeeCode: "INV-01", displayName: "Ramesh Kulkarni", status: "ACTIVE" },
};

describe("Phase 14 Inventory Manager Mobile Workspace", () => {
  let root: ReturnType<typeof createRoot> | null = null;
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    usePreferencesStore.setState({ language: "en", themeMode: "light" });
    useAuthStore.setState({ bootstrap: makeInventoryBootstrap() } as never);
    fetchStub.mockImplementation(async () =>
      new Response(JSON.stringify({ ok: true, data: mockWorkspace }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
      root = null;
    });
    container.remove();
    vi.clearAllMocks();
  });

  function renderMobile(node: React.ReactElement) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return act(async () => {
      if (!root) {
        root = createRoot(container);
      }
      root.render(
        <QueryClientProvider client={qc}>
          <AppThemeProvider>
            <AppLocalizationProvider userLanguage={null}>{node}</AppLocalizationProvider>
          </AppThemeProvider>
        </QueryClientProvider>,
      );
    });
  }

  it("enforces 5-tab navigation, Inventory role route access, and fail-closed isolation", () => {
    expect(TARGET_12_ROLE_REGISTRY.INVENTORY_MANAGER.bottomTabs).toHaveLength(5);
    expect(homeRouteForRole("EMPLOYEE", makeInventoryBootstrap())).toBe("/(roles)/inventory");
    expect(isRouteAuthorizedForSession("/(roles)/inventory", makeInventoryBootstrap(), "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(roles)/inventory-scan", makeInventoryBootstrap(), "EMPLOYEE")).toBe(true);

    const teacher = {
      ...makeInventoryBootstrap(),
      workspaces: { ...makeInventoryBootstrap().workspaces, availableRoles: ["TEACHER"], roleKeys: ["TEACHER"], operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false, reception: false } },
      capabilities: { enabledFeatures: [], permissions: [], schoolWidePermissions: [] },
    } as unknown as MobileBootstrapPayload;
    expect(isRouteAuthorizedForSession("/(roles)/inventory", teacher, "TEACHER")).toBe(false);
  });

  it("renders dashboard metrics, alerts, EN/HI switcher, and all 5 primary tabs", async () => {
    await renderMobile(<InventoryHomeScreen />);
    const queries = getQueriesForElement(container);
    await waitFor(() => expect(queries.getByText(/Inventory Control Desk/)).toBeTruthy());
    expect(queries.getByText(/1 item below reorder threshold/)).toBeTruthy();
    expect(queries.getByText("Home")).toBeTruthy();
    expect(queries.getByText("Inventory")).toBeTruthy();
    expect(queries.getByText("Scan")).toBeTruthy();
    expect(queries.getByText("Requests")).toBeTruthy();
    expect(queries.getByText("More")).toBeTruthy();

    fireEvent.click(queries.getByLabelText("Toggle language"));
    await waitFor(() => expect(queries.getByText(/भंडार प्रबंधन कक्ष/)).toBeTruthy());
  });

  it("renders Stock, Scan, Requests, Procurement, Assets/Audit, and More modules cleanly", async () => {
    for (const el of [
      <InventoryStockScreen key="items" mode="items" />,
      <InventoryScanFlowScreen key="scan" mode="scan" />,
      <InventoryRequestsScreen key="req" mode="requests" />,
      <InventoryProcurementScreen key="sup" mode="suppliers" />,
      <InventoryAssetsAuditScreen key="ast" mode="assets" />,
      <InventoryMoreAndAccountScreen key="more" mode="more" />,
    ]) {
      await renderMobile(el);
      expect(container.textContent?.length).toBeGreaterThan(20);
    }
  });

  it("blocks offline financial approvals & stock adjustments while saving offline count drafts", async () => {
    expect(() => assertInventoryOfflineActionAllowed("PO_FINANCIAL_APPROVAL")).toThrow(/online/);
    expect(() => assertInventoryOfflineActionAllowed("STOCK_ADJUSTMENT_POST")).toThrow(/online/);

    const queued = await queueInventoryDraft({
      scope: "s1:u1",
      operationType: "INVENTORY_COUNT_DRAFT",
      resourceId: "10000000-0000-4000-8000-000000000001",
      title: "Rack A1 Count Snapshot",
      payload: { stocktakeId: "10000000-0000-4000-8000-000000000001", lineId: "10000000-0000-4000-8000-000000000002", countedQuantity: "42" },
    });
    expect(queued.draft.status).toBe("PENDING_SYNC");
    expect((await loadInventoryDrafts("s1:u1")).length).toBeGreaterThanOrEqual(1);
  });

  it("enforces strict role permissions on createInventoryCapabilities for Clerk vs Full Manager", () => {
    const clerkCaps = createInventoryCapabilities(["inventory.view", "inventory.issue", "inventory.receive"]);
    expect(clerkCaps.canView).toBe(true);
    expect(clerkCaps.canIssue).toBe(true);
    expect(clerkCaps.canReceive).toBe(true);
    expect(clerkCaps.canExport).toBe(false);
    expect(clerkCaps.canViewProcurement).toBe(false);
    expect(clerkCaps.canViewAssets).toBe(false);
    expect(clerkCaps.canApproveIssues).toBe(false);
    expect(clerkCaps.canStocktake).toBe(false);

    const mgrCaps = createInventoryCapabilities([
      "inventory.view",
      "inventory.create",
      "inventory.export",
      "procurement.view",
      "procurement.receive",
      "inventory.receive",
      "assets.view",
    ]);
    expect(mgrCaps.canExport).toBe(true);
    expect(mgrCaps.canViewProcurement).toBe(true);
    expect(mgrCaps.canReceiveProcurement).toBe(true);
    expect(mgrCaps.canViewAssets).toBe(true);
  });

  it("executes real Issue Decision (PATCH), Transfer Decision (PATCH), Stocktake Count (PATCH), and CSV Item Import (POST)", async () => {
    await renderMobile(<InventoryRequestsScreen mode="requests" />);
    const reqQueries = getQueriesForElement(container);
    await waitFor(() => expect(reqQueries.getByText("Physics Lab")).toBeTruthy());
    fireEvent.click(reqQueries.getByText("Approve & Reserve"));
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/school/inventory/issue-requests/ir-1/decision"),
        expect.objectContaining({ method: "PATCH" }),
      );
    });

    await renderMobile(<InventoryScanFlowScreen mode="transfers" />);
    const trfQueries = getQueriesForElement(container);
    await waitFor(() => expect(trfQueries.getByText(/Science wing replenishment/)).toBeTruthy());
    fireEvent.click(trfQueries.getByText("Approve"));
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/school/inventory/transfers/trf-1/decision"),
        expect.objectContaining({ method: "PATCH" }),
      );
    });

    await renderMobile(<InventoryAssetsAuditScreen mode="audit" />);
    const audQueries = getQueriesForElement(container);
    await waitFor(() => expect(audQueries.getByText("AUD-2026-Q4")).toBeTruthy());
    fireEvent.click(audQueries.getByText("Save Count"));
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/school/inventory/stocktakes/st-1/items/stl-1/count"),
        expect.objectContaining({ method: "PATCH" }),
      );
    });

    await renderMobile(<InventoryMoreAndAccountScreen mode="imports" />);
    const impQueries = getQueriesForElement(container);
    await waitFor(() => expect(impQueries.getByText("Import Items to Catalog")).toBeTruthy());
    fireEvent.click(impQueries.getByText("Import Items to Catalog"));
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/school/inventory/items"),
        expect.objectContaining({ method: "POST" }),
      );
    });
  });
});
