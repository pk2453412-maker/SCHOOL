# Phase 14 Inventory Manager Mobile Screen Inventory

Five primary bottom tabs configured in `TARGET_12_ROLE_REGISTRY.INVENTORY_MANAGER`:
1. **Home** — `/(roles)/inventory` (`InventoryHomeScreen`)
2. **Inventory** — `/(roles)/inventory-items` (`InventoryStockScreen`)
3. **Scan** — `/(roles)/inventory-scan` (`InventoryScanFlowScreen`)
4. **Requests** — `/(roles)/inventory-requests` (`InventoryRequestsScreen`)
5. **More** — `/(roles)/inventory-more` (`InventoryMoreAndAccountScreen`)

## Complete Route Inventory (30 Routes under `apps/mobile/app/(roles)/inventory*.tsx`)
- `inventory.tsx`, `inventory-items.tsx`, `inventory-categories.tsx`, `inventory-stores.tsx`, `inventory-low-stock.tsx`, `inventory-expiry.tsx`
- `inventory-scan.tsx`, `inventory-inward.tsx`, `inventory-outward.tsx`, `inventory-returns.tsx`, `inventory-transfers.tsx`, `inventory-labels.tsx`
- `inventory-requests.tsx`, `inventory-requisitions.tsx`, `inventory-quotations.tsx`, `inventory-damage.tsx`
- `inventory-suppliers.tsx`, `inventory-orders.tsx`, `inventory-receipts.tsx`
- `inventory-assets.tsx`, `inventory-maintenance.tsx`, `inventory-audit.tsx`
- `inventory-more.tsx`, `inventory-departments.tsx`, `inventory-valuation.tsx`, `inventory-imports.tsx`, `inventory-reports.tsx`, `inventory-notifications.tsx`, `inventory-workspace.tsx`, `inventory-settings.tsx`
