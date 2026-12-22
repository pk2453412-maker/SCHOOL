# 13 — Automated Test Results (Accountant Mobile Phase 2)

## Live Connected ERP & Accounting Accuracy (`scripts/qa/accountant-phase2-erp.mjs`)
- **Total**: 26
- **Passed**: **26**
- **Failed**: **0**
- Report artifact: `artifacts/qa/accountant-mobile-phase2/accountant-erp-results.json`
- Verified live against isolated `http://127.0.0.1:3005` (`arclivo_qa`):
  - 15/15 Accountant & Employee Self-Service APIs (HTTP 200)
  - 5/5 Connected ERP dashboards (`STUDENT`, `PARENT`, `SCHOOL_ADMIN`, `PRINCIPAL`, `HR`) (HTTP 200)
  - 3/3 RBAC boundaries (Accountant blocked from Student/Parent/unpermitted Procurement)
  - Web-Cookie & Android-Bearer Finance Dashboard Exact Parity (`PASS`)
  - Trial Balance Double-Entry Equality (`Dr === Cr`) (`PASS`)
  - Unbalanced manual journal rejection (`4xx`) (`PASS`)

## Mobile Static & Unit Verification
- `pnpm --filter @arclivo/mobile typecheck`: **PASS (0 errors)**
- `pnpm --filter @arclivo/mobile exec eslint ...`: **PASS (0 errors; 1 pre-existing unused import warning in `collect.tsx`)**
- `pnpm --filter @arclivo/mobile test`: **25/25 test files, 109/109 tests PASS** (including Scenario A/B BigInt money math, multi-crore precision, and balanced/unbalanced journal tests)
