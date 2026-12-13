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
for runtime_env in .env.production.web .env.production.worker; do
  if [[ ! -f "$runtime_env" ]]; then
    echo "ERROR: Missing least-privilege runtime environment file $runtime_env." >&2
    echo "Create it from the matching .example file and keep migration/backup credentials out of it." >&2
    exit 1
  fi
done

for key in DATABASE_URL DATABASE_MIGRATION_URL REDIS_URL REDIS_PASSWORD \
  POSTGRES_MIGRATION_PASSWORD AUTH_SECRET PLATFORM_DOMAIN PORTAL_DOMAIN \
  ADMIN_DOMAIN API_DOMAIN; do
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

echo "[preflight] Checking Docker Compose syntax..."
docker compose --env-file "$ENV_FILE" -f docker-compose.production.yml config -q

max_backup_age="$(grep -E '^BACKUP_MAX_AGE_HOURS=' "$ENV_FILE" | head -n1 | cut -d= -f2- || true)"
max_backup_age="${max_backup_age:-24}"
if [[ ! "$max_backup_age" =~ ^[0-9]+$ ]] || (( max_backup_age < 1 )); then
  echo "ERROR: BACKUP_MAX_AGE_HOURS must be a positive integer." >&2
  exit 1
fi

latest_age_dump="$(find "$BACKUP_ROOT" -maxdepth 1 -type f -name 'postgres-*.dump.age' \
  -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n1 | cut -d' ' -f2- || true)"
if [[ -n "$latest_age_dump" ]]; then
  stamp="$(basename "$latest_age_dump" | sed -E 's/^postgres-(.*)\.dump\.age$/\1/')"
  storage_archive="${BACKUP_ROOT}/storage-${stamp}.tar.gz.age"
  for archive in "$latest_age_dump" "$storage_archive"; do
    if [[ ! -f "$archive" || ! -f "${archive}.sha256" ]]; then
      echo "ERROR: Backup database/storage pair or checksum is missing." >&2
      exit 1
    fi
    (cd "$(dirname "$archive")" && sha256sum --check "$(basename "$archive").sha256")
  done
  backup_timestamp="$(stat -c %Y "$latest_age_dump")"
else
  latest_legacy_dump="$(find "${BACKUP_ROOT}/daily" -mindepth 2 -maxdepth 2 \
    -type f -name 'postgres.dump.enc' -printf '%T@ %p\n' 2>/dev/null \
    | sort -nr | head -n1 | cut -d' ' -f2- || true)"
  if [[ -n "$latest_legacy_dump" ]]; then
    backup_dir="$(dirname "$latest_legacy_dump")"
    if [[ ! -f "${backup_dir}/storage.tar.gz.enc" || ! -f "${backup_dir}/SHA256SUMS" ]]; then
      echo "ERROR: Legacy backup database/storage pair or checksum manifest is missing." >&2
      exit 1
    fi
    (cd "$backup_dir" && sha256sum --check SHA256SUMS)
    backup_timestamp="$(stat -c %Y "$latest_legacy_dump")"
  elif [[ "${ALLOW_BOOTSTRAP_DEPLOY:-false}" == "true" ]]; then
    echo "WARN: Explicit bootstrap deployment allowed without an existing backup." >&2
    backup_timestamp=""
  else
    echo "ERROR: No encrypted database and storage backup found. Set ALLOW_BOOTSTRAP_DEPLOY=true only for an approved empty-instance bootstrap." >&2
    exit 1
  fi
fi

if [[ -n "$backup_timestamp" ]]; then
  backup_age_seconds=$(( $(date +%s) - backup_timestamp ))
  if (( backup_age_seconds < 0 || backup_age_seconds > max_backup_age * 3600 )); then
    echo "ERROR: Latest checksummed backup is older than ${max_backup_age} hours." >&2
    exit 1
  fi
fi

echo "[preflight] Passed (${avail_gb}GB free on $STORAGE_ROOT)."
