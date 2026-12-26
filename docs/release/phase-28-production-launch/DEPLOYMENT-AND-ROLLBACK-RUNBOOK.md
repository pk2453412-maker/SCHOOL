# Phase 28 — Deployment, Migration, Backup & Rollback Runbook

---

## 1. Pre-Deployment Verification & Missing Gates (Must Clear Before Launch)

1. **Provision Isolated Databases & Test Stack:**
   - Start PostgreSQL 17 + Redis 7 on staging, initialize non-superuser roles (`infrastructure/database/bootstrap-roles.sql`), and run `pnpm test:database` + `pnpm qa:isolation:verify` + Playwright E2E across `SCHOOL_*`, `STUDENT`, `PARENT`, `SUPER_ADMIN`, and `SALES_EXECUTIVE` accounts.
2. **Complete Linux Web Build & Lint:**
   - On Linux CI / build host (`NODE_OPTIONS="--max-old-space-size=8192"`): run `pnpm lint`, `pnpm typecheck`, `pnpm build` (which compiles `@arclivo/web` `next build --webpack` and `@arclivo/worker`).
3. **Produce & Sign Android Production Build (`.aab` / `.apk`):**
   - For master app (`com.arclivolabs.schoolcloud`, `version 1.0.0`, `versionCode 1`): supply `EXPO_TOKEN` & Play upload keystore via EAS (`.github/workflows/mobile-build.yml` -> `eas build --profile production --platform android` or `preview` internal APK), then install and test on a real Android device via `adb install`.
   - For white-label school APKs: provision Android SDK + `build-tools/36.0.0` + JDK 17 + isolated signing keystores on the Linux APK runner (`infrastructure/mobile-build/scripts/build-apk.sh`), enable `MOBILE_RUN_ANDROID_BUILDS=true` only on that isolated worker, verify `apksigner verify --verbose`, and publish `/.well-known/assetlinks.json`.
4. **Verify PWA Live In-Browser (Chrome Android & iOS Safari):**
   - Confirm `/manifest.webmanifest` (`start_url: "/portal/"`) and `/app/<slug>/manifest.webmanifest` (`scope: "/app/<slug>/"`) install cleanly, `/offline.html` renders offline, `/api/*` & `/portal/*` bypass Cache Storage, and approved updates trigger `ACTIVATE_APPROVED_UPDATE` (`SchoolPwaUpdate`).

---

## 2. Database Migration & Encrypted Backup Strategy

- **Migration Safety Guard (`packages/database/scripts/check-migration-history.mjs`):**
  - Executed automatically before `prisma migrate deploy` inside `pnpm --filter @arclivo/database migrate:deploy`. Verifies every applied row in `_prisma_migrations` matches this checkout's SHA-256 checksum (rejects drift before applying any of the `103` migrations). **Never run `migrate reset` in staging/production.**
- **Encrypted Backup Procedure (`infrastructure/scripts/backup-vps.sh`):**
  1. Export `BACKUP_DATABASE_URL`, `STORAGE_ROOT=/srv/arclivo-school/storage`, `BACKUP_ROOT=/srv/arclivo-school/backups`, and public `BACKUP_AGE_RECIPIENT` (keep private `BACKUP_AGE_IDENTITY` **off** the production VPS).
  2. Run `bash infrastructure/scripts/backup-vps.sh` (creates checksummed `postgres-<ts>.dump.age` + `storage-<ts>.tar.gz.age`, including `public`, `private`, and `app-artifacts` when present, excluding `temp`).
  3. Copy archives & `.sha256` manifests off-server and verify via `BACKUP_AGE_IDENTITY=/path/to/key bash infrastructure/scripts/verify-vps-backup.sh <postgres.dump.age> <storage.tar.gz.age>`.
  4. Practice full isolated recovery onto a disposable Postgres instance (`docker-compose.restore.yml`) using `infrastructure/scripts/restore.sh` (legacy OpenSSL format) or equivalent `age -d | pg_restore` drill before launch.

---

## 3. Staging & Production Deployment Sequence (Docker Compose VPS)

1. **Populate Separate Least-Privilege Env Files on VPS:**
   - `.env.production` (operator-only: `DATABASE_MIGRATION_URL`, `POSTGRES_MIGRATION_PASSWORD`, `REDIS_PASSWORD`, `BACKUP_MAX_AGE_HOURS`).
   - `.env.production.web` (runtime web only, copied from `.env.production.web.example`).
   - `.env.production.worker` (worker only, copied from `.env.production.worker.example`).
2. **Deploy Staging First (`docker-compose.staging.yml`):**
   - Validate Compose, build images, run `migrate:deploy`, confirm `/api/health` and `/api/ready`, and complete QA E2E.
3. **Production Preflight & Deploy (`infrastructure/scripts/deploy.sh`):**
   - For an empty initial bootstrap only, set `ALLOW_BOOTSTRAP_DEPLOY=true`; for all subsequent deploys, `preflight.sh` requires a fresh `< BACKUP_MAX_AGE_HOURS` (`24h`) checksummed backup on `BACKUP_ROOT` and `>= 15 GB` free disk space.
   - Run on VPS:
     ```bash
     bash infrastructure/scripts/deploy.sh .env.production <approved-release-tag>
     ```
   - `deploy.sh` executes: `preflight.sh` -> builds `web`, `worker`, `migrator` -> starts `postgres` & `redis` -> runs `migrator` (`pnpm --filter @arclivo/database migrate:deploy`) -> rolls `web`, `worker`, `nginx` -> runs `health-check.sh` (`/api/health` & `/api/ready`) -> logs `deployment-history.log`.

---

## 4. Rollback & Post-Launch Smoke Checklist

- **Rollback (`infrastructure/scripts/rollback.sh`):**
  ```bash
  bash infrastructure/scripts/rollback.sh <previous-web-image-id-or-tag>
  ```
  - Swaps `web` back to the prior image and verifies `/api/health` & `/api/ready`.
  - **Warning:** Prisma migrations are forward-only; if a release introduced a schema-breaking change, either apply a reviewed forward corrective migration or execute a full database + storage restore to an approved backup snapshot before routing traffic.
- **Post-Launch Smoke Checks:**
  1. `GET https://<PORTAL_DOMAIN>/api/health` -> `200 {"status":"ok"}`.
  2. `GET https://<PORTAL_DOMAIN>/api/ready` -> `200 {"status":"ok","dependencies":{"database":"ok","redis":"ok","storage":"ok"}}`.
  3. Direct unauthenticated hit to `/storage/private/` -> `403` (`private-storage.conf`); HTTP `:80` redirects `301` -> HTTPS `:443` with HSTS header.
  4. Verify Admin login + 2FA at `https://<ADMIN_DOMAIN>/admin-login`, School login at `https://<PORTAL_DOMAIN>/login`, Tenant custom/wildcard site SSR, `/manifest.webmanifest` -> `/portal/`, and `POST /api/v1/mobile/auth/login` rejecting `context !== "school"` (`403`).
  5. Confirm BullMQ `worker` readiness and Redis AOF persistence; confirm first scheduled `arclivo-backup.timer` run completes cleanly.
