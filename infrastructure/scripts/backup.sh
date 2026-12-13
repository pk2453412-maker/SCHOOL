#!/usr/bin/env bash
set -euo pipefail

# Standard encrypted daily/weekly/monthly backup wrapper preserving Arclivo RPO policy
BACKUP_ROOT="${BACKUP_ROOT:-/srv/arclivo-school/backups}"
STORAGE_ROOT="${STORAGE_ROOT:-/srv/arclivo-school/storage}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
RETENTION_DAILY="${BACKUP_RETENTION_DAILY:-7}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${BACKUP_ROOT}/daily/${STAMP}"

if [[ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
  echo "ERROR: BACKUP_ENCRYPTION_PASSPHRASE must be exported (not stored inline on VPS disk cron)." >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

echo "[backup] Dumping PostgreSQL (custom format)..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "${POSTGRES_MIGRATION_USER:-postgres}" -d "${POSTGRES_DB:-arclivo}" -Fc \
  > "${OUT_DIR}/postgres.dump"

openssl enc -aes-256-cbc -pbkdf2 -salt \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in "${OUT_DIR}/postgres.dump" \
  -out "${OUT_DIR}/postgres.dump.enc"
rm -f "${OUT_DIR}/postgres.dump"

echo "[backup] Archiving persistent storage (public + private + configuration, excluding temp)..."
tar --exclude="temp/*" -czf "${OUT_DIR}/storage.tar.gz" -C "$STORAGE_ROOT" public private
openssl enc -aes-256-cbc -pbkdf2 -salt \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in "${OUT_DIR}/storage.tar.gz" \
  -out "${OUT_DIR}/storage.tar.gz.enc"
rm -f "${OUT_DIR}/storage.tar.gz"

(
  cd "$OUT_DIR"
  sha256sum postgres.dump.enc storage.tar.gz.enc > SHA256SUMS
  printf '{"timestamp":"%s","retentionDays":%s,"verified":false}\n' "$STAMP" "$RETENTION_DAILY" > manifest.json
)

find "${BACKUP_ROOT}/daily" -mindepth 1 -maxdepth 1 -type d | sort | head -n "-${RETENTION_DAILY}" | xargs -r rm -rf || true
echo "[backup] Completed encrypted backup at $OUT_DIR"
