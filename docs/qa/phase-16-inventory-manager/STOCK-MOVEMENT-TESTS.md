# Phase 16 — Stock Movement, Return, and Transfer Tests

## 1. Automated Verification Executed

1. **Ledger Stock Balance & Issue Overdraw Protection (`packages/operations/tests/inventory-phase14.test.ts`)**
   - `TEST A`: Verified `100` opening + `50` receipt - `30` issue + `10` return = `130`; negative quantities rejected; over-issuing (`12` requested vs `10` on-hand) throws `"Insufficient"`. (**PASS**)
2. **Partial, Full, Damaged & Over-Return Quarantine (`packages/operations/tests/inventory-phase14.test.ts` + `tests/qa/phase16-inventory-backend.test.ts`)**
   - `TEST B`: Verified `20` issued -> `8` good return -> `12` outstanding -> `6` good + `2` damaged -> only `6` restored to available stock, `2` quarantined as non-restorable, `4` remaining; over-return strictly blocked. (**PASS**)
   - Backend `RECORD_ITEM_RETURN`: Verified `7` good restored via `postMovementInTransaction("STOCK_RETURN", 7_000n)` and `2` damaged + `1` lost written to `InventoryManagerRecord(kind="DAMAGED_LOST")` without entering stock balance. (**PASS**)
3. **Reservation Isolation & Reorder Math (`tests/qa/phase16-inventory-backend.test.ts`)**
   - Verified `30` physical - `30` active reservation = `0` available, triggering `OUT_OF_STOCK` alert and `reorderRequired = true` on matching reorder rule. (**PASS**)
4. **Store Transfer Conservation & Approval Workflow (`inventory-phase14.test.ts`, `phase16-inventory-web.test.tsx`, `phase14-inventory-workspace.test.tsx`)**
   - `TEST D`: Verified `100` source + `20` dest -> `30` dispatched = `70` + `30` in-transit + `20` (`120` total) -> received = `70` + `0` + `50` (`120` total). (**PASS**)
   - Web & Mobile Issue Decision & Transfer Decision: Verified both platforms submit `PATCH /decision` properly. (**PASS**)
5. **Physical Stocktake Snapshot Count (`phase14-inventory-workspace.test.tsx` + `inventory-offline`)**
   - Verified online `Save Count` calls `PATCH /api/v1/school/inventory/stocktakes/st-1/items/stl-1/count`; verified offline `INVENTORY_COUNT_DRAFT` queues cleanly while offline `STOCK_ADJUSTMENT_POST` throws `"online"`. (**PASS**)
