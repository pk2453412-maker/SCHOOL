# Local development

## Prerequisites

- Node.js 24 LTS and pnpm 10
- Docker Desktop for the Compose PostgreSQL 17 and Redis 7 services

## Installation

Copy `.env.example` to `.env`, replace placeholder values, then run:

```powershell
pnpm install
pnpm docker:up
pnpm db:generate
pnpm db:migrate
pnpm dev
```

Applications started from the host use `localhost` URLs. A future compose-
containerized application must use `postgres` and `redis` service hostnames.
The development database and Redis ports bind only to 127.0.0.1.

## Database workflow

Bootstrap the migration, app, platform-admin, and backup database roles before
applying the initial migration. Configure distinct runtime,
migration/shadow, and platform-admin connection URLs in `.env`; do not run the
web application using an owner or superuser connection.

```powershell
pnpm db:validate
pnpm db:generate
pnpm db:migrate
pnpm db:status
```

`pnpm db:migrate` is a development-only workflow and requires a disposable
shadow database. Production uses `pnpm db:migrate:deploy`. The fictional
development seed requires both `NODE_ENV=development` and
`ALLOW_DEVELOPMENT_SEED=true`; it requires a platform-admin connection. Never
run the seed against production.

To create a fictional school-owner account for local login testing, seed the
development school fixtures and authorization roles, then generate a fresh
admin password:

```powershell
$env:NODE_ENV = "development"
$env:ALLOW_DEVELOPMENT_SEED = "true"
pnpm db:seed
pnpm --filter @arclivo/permissions seed
pnpm --filter @arclivo/auth demo:school-admin
```

The command prints the generated password once. Use school code
`DEMO-SUNRISE` and the displayed email or username on the school login screen.
Running the command again resets that demo account's password. This command
refuses to run unless development seeding is explicitly enabled.

## Storage

Set `STORAGE_ROOT` to a persistent local absolute directory when possible.
The example relative path is configured for workspace-package working
directories. Keep private files outside any public static root. This phase
provides directory initialization and metadata only; no upload or download API
exists.

See [database migrations](./database-migrations.md),
[database testing](./database-testing.md), and
[backup/recovery](../deployment/backup-recovery.md) before operating a
database-backed environment.
