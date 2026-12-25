# Phase 21 — Sports Equipment & Asset Tests

**Scope:** Sports Equipment inventory wing (`InventoryMoreAndAccountScreen.tsx` -> `targetModule: "SPORTS"`, label `"Sports Equipment"`), inventory stock service (`apps/web/src/server/operations/inventory.service.ts`), and fixed asset lifecycle (`apps/web/src/server/operations/assets.service.ts`).

---

## 1. Executed & Audited Test Matrix

| Case ID | Scenario | Enforced Rule / Code Check | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SP-EQP-01** | Mobile Inventory `targetModule` selector includes Sports Equipment wing | `{ value: "SPORTS", label: "Sports Equipment" }` option rendered via `SelectInput` | `apps/mobile/src/features/inventory/screens/InventoryMoreAndAccountScreen.tsx` | **PASS** (Static audit + mobile suite) |
| **SP-EQP-02** | Assign unavailable / `DAMAGED` / `UNDER_MAINTENANCE` sports equipment asset | `assignSchoolAsset()` throws `409 ASSET_UNAVAILABLE` or `409 ASSET_UNDER_MAINTENANCE` when `status` is `DISPOSED`/`RETIRED`/`LOST`/`UNDER_MAINTENANCE`, `condition === "DAMAGED"`, or active work orders exist | `apps/web/src/server/operations/assets.service.ts`, `tests/qa/phase20-lab-assistant-backend.test.ts` (2/2 PASS) | **PASS** |
| **SP-EQP-03** | Double-assignment & cross-branch sports equipment assignment prevention | `assignSchoolAsset()` enforces `SELECT ... FOR UPDATE`, active assignment conflict (`409 ASSET_ALREADY_ASSIGNED`), and same-branch check (`409 BRANCH_MISMATCH`) | `apps/web/src/server/operations/assets.service.ts` | **PASS** (Verified via code + mock suite) |
| **SP-EQP-04** | Sports stock receipt, issue, return & idempotency protection | `inventory.service.ts` enforces branch visibility, idempotency locking, and non-negative stock updates | `tests/qa/phase16-inventory-backend.test.ts` (3/3 PASS) | **PASS** |
| **SP-EQP-05** | Procurement approval boundary respected (non-purchasing staff cannot create/approve POs directly) | Separated behind inventory/procurement permissions (`inventory.*` / `procurement.*`) | `apps/web/src/server/operations/inventory.service.ts` | **PASS** |
| **SP-EQP-06** | Live PostgreSQL stock & asset movement transactions for synthetic sports gear | Real PostgreSQL execution & ledger verification | Unavailable (Docker PostgreSQL engine absent on host) | **BLOCKED** |
