# Rollback Guide

The repository provides `infrastructure/scripts/rollback.sh <previous-web-image-id-or-tag>`. It rolls back the web image and runs the health check; it does **not** revert PostgreSQL migrations. The script must be used only by the authorized release operator after confirming the target image and schema compatibility.

For a compatible application image, the lower-level Compose equivalent is:

```bash
ARCLIVO_WEB_IMAGE=<approved-previous-image> \
docker compose -f docker-compose.production.yml up -d --no-deps web
bash infrastructure/scripts/health-check.sh https://<production-host>
```

If a schema migration is incompatible, stop and follow a reviewed database recovery plan. Prisma migrations are forward-only here; prefer a corrective migration. Restore a verified backup only under an approved disaster-recovery procedure and into an explicitly isolated target. Rollback was not executed or tested in this workspace.
