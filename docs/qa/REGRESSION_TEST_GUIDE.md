# Regression tests

Use scripts/qa/regression-map.json to link a verified bug ID, root cause, affected feature/role/route, fix reference, stable test ID, and latest run result. The test runner must keep failures and retries visible.

The registry is currently empty. Existing project audit reports contain historical defect and repair notes, but they have not been reviewed and mapped to a reproducible current test during this Phase 1 run. pnpm qa:regression returns blocked for an empty mapping instead of reporting a pass.

Do not add a regression row unless the original behavior and expected repaired behavior are established.
