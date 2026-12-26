# Phase 28 — Production Launch Readiness Report

**Project:** Arclivo School Cloud ERP (`c:\Users\pk245\OneDrive\Desktop\f-school\SCHOOL`, base commit `72b0671` + Phase 26–28 verified fixes)  
**Target Hosting Setup Detected:** Hardened Ubuntu 24.04 LTS Linux VPS orchestrating Docker Compose (`docker-compose.production.yml` / `docker-compose.staging.yml`) with PostgreSQL 17, Redis 7 (AOF), `web` (Next.js 16 standalone UID `1001`), `worker` (`@arclivo/worker`), one-shot `migrator`, Nginx `1.27` reverse proxy (TLS 1.2/1.3, ACME, HSTS, internal `X-Accel-Redirect`), plus Expo EAS / isolated Linux Android APK build runner (`.github/workflows/mobile-build.yml`, `infrastructure/mobile-build/scripts/build-apk.sh`).  
**Release Status:** **`NOT READY`**

---

## 1. Executive Release Verdict

Arclivo School Cloud is **NOT READY** for a live production launch yet. Every source-level unit test, security gate, TypeScript check (`27/27` Turbo packages with `8GB` heap), API contract test, PWA manifest/service-worker check, and Android Hermes JS bundle export (`9.7 MB`) passes in this repository after Phase 27 & Phase 28 repairs, **however**, the following mandatory production launch gates could not execute on this Windows workspace and remain **BLOCKED / UNVERIFIED**:
1. **No Production Next.js `.next` Web Bundle Built on This Host:** `pnpm --filter @arclivo/web build` (`next build --webpack`) stalled >24 min at `Creating an optimized production build ...` on Windows/OneDrive without emitting `.next` (Docker multi-stage Linux build `infrastructure/docker/web.Dockerfile` has not been run yet).
2. **No Signed Android Release APK/AAB Produced or Device-Tested:** `0` `.apk`/`.aab` files exist (`apps/mobile/android/app/build`); `ANDROID_HOME`, `ANDROID_SDK_ROOT`, `adb`, `local.properties`, and release/Play Store keystores are absent. Only the JavaScript/Hermes bundle (`dist/android`) was exported.
3. **No Live PostgreSQL / Redis Runtime or E2E Verification:** Local PostgreSQL (`127.0.0.1:55432` & `5432`) is offline (`TcpTestSucceeded=False`); all `103` Prisma migrations, runtime RLS non-superuser isolation, `backup-vps.sh` / `restore.sh`, and authenticated browser/iOS Safari PWA sessions remain unverified against live services.

---

## 2. Phase 27 Findings Reviewed & Repository Fixes Completed (Phase 27 + Phase 28)

| Issue ID | Source / Finding | Status | Action Taken & Evidence |
| :--- | :--- | :--- | :--- |
| **`P27-BUG-01`** | `MOBILE_ENDPOINTS.parentFeeLedger` omitted `/ledger` (404 on Mobile Parent Fees) | **FIXED & VERIFIED** | Fixed URL in `packages/api-client/src/index.ts` and stub in `apps/mobile/tests/mobile-parent-workflows.test.tsx`; `mobile-parent-workflows.test.tsx` (`8/8`), `@arclivo/api-client test` (`5/5`), and `phase27-system-integration.test.ts` (`4/4`) all **PASS**. |
| **`P27-BUG-02`** | Dead `transportStopById` / `transportRouteById` keys in `MOBILE_ENDPOINTS` | **FIXED & VERIFIED** | Removed unbacked keys from `packages/api-client/src/index.ts`; `phase27-system-integration.test.ts` verifies 100% `MOBILE_ENDPOINTS` <-> Next.js `route.ts` resolution. |
| **`P28-FIX-01`** | `@arclivo/database typecheck` OOM crash (`Exit 134` at 2 GB heap) | **FIXED & VERIFIED** | Updated `packages/database/package.json` `"typecheck"` to `node --max-old-space-size=8192 ../../node_modules/typescript/bin/tsc --noEmit` (Exit `0`). |
| **`P28-FIX-02`** | `@arclivo/worker build` lacked 8 GB Node heap limit | **FIXED & VERIFIED** | Updated `apps/worker/package.json` `"build"` to `node --max-old-space-size=8192 ../../node_modules/typescript/bin/tsc --noEmit` (Exit `0`). |
| **`P28-FIX-03`** | `vitest.phase22.config.ts` failed `results-reportcards-security-ui.test.tsx` (`Cannot find package 'react'`) | **FIXED & VERIFIED** | Added `react` & `react-dom` workspace resolution aliases in `vitest.phase22.config.ts`; `pnpm vitest run --config vitest.phase22.config.ts` now passes **`3/3` files, `5/5` tests** (Exit `0`). |
| **`P28-FIX-04`** | `packages/website-builder/tests/editor-drag-drop-and-limits.test.tsx:74` timed out at `5000ms` during batch runs | **FIXED & VERIFIED** | Added explicit `15_000` timeout on the dual-school builder integration case without weakening assertions; `pnpm --filter @arclivo/website-builder test` now passes **`13/13` files, `64/64` tests** (Exit `0`). |
| **`P28-BLK-01`** | `@arclivo/permissions` & `@arclivo/auth` hit 2 GB heap during `pnpm typecheck` unless `NODE_OPTIONS=--max-old-space-size=8192` is set | **VERIFIED WITH ENV FLAG** | With `$env:NODE_OPTIONS='--max-old-space-size=8192'`, full `pnpm typecheck` (`db:generate && turbo typecheck`) completed **`27/27` package tasks** with Exit `0` (matches `.github/workflows/ci.yml`). |
| **`P28-BLK-02`** | Full `@arclivo/web lint` (`eslint .`) & Windows `next build --webpack` stalled under Windows/OneDrive | **BLOCKED (Host)** | Typecheck across `@arclivo/web` passed (`0` errors, 2 runs); full ESLint & Next.js `.next` production bundle must execute on Linux CI / Docker `web.Dockerfile`. |

