# Phase 28 — Production Environment Variables Checklist (Names Only)

**Validation Sources:** `packages/config/src/server-env.ts`, `.env.production.web.example`, `.env.production.worker.example`, `.env.staging.web.example`, `.env.restore.example`, `docker-compose.production.yml`, `infrastructure/scripts/preflight.sh`, `infrastructure/scripts/backup-vps.sh`, `infrastructure/mobile-build/scripts/build-apk.sh`, and `apps/mobile/src/config/public-env.ts`.

> **Security Rule:** Keep `.env.production` (Compose / operator / migration / backup credentials) strictly outside `web` and `worker` container `env_file` mounts (`web` uses `.env.production.web`, `worker` uses `.env.production.worker`). Never place server secrets in `EXPO_PUBLIC_*`.

---

## 1. Core Web & Runtime (`web` container — `.env.production.web`)

| Variable Name | Required | Default / Constraint | Where Used |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | Yes | `"production"` (sets `Secure` cookies, disables dev chunk rules) | `packages/config/src/server-env.ts`, `packages/auth`, `proxy.ts`, Compose |
| `APP_NAME` | Yes | `"Arclivo School Cloud"` | `server-env.ts`, web shell & metadata |
| `APP_URL` | Yes | Valid HTTPS URL | `server-env.ts`, redirects & links |
| `APP_PORT` | No | `3000` (`1..65535`) | `server-env.ts`, web server |
| `PLATFORM_DOMAIN` | Yes | e.g. `school.arclivolabs.com` | `server-env.ts`, `proxy.ts`, `preflight.sh` |
| `PLATFORM_MARKETING_DOMAIN` | Rec | Optional override for marketing domain | `server-env.ts`, `proxy.ts` |
| `PORTAL_DOMAIN` | Yes | e.g. `portal.school.arclivolabs.com` | `server-env.ts`, `proxy.ts`, `preflight.sh` |
| `ADMIN_DOMAIN` / `PLATFORM_ADMIN_DOMAIN` | Yes | e.g. `admin.school.arclivolabs.com` | `server-env.ts`, `proxy.ts`, `preflight.sh` |
| `API_DOMAIN` | Yes | e.g. `api.school.arclivolabs.com` | `server-env.ts`, `proxy.ts`, `preflight.sh` |
| `TENANT_BASE_DOMAIN` | Rec | Tenant subdomain root (`*.school.arclivolabs.com`) | `server-env.ts`, custom domain validation |
| `CUSTOM_DOMAIN_CNAME_TARGET` | Opt | CNAME target for school domains | `server-env.ts` |
| `DATABASE_URL` | Yes | `postgresql://arclivo_app_runtime:...@postgres:5432/arclivo?schema=public` (non-superuser, subject to RLS) | `packages/database`, `/api/ready`, all runtime transactions |
| `AUTH_RESOLVER_DATABASE_URL` | Yes | `postgresql://arclivo_auth_runtime:...@postgres:5432/arclivo?schema=public` | `packages/auth` login/session lookup |
| `REDIS_URL` | Yes | `redis://:<password>@redis:6379` (or `rediss://`) | BullMQ, `/api/ready`, rate limiting, cache |
| `STORAGE_ROOT` | Yes | `/srv/arclivo-school/storage` (Compose mount) | `packages/storage`, `/api/ready`, uploads |
| `MOBILE_ARTIFACT_ROOT` | Yes | `/srv/arclivo-school/storage/app-artifacts` | Release console downloads, worker builds |
| `MAX_UPLOAD_SIZE_MB` | No | `20` (`1..1024`) | `server-env.ts`, upload guards |
| `AUTH_SECRET` | Yes | High-entropy random `>= 32` chars | `packages/auth`, `preflight.sh` |
| `APP_ENCRYPTION_KEY` | Yes | High-entropy key | Token/field encryption |
| `FINANCE_EXPORT_SIGNING_SECRET` | Yes | Min `16` chars | Signed finance exports & receipts |
| `EXAM_QR_SIGNING_SECRET` | Yes | Min `16`+ chars | Exam admit card & report card QR HMAC |
| `AUTH_SESSION_IDLE_TIMEOUT_MINUTES` | No | `30` (`5..1440`) | `packages/auth` session policy |
| `AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS` | No | `12` (`1..720`) | `packages/auth` session policy |
| `AUTH_LOGIN_RATE_LIMIT_MAX` | No | `10` (`3..100`) | `api/v1/mobile/auth/login` & web login |
| `AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS` | No | `300` (`30..3600`) | Login Redis rate limit window |

---

## 2. Optional Adapters: Email, Push, Billing, Finance, Domains & Logging Flags

