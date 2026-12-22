# 01 — Branch Admin Website Audit & Role Comparison (Phase 05)

## Source Role Definition
Audited directly from `packages/permissions/src/registry/role-registry.ts:1122-1325`:
- Role Key: **`BRANCH_ADMIN`** (`displayName: "Branch Admin"`, `scope: "SCHOOL"` membership with **all grants scoped strictly to `...branch`**).
- Not a separate APK; lives inside the shared school-branded `apps/mobile` app at **`/(branch)`**.

## Exact Comparison: School Owner vs School Admin vs Branch Admin
| Capability | `SCHOOL_OWNER` | `SCHOOL_ADMIN` | `BRANCH_ADMIN` |
| --- | --- | --- | --- |
| Primary mobile workspace | `/(owner)` | `/(admin)` | `/(branch)` |
| Multi-branch comparison & rollup | Yes (`...school`) | Yes (`...school`) | Assigned branch(es) only (`...branch`) |
| Academic sessions create/lock/archive | Yes | Yes | **View only** (`academic_sessions.view`) |
| Branch create/edit | Yes | Yes | **View only** (`branches.view`) |
| Students create/update/export/ID/cert | Yes | Yes | Yes (`...branch`); **no** `withdraw`/`transfer`/`archive` |
| Guardians view/manage | Yes | Yes | Yes (`...branch`) |
| Employees view/create/update | Yes | Yes | Yes (`...branch`); **no** separation/bank |
| Fee collect / receipt / discount / refund | Yes | Yes | Yes (`...branch`) |
| Expenses | Create & Approve | Create & Approve | **Create only** (`expenses.create`; no approve) |
| Payroll | View & Approve | View & Approve | **View only** (`school.payroll.view`) |
| Examinations | Full incl. Publish | Full incl. Publish | Up to `results.calculate`; **no final publish** |
| School Website / CMS Builder / Branding / Billing | Yes | Yes | **Excluded** (no `school.website.*`, `school.billing.*`, `school.mobile_app.*`) |
| Campus desks (Library/Transport/Hostel/Inventory/Reception) | Permission-gated | Permission-gated | Shown **only** if `operationalRoles[key]` or explicit desk permission is granted |
