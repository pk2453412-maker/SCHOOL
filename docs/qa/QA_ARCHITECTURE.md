# QA architecture

## Phase 1 status

The repository now has a source-based QA inventory, a tested environment guard, a Playwright runner, an isolated PostgreSQL/Redis Compose definition, and unified run report files. Phase 1 remains **PARTIAL** because this computer has no Docker executable, no isolated QA database, no fixture builder, and no prepared test accounts. No application login or database mutation was attempted.

## Existing test stack reused

- Vitest 4.1.12 remains the unit and existing integration/security runner.
- Existing root, security, database, package, and mobile Vitest configurations remain in place.
- Playwright Test 1.66.0 was added for new browser coverage.
- Existing CDP harness files remain classified separately; they are not silently treated as Playwright tests.

## QA tools

- scripts/qa/core.mjs contains the safety guard, PostgreSQL marker check, route normalization, and source role/test discovery.
- scripts/qa/cli.mjs provides owner commands and writes schema-versioned run results.
- scripts/qa/discover.mjs generates the route, role, test, feature, and permission inventories.
- docker-compose.qa.yml defines separate QA-only services and named volumes. It does not share volumes or ports with docker-compose.yml.
- playwright.config.ts runs public smoke tests only after the CLI validates the isolated environment.
- playwright.self-check.config.ts runs an in-memory browser check without app or database access.

## Run artifacts

Runs are stored under artifacts/qa/runs/RUN_ID/; the latest report is copied under artifacts/qa/latest/. Those paths are ignored by Git. Reports distinguish pass, failure, skip, flaky, and blocked outcomes.

## Coverage limits

Route existence is not proof of behavior. The first feature map contains five curated feature groups; remaining route-backed entries are untested until tests are mapped and executed. No full application coverage claim is made.