| Variable Name | Default | Where Used / Notes |
| :--- | :---: | :--- |
| `AUTH_EMAIL_OTP_ENABLED` | `"false"` | Email OTP verification in `@arclivo/auth` (`AUTH_EMAIL_OTP_DEV_RECIPIENT` dev only) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Unset | Live transactional email via Resend when enabled |
| `COMMUNICATION_LIVE_DELIVERY_ENABLED`, `COMMUNICATION_ENCRYPTION_KEY`, `COMMUNICATION_OUTBOX_BATCH_SIZE` | `"false"` / `50` | Worker outbox dispatch & encrypted webhook secrets |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | `mailto:notifications@arclivo.local` | Web Push VAPID signing keys (`public/sw.js` + notifications package) |
| `BILLING_GATEWAY_ENABLED`, `BILLING_RECURRING_ENABLED`, `BILLING_MODE` | `"false"`, `"false"`, `"test"` | Platform SaaS billing switches (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, GSTIN/legal invoice vars) |
| `FINANCE_GATEWAY_ENABLED`, `FINANCE_GATEWAY_MODE` | `"false"`, `"sandbox"` | School online fee checkout (`RAZORPAY_SCHOOL_WEBHOOK_SECRET`, `CASHFREE_SCHOOL_WEBHOOK_SECRET`, `PAYROLL_BANK_EXECUTION_ENABLED`) |
| `DOMAIN_PROVISIONING_ENABLED`, `DOMAIN_MONITORING_ENABLED`, `DOMAIN_AGENT_ENDPOINT`, `ACME_EMAIL`, `ACME_STAGING`, `DNS_PROVIDER` | `"false"`, `"true"` ACME staging | Custom domain SSL/Nginx automation (`VPS_PUBLIC_IPV4`, `VPS_PUBLIC_IPV6`, `CERTIFICATE_WARNING_DAYS`) |
| `SUPPORT_ENABLED`, `OPERATIONS_MONITORING_ENABLED`, `PUBLIC_STATUS_ENABLED`, `ANNOUNCEMENT_SCHEDULER_ENABLED` | `"true"` / `"false"` status | Platform operations & SLA monitoring |

---

## 3. Worker, Operator, Migration & Backup (`worker`, `migrator`, `.env.production` only)

| Variable Name | Owner / File | Usage |
| :--- | :--- | :--- |
| `AUTOMATION_QUEUE_CONCURRENCY`, `ANALYTICS_EXPORT_CONCURRENCY` | `.env.production.worker` | BullMQ worker concurrency (`4`, `3`) |
| `MOBILE_RUN_ANDROID_BUILDS` | `.env.production.worker` | `"false"` by default; enable **only** on dedicated Linux Android SDK runner (`MOBILE_MASTER_SOURCE_REVISION`, `MOBILE_BUILD_SCRIPT_PATH`, `MOBILE_MASTER_ROOT`, `MOBILE_SIGNING_ROOT`, `MOBILE_BRANDING_ROOT`, `MOBILE_BUILD_WORK_ROOT`, `ANDROID_SDK_ROOT`, `JAVA_HOME`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) |
| `POSTGRES_DB`, `POSTGRES_USER` / `POSTGRES_MIGRATION_USER`, `POSTGRES_PASSWORD` / `POSTGRES_MIGRATION_PASSWORD`, `DATABASE_MIGRATION_URL` | Operator `.env.production` + `migrator` | PostgreSQL container & `migrate:deploy` / `check-migration-history.mjs` (never in web/worker env files) |
| `REDIS_PASSWORD` | Operator `.env.production` | `redis` server `--requirepass` & `preflight.sh` |
| `BACKUP_DATABASE_URL`, `BACKUP_ROOT`, `BACKUP_AGE_RECIPIENT`, `BACKUP_AGE_IDENTITY`, `BACKUP_RETENTION_DAYS`, `BACKUP_MAX_AGE_HOURS` | Protected VPS backup environment | `infrastructure/scripts/backup-vps.sh`, `verify-vps-backup.sh`, `preflight.sh` (keep `BACKUP_AGE_IDENTITY` off VPS) |
| `RESTORE_POSTGRES_PASSWORD` | `.env.restore` | Isolated recovery DB (`docker-compose.restore.yml`) |

---

## 4. Mobile App Build-Time Public Environment (`apps/mobile`, `EXPO_PUBLIC_*`)

- **Required in Staging/Production:** `EXPO_PUBLIC_API_BASE_URL` (**must** be clean HTTPS origin; loopback/private IPs fail `assertValidOriginUrl`), `EXPO_PUBLIC_APP_ENV` (`production` | `preview` | `staging`), `EXPO_PUBLIC_APP_CHANNEL`, `EXPO_PUBLIC_APP_NAME`.
- **Optional:** `EXPO_PUBLIC_PORTAL_BASE_URL` (defaults to `https://portal.school.arclivolabs.com` outside dev/test), `EXPO_PUBLIC_EAS_PROJECT_ID`.
- **White-Label School APK Lock Only:** `EXPO_PUBLIC_SCHOOL_ID`, `EXPO_PUBLIC_SCHOOL_CODE`, `EXPO_PUBLIC_SCHOOL_NAME`, `EXPO_PUBLIC_APP_SHORT_NAME`, `EXPO_PUBLIC_ANDROID_PACKAGE` (`com.arclivolabs.school.<slug>`), `EXPO_PUBLIC_PRIMARY_COLOR`, `EXPO_PUBLIC_SECONDARY_COLOR`, `EXPO_PUBLIC_BACKGROUND_COLOR`, `EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN`.
