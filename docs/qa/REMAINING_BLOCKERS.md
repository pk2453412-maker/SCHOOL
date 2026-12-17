# Remaining Phase 1 blockers

- Docker is not installed in this Windows environment. The dedicated QA PostgreSQL/Redis services have not started.
- No .env.test.local, verified database marker, test migration run, or database-backed test run exists.
- No safe idempotent fictional school fixture builder or QA role account seeder exists.
- Zero QA role accounts are provisioned; no genuine login was attempted.
- The Playwright browser self-check passes, but the application smoke test is blocked because its isolated app/database environment is absent.
- Existing API/service tests run under Vitest; there is no general HTTP API request fixture or route-level API coverage.
- Phase 2 has registered two reproduced QA inventory regressions; application product regressions still require isolated app coverage.
- Source-level ERP and platform navigation entries now match discovered route patterns; this does not prove page behavior.
- The local development database migration state was not queried. Previous reports document pending migrations at earlier checkpoints; they are not evidence of the current isolated QA schema.

These blockers prevent Phase 1 acceptance. Phase 2 is active; see `phase-2/REMAINING_BLOCKERS.md` for current application coverage gaps.
