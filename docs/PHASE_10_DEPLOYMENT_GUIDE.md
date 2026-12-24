# Phase 10 Deployment Guide

This guide records repository deployment requirements. The Phase 10 environment did not verify a production build or deployment. Do not deploy based on this document alone; follow the [release checklist](PHASE_10_RELEASE_CHECKLIST.md).

## Runtime and services

- Node.js `>=24` (repository verification used `24.11.1`).
- pnpm `>=10` (pinned through `packageManager` as `pnpm@10.28.0`). Use the lockfile with `pnpm install --frozen-lockfile`.
- PostgreSQL 17 with separate restricted runtime and migration roles. Prisma is `7.10.1` in this workspace.
- Redis 7 for cache/queues and BullMQ workers.
- Web runtime, worker runtime, dedicated migrator, PostgreSQL, Redis and Nginx are represented in production/staging Compose files.
- Persistent storage mounted at `STORAGE_ROOT`, with separated public/private/temp/quarantine areas. Backups belong on a separate protected path.
- Android builds run on an isolated Linux build worker with JDK 17, Android SDK/build tools, signing configuration and sufficient disk/RAM. Production signing material must never be committed or placed in web/worker env files.

## Environment variable names

Use `.env.example` as the source of names and configure values through the approved secret manager. Never copy sample values into production. Core names include `NODE_ENV`, `APP_URL`, `PLATFORM_DOMAIN`, `PORTAL_DOMAIN`, `ADMIN_DOMAIN`, `DATABASE_URL`, `DATABASE_MIGRATION_URL`, `DATABASE_SHADOW_URL`, `PLATFORM_ADMIN_DATABASE_URL`, `AUTH_RESOLVER_DATABASE_URL`, `AUTH_SECRET`, `REDIS_URL`, `STORAGE_ROOT`, and `APP_PORT`.

Provider and operations names include `BILLING_GATEWAY_ENABLED`, `BILLING_MODE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `DOMAIN_PROVISIONING_ENABLED`, `DOMAIN_MONITORING_ENABLED`, `DNS_PROVIDER`, `ACME_EMAIL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SUPPORT_ENABLED`, `OPERATIONS_MONITORING_ENABLED`, `BACKUP_ROOT`, `BACKUP_DATABASE_URL`, `BACKUP_ENCRYPTION_PASSPHRASE`, `APP_ENCRYPTION_KEY`, `FINANCE_EXPORT_SIGNING_SECRET`, `EXAM_QR_SIGNING_SECRET`, and `EXPO_PUBLIC_API_BASE_URL` where applicable. Phase 9/finance adapters may also require `FINANCE_GATEWAY_ENABLED`, `FINANCE_GATEWAY_MODE`, `COMMUNICATION_LIVE_DELIVERY_ENABLED`, and domain-specific settings. Confirm actual consumer contracts before enabling any provider.

Keep runtime, platform admin, migration, backup and restore credentials in their separate service scopes. Do not put secrets in client-prefixed variables, reports, source control, worker payloads or logs.

## Safe verification and release sequence

From the repository root, use the current scripts only after pointing environment files at approved targets:

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm db:validate
corepack pnpm db:generate
corepack pnpm test
corepack pnpm test:security
corepack pnpm --filter @arclivo/web typecheck
corepack pnpm --filter @arclivo/web lint
corepack pnpm --filter @arclivo/web build
corepack pnpm qa:isolation:verify
```

Run migrations against an isolated disposable DB first and compare its ledger with [the migration inventory](phase-10-readiness-inventory.md). Production deployment uses `infrastructure/scripts/deploy.sh` with an explicitly approved production env and Compose file. That script performs preflight, builds web/worker/migrator images, starts database services, runs the dedicated migrator with `pnpm --filter @arclivo/database migrate:deploy`, rolls web/worker/Nginx, then checks health and readiness. This Phase 10 run did not execute it.

Do not use `db:migrate` or `qa:reset` against production. Never use a root `.env` URL as a QA target. Verify migrations and a backup before each production migration window, and use forward-compatible migrations.

## Domains, TLS and integrations

Configure platform, portal, Admin, tenant and optional custom domains with authorized DNS, correct CNAME/A/AAAA targets, provider credentials and HTTPS certificates. Validate host routing, redirect behavior, cookies, webhook callbacks, and certificate renewal in staging. No real DNS was changed in Phase 10.

Keep billing, finance payouts, communication delivery and domain provisioning disabled until provider account, merchant/legal onboarding, webhooks, consent, rate limits, reconciliation, refund and failure handling are verified. Use sandbox providers and recorded adapters for QA; never send real campaigns or transfers during verification.

## Backup and recovery

Configure `BACKUP_ROOT`, `BACKUP_DATABASE_URL`, `STORAGE_ROOT`, encryption material and retention in a restricted backup environment. Use the repository backup script and verify checksums. Restore only through `infrastructure/scripts/restore.sh` and `.env.restore` into its separately named disposable recovery Compose project. Compare representative tenant, subscription, commission, ledger, support, website and application records and storage assets. A restore has not been verified by Phase 10.

## Android and PWA distribution

The Metro export command is not an Android package build. Use the isolated mobile build worker after SDK, branding and signing preflight. Verify package ID, signature, school branding, release metadata and download destination per school. Keep QA signing separate from production signing. Verify school and partner PWA manifest/service-worker scopes separately in Chromium and WebKit; record physical iPhone install separately from browser verification. Do not enable Admin installation prompts.
