# Bulk update manager

Open `/admin/mobile-apps/bulk-updates`. Enter a target version and the configured 40-character source commit, choose platforms, and filter the preview by current version and active subscription. Select all or choose the eligible schools individually. The 50-school batch limit keeps database work bounded.

Preparation records targets independently. Android work is recovered from committed PostgreSQL job records and dispatched by the Redis worker using stable job IDs. PWA preparation creates reviewable release snapshots while preserving established origins. The batch never publishes automatically. Completed Android builds need an Android release and separate approval. The manager can cancel queued Android builds without overwriting completed or already-claimed work. Confirm reviewed deployment and API compatibility before approving a PWA. Live Redis scheduling and Android builds for a complete batch remain unverified.
