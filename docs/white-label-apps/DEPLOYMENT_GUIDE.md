# Deployment guide

Do not run production deployment until [the readiness gates](FINAL_READINESS_REPORT.md) are satisfied. This change was kept local.

Use the normal development gates from the repository root.

```powershell
pnpm install --frozen-lockfile
pnpm db:validate
pnpm db:generate
pnpm db:migrate:deploy
pnpm lint
pnpm typecheck
pnpm test
pnpm test:database
pnpm test:security
pnpm test:mobile
pnpm build
```

Use development-only `DATABASE_MIGRATION_URL` and separate restricted runtime and authorization resolver URLs. The isolated release test additionally accepts `DISTRIBUTION_TEST_FIXTURE_DATABASE_URL` and `DISTRIBUTION_TEST_RUNTIME_DATABASE_URL` for a loopback database named `arclivo_phase2_*`. The fixture login prepares fictional records and the test queries as the separate restricted login. The root package uses `test:database` for PostgreSQL integration. No standalone root integration, e2e, or tenant script is defined.

```powershell
pnpm exec vitest run --config vitest.database.config.ts packages/database/src/school-app-distribution-rls.test.ts
pnpm exec vitest run apps/web/src/features/mobile-app-management packages/app-generator/src/releases
docker compose -f docker-compose.production.yml config --no-interpolate --no-env-resolution -q
```

The Compose command validates the model with interpolation and service environment file reads disabled. Validate again with the authorized staging environment attached. [Docker Compose config reference](https://docs.docker.com/reference/cli/docker/compose/config/)

On an authorized Linux staging host, use Redis and the restricted runtime role for web and workers. Provision the same persistent `MOBILE_ARTIFACT_ROOT` to both. Mount approved branding under `MOBILE_BRANDING_ROOT/<applicationId>/` with `icon.png`, `adaptive-icon.png`, `splash.png` and `notification-icon.png`. Supply the corresponding keystore at `MOBILE_SIGNING_ROOT/<applicationId>/release.keystore` with protected credentials. Run the Android worker with `MOBILE_RUN_ANDROID_BUILDS=true`, the pinned source commit, the mobile build script, JDK 21, and Android SDK build-tools 36. Validate one concurrent Android builder against storage limits. Keep signing material off the web container. Configure the approved API origin and the optional server-only `MOBILE_APP_USAGE_HMAC_KEY` before enabling authenticated activation reports.

On staging, run `docker compose -f docker-compose.staging.yml config`, `bash infrastructure/scripts/validate-nginx.sh`, and the isolated restore runbook after verified backups. The operator-owned deployment entry point remains `bash infrastructure/scripts/deploy.sh`. Use HTTPS and approved domain mappings. Confirm the school origin, public app routes, withdrawal, and restored artifact checksums before any production launch.
