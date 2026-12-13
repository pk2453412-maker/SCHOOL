# Arclivo School Cloud

Arclivo School Cloud is a single-codebase, multi-tenant school SaaS monorepo
built around Next.js, React, TypeScript, PostgreSQL/Prisma, Redis/BullMQ, and
Expo/React Native. Phase work has added substantial school, website, finance,
communication, automation, portal, and mobile source, but several modules and
production controls remain incomplete or unverified. See
[`docs/DEVELOPMENT_PROGRESS.md`](docs/DEVELOPMENT_PROGRESS.md) and
[`docs/RELEASE_READINESS.md`](docs/RELEASE_READINESS.md) for evidence and
release blockers.

## Requirements

- Node.js 24 LTS (or another version satisfying the package engine ranges)
- pnpm 10
- Docker Desktop for the local PostgreSQL and Redis services (optional)

The package registry metadata was checked during setup: Next.js 16.5.0 requires
Node.js >=20.9.0, and Prisma 7.10.1 and Expo 58.1.1 support Node.js 26. The
repository pins pnpm 10.28.0 as its package manager.

## Start locally

1. Copy `.env.example` to `.env` and replace the local database passwords,
   `AUTH_SECRET`, and signing/encryption placeholders with generated values.
2. Install pnpm if it is not available: `npm install --global pnpm@10.28.0`.
3. Install packages: `pnpm install`.
4. Start dependencies: `pnpm docker:up`.
5. Generate Prisma Client and apply local migrations:
   `pnpm db:generate`, then `pnpm db:migrate`.
6. Start the configured apps: `pnpm dev`.

The local PostgreSQL initialization scripts create non-superuser runtime,
migration, platform-admin, and authentication logins plus the disposable
Prisma shadow database. These scripts run only when PostgreSQL initializes a
new data volume; they do not retrofit an existing volume.

The Docker Compose ports bind only to localhost. Applications running directly
on the host use `localhost` in connection URLs; containers must use service
names such as `postgres` and `redis`.

## Workspace map

- `apps/web`: Next.js App Router, API routes, school/platform portals and public
  website features.
- `apps/worker`: BullMQ workers for the implemented asynchronous modules.
- `apps/mobile`: Expo Router student, parent, teacher, employee, admin and
  campus-operation screens; native Android/iOS builds still need toolchains.
- `packages/*`: shared database, auth, permissions, school domains, ERP,
  finance, reporting, automation, website, UI, and other domain packages.
- `infrastructure/`: Docker, Nginx, database role bootstrap, and VPS scripts.
- `docs/`: phase evidence, architecture, security, deployment, testing, and
  current release-readiness limitations.

## Useful commands

Run `pnpm` scripts from the repository root:

| Command                                      | Purpose                                                  |
| -------------------------------------------- | -------------------------------------------------------- |
| `pnpm dev`                                   | Start configured development apps                        |
| `pnpm build`                                 | Generate Prisma Client and build applications            |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Quality checks                                           |
| `pnpm format`                                | Format tracked source files                              |
| `pnpm db:generate`                           | Generate Prisma Client                                   |
| `pnpm db:migrate`                            | Apply development migrations                             |
| `pnpm db:studio`                             | Open Prisma Studio                                       |
| `pnpm db:seed`                               | Run the seed foundation (no sample tenants are inserted) |
| `pnpm docker:up` / `pnpm docker:down`        | Start/stop PostgreSQL and Redis                          |

`pnpm docker:down` preserves named volumes. Do not remove volumes unless you
intend to destroy local database and Redis data.

## Current scope

The repository is **not production-ready**: actual restricted-role PostgreSQL
RLS/tenant-isolation tests, complete finance reconciliation, full web build and
browser journeys, staging deployment, private-file runtime checks, backup
restore, measured load tests, and native mobile builds have not all passed.
External provider credentials, domains, certificates, and VPS access are not
configured. Do not treat source presence or mocked tests as release approval.
