# Owner testing guide

## Browser engine check

Run pnpm qa:browser-check. This verifies Playwright, Chrome/Chromium, assertions, and HTML reporting without using the application or database.

## Prepare the isolated environment

Install Docker Compose, copy .env.test.example to .env.test.local, and replace the placeholders with unique local test passwords and an auth secret. Keep the QA database target on arclivo_qa, port 55433, server 172.30.250.2, and the app origin http://127.0.0.1:3001. Then run pnpm qa:setup.

qa:setup refuses incomplete or ambiguous configuration. It starts only the QA Compose services, verifies the marker and restricted runtime login, applies migrations, then checks Redis, storage, and browser startup.

## Run and review tests

- Quick browser self-check: pnpm qa:browser-check.
- Unit and mobile: pnpm qa:unit.
- API/service tests: pnpm qa:api.
- Security: pnpm qa:security.
- Database isolation: pnpm qa:database.
- Application smoke: pnpm qa:smoke.
- All configured suites: pnpm qa:all.
- Source inventory: pnpm qa:discover.
- All curated module tests: pnpm qa:modules.
- Phase 2 feature/role/navigation report from a saved run: pnpm qa:phase2-report -- --run RUN_ID.
- Latest summary: pnpm qa:report.
- Rebuild a summary from saved runner JSON without rerunning suites: pnpm qa:report:rebuild -- --run RUN_ID.
- Screenshots/traces and HTML: inspect artifacts/qa/runs/RUN_ID/; open HTML with pnpm qa:report:open.

`qa:roles` will identify a source role but currently reports a blocker until isolated accounts and fictional records are provisioned. `qa:module` runs only module-mapped test files and refuses an empty selection. The website-builder mapping was exercised in this workspace (8 tests passed).

## Current computer

Docker is not installed and no `.env.test.local` exists, so database, fixture, role-login, and application smoke commands are blocked here. The standalone browser self-check and source discovery work; the browser self-check does not verify application behavior.
