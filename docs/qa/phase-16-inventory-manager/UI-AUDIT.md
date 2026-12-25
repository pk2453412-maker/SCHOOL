# Phase 16 — Inventory Manager Website, PWA & Android UI Audit

## 1. Website UI (`apps/web`) Audit

- `InventoryPortalSections.tsx`: Clean responsive navigation strip (`overflow-x-auto`), paired desktop/tablet form + table grid (`xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]`), semantic `InlineAlert` status banners, and `@arclivo/ui` `DataTable`.
- `InventoryManagerExtras.tsx`: Safe-area padding (`pb-[env(safe-area-inset-bottom)]`), 44px minimum button/input heights (`min-h-[44px]`), responsive multi-column alert and form grids (`sm:grid-cols-2`, `sm:grid-cols-3`). Fixed error feedback so rejected separation-of-duties transitions display the real server explanation instead of failing silently.
- `AssetsPortal.tsx` & `ProcurementPortal.tsx`: Separated cleanly behind `assets.view` and `procurement.view` per `erp-module-registry.ts`.

## 2. PWA Shell (`apps/web/public/sw.js` & `manifest.webmanifest`) Audit

- Static asset cache only (`arclivo-static-v29`), preventing cross-user or stale stock API balance leakage in shared browser storage.
- Live offline reload / PWA install banner verification remains `BLOCKED` without a live running DB & Web server.

## 3. Android UI (`apps/mobile/src/features/inventory/`) Audit

- **Navigation & Accessibility:**
  - 5 primary tabs (`Home`, `Inventory`, `Scan`, `Requests`, `More`), bilingual EN/HI toggle, notification bell, warehouse selector in `InventoryShell`, offline draft banner (`OfflineBanner`), and minimum 44–48px touch targets verified mathematically across all 12 widths (`320px`–`1024px`) in `phase14-responsive.test.tsx` (**PASS**).
- **Semantic Stock Status Colors:**
  - `mapStockStatusBadge()` and `StockStatusBadge` provide text + tone differentiation across Green (`AVAILABLE`), Blue (`RESERVED`/`ALLOCATED`), Orange (`LOW_STOCK`), Red (`OUT_OF_STOCK`/`EXPIRED`/`DAMAGED`), Purple (`AWAITING_APPROVAL`), and Grey (`INACTIVE`) in both EN and HI.
- **Improvements Applied:**
  - Removed fake hardcoded `reconcileThreeWayPurchase` summary badge from `InventoryProcurementScreen.tsx`.
  - Filtered `InventoryMoreAndAccountScreen.tsx` navigation list strictly by role capabilities and added missing `inventory-notifications` route entry.
  - Added `ApiQueryErrorState` retry UI on `InventoryHomeScreen.tsx`.
