# Phase 20 — Lab Equipment, Consumables & Asset Tests

**Scope:** `apps/web/src/server/operations/assets.service.ts` (`assignSchoolAsset`, `returnSchoolAsset`, `createAssetWorkOrder`, `updateAssetWorkOrder`) and `inventory.service.ts` (`Laboratory equipment` stock & assets verified alongside Phase 16 Inventory QA).

---

## Executed Test Cases

| Case ID | Scenario | Expected Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **EQ-01** | Assign lab asset marked `condition: "DAMAGED"` | `assignSchoolAsset()` rejects assignment with `409 ASSET_UNAVAILABLE` | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **EQ-02** | Open maintenance work order on lab asset (`Binocular Microscope`) & attempt assignment | `createAssetWorkOrder()` sets `status: "UNDER_MAINTENANCE"`; `assignSchoolAsset()` blocks assignment (`409 ASSET_UNAVAILABLE`) | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **EQ-03** | Complete maintenance work order -> assign -> return lab equipment | Completing work order restores `AVAILABLE`; assigning sets `ASSIGNED`; `returnSchoolAsset` returns status to `AVAILABLE` cleanly | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **EQ-04** | Live PostgreSQL stock & lab asset ledger concurrency (`FOR UPDATE`) | Concurrent issue/assignment row locking | Unavailable (Docker PostgreSQL absent) | **BLOCKED** |
