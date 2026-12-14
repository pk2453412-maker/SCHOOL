# Marketing Deployment Guide

**Deployment was not performed.** This workspace has no approved public marketing domain, database URL, or staging URL. Use this guide only after resolving the repository state and configuring an approved staging environment.

## Preconditions

1. Use a clean release branch/checkout. This shared checkout contains unrelated in-progress white-label changes and unresolved merge conflicts in the lockfile, tests and progress document; do not use it as a release artifact until the project owner resolves them.
2. Configure the approved `APP_URL` (`https://…`) and matching `PLATFORM_MARKETING_DOMAIN`, `PLATFORM_DOMAIN`, admin, portal and API host settings. Confirm canonical host, TLS and redirects.
3. Configure `DATABASE_URL` for approved PostgreSQL; apply reviewed migrations; verify public marketing CMS access and platform-sales intake privileges. Confirm tenant sitemap/robots routing is unaffected.
4. Configure and verify the approved notification/outbox, storage, secrets, monitoring and backup services. No credentials or provider approvals were supplied in this pass.
5. Obtain commercial, legal, privacy and support approvals listed in [the launch checklist](LAUNCH_CHECKLIST.md).

## Build and verification

From a clean workspace with a reconciled lockfile and installed dependencies:

```powershell
cd apps/web
$env:NODE_OPTIONS = "--max-old-space-size=8192"
node node_modules/next/dist/bin/next build --webpack
```

Run the marketing suite and app type-check using commands in [the regression report](REGRESSION_TEST_REPORT.md). Do not resolve current unmerged files by resetting them. Run release CI for the complete repository, not only marketing.

## Staging gates

- Deploy to an approved, access-controlled staging host; record the exact URL and build SHA.
- Validate `/robots.txt`, `/sitemap.xml`, canonical metadata and OG image at the actual host; verify non-marketing platform and school hosts retain their host-specific behavior.
- Confirm approved published CMS content appears while drafts remain absent.
- Submit marked synthetic demo/contact inquiries. Verify database rows, consent, activity, idempotent replay, assignment, follow-up, and notification sandbox delivery.
- Review required routes at 1440px and 390px, then representative 1024px, 768px and 320px. Run accessibility and performance checks.
- Confirm TLS, security headers, rate-limit behavior, monitoring, backups and rollback artifact.
- Only after sign-off should a release owner make a separate production deployment decision.

## Rollback

Use the deployment platform's approved previous immutable build and database rollback procedure. Marketing code does not authorize reverting shared ERP data or migrations. Review migration reversibility and backup readiness with the platform owner before staging or production changes.
