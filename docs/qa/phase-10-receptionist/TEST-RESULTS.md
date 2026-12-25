# Test results

Run date: 2026-12-25.

| Command / check | Result | Notes |
|---|---|---|
| `pnpm exec vitest run` | PASS — 140 files, 720 tests; 19 files and 31 tests skipped | Full root unit suite |
| `pnpm --filter @arclivo/mobile test` | PASS — 54 files, 501 tests | Full mobile suite |
| `pnpm exec vitest run packages/operations/tests/operations-core.test.ts` | PASS — 16 tests | Includes school timezone conversion, invalid calendar/DST values, formatting and appointment conflict states |
| `pnpm --filter @arclivo/mobile exec vitest run --config vitest.config.ts tests/phase09-receptionist.test.tsx` | PASS — 9 tests | Includes synthetic school-local appointment create request and existing visitor, enquiry, pickup and lost-found regressions |
| `pnpm --filter @arclivo/mobile typecheck` | PASS | No TypeScript errors |
| Targeted web ESLint on changed Front Office page/component/service | PASS | No diagnostics |
| Targeted mobile ESLint on changed files | PASS with repo config notice | ESLint printed existing `no-html-link-for-pages` path notice; no file diagnostics |
| `pnpm --filter @arclivo/operations exec tsc --noEmit` | PASS | No diagnostics |
| `pnpm --filter @arclivo/mobile exec expo export --platform android --output-dir dist/phase-10-receptionist` | PASS | Android JavaScript bundle exported to the ignored output directory; this is not emulator/runtime verification |
| `pnpm --filter @arclivo/web typecheck` | FAIL (unrelated repository errors) | Diagnostics are in platform support and marketing CRM files; none point to the Phase 10 changed web files |
| Authenticated website/PWA flow | BLOCKED | No authenticated school browser session |
| PostgreSQL/API integration and concurrent booking test | BLOCKED | Docker Desktop Linux engine pipe unavailable in this environment |
| Android runtime/emulator/device | BLOCKED | `adb` is unavailable; JS export is not a runtime test |

No production database, student, visitor or guardian records were changed. No migrations were added.

