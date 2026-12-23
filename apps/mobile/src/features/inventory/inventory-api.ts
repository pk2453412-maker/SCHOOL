import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { buildInventoryCsvExport } from "@arclivo/operations/inventory";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export interface InventoryCapabilities {
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canReceive: boolean;
  canIssue: boolean;
  canApproveIssues: boolean;
  canTransfer: boolean;
  canApproveTransfers: boolean;
  canStocktake: boolean;
  canExport: boolean;
  canViewProcurement: boolean;
  canManageProcurement: boolean;
  canApproveProcurement: boolean;
  canViewAssets: boolean;
  canManageAssets: boolean;
}

export function createInventoryCapabilities(permissions: string[] | undefined): InventoryCapabilities {
  const p = new Set(permissions ?? []);
  return {
    canView: p.has("inventory.view"),
    canCreate: p.has("inventory.create"),
    canUpdate: p.has("inventory.update"),
    canReceive: p.has("inventory.receive") || p.has("procurement.receive"),
    canIssue: p.has("inventory.issue"),
    canApproveIssues: p.has("inventory.approve_issues"),
    canTransfer: p.has("inventory.transfer"),
    canApproveTransfers: p.has("inventory.approve_transfers"),
    canStocktake: p.has("inventory.stocktake"),
    canExport: p.has("inventory.export") || p.has("inventory.view"),
    canViewProcurement: p.has("procurement.view") || p.has("inventory.view"),
    canManageProcurement: p.has("procurement.create") || p.has("procurement.manage_quotes") || p.has("procurement.issue_order"),
    canApproveProcurement: p.has("procurement.approve"),
    canViewAssets: p.has("assets.view") || p.has("inventory.view"),
    canManageAssets: p.has("assets.create") || p.has("assets.assign") || p.has("assets.manage_work_orders"),
  };
}

export interface InventoryWorkspaceData {
  activeWarehouseId: string | null;
  overview: {
    totalItems: number;
    activeCategories: number;
    totalStores: number;
    totalSuppliers: number;
    totalAvailableFormatted: string;
    totalReservedFormatted: string;
    assetValuationMinor: string;
    totalAssets: number;
    assignedAssets: number;
    availableAssets: number;
    maintenanceAssets: number;
    todayReceivedCount: number;
    todayIssuedCount: number;
    pendingPurchaseOrders: number;
    pendingRequisitions: number;
    pendingIssueRequests: number;
    pendingTransfers: number;
    openWorkOrders: number;
  };
  lowStockAlerts: Array<{
    itemId: string;
    itemName: string;
    sku: string;
    available: string;
    reorderLevel: string;
    status: "LOW_STOCK" | "OUT_OF_STOCK";
  }>;
  alerts: Array<{
    id: string;
    category: string;
    severity: "INFO" | "WARNING" | "URGENT";
    title: string;
    detail: string;
    targetRoute: string;
  }>;
  categories: Array<{ id: string; code: string; name: string; status: string }>;
  items: Array<{
    id: string;
    sku: string;
    name: string;
    unitCode: string;
    trackingType: string;
    reorderLevel: string;
    available: string;
    batchTracked: boolean;
    status: string;
  }>;
  warehouses: Array<{ id: string; code: string; name: string; branchId: string | null; isActive: boolean }>;
  storageLocations: Array<{ id: string; code: string; name: string; warehouseId: string }>;
  vendors: Array<{ id: string; vendorCode: string; name: string; phone?: string | null; email?: string | null; paymentTermsDays: number }>;
  balances: Array<{ id: string; itemId: string; warehouseId: string; quantity: string; batchId: string | null }>;
  movements: Array<{
    id: string;
    itemId: string;
    warehouseId: string;
    movementType: string;
    quantity: string;
    unitCode: string;
    occurredAt: string;
    sourceId: string;
    reason: string | null;
  }>;
  transfers: Array<{ id: string; itemId: string; sourceWarehouseId: string; destinationWarehouseId: string; quantity: string; status: string; reason: string }>;
  issueRequests: Array<{ id: string; departmentName: string; reason: string; status: string; warehouseId: string }>;
  stocktakes: Array<{ id: string; reference: string; warehouseId: string; status: string }>;
  reorderRules: Array<{
    id: string;
    itemId: string;
    warehouseId: string;
    minimumQuantity: string;
    reorderPoint: string;
    preferredOrder: string;
    reorderRequired: boolean;
    suggestedOrder: string;
  }>;
  batches: Array<{ id: string; itemId: string; batchNumber: string; expiresAt: string | null }>;
  requisitions: Array<{ id: string; requisitionNo: string; departmentName: string; reason: string; status: string; currency: string }>;
  orders: Array<{ id: string; orderNo: string; vendorId: string; status: string; totalMinor: string; currency: string }>;
  receipts: Array<{ id: string; receiptNo: string; orderId: string; receivedAt: string }>;
  returns: Array<{ id: string; returnNo: string; status: string; reason: string }>;
  assets: Array<{ id: string; assetCode: string; name: string; status: string; condition: string; location: string | null; warrantyUntil: string | null }>;
  assignments: Array<{ id: string; assetId: string; employeeId: string | null; location: string | null; status: string }>;
  workOrders: Array<{ id: string; workOrderNo: string; assetId: string; title: string; status: string }>;
  records: Array<{ id: string; kind: string; title: string; status: string; priority: string; payload: Record<string, unknown>; version: number; createdAt: string }>;
  employeeSelfSummary?: { id: string; employeeCode: string; displayName: string; status: string } | null;
}

export function useInventoryCapabilities() {
  const perms = useAuthStore((s) => s.bootstrap?.capabilities.permissions);
  return useMemo(() => createInventoryCapabilities(perms), [perms]);
}

export function useInventoryWorkspace(warehouseId?: string) {
  const schoolId = useAuthStore((s) => s.bootstrap?.school?.id ?? "");
  return useQuery({
    queryKey: ["inventory", "workspace", schoolId, warehouseId ?? "auto"],
    enabled: Boolean(schoolId),
    queryFn: () =>
      mobileApi.get<InventoryWorkspaceData>(
        buildQueryPath(MOBILE_ENDPOINTS.inventoryWorkspace, { warehouseId }),
      ),
  });
}

export function useInventoryMutation(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      mobileApi.post<Record<string, unknown>>(MOBILE_ENDPOINTS.inventoryWorkspace, {
        ...payload,
        idempotencyKey: payload.idempotencyKey ?? createIdempotencyKey("inv"),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["inventory"] });
      onDone?.();
    },
  });
}

export function exportInventoryStockCsv(data: InventoryWorkspaceData): string {
  return buildInventoryCsvExport({
    headers: ["SKU", "Item Name", "Unit", "Available Stock", "Reorder Level", "Tracking Type"],
    rows: data.items.map((it) => [it.sku, it.name, it.unitCode, it.available, it.reorderLevel, it.trackingType]),
  });
}
