# Environment Variables Reference

Documented placeholders are maintained in `.env.example`, the production and
staging web/worker environment examples, and `apps/mobile/.env.example`.
Application variables are validated via `packages/config/src/server-env.ts`
and `apps/mobile/src/config/public-env.ts`.

## Required Production Keys

- `NODE_ENV=production`
- `APP_URL`, `PLATFORM_DOMAIN`, `PORTAL_DOMAIN`, `ADMIN_DOMAIN`, `API_DOMAIN`, `TENANT_BASE_DOMAIN`
- `DATABASE_URL` (restricted runtime PostgreSQL role; non-superuser, subject to RLS)
- `DATABASE_MIGRATION_URL` (migration owner role used only by `pnpm --filter @arclivo/database migrate:deploy`)
- `REDIS_URL`, `REDIS_PASSWORD`
- `AUTH_SECRET` (>= 32 random chars)
- `APP_ENCRYPTION_KEY`, `EXAM_QR_SIGNING_SECRET`, `FINANCE_EXPORT_SIGNING_SECRET`
- `STORAGE_ROOT=/srv/arclivo-school/storage`
- `BACKUP_ROOT=/srv/arclivo-school/backups` (`BACKUP_ENCRYPTION_PASSPHRASE` supplied via protected backup env/vault, not inline git config)

## Separate service environments

The root `.env.production` file is used only for Compose interpolation and
operator-side deployment/backup commands. Do not mount it into application
containers: it can contain migration and infrastructure credentials.

Copy `.env.production.web.example` to `.env.production.web` and
`.env.production.worker.example` to `.env.production.worker`. The production
Compose file passes only these service-specific files to web and worker.
Likewise, copy the `.env.staging.*.example` files to the corresponding
`.env.staging.web` and `.env.staging.worker` files. Use independent credentials,
domains, secrets, and storage paths in staging. Keep database migration,
platform-admin, backup, and test-database URLs out of both application
environment files. Do not commit the resulting environment files.

## Optional External Adapters (Disabled by Default)

- Billing / Fee Gateways: `BILLING_GATEWAY_ENABLED=false`, `FINANCE_GATEWAY_ENABLED=false`
- Live Email/WhatsApp/SMS/Push: `COMMUNICATION_LIVE_DELIVERY_ENABLED=false`
- Custom Domain Provisioning: `DOMAIN_PROVISIONING_ENABLED=false`
- Mobile Public Config (`apps/mobile`): `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_APP_NAME`, `EXPO_PUBLIC_APP_ENV` (treat all `EXPO_PUBLIC_*` as public)
