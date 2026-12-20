# Remaining Blockers — Student Portal 2.0 (Phase 2)

1. **Unseeded Local PostgreSQL Databases**:
   - `127.0.0.1:55432` (dev DB) is running and reachable, but contains `0` schools (`SCHOOLS: []`).
   - `127.0.0.1:55433` (isolated QA Compose DB used by `scripts/qa/seed-mobile.mjs`) is not running.
   - Live end-to-end synchronization checks across Teacher → Student → Parent → Principal (`SPS-DEMO-001`, `student@sunrise-demo.local`) and generated official PDF visual checks require starting the isolated QA Compose environment (`docker-compose.qa.yml`) and running `pnpm qa:mobile:seed`.
2. **Pre-existing Unrelated TypeScript Errors (Outside Phase 2 Scope)**:
   - 9 files in `apps/web/src/app/(portal)/portal/hr/*/page.tsx` and 1 test file `apps/web/src/server/marketing/sales-workspace.test.ts` (unchanged from before Phase 1).
