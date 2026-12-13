# Publication Cache Isolation & Outbox Architecture

## Tenant-Partitioned Redis Keys (`@arclivo/cache`)
- Page snapshots: `arclivo:<env>:website:<schoolId>:<websiteId>:<releaseId>:v<version>:<locale>:<host>:<path>`
- SEO resources: `arclivo:<env>:website:<schoolId>:seo:<sitemap|robots|redirects|seo-metadata>:<host>`

## Targeted Purge & Durable Outbox
- Every release activation (`PUBLISHED`, `ROLLED_BACK`, `UNPUBLISHED`), SEO setting update, redirect edit, or media consent revocation calls `invalidatePublishedWebsiteCache(schoolId)` which scans ONLY `arclivo:<env>:website:<schoolId>:*` (never flushing unrelated tenants or global Redis).
- Every publish/rollback commit writes a transactional `publication_outbox_events` record inside the PostgreSQL transaction so cache purges and health checks remain traceable and retryable cleanly.
