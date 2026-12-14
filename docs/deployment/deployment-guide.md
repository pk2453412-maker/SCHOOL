# Deployment Guide

## Current environment state

This Windows workspace has no Docker or Nginx executable, production `.env.production`, authorized VPS, configured DNS/certificates, or staging database. No deployment or migration was performed. Use the existing [VPS setup](production-vps-setup.md), [Docker guide](docker-production.md), [Nginx config](nginx-configuration.md), [domains](domain-configuration.md), and [SSL guide](ssl-management.md) on an authorized Linux staging host first.

## Staging sequence

1. Create a disposable Linux staging VPS and isolated PostgreSQL/Redis data. Set secrets through the approved host secret manager and review [environment variables](environment-variables.md).
2. From the checked-out release, run:

   ```bash
   pnpm install --frozen-lockfile
   pnpm db:generate
   pnpm db:validate
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm test:security
   pnpm test:database
   pnpm build
   docker compose -f docker-compose.staging.yml config
   docker compose -f docker-compose.staging.yml build
   docker compose -f docker-compose.staging.yml up -d
   bash infrastructure/scripts/health-check.sh https://<staging-host>
   ```

3. Apply reviewed migrations only to the disposable staging database with the configured migration role. Verify the app runtime role separately; never substitute a superuser for the RLS test.
4. Exercise tenant, financial, private-file, worker, backup-restore, rollback, and user journeys. Record actual results before considering production authorization.

## Production command sequence after approval

On the authorized VPS, use `infrastructure/scripts/preflight.sh .env.production` and follow `infrastructure/scripts/deploy.sh .env.production <approved-release-tag>`. The deploy script runs the reviewed migration command and health check. Do not run it until VPS access, domain, secrets, backup destination, and an explicit deployment approval are in place.

Production Compose file: `docker-compose.production.yml`. Staging Compose file: `docker-compose.staging.yml`. This guide does not assert either configuration has passed Docker validation.
