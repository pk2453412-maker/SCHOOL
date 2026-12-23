# Phase 14 Permission, Privacy & Offline Security Matrix

- **Role Guarding:** `/(roles)/inventory*` accepts permitted Inventory/Procurement/Asset staff (`operationalRoles.inventory` or `inventory.view`/`inventory.issue`/`procurement.view`/`assets.view`) and fails closed for Student, Parent, Teacher, and bare Employee roles.
- **Vendor Privacy:** `getInventoryManagerWorkspace` explicitly selects non-financial vendor fields, omitting `bankDetailsEncrypted` & `payableAccountId`.
- **Separation of Duties:** `TRANSITION_RECORD` blocks self-approval of stock write-offs/adjustments (`SEPARATION_OF_DUTIES`).
- **Offline Boundary:** Allows only physical stock count observations, maintenance drafts, and damaged item reports offline; blocks PO financial approvals, payment releases, and final stocktake adjustments offline.
