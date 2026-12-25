# Phase 08 — test results

## Passed

| Check | Result |
| --- | --- |
| Full repository unit suite (`pnpm test`, Vitest stage) | 140 files passed, 19 skipped; 718 tests passed, 31 skipped |
| Full Android/mobile suite (`pnpm test:mobile`) | 54 files passed; 500 tests passed |
| HRMS domain tests (`packages/hrms/tests/hrms-core.test.ts`) | 1 file, 9 tests passed; included in full repository suite |
| Payroll domain tests | 1 file, 3 tests passed; included in full repository suite |
| Employee self-service web tests | 2 files, 6 tests passed; included in full repository suite |
| Playwright browser self-check (`pnpm qa:browser-check`) | 1 Chromium in-memory page test passed; no app/database access |
| Android JavaScript bundle export | `expo export --platform android` passed to a new Phase 08 output directory; existing `dist/android` was preserved |
| Mobile TypeScript typecheck | Passed |
| ESLint on changed web attendance files | Passed |
| `git diff --check` | Passed; Git printed only line-ending normalization notices |

## Failed or blocked

- Web TypeScript typecheck exits with errors in unrelated platform support/CRM files (`src/app/(platform)/admin/support/*`, `src/server/platform/*`, `src/server/marketing/sales-crm.service.ts`, and `src/server/support/record-support-ticket.ts`). The output contained no errors in Phase 08 changed HR attendance files.
- `pnpm qa:setup` was attempted. It stopped before connecting to PostgreSQL because Docker Desktop's `dockerDesktopLinuxEngine` named pipe is missing. No database, migration or employee record was touched.
- The blocked QA setup result is recorded in [the QA runner summary](../../../artifacts/qa/runs/qa-20261225065651-cbe78bc9/summary.md).
- Website/PWA authenticated workflows, install/offline/push, Android emulator/device runtime, real artifact download and large performance dataset runs remain unverified. The browser self-check only opened an in-memory Chromium page; the Android export is not native runtime evidence.
- No production build or migration was run. No production data was touched.

## Scope note

Component and domain tests are not counted as live feature workflows. Results above do not establish full HR completion or cross-platform parity.
