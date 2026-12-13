# Architecture overview

Arclivo School Cloud is a single multi-tenant platform, not one codebase per
school. A shared Next.js App Router application serves platform marketing,
platform operations, school ERP portals, and (in a later phase) configuration-
driven public school websites.

## Request surfaces

- Marketing and platform routes live in the central web app.
- The future ERP is one shared application. School access must be derived from
  verified membership and server-side authorization, not a client-supplied ID.
- Future public school sites resolve a normalized hostname through a verified
  Domain record, then load tenant configuration and reusable page components.
  Custom-domain resolution, ownership verification, and caching are not yet
  implemented.
- Versioned APIs will use `/api/v1`; operational health probes live at
  `/api/health` and `/api/ready`.

## Data architecture

PostgreSQL is the shared system of record. Prisma models the school,
configuration, website, feature, file, audit, numbering, and provisioning
foundation. Tenant-owned tables use PostgreSQL RLS and tenant-aware transaction
helpers; see [database architecture](./database-architecture.md),
[multi-tenancy](./multi-tenancy.md), and
[tenant security](./tenant-security.md).

## Runtime topology

```text
Internet -> Nginx/TLS -> Next.js web -> internal PostgreSQL and Redis
                                      -> BullMQ worker
                                      -> persistent VPS storage
```

Only the local development Compose configuration is implemented. VPS backup
and verification scripts are scaffolding, not an installed schedule or
verified recovery process. No production deployment, TLS certificate, domain,
or production topology is configured.
