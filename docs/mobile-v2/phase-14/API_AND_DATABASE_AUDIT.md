# Phase 14 API & Database Audit

- **Migration:** `packages/database/prisma/migrations/20270505000100_inventory_manager_workspace/migration.sql`
- **Tables:** `inventory_manager_records` & `inventory_manager_events` with `FORCE ROW LEVEL SECURITY`, composite tenant FK constraints, `arclivo_app` grants, and optimistic locking `version`.
- **PGlite Verification:** `scripts/qa/inventory-phase14-migration.mjs` passed isolated RLS isolation, idempotency uniqueness, and FK checks.
- **APIs:**
  - `GET/POST/PATCH /api/v1/school/inventory/workspace` (`apps/web/src/server/operations/inventory-manager-workspace.service.ts`)
  - Offline sync handlers in `apps/web/src/server/mobile/mobile-core.service.ts` (`INVENTORY_COUNT_DRAFT`, `INVENTORY_MAINTENANCE_DRAFT`, `INVENTORY_MANAGER_DRAFT`)
  - Barcode/QR resolution for `INV:` (`INVENTORY_ITEM`) & `LOC:` (`STORAGE_LOCATION`) in `verifyMobileScannedCode`.
