# Bug fix register

| ID | Issue | Resolution | Status |
| --- | --- | --- | --- |
| P6-001 | Finance reports route rejected a finance-report permission when general reports capability was absent | `route-policy.ts` now accepts `school.finance.reports.view` / `school.analytics.finance.view` directly or dashboard capability | Fixed; automated test passes |
| P6-002 | New Phase 6 department route guard test failed on finance reports | Corrected policy and verified with full test run (94/94) | Fixed |
| P6-003 | Existing operations screen needed real department desks without breaking the inventory balance UI contract | Added desk components with InventoryDesk preserving balance/item rendering | Verified by existing UI test |

## Open defects / gaps

See `REMAINING_BLOCKERS.md` and `FEATURE_GAP_AUDIT.md`. No connected-QA or device defect list is claimed because those runs were not executed.
