# Production release gates

**NOT READY.**

Passed in this verification run:
- Mobile TypeScript (`tsc --noEmit`) and **98 mobile tests across 23 files**.
- Focused web/library/white-label/notification/student/parent suites: **61 tests across 10 files**.
- ESLint on all 5 modified files (0 errors, 0 warnings).
- Full connected Library Desk ERP integration (`pnpm qa:mobile:integration --library-desk-only`, `api-2026-12-21T06-11-39.286Z.json`) after fixing `LIB-15`.
- Independent ZXing decoding of 6/6 Code 128 symbols (`LIB000001`–`LIB000006`).
- Full 17-route Playwright sweep at 390 px (zero overflow, zero unnamed controls; 1 transient `403` on overview in focused retest logged as FLAKY).
- Android QA debug APK installed and executed live on `emulator-5554` (Android 17 / API 37).

Still **BLOCKED / NOT TESTED**:
- Production web build (`scripts/qa/start-web.mjs --build`) and `apps/web tsc --noEmit` — **BLOCKED** by host memory (Node hit 4 GB heap ceiling `exit 134` with 2.7 GB free RAM on 15.5 GB host).
- Signed release school APK (omitting `expo-dev-client`), physical Android device, physical camera/torch decoding, printed labels.
- School-scoped PWA manifest release row in QA DB (returned HTTP 404; root `/manifest.webmanifest` returned HTTP 200), physical iPhone Safari/PWA, push delivery.
- Posted library finance ledger / Accountant settlement and dedicated library digital-resource repository (not in current ERP scope).
- Multi-branch concurrency race stress tests, cross-library accession collision test, production-scale accessibility/performance, and staged recovery/canary verification.
- Visual retest after `LIB-16` / `LIB-17` edits and fix for `LIB-18` (Hindi session-expired banner).

No deployment, release approval, or store publication was authorized or performed.
