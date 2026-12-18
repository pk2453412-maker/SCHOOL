# QA worker setup

The worker is a separate Node process and refuses production mode. Install the repository dependencies, provision a dedicated local QA database and Redis logical database, and start a local QA web app bound to loopback. Use a restricted PostgreSQL runtime role that is not a superuser, cannot bypass RLS, and does not inherit privileged roles.

Create `storage/qa` and set these variables only in the dedicated QA web/worker process configuration:

- `ARCLIVO_QA_ENABLED=true`
- `ARCLIVO_QA_WORKER_ENABLED=true` for the worker only
- `ARCLIVO_QA_DATABASE_URL` to the restricted local QA database URL; database name must include `qa` or `test`
- `ARCLIVO_QA_QUEUE_REDIS_URL` to loopback Redis database 1 through 15
- `QA_BASE_URL` to the loopback QA app origin
- `STORAGE_ROOT=storage/qa`
- `DATABASE_MIGRATION_URL` to the isolated QA migration role URL only when deploying the additive QA migration

The app Redis URL must differ from the QA queue Redis location. Do not paste values into reports, prompts, screenshots, or source control. The isolation checker compares actual PostgreSQL role/database identity, Redis logical DB, app origin, and storage real path. Its attestation expires after 10 minutes.

## Commands

```powershell
pnpm qa:isolation:verify
pnpm --filter @arclivo/database migrate:deploy
pnpm qa:worker
pnpm --filter @arclivo/web dev
```

Apply the migration only in the isolated QA database. The dashboard does not migrate or reset databases. The QA worker command expects to run from the repository root; start it from a separate terminal after the isolated app/database are available. The current worker can execute only the registered Vitest profiles.

Useful local source checks that do not start an isolated QA run:

```powershell
pnpm qa:control:test
pnpm --filter @arclivo/database validate
```

Isolation verification and profile execution were not performed in this checkout because the required QA database, Redis, application origin, and fresh attestation are not configured.
