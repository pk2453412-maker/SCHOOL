# Phase 12 — Test results

## Passed

| Check | Result |
| --- | --- |
| Root Vitest suite | 141 files passed, 19 skipped; 729 tests passed, 31 skipped |
| Phase 22 isolated synthetic service suite (`pnpm test:phase22`) | 3 files, 5 tests passed |
| Shared `@arclivo/examinations` package | 5 files, 30 tests passed |
| Examination package TypeScript check and lint | Passed; lint printed the existing “Pages directory cannot be found” notice |
| Targeted ESLint on changed Phase 12 source and test files | Passed; same root Pages-directory notice |
| Mobile test suite | 54 files, 501 tests passed |
| Mobile TypeScript check | Passed |
| Prisma schema validation (`pnpm db:validate`) | Passed with existing referential-action warnings; no schema changes made |
| Android debug build (`assembleDebug`) | Passed; APK: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (305,992,459 bytes) |
| `git diff --check` | Passed; Git printed line-ending conversion notices for existing working-tree files |

## Web checks with limits

- Web TypeScript check did not pass: 34 diagnostics are in existing Support, Marketing and CRM areas, not in the Examination Manager schedule service or Phase 12 shared files.
- Next production build completed webpack compilation, then its TypeScript worker exhausted its 4 GB heap. The production build is incomplete; it is not recorded as a pass.

## Not run or blocked

- No isolated PostgreSQL-backed application workflow or authenticated examination records were available.
- No authenticated website/PWA browser, Android emulator or physical device workflow was run.
- PDF preview, download, print, QR scan, offline/resume, screenshot evidence and cross-portal synchronization were not exercised.
- The Android artifact was built but not installed or launched on a device.

Passing automated suites and builds verify only their covered source contracts. They do not prove every listed portal workflow. See [FINAL-REPORT.md](./FINAL-REPORT.md) and [MISSING-FEATURES.md](./MISSING-FEATURES.md) for scope and blockers.
