# Environment Variables Reference

Documented placeholders are maintained in `.env.example` and `apps/mobile/.env.example` validated via `packages/config/src/server-env.ts` and `apps/mobile/src/config/public-env.ts`.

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

## Optional External Adapters (Disabled by Default)
- Billing / Fee Gateways: `BILLING_GATEWAY_ENABLED=false`, `FINANCE_GATEWAY_ENABLED=false`
- Live Email/WhatsApp/SMS/Push: `COMMUNICATION_LIVE_DELIVERY_ENABLED=false`
- Custom Domain Provisioning: `DOMAIN_PROVISIONING_ENABLED=false`
- Mobile Public Config (`apps/mobile`): `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_APP_NAME`, `EXPO_PUBLIC_APP_ENV` (treat all `EXPO_PUBLIC_*` as public)
