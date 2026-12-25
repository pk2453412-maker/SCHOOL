# Phase 16 — Procurement & Requisition Tests

## 1. Automated Verification Executed

1. **Three-Way PO / GRN / Invoice Variance Check (`packages/operations/tests/inventory-phase14.test.ts` & `phase14-e2e-workflows.test.tsx`)**
   - Verified `reconcileThreeWayPurchase` flags mismatches when GRN accepted quantity (`48`) differs from PO/Invoice (`50`) and caps approved payable minor units strictly at accepted received amount (`4800_00`). (**PASS**)
2. **Backend Separation of Duties Guard (`tests/qa/phase16-inventory-backend.test.ts`)**
   - Verified `TRANSITION_RECORD` blocks self-approval / self-write-off (`SEPARATION_OF_DUTIES`) and detects concurrent edits (`VERSION_CONFLICT`). (**PASS**)
   - Verified `procurement.service.ts` lines 88-90, 125, and 262 enforce separate requester/approver/issuer separation of duties on requisitions, purchase orders, and purchase returns. (Code verified)
3. **Permission Separation Across Procurement & Inventory Roles (`phase14-inventory-workspace.test.tsx`)**
   - Verified `INVENTORY_CLERK` lacks `canViewProcurement` and `canApproveProcurement`; only authorized `procurement.*` grants unlock Supplier/PO/Requisition Approval & `procurement.receive && inventory.receive` unlocks GRN submission on Mobile (`InventoryProcurementScreen.tsx`). (**PASS**)
4. **Live Purchase Order -> GRN -> Accountant Expense Sync:**
   - **Status:** `PARTIALLY VERIFIED` / `BLOCKED` for live DB end-to-end execution (no live PostgreSQL test instance running in this host).
