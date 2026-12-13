# Self-Hosted VPS Website Publication Setup

## Environment Variables (`.env.example`)
```env
WEBSITE_PUBLISHING_ENABLED=false
WEBSITE_SCHEDULED_PUBLISHING_ENABLED=false
WEBSITE_PUBLICATION_MAX_RETRIES=3
WEBSITE_PUBLICATION_TIMEOUT_SECONDS=60
WEBSITE_SEO_AUDIT_ENABLED=true
WEBSITE_EXTERNAL_LINK_CHECK_ENABLED=false
WEBSITE_ANALYTICS_ENABLED=false
WEBSITE_ANALYTICS_RETENTION_DAYS=90
WEBSITE_CACHE_TTL_SECONDS=300
WEBSITE_RELEASE_RETENTION_COUNT=20
```

## Runtime Topology
1. Apply database migration `20261217000100_website_publishing_and_seo` using restricted migrator credentials and run `prisma generate`.
2. Ensure Redis is reachable (`REDIS_URL`) for targeted page/SEO cache invalidation and BullMQ queue `arclivo-websites`.
3. Run `apps/worker` to process `arclivo-cms` and `arclivo-websites` queues cleanly.
4. Configure Nginx TLS reverse proxy templates (`infrastructure/nginx/templates/*.conf.template`) forwarding verified `Host` headers to `apps/web`.
5. Keep `WEBSITE_PUBLISHING_ENABLED=false` until schools are explicitly authorized for live domain traffic; fictional development demo schools remain testable in non-production environments cleanly.
