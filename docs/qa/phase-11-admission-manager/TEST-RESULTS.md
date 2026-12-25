# Phase 11 test results

## Completed

| Check | Result |
|---|---|
| CMS + website-builder targeted Vitest suites | PASS — 15 tests across 2 files |
| Full root Vitest suite | PASS — 140 files passed, 19 skipped; 721 passed, 31 skipped |
| Full mobile Vitest suite | PASS — 54 files passed; 501 passed |
| CMS package TypeScript check | PASS |
| Website-builder TypeScript check | PASS |
| Mobile TypeScript check | PASS |
| Prisma schema validation | PASS; Prisma reported existing referential-action warnings |
| Changed-file ESLint | PASS — 0 errors; 2 existing `<img>` warnings in `PublicCmsDynamicPageView.tsx`; root lint also printed the repository’s pages-directory notice |
| `git diff --check` | PASS |
| Android native debug build (`gradlew assembleDebug`) | PASS — APK created at `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (305,992,459 bytes) |

## Blocked / failed

| Check | Result |
|---|---|
| Web app typecheck | FAIL — existing errors in platform support and marketing/CRM files (support priority/types/relations and sales CRM inputs). No admission-phase file appeared in the reported diagnostics. |
| Web/PWA production build | FAIL — Next webpack compilation completed, then the TypeScript worker hit Node heap out-of-memory. The separate web typecheck reports 34 unrelated support/marketing diagnostics and zero admission-file diagnostics. |
| Isolated PostgreSQL admission integration | BLOCKED — `.env.test.local` exists, but Docker Desktop's Linux engine pipe is unavailable; the migration has not been applied. |
| Authenticated browser/PWA workflow | BLOCKED — no synthetic school login/session available. |
| Android runtime/emulator | BLOCKED — no runtime session; the debug APK build is not runtime proof. |
| Applicant/payment/notification evidence | NOT RUN — no applicant data, payment gateway or real message used. |

Web/PWA production build and Android bundle/native build are recorded in the final report after execution. Do not interpret source checks as database or runtime verification.
