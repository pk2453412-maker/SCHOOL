# Arclivo School Cloud

Phase 1 foundation for a multi-tenant school management SaaS, shared ERP, and
configuration-driven school website platform. This repository is one reusable
codebase; individual schools do not receive separate application deployments.

## Requirements

- Node.js 24 LTS (or another version satisfying the package engine ranges)
- pnpm 10
- Docker Desktop for the local PostgreSQL and Redis services (optional)

The package registry metadata was checked during setup: Next.js 16.5.0 requires
Node.js >=20.9.0, and Prisma 7.10.1 and Expo 58.1.1 support Node.js 26. The
repository pins pnpm 10.28.0 as its package manager.

## Start locally

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD`, `DATABASE_URL`,
   and `AUTH_SECRET` to local development values.
2. Install pnpm if it is not available: `npm install --global pnpm@10.28.0`.
3. Install packages: `pnpm install`.
4. Start dependencies: `pnpm docker:up`.
5. Generate Prisma Client and apply the initial migration:
   `pnpm db:generate`, then `pnpm db:migrate`.
6. Start the web app and worker: `pnpm dev`.

The Docker Compose ports bind only to localhost. Applications running directly
on the host use `localhost` in connection URLs; containers must use service
names such as `postgres` and `redis`.

## Workspace map

- `apps/web`: Next.js App Router foundation, landing page, and health APIs.
- `apps/worker`: TypeScript worker runtime and Redis connection lifecycle.
- `apps/mobile`: documented Expo application scaffold; no mobile screens yet.
- `packages/database`: Prisma PostgreSQL schema, generated client, seed and health
  utilities.
- `packages/storage`: tenant-scoped local filesystem foundations.
- `packages/ui`: reusable shadcn/ui-compatible components and tokens.
- `packages/config`: validated server environment and shared config.
- Other `packages/*`: documented future-module scaffolds only.
- `infrastructure/`: Nginx, Docker, and operator-script foundations.
- `docs/`: architecture, security, local development, deployment, and status.

## Useful commands

Run `pnpm` scripts from the repository root:

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start configured development apps |
| `pnpm build` | Generate Prisma Client and build applications |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Quality checks |
| `pnpm format` | Format tracked source files |
| `pnpm db:generate` | Generate Prisma Client |
| `pnpm db:migrate` | Apply development migrations |
| `pnpm db:studio` | Open Prisma Studio |
| `pnpm db:seed` | Run the seed foundation (no sample tenants are inserted) |
| `pnpm docker:up` / `pnpm docker:down` | Start/stop PostgreSQL and Redis |

`pnpm docker:down` preserves named volumes. Do not remove volumes unless you
intend to destroy local database and Redis data.

## Current scope

The initial School, Branch, and Domain schema is a foundation, not a complete
tenant security implementation. Authentication, authorization, tenant-safe
queries, row-level security, upload APIs, custom-domain routing, mobile screens,
and production deployment are explicitly deferred. See
[`docs/DEVELOPMENT_PROGRESS.md`](docs/DEVELOPMENT_PROGRESS.md).
