# Portal testing and verification

Additional employee self-service checks should verify linked identity revocation, cross-branch task rejection, task transition races, audit rows, and employee-only asset assignments. Parent finance UI checks should cover child selection and receipt rendering; the finance service remains the authorization boundary for each ledger or receipt request. These checks do not replace a restricted-role PostgreSQL RLS run.

Run focused packages from the repository root:

```powershell
node_modules/.bin/vitest.CMD run packages/api-client/src/index.test.ts packages/lms/src/assignments/index.test.ts packages/lms/src/submissions/index.test.ts packages/cache/src/index.test.ts
node_modules/.bin/tsc.CMD --noEmit -p packages/api-client/tsconfig.json
node_modules/.bin/tsc.CMD --noEmit -p packages/lms/tsconfig.json
node_modules/.bin/tsc.CMD --noEmit -p packages/attendance/tsconfig.json
node_modules/.bin/tsc.CMD --noEmit -p packages/cache/tsconfig.json
node_modules/.bin/tsc.CMD --noEmit -p apps/web/tsconfig.json
node_modules/.bin/prettier.CMD --check <changed-files>
```

Latest Phase 28 verification: 39 focused tests across eighteen files pass, including parent meeting booking/cancellation, request history/submission, employee self-service, reporting, and dashboards. Prisma schema validation and client generation pass, and targeted Prettier checks pass. Full web typechecking exits 1 with 366 existing repository diagnostics; no diagnostic points to changed Phase 28 or build-fix files. Vitest prints an existing Vite config-loader warning. Targeted ESLint still stops before analysis because the config validator throws while serializing a circular React plugin object. No live migration or RLS integration test ran. `next build --webpack` still fails because Webpack attempts to parse the Windows native Argon2 `.node` binary through the shared auth barrel. Self-service reads and mutations require an authenticated school user plus PostgreSQL. RLS integration tests use the project's tenant test database variable and must run with restricted runtime credentials. No destructive reset is allowed.

Phase 28 still needs API authorization tests for identity-link and guardian revocation, quiz class/section/course scope, attempt-question IDOR rejection, unreleased quiz marks, class/section audience scope, published-only grades, employee self-only salary, and school/branch isolation. UI tests still need mobile navigation and More-menu behavior, keyboard focus, empty/error/network states, light/dark themes, child switching, shared-device logout, and accessibility. No three-school E2E, payment sandbox journey, production load measurement, or live PostgreSQL/RLS result is currently claimed.
