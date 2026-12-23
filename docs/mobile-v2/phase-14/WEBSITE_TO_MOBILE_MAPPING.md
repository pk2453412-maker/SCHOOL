# Phase 14 Website-to-Mobile Inventory Feature Mapping

| Web Portal Route (`apps/web/src/app/(portal)/portal/*`) | Mobile Route (`apps/mobile/app/(roles)/inventory*.tsx`) | Backend Endpoint | Status |
| --- | --- | --- | --- |
| `/portal/inventory` | `/(roles)/inventory` | `/api/v1/school/inventory/workspace` | Implemented |
| `/portal/inventory/workspace` | `/(roles)/inventory` + subtabs | `/api/v1/school/inventory/workspace` | Implemented |
| `/portal/inventory/items` | `/(roles)/inventory-items` & `inventory-categories` | `/api/v1/school/inventory/items`, `workspace` | Implemented |
| `/portal/inventory/warehouses` | `/(roles)/inventory-stores` | `/api/v1/school/inventory/warehouses`, `workspace` | Implemented |
| `/portal/inventory/stock` | `/(roles)/inventory-inward`, `outward`, `returns`, `labels` | `/api/v1/school/inventory/movements`, `balances`, `workspace` | Implemented |
| `/portal/inventory/transfers` | `/(roles)/inventory-transfers` | `/api/v1/school/inventory/transfers/*` | Implemented |
| `/portal/inventory/issues` | `/(roles)/inventory-requests` | `/api/v1/school/inventory/issue-requests/*` | Implemented |
| `/portal/inventory/stocktakes` | `/(roles)/inventory-audit` | `/api/v1/school/inventory/stocktakes/*` | Implemented |
| `/portal/inventory/expiry` | `/(roles)/inventory-expiry` & `inventory-low-stock` | `/api/v1/school/inventory/batches`, `reports/expiring` | Implemented |
| `/portal/procurement` | `/(roles)/inventory-requisitions`, `quotations`, `orders`, `receipts`, `suppliers` | `/api/v1/school/procurement/*` | Implemented |
| `/portal/assets` | `/(roles)/inventory-assets`, `maintenance` | `/api/v1/school/assets/*` | Implemented |
| Hostel / Transport / Exam Sync | `/(roles)/inventory-departments` | `/api/v1/school/inventory/workspace` | Implemented |
| Valuation / Imports / Reports | `/(roles)/inventory-valuation`, `imports`, `reports` | `/api/v1/school/inventory/workspace` | Implemented |
| Personal Employee Self-Service | `/(roles)/inventory-workspace` | `/api/v1/mobile/home` (`MyWorkspaceHubContent`) | Implemented |
| App Settings / Theme / EN-HI | `/(roles)/inventory-settings` | `PreferencesStore` | Implemented |