---

## 3. Build, Verification & Release Artifact Status by Platform

| Platform / Target | Artifact / Version | Verification Commands Run After Final Fixes | Observed Result | Launch Readiness Status |
| :--- | :--- | :--- | :--- | :--- |
| **Monorepo TypeScript & Prisma Schema** | Prisma `7.10.1` client + `103` migrations (`migration.sql` present on all `103`) | `pnpm db:validate`; `$env:NODE_OPTIONS='--max-old-space-size=8192'; pnpm typecheck` | `prisma validate` passed; `27/27` Turbo package `typecheck` tasks exited `0` (includes `@arclivo/web`, `@arclivo/worker`, `@arclivo/mobile`, `@arclivo/database`, `@arclivo/auth`, `@arclivo/permissions`) | **PASS (Source/Types)** |
| **Worker (`@arclivo/worker`)** | `apps/worker` (`tsc --noEmit` build) | `pnpm --filter @arclivo/worker build` | Exit `0`; Dockerfile `worker.Dockerfile` defined (`non-root` UID `1001`) | **PASS (Type Build)** / Docker build **BLOCKED** |
| **Website (`apps/web`)** | `@arclivo/web@0.1.0` (`output: "standalone"` in `next.config.ts`) | `pnpm --filter @arclivo/web typecheck` (`0` errors); `test:security` (`7/7`, `40/40`); `qa:responsive:check` (`1/1`, `10/10`); `vitest.phase22` (`3/3`, `5/5`); `vitest.documents` (`1/1`, `1/1`); `vitest.librarian` (`8/8`, `49/49`); `vitest.qa-control` (`8/8`, `25/25`); `@arclivo/website-builder test` (`13/13`, `64/64`); `qa:accessibility:source` (`1/1`, `8/8`); `phase27-system-integration.test.ts` (`1/1`, `4/4`) | All unit, contract, security & UI suites **PASS**; `pnpm --filter @arclivo/web build` stalled >24m on Windows (`0` `.next` production bundle on host); `eslint .` cancelled after >10m | **NOT READY** (Needs Linux CI / Docker `web.Dockerfile` `.next` build & staging E2E) |
| **PWA (`/portal/` & `/app/[schoolSlug]/`)** | Global manifest (`/manifest.webmanifest` -> `start_url: "/portal/"`) + `public/sw.js` (`arclivo-static-v29`) + School PWA generator (`arclivo-pwa-<slug>-vN`, `ACTIVATE_APPROVED_UPDATE`) | `tests/qa/phase27-system-integration.test.ts` (`4/4`); `packages/app-generator` & `white-label` unit tests (`23/23` files, `124/124` tests in Phase 26) | Manifests, HTTPS headers, cache exclusions (`/api/`, `/portal/`, `/admin/`), and update handoff verified in code & tests; live browser / iPhone Safari install & push tests **BLOCKED** | **BLOCKED (Browser/Device Runtime)** (Note: Platform Admin PWA is `NOT APPLICABLE`) |
| **Android (`@arclivo/mobile`)** | Master app `com.arclivo.schoolcloud` / `com.arclivolabs.schoolcloud` (`version: 1.0.0`, `versionCode: 1`); exported JS bundle: `apps/mobile/dist/android/_expo/static/js/android/entry-411d31378fbfad4d96ead82e6267ddac.hbc` (**`9,670,275` bytes / `9.7 MB`**, `3,734` modules) + `metadata.json` (`1.9 KB`) + `28` assets | `pnpm --filter @arclivo/mobile lint` (`0` errors); `pnpm --filter @arclivo/mobile test` (**`64/64` files, `529/529` tests**); `pnpm --filter @arclivo/mobile export:android` (`EXP=0`) | JS bundle exported & unit/UI tests **PASS**. **Native APK/AAB:** **`0` files built, UNSIGNED, NOT installed or tested on device/emulator** (`ANDROID_HOME` & `adb` & keystore absent) | **NOT READY** (Needs EAS `production` AAB / isolated Linux SDK APK build + signing + device verification) |

