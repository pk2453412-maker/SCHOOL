# CI integration guide

## Current workflow

`.github/workflows/ci.yml` runs on pull requests, pushes to `main`, a daily UTC schedule, and manual dispatch. It uses read-only `contents: read`, Node 24, pnpm 10.28, a 30-minute job timeout, and checkout/install from the lockfile. The workflow validates/generates Prisma, inspects changed-module selection for PR/push, runs focused QA source checks, then runs workspace lint, typecheck, unit/security tests, production web build, and Android JS export.

The `workflow_dispatch` choice is `focused-qa` or `full-source`. Focused source checks run first in either mode. Lint, typecheck, workspace tests, build and Android JS export run only for `full-source`; a focused run is not a release verification. The workflow does not deploy production.

## What CI does not establish

- The workflow does not start a disposable PostgreSQL service, apply the complete migration chain, create fictional tenant fixtures, or run database integration tests.
- It does not start isolated Redis, the QA app, or the QA worker. It cannot execute a Control Center run.
- The change planner reports a plan; CI does not queue the plan into an isolated environment.
- No Playwright browser dependencies, screenshots, route acceptance, physical devices, or page-level accessibility scans are configured.
- CI build/typecheck/lint statuses are not ingested into the QA release report. Until integration exists, these release gates remain unverified in the Control Center.
- GitHub branch protection and required status checks are repository settings and have not been inspected or enabled here.

## Owner actions

1. In repository settings, configure the required status check for `CI Verification / verify` and require pull requests before merging to protected branches.
2. Keep CI secrets free of production credentials. If future isolated integration jobs are added, provision disposable QA-only database/Redis credentials at job scope and redact all output.
3. Add disposable service containers and migration/fixture acceptance as a separate reviewed change. Do not reuse production or shared staging databases.
4. Add browser installation and approved route suites only after the isolation and browser runner have a maintained setup.
5. Confirm workflow schedule and branch settings in GitHub itself; a YAML trigger is not evidence that a workflow has run successfully.

## Commands used by CI

`pnpm db:validate`, `pnpm db:generate`, `pnpm qa:changed`, `pnpm qa:control:test`, `pnpm qa:visual:check`, `pnpm qa:documents`, `pnpm qa:templates`, `pnpm qa:accessibility:source`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:mobile`, `pnpm test:security`, `pnpm build`, and `pnpm --filter @arclivo/mobile export:android`.

The full workflow was not dispatched as part of this phase, so no GitHub result is claimed.
