# Phase 14 test results

## Passing runs

| Run                                                                                                                                                      | Result                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `pnpm exec vitest run tests/qa/driver-workflow.service.test.ts tests/qa/phase11-driver-backend.test.ts tests/qa/phase13-transport-dashboard.test.ts`     | 3 files, 27 tests passed |
| `pnpm --filter @arclivo/mobile exec vitest run --config vitest.config.ts tests/phase11-driver-workspace.test.tsx tests/phase14-driver-workflows.test.ts` | 2 files, 15 tests passed |
| `pnpm --filter @arclivo/mobile typecheck`                                                                                                                | Passed                   |
| Prettier on changed implementation/tests                                                                                                                 | Passed                   |

The service suite includes the new delayed-trip GPS, pre-departure delayed GPS rejection, and passenger-stop regressions. The mobile Phase 14 suite covers active delayed status, fresh GPS consent/epoch/expiry, and route/direction/date allocation filtering. The Phase 11 UI suite asserts unchecked items remain pending and trip selection resets inspection state.

## Blocked or failing checks

- `pnpm --filter @arclivo/web typecheck` fails on pre-existing unrelated Support and Marketing/Prisma type mismatches (including support priority/model fields and marketing referral fields). No driver file was listed among the reported errors in the captured run.
- Physical Android checks are blocked because `adb` was unavailable and no device was connected.
- Website/PWA live UI, map-provider, auth, and end-to-end parent/manager synchronization checks were not run because no authenticated synthetic session/runtime was available.
- Battery, data use, location latency, screen-lock survival, and application-restart recovery were not measured.

An initial backend test run exposed a test-fixture gap (missing stop-progress mock), which was corrected. Final targeted runs passed. No real notifications, trips, attendance, or financial entries were generated.
