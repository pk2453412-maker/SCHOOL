# School Admin test results

## Automated checks

| Check | Result | Evidence |
| --- | --- | --- |
| Full repository Vitest suite | Passed | 136 files passed, 19 skipped; 700 tests passed, 31 skipped. This run was before the new manifest regression test was added. |
| Full mobile Vitest suite | Passed | 54 files passed; 494 tests passed. |
| Focused School Admin mobile suites | Passed | 3 files passed; 16 tests passed (Phase 03, Phase 04 and mobile RBAC/navigation). |
| Focused PWA manifest regression | Passed | 1 test passed after the final `/portal/` URL change. |
| Security suite | Passed | 7 files passed; 40 tests passed. |
| Web TypeScript check | Passed | `pnpm --filter @arclivo/web typecheck` completed successfully after the manifest change. |
| Mobile TypeScript check | Passed | `pnpm --filter @arclivo/mobile typecheck` completed successfully. |
| Focused ESLint | Passed with no code warnings | Changed route, test and inventory generator checked. ESLint printed repository-level React-version and pages-directory configuration notices. |
| Android JavaScript bundle export | Passed | Expo bundled 3,732 modules and exported a 9.6 MB Hermes Android bundle into `apps/mobile/dist/phase01-school-admin-check`. Existing `apps/mobile/dist/android` was preserved. |
| Web production build | Blocked by memory | `next build --webpack` exhausted Node heap at the default ~2 GB and again with a 3 GB heap. No source diagnostic was printed before either exit. |

## Runtime and integration checks

| Check | Result | Reason |
| --- | --- | --- |
| Website authenticated CRUD, refresh and relogin persistence | Blocked | Isolated PostgreSQL/Redis QA services were unavailable; Docker Desktop Linux engine could not start/connect. |
| Cross-platform synchronization | Blocked | No isolated backend session was available to create synthetic school records. |
| PWA install, update, offline, reconnect and push | Blocked | No authenticated browser session was available. Manifest contract is unit-tested; install/runtime behavior is not. |
| Android emulator/device workflows | Blocked | `adb` and emulator commands were unavailable, and no device session was connected. Expo export is not runtime proof. |
| Screenshot-based responsive audit | Blocked | No live authenticated portal/browser/device session was available. Screenshot folders are empty. |
| Database migration status | Not verified | No migration was created. Database status and migration application were not checked because the isolated DB service was unavailable. |

## Interpretation

Repository-wide automated test totals cover many packages and roles; they are not a count of School Admin feature workflows. Component and role-contract tests passed, but there is no authenticated end-to-end evidence for all 138 eligible web modules.
