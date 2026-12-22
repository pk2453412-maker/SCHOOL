# Phase 4 final verification

> **Current-run update:** The latest source tests passed (49 focused Librarian tests and 98 mobile tests). A fresh QA Compose setup was blocked before migrations or seeds because Docker Desktop Engine was unavailable. See [current-run evidence](CURRENT_RUN_EVIDENCE.md) for up-to-date route, control, build, environment, and release status. Earlier results below remain historical evidence.

**Phase 4 status — PARTIAL**  
**Overall release readiness — NOT READY**

The dedicated Librarian web portal and mobile desk run against the shared ERP (`arclivo_qa`). All connected Library Desk API checkpoints, the full 17-route Playwright sweep at 390 px, independent Code 128 decoding, and live Android emulator installation/execution passed. Remaining release gates are the production web build (host heap ceiling), signed release APK, physical Android/camera and iPhone/Safari testing, concurrent race testing, and posted finance ledger / dedicated digital-resource scope decisions.

| Area | Result and evidence |
|---|---|
| Phases 1, 2 and 3 | Dedicated web shell, library ERP and dedicated 5-tab mobile desk verified live. Unsupported posted finance ledger and dedicated digital-resource repository scope remain documented. |
| Mobile typecheck and tests | PASS — `tsc --noEmit` exit 0; **98 tests across 23 files** passed. |
| Focused web, library, white-label, notification & portal regression | PASS — **61 tests across 10 files** passed (`packages/library`, `packages/app-generator`, `packages/notifications`, `LibrarianPortalV2`, `LibrarianPortalPhase2`, `ParentPortalV2`, `StudentPortalV2`). |
| Connected Library Desk ERP integration | PASS — `api-2026-12-21T06-11-39.286Z.json` passed **every checkpoint** after fixing `LIB-15` (`markLibraryLoanLost` missing `returnedAt` + `status === "RETURNED"` guards on return totals). Covers catalog/ISBN, active+revoked student card, issue/idempotent retry, renewal/stale retry, Student/Parent readback, return, stock preview/reconcile/history, reservation/cancellation (`LIB-14`), loss/damage, acquisition history (`LIB-04`), and report counts + PDF/CSV exports (`LIB-07`). |
| Android JS export, APK & emulator | PASS (emulator) — `app-debug.apk` (`111,798,046` bytes, SHA-256 `C82362A97C795827A4CAC7228AEA57B79B030004C3BD2E3484A9E066FD2BD2ED`, `com.arclivo.school.sunrise.qa`) installed and ran live on `emulator-5554` (Android 17 / API 37) connected to Metro and isolated QA backend. Signed in as fictional Librarian, verified dedicated `Library Desk` Home, `Catalog`, `Scan`, `Loans`, `More` (with `Employee Self-Service`), `Fines and quotes` (`Quotes only`), dark-mode error recovery, and Hindi dark-mode login. Fixed `LIB-16` (`backBehavior="history"`) and balanced Home 2×2 quick actions. Physical Android & camera decoding remain NOT TESTED. |
| Barcode labels | PASS — six Code 128 labels independently decoded (`LIB000001`–`LIB000006`) via `scripts/qa/decode-library-labels.mjs`. Printed labels, physical camera decoding and torch require hardware verification. |
| Student card | PASS — isolated ERP resolved an active fictional card and rejected the revoked card. Physical card camera scan is untested. |
| Website browser sweep (Playwright) | PASS (17/17 routes) — `artifacts/qa/librarian-phase4/browser-observations.json`: all 17 Librarian routes returned HTTP 200 with zero API errors, **`viewportWidth: 390, scrollWidth: 390`** (`LIB-12` fixed), and **0 unnamed controls** across 224 visible controls. `/portal/library/overdue` passed (`LIB-11`). Focused `--catalog-retest` passed keyboard `Enter` navigation to title detail, but hit 1 transient `403` on `/api/v1/school/library/overview` (recorded as FLAKY under heavy dev-server compile contention). Fixed `LIB-17` (`LibraryStockVerificationView.tsx` rack/shelf grid). |
| Production web build & web typecheck | BLOCKED (host RAM) — `scripts/qa/start-web.mjs --build` passed QA DB isolation check, then hit Node's 4 GB heap ceiling (`exit 134`, `3963.6 MB` used; host had `2.7 GB` free of `15.5 GB`). `apps/web tsc --noEmit` hit the same 4 GB ceiling (`exit 134`). ESLint passed (0 errors, 0 warnings) on all 5 modified files. |
| iPhone / PWA | Root `/manifest.webmanifest` returned HTTP 200 (`display: "standalone"`). School-scoped `/app/<slug>/manifest.webmanifest` returned HTTP 404 because no published iPhone PWA release row is seeded in the QA DB. School manifest generator tests passed. Physical Safari/iPhone, camera and push remain BLOCKED by device availability. |
| Database | Additive library history migration applied and verified live in `arclivo_qa`. Restricted actor/table grants preserved. |
| Finance & digital resources | Quote-only estimates and recorded return quotes verified (`USD 0.00` canonical school currency). No posted library ledger, Accountant settlement or dedicated library digital repository exists in current ERP scope. |

