import { describe, expect, it } from "vitest";
import { getPermissionDefinition } from "../../packages/permissions/src/registry/permission-registry";
import {
  inventoryManagerRecordPermissions,
  isInventoryActionAllowedOffline,
} from "../../packages/operations/src/inventory/inventory-phase14";

describe("Phase 14 Inventory Manager Permission & Security Matrix", () => {
  it("registers all inventory record permissions cleanly against SCHOOL & BRANCH scope", () => {
    for (const permission of new Set(Object.values(inventoryManagerRecordPermissions))) {
      const def = getPermissionDefinition(permission);
      expect(def, permission).toBeDefined();
      expect(def?.contexts).toContain("SCHOOL");
      expect(def?.allowedScopes).toContain("BRANCH");
    }
  });

  it("blocks offline financial approvals & unapproved stock adjustments while allowing field count drafts", () => {
    expect(isInventoryActionAllowedOffline("PHYSICAL_STOCK_OBSERVATION")).toBe(true);
    expect(isInventoryActionAllowedOffline("BARCODE_COUNT_SESSION")).toBe(true);
    expect(isInventoryActionAllowedOffline("INVENTORY_COUNT_DRAFT")).toBe(true);
    expect(isInventoryActionAllowedOffline("INVENTORY_MAINTENANCE_DRAFT")).toBe(true);
    expect(isInventoryActionAllowedOffline("INVENTORY_MANAGER_DRAFT")).toBe(true);

    expect(isInventoryActionAllowedOffline("PO_FINANCIAL_APPROVAL")).toBe(false);
    expect(isInventoryActionAllowedOffline("SUPPLIER_PAYMENT_RELEASE")).toBe(false);
    expect(isInventoryActionAllowedOffline("STOCK_ADJUSTMENT_POST")).toBe(false);
    expect(isInventoryActionAllowedOffline("WRITE_OFF_APPROVE")).toBe(false);
  });
});
