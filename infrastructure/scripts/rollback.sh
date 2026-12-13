#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
TARGET_IMAGE="${1:-}"
HISTORY_FILE="${BACKUP_ROOT:-/srv/arclivo-school/backups}/deployment-history.log"

if [[ -z "$TARGET_IMAGE" ]]; then
  echo "Usage: $0 <previous-web-image-id-or-tag>" >&2
  echo "Recent deployment history:" >&2
  tail -n 10 "$HISTORY_FILE" 2>/dev/null || true
  exit 1
fi

echo "NOTICE: Application rollback does NOT automatically revert forward-applied PostgreSQL schema migrations."
echo "Verify schema backward compatibility or restore a verified backup via infrastructure/scripts/restore.sh if required."

export ARCLIVO_WEB_IMAGE="$TARGET_IMAGE"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps web
bash infrastructure/scripts/health-check.sh

echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) rollback_target=${TARGET_IMAGE} status=ROLLED_BACK" >> "$HISTORY_FILE"
echo "[rollback] Completed verification for $TARGET_IMAGE."
