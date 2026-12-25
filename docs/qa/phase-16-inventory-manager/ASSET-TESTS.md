# Phase 16 — Asset, Maintenance, and Disposal Tests

## 1. Code & Automated Verification Executed

1. **Fixed Asset Lifecycle & Depreciation Math (`packages/operations/tests/inventory-phase14.test.ts` & `phase14-e2e-workflows.test.tsx`)**
   - Verified straight-line depreciation calculation (`25000` cost, `5000` residual, `4`-year life, `2` elapsed years -> `15000` book value). (**PASS**)
2. **Double-Assignment Block & Asset Return Status Transition (`apps/web/src/server/operations/assets.service.ts`)**
   - Code verified (`assignSchoolAsset` & `returnSchoolAsset`): executes `SELECT ... FOR UPDATE` on `school_assets`, blocks `DISPOSED`/`RETIRED`/`LOST` assets, prevents assigning an asset with an existing `ACTIVE` assignment, and restores asset status to `AVAILABLE` (or `UNDER_MAINTENANCE` if an open work order exists) on return.
3. **Maintenance Work Order Lifecycle (`apps/web` + `apps/mobile`)**
   - Fixed Mobile `InventoryAssetsAuditScreen.tsx` to expose **Assign Asset** (`POST /api/v1/school/assets/assignments`), **Return** (`POST /api/v1/school/assets/assignments/:id/return`), and **Start / Complete Work Order** (`PATCH /api/v1/school/assets/work-orders/:id`) matching Web `AssetsPortal.tsx` and verified via `@arclivo/mobile typecheck`.
4. **Offline Maintenance Draft Safety (`phase14-inventory-workspace.test.tsx`)**
   - Verified `InventoryAssetsAuditScreen` renders Assets & Work Orders cleanly, and `INVENTORY_MAINTENANCE_DRAFT` maps cleanly to `createAssetWorkOrder` in `mobile-core.service.ts` lines 1691–1718.
- **Live DB Status:** Live PostgreSQL asset assignment concurrency check is `BLOCKED` (Docker/PostgreSQL unavailable on QA host).
