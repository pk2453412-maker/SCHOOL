# Defects and retest

All confirmed in-scope defects and retest outcomes are tracked in [20_DEFECT_REGISTER.csv](20_DEFECT_REGISTER.csv).

## Newly discovered and fixed in this verification run

- **LIB-15 (P1 — Fixed & retested PASS):** `markLibraryLoanLost` in `apps/web/src/server/library/library-phase2.service.ts` updated `status: "LOST"` without setting `returnedAt`, violating PostgreSQL CHECK constraint `library_loans_return_state_check` and returning **HTTP 500**. Also added `status: "RETURNED"` filters to `returnedToday` (`apps/web/src/server/library/library.service.ts`) and `returnedInRange` (`library-phase2.service.ts`) so closed lost loans are never counted as returns. Verified live by `pnpm qa:mobile:integration --library-desk-only` (`api-2026-12-21T06-11-39.286Z.json`, 100% PASS) and ESLint clean.
- **LIB-16 (P2 — Fixed in source):** Hidden Librarian sub-screens inside `<Tabs>` (`apps/mobile/app/(librarian)/_layout.tsx`) jumped to `Home` on Android Back instead of returning to `More`/`Catalog`. Added `backBehavior="history"` on `<Tabs>` and balanced the Home quick-action buttons into a 2×2 layout (`apps/mobile/app/(librarian)/index.tsx`). Verified via mobile `tsc --noEmit`, ESLint clean, and 98/98 mobile tests. Visual reload retest pending.
- **LIB-17 (P3 — Fixed in source):** On `/portal/library/stock-verification` at 390 px, `Rack scope` and `Shelf scope` inputs inside `grid-cols-2` lacked `min-w-0 w-full` and touched edge-to-edge. Changed to `grid-cols-1 gap-3 sm:grid-cols-2` with `min-w-0 w-full`. ESLint clean. Visual retest pending.

## Previously fixed items retested PASS live in this run

- **LIB-04** (restricted stock verification and acquisition history): PASS (`api-2026-12-21T06-11-39.286Z.json`).
- **LIB-06** (Student/Parent multi-membership loan readback): PASS (`api-2026-12-21T06-11-39.286Z.json`).
- **LIB-07** (Report return counts and live PDF/CSV exports): PASS (`api-2026-12-21T06-11-39.286Z.json`).
- **LIB-08** (Android debug APK install & live emulator launch): PASS on `emulator-5554` (physical Android NOT TESTED).
- **LIB-11** (`/portal/library/overdue` canonical School currency): PASS in Playwright (`390/390 px`, HTTP 200) and fines endpoint HTTP 200.
- **LIB-12** (`/portal/library/catalog` and `/portal/library/issue` 390 px layout): PASS (`viewportWidth: 390, scrollWidth: 390` across all 17 routes; keyboard `Enter` from catalog to title detail passed).
- **LIB-14** (Reservation cancellation with omitted optional reason): PASS (`api-2026-12-21T06-11-39.286Z.json`).

## Open observations & remaining items

- **LIB-18 (P3 — Open):** Session-expired banner message displayed in English on the Hindi dark-mode login screen (`artifacts/qa/librarian-phase4/android/20-camera-permission.png`).
- **LIB-19 (P3 — Documented):** `expo-dev-client` debug build requests `android.permission.ACCESS_LOCAL_NETWORK` on Android 17 (API 37) and opens `DevLauncherActivity` unless connected to Metro; verify against a signed release APK.
- **Flaky observation:** One request to `GET /api/v1/school/library/overview` during the second Playwright `--catalog-retest` load of `/portal/library/issue` returned HTTP `403` while sibling requests on the same load returned HTTP `200` (all 17 routes returned `200` in the full sweep).
- **Non-library observation:** `POST /api/v1/mobile/devices/register` returned HTTP `500` on Android login (push registration without configured FCM provider).
- **Still pending / not tested:** `LIB-05` concurrency race stress test, `LIB-13` cross-library accession collision test, physical Android camera/torch/printed labels, physical iPhone Safari/PWA.
