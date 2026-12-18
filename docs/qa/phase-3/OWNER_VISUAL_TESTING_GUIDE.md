# Owner visual testing guide

1. Configure a dedicated local QA database with a restricted runtime account, an isolated Redis logical database (1–15), and the repository's `storage/qa` directory. Set `ARCLIVO_QA_ENABLED=true`, `ARCLIVO_QA_DATABASE_URL`, `DATABASE_URL` to the same QA URL, `QA_BASE_URL` to the local QA app, `STORAGE_ROOT` to `storage/qa`, and `REDIS_URL` to the isolated Redis database. Do not load production environment values.
2. Run `pnpm qa:isolation:verify`. It performs read-only PostgreSQL identity/RLS-role checks and writes a ten-minute isolation attestation only when every check passes.
3. Run `pnpm qa:visual:registry` to regenerate route and scenario statuses. Use the browser adapter only with that fresh attestation, a QA browser context, and fictional role fixtures.
4. Run `pnpm qa:visual:check` and `pnpm qa:responsive:check` for the visual utility/matrix checks. These do not replace application screenshots.
5. Run `pnpm qa:documents` for actual fictional student document output. Outputs go under ignored `artifacts/qa/runs/<run-id>/documents/` and do not contact a database.
6. Review screenshot candidates explicitly using the baseline commands in [SCREENSHOT_BASELINE_POLICY.md](SCREENSHOT_BASELINE_POLICY.md).

The application browser run itself is not yet exposed as a root command; it still needs a test adapter, safe fixtures, and release-gate integration.
