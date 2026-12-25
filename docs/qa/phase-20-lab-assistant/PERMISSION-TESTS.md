# Phase 20 — Lab, Asset & Timetable Permissions Tests

**Governing RBAC Rules Verified (`packages/permissions/src/registry/role-registry.ts`):**
- `academics.view` / `timetable.view` / `timetable.update` / `timetable.publish`: Scoped to Principal, Academic Coordinator, School/Branch Admins (and `VIEW` for Teachers/Staff).
- `assets.view`, `assets.assign`, `assets.manage_work_orders`: Held by `ASSET_MANAGER`, `INVENTORY_MANAGER`, `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN` (with branch isolation enforced via `assertOperationsBranchAccess`).
- `inventory.view`, `inventory.issue`, `inventory.receive`, `inventory.transfer`: Held by `INVENTORY_MANAGER`, `INVENTORY_CLERK` (issue/receive/view), and admins.

---

## Verified Permission & Tenant Boundaries

| Check ID | Scope / Check | Outcome | Evidence |
| :--- | :--- | :--- | :--- |
| **P20-PERM-01** | Missing `assets.assign` or `assets.manage_work_orders` permission | Denied with `403 FORBIDDEN` in `runOperationsTransaction` | Verified in `tests/qa/phase20-lab-assistant-backend.test.ts` |
| **P20-PERM-02** | Cross-branch asset assignment (`asset.branchId !== input.branchId` or employee branch mismatch) | Denied with `409 BRANCH_MISMATCH` | Code verified in `assets.service.ts` line 50 & 55 |
| **P20-PERM-03** | Security & Policy Evaluator release gates | 7 files, 40/40 checks pass | `vitest.security.config.ts` (**PASS**) |
