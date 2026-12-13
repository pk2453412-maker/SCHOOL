#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${1:-.env.production}"
STORAGE_ROOT="${STORAGE_ROOT:-/srv/arclivo-school/storage}"
BACKUP_ROOT="${BACKUP_ROOT:-/srv/arclivo-school/backups}"
MIN_FREE_GB="${MIN_FREE_GB:-15}"

echo "[preflight] Checking environment file: $ENV_FILE"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: Missing $ENV_FILE" >&2
  exit 1
fi

for key in DATABASE_URL REDIS_URL AUTH_SECRET PLATFORM_DOMAIN PORTAL_DOMAIN ADMIN_DOMAIN API_DOMAIN; do
  val="$(grep -E "^${key}=" "$ENV_FILE" | head -n1 | cut -d= -f2- || true)"
  if [[ -z "$val" ]] || echo "$val" | grep -qiE "CHANGE_ME|REPLACE_WITH|GENERATE_SECURE|example"; then
    echo "ERROR: $key in $ENV_FILE is missing or still uses a placeholder value." >&2
    exit 1
  fi
done

echo "[preflight] Verifying required storage and backup directories..."
mkdir -p "$STORAGE_ROOT/public" "$STORAGE_ROOT/private" "$STORAGE_ROOT/temp" "$STORAGE_ROOT/quarantine" "$BACKUP_ROOT"

avail_kb="$(df -Pk "$STORAGE_ROOT" | awk 'NR==2 {print $4}')"
avail_gb=$((avail_kb / 1024 / 1024))
if (( avail_gb < MIN_FREE_GB )); then
  echo "ERROR: Only ${avail_gb}GB free on $STORAGE_ROOT (minimum ${MIN_FREE_GB}GB required)." >&2
  exit 1
fi

echo "[preflight] Checking Docker Compose syntax and recent backup availability..."
docker compose -f docker-compose.production.yml config -q

latest_backup="$(find "$BACKUP_ROOT" -maxdepth 2 -type f \( -name "*.enc" -o -name "*.gpg" \) | sort | tail -n1 || true)"
if [[ -z "$latest_backup" ]]; then
  echo "WARN: No encrypted backup archive found yet in $BACKUP_ROOT; confirm this is a bootstrap deployment before applying migrations." >&2
fi

echo "[preflight] Passed (${avail_gb}GB free on $STORAGE_ROOT)."
