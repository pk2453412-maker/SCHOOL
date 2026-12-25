# Phase 21 — Role Permissions, Scope & Boundary Tests

**Scope:** Verification of role templates (`packages/permissions/src/registry/role-registry.ts`), mobile capability flags (`apps/mobile/src/permissions/role-capabilities.ts`), backend authorization wrappers (`student-auth.ts`, `operations-auth.ts`), and security release gates.

---

## 1. Permission & Role Boundary Matrix

| Case ID | Security / RBAC Check | Observed Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SP-PERM-01** | Standalone `"SPORTS_MANAGER"` or `"COACH"` role key check | Audit across all 28 default role templates confirms no separate `SPORTS_MANAGER` or `COACH` key exists; sports workflows map to existing academic, student-certificate, CMS, inventory, and hostel roles | `packages/permissions/src/registry/role-registry.ts` | **PASS** |
| **SP-PERM-02** | Certificate workflow permission separation (`students.issue_certificate` vs `students.approve_certificate`) | `transitionStudentCertificate()` enforces action-level permissions inside `runStudentTransaction()`; Android gates `Issue Certificate` behind `caps.canGenerateDocuments` (`students.issue_certificate` / `students.approve_certificate` / etc.) | `apps/mobile/src/permissions/role-capabilities.ts`, `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-PERM-03** | Inventory / Asset branch & permission isolation (`assets.view`, `assets.assign`, `assets.manage_work_orders`) | `runOperationsTransaction()` and `assertOperationsBranchAccess()` restrict sports equipment assignment and work orders to authorized school & branch scope | `apps/web/src/server/operations/assets.service.ts` | **PASS** |
| **SP-PERM-04** | Core security & document studio authorization gates | Policy evaluator (`16/16`), document studio security (`8/8`), portal v2 (`2/2`), phase 30 security release gates (`3/3`), storage/auth checks pass with zero regressions | `pnpm exec vitest run --config vitest.security.config.ts` (7 files, 40/40 PASS) | **PASS** |
| **SP-PERM-05** | Live multi-tenant RLS & session cookie permission checks against PostgreSQL | Live SQL RLS enforcement check | Unavailable (Docker PostgreSQL engine absent on host) | **BLOCKED** |