## Local demonstration

1. Ensure Docker Desktop is running, start `arclivo-qa-qa-postgres-1` and `arclivo-qa-qa-redis-1`, and run `pnpm qa:setup` if initializing a fresh QA DB. Provision fictional accounts with `pnpm qa:mobile:seed`.
2. Set `NEXT_DIST_DIR=.next-qa-library` and run `pnpm qa:mobile:web`. Open `http://127.0.0.1:3001/login?schoolCode=SPS-DEMO-001` and sign in as the fictional Librarian (`librarian@sunrise-demo.local`; credentials remain in the ignored `.env.test.mobile-accounts`).
3. Open `/portal/library` to exercise catalog, book details, issue/return/renewal, overdue, reservations, fines (quote-only), acquisition, stock verification, lost/damaged, barcodes, and reports.
4. Rerun connected ERP verification: `pnpm qa:mobile:integration --library-desk-only`.
5. Rerun Playwright sweep: `node scripts/qa/librarian-mobile-web.mjs` (or `--catalog-retest`).
6. On Android emulator (`emulator-5554`), forward ports (`adb reverse tcp:3001 tcp:3001; adb reverse tcp:8081 tcp:8081`), start Metro (`npx expo start --dev-client --port 8081`), and launch `com.arclivo.school.sunrise.qa`.

## Evidence index

- [Feature inventory](02_COMPLETE_FEATURE_INVENTORY.csv), [web route and control matrix](03_WEBSITE_ROUTE_AND_CONTROL_MATRIX.csv), [mobile route and control matrix](04_MOBILE_ROUTE_AND_CONTROL_MATRIX.csv).
- [Defect register](20_DEFECT_REGISTER.csv), [bug fix and retest report](21_BUG_FIX_AND_RETEST_REPORT.md), [database readiness](22_DATABASE_AND_CONFIGURATION_READINESS.md), [release gates](23_PRODUCTION_RELEASE_GATE_REPORT.md).
- Connected API report: `artifacts/qa/mobile-v2-phase5-6/api-2026-12-21T06-11-39.286Z.json`.
- Playwright observations & screenshots: `artifacts/qa/librarian-phase4/browser-observations.json`, `browser-catalog-retest.json`, `mobile-web-*.png`.
- Live Android emulator screenshots: `artifacts/qa/librarian-phase4/android/01-launch.png` through `20-camera-permission.png`.

## Remaining release requirements

Run the production Next.js build and `apps/web tsc --noEmit` on a higher-memory host/CI runner; investigate the transient `403` on `/api/v1/school/library/overview` under concurrent dev load; fix `LIB-18` (Hindi session-expired banner) and verify `LIB-16` / `LIB-17` visually after reload; investigate non-library `POST /api/v1/mobile/devices/register 500` when push provider is unconfigured; build and sign a release school APK (omitting `expo-dev-client` / `ACCESS_LOCAL_NETWORK`); verify physical Android camera decoding, torch, printed labels, physical iPhone Safari/PWA and push; run concurrency race stress tests; and finalize product scope for posted library fines/Accountant settlement and dedicated digital resources. No deployment or store publication was authorized or performed.
