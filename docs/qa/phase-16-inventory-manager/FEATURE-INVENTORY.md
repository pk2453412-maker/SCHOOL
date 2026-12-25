# Phase 16 — Inventory Manager Feature Inventory (Website + PWA + Android)

**Project:** Arclivo School Cloud ERP  
**Roles Discovered (`packages/permissions/src/registry/role-registry.ts`):**
- `INVENTORY_MANAGER` (14 grants): `school.dashboard.view`, `school.workspace.switch_branch`, `school.notifications.view`, `school.view`, `inventory.view`, `inventory.create`, `inventory.update`, `inventory.issue`, `inventory.receive`, `inventory.transfer`, `inventory.approve_transfers`, `inventory.approve_issues`, `inventory.stocktake`, `inventory.export`
- `INVENTORY_CLERK` (5 grants): `school.dashboard.view`, `school.notifications.view`, `inventory.view`, `inventory.issue`, `inventory.receive`
- Optional Companion Grants (assigned explicitly per school/role): `procurement.*` (`view`, `create`, `approve`, `manage_quotes`, `issue_order`, `receive`, `return`, `export`) and `assets.*` (`view`, `create`, `update`, `assign`, `manage_work_orders`, `export`)

---

## 1. Website & PWA Routes Discovered (`apps/web`)

| Route | Component | Capabilities |
| :--- | :--- | :--- |
| `/portal/inventory` | `InventoryPortalView` (`overview`) + `InventoryManagerExtras` | Stock & warehouse overview counts, damaged/lost/return/rack/dept record queues |
| `/portal/inventory/items` | `InventoryPortalView` (`items`) | Item catalog register, create item (`SKU`, unit, tracking type, reorder level, batch flag) |
| `/portal/inventory/warehouses` | `InventoryPortalView` (`warehouses`) | Warehouse / branch store directory & creation |
| `/portal/inventory/stock` | `InventoryPortalView` (`stock`) | Balances projection, manual stock movement ledger, batch registration, reorder alert rules |
| `/portal/inventory/transfers` | `InventoryPortalView` (`transfers`) | Warehouse transfer requests, approve/reject decision, dispatch, physical receipt |
| `/portal/inventory/issues` | `InventoryPortalView` (`issues`) | Department issue requests, approve & reserve, partial/full issue fulfillment |
| `/portal/inventory/stocktakes` | `InventoryPortalView` (`stocktakes`) | Physical verification snapshots, item counts, submit for review, approve variances |
| `/portal/inventory/expiry` | `InventoryExpiryPage` | Next-30-days expiring batches report table |
| `/portal/inventory/workspace` | `InventoryManagerExtras` | Standalone cross-department & exception workspace |
| `/portal/assets` | `AssetsPortal` (`assets.view`) | Asset register, assignments, return, maintenance work orders (`Start`/`Complete`) |
| `/portal/procurement` | `ProcurementPortal` (`procurement.view`) | Requisitions, approval, quotations, purchase orders, goods receipts, purchase returns |
| `/manifest.webmanifest` + `/sw.js` | PWA Shell | Installable web app (`start_url: /portal/`), static cache only, `/offline.html` fallback |

---

## 2. Android App Routes Discovered (`apps/mobile`)

- **Primary 5-Tab Navigation:**
  1. `/(roles)/inventory` — `InventoryHomeScreen` (KPIs, Today metrics, Reserved stock, Alerts, Quick Actions, Offline draft sync panel, EN/HI switcher)
  2. `/(roles)/inventory-items` — `InventoryStockScreen` (Catalog search, item create, unit pack conversion preview, categories, stores/racks/bins, low-stock, expiry)
  3. `/(roles)/inventory-scan` — `InventoryScanFlowScreen` (Camera/Manual Barcode & QR lookup -> Inward / Outward / Returns / Transfers / Labels)
  4. `/(roles)/inventory-requests` — `InventoryRequestsScreen` (Department issue requests create/approve/reject/fulfill, Requisitions, Quotations, Damage/Lost report)
  5. `/(roles)/inventory-more` — `InventoryMoreAndAccountScreen` (Permission-filtered hub + Departments, Valuation, CSV Import, Multi-Category CSV Share/Export Reports, Notifications, Workspace, Settings)
- **Specialized Sub-Routes (20+):** `inventory-categories`, `inventory-stores`, `inventory-low-stock`, `inventory-expiry`, `inventory-inward`, `inventory-outward`, `inventory-returns`, `inventory-transfers`, `inventory-labels`, `inventory-requisitions`, `inventory-quotations`, `inventory-damage`, `inventory-suppliers`, `inventory-orders`, `inventory-receipts`, `inventory-assets`, `inventory-maintenance`, `inventory-audit`, `inventory-departments`, `inventory-valuation`, `inventory-imports`, `inventory-reports`, `inventory-notifications`, `inventory-workspace`, `inventory-settings`

---

## 3. Shared Operations Desk & Backend APIs

- **Shared Operations Desk (`apps/mobile/src/features/operations/inventory-desk.tsx`):** Used when multi-role staff access `InventoryDesk`.
- **Backend Services (`apps/web/src/server/operations/`):** `inventory.service.ts`, `inventory-manager-workspace.service.ts`, `procurement.service.ts`, `assets.service.ts`.
- **Offline Sync (`apps/web/src/server/mobile/mobile-core.service.ts`):** Supports `INVENTORY_COUNT_DRAFT`, `INVENTORY_MAINTENANCE_DRAFT`, `INVENTORY_MANAGER_DRAFT` while blocking offline financial PO approvals & direct unreviewed adjustments.
