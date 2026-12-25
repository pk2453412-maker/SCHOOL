# Phase 20 — Equipment Maintenance, Inspection & Work Orders Tests

**Scope:** `apps/web/src/server/operations/assets.service.ts` (`createAssetWorkOrder`, `updateAssetWorkOrder`, `listAssetWorkOrders`, `assignSchoolAsset`).

---

## Executed Test Cases

| Case ID | Scenario | Expected Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **MNT-01** | Create maintenance work order for lab apparatus (`WO-000001`) | Assigns sequence `WO-`, sets `AssetWorkOrder.status = "OPEN"`, transitions `SchoolAsset.status` to `"UNDER_MAINTENANCE"`, records audit event | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **MNT-02** | Attempt to assign `SchoolAsset` while work order is open or condition is `DAMAGED` | Rejected with `409 ASSET_UNAVAILABLE` / `ASSET_UNDER_MAINTENANCE` (fixing P20-BUG-01) | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **MNT-03** | Complete work order (`updateAssetWorkOrder` -> `COMPLETED`) | Closes work order (`completedAt` timestamp) and restores asset status to `"AVAILABLE"` (or `"ASSIGNED"` if active assignment exists, `"UNDER_MAINTENANCE"` if another open work order remains) | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **MNT-04** | Closed work order immutable guard | `updateAssetWorkOrder` rejects modifying `COMPLETED`/`CANCELLED` work orders (`409 WORK_ORDER_CLOSED`) | Code verified in `assets.service.ts` line 122 | **PASS** (Code check) |
| **MNT-05** | Standalone Lab chemical incident / safety inspection module | Not present in ERP schema | — | **NOT APPLICABLE** |