---

## 4. Production Configuration & Security Verification Summary

1. **Secrets Hygiene:** Verified `git ls-files ".env*" "*keystore*" "*.jks" "*.pem" "*.key"` returned **only** `.env*.example` templates, `infrastructure/mobile-build/android/keystore-gen.sh`, and `packages/app-generator/src/signing/keystore.ts`. Automated placeholder validation against all `7` committed `.example` files returned `SECRET_HITS=[]` (zero live passwords or secrets in source templates). Real `.env*` files are excluded in `.gitignore`.
2. **API Origins, HTTPS & CORS:**
   - Web & API endpoints share the Nginx `1.27` HTTPS reverse proxy (`infrastructure/nginx/platform.conf`, `tenant-sites.conf`), redirecting port `80` -> `443`, enforcing TLS 1.2/1.3, HSTS (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, rate limiting (`5r/m` on `/api/auth/` & `/api/v1/mobile/auth/`, `20r/s` on `/api/`), and `Cache-Control: private, no-store` on `/api/*`.
   - `apps/web/src/proxy.ts` classifies `PLATFORM_MARKETING_DOMAIN`, `PLATFORM_ADMIN_DOMAIN`, `PORTAL_DOMAIN`, `API_DOMAIN`, and verified custom school domains, stripping untrusted forwarded host headers and rejecting malformed hosts (`400`).
   - Mobile `apps/mobile/src/config/environment.ts` rejects HTTP (outside `development`/`test`), loopback, private IPv4 ranges (`10.*`, `172.16-31.*`, `192.168.*`), embedded URL credentials, or query/fragment tokens in `production`/`staging`/`preview`.
   - No wildcard browser `Access-Control-Allow-Origin: *` header exists; web operates same-origin per host mapping and native mobile uses bearer token API clients (`packages/api-client`).
3. **Authentication & Cookies (`packages/auth/src/security/cookie.ts`):**
   - Web session/refresh cookies (`arclivo_session`, `arclivo_refresh`) enforce `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, and `secure: true` whenever `NODE_ENV === "production"`. Mobile uses separate bearer access + rotated refresh tokens with `MOBILE_MASTER_DEVICE_BLOCKED` on `deviceType === "WEB"` and Platform Admin (`context !== "school"`) blocked from `/api/v1/mobile/auth/login`.
4. **File Storage & Internal Delivery (`packages/storage`, `private-storage.conf`):**
   - Production Compose binds persistent host storage to `/srv/arclivo-school/storage` (`STORAGE_ROOT`) and APK artifacts to `/srv/arclivo-school/storage/app-artifacts` (`MOBILE_ARTIFACT_ROOT`). Nginx blocks direct access to `/(storage/)?(private|backups|quarantine|temp)` (`403`) and `/(storage/)?(app-artifacts|signing-keys)` (`404`), serving private files strictly through internal `X-Accel-Redirect` (`/_internal/storage/private/`).
5. **Email, Push, Gateways & Logging:**
   - Optional live external adapters (`BILLING_GATEWAY_ENABLED`, `FINANCE_GATEWAY_ENABLED`, `COMMUNICATION_LIVE_DELIVERY_ENABLED`, `DOMAIN_PROVISIONING_ENABLED`, `MOBILE_RUN_ANDROID_BUILDS`) default safely to `false`.
   - Web/API health endpoints exist at `/api/health` (liveness) and `/api/ready` (verifies PostgreSQL `checkDatabaseHealth`, Redis `PING`, and `STORAGE_ROOT` R/W access, returning `503` without stack/secret leakage). Nginx emits JSON structured logs (`/var/log/nginx/access.log`).

---

## 5. Supporting Phase 28 Release Documents (`docs/release/phase-28-production-launch/`)

- [ENVIRONMENT-VARIABLES-CHECKLIST.md](./ENVIRONMENT-VARIABLES-CHECKLIST.md) — Required environment variables grouped by service (`postgres`, `migrator`, `web`, `worker`, `backup`, `mobile`), defaults, and usage locations (no secret values).
- [DEPLOYMENT-AND-ROLLBACK-RUNBOOK.md](./DEPLOYMENT-AND-ROLLBACK-RUNBOOK.md) — Step-by-step staging & production deployment procedure, encrypted backup/restore drill, Android/PWA release steps, rollback procedure, post-launch smoke checks, and remaining owner blockers.
