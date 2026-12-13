#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
TARGET_DB="${RESTORE_TARGET_DB:-arclivo_restore_check}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

if [[ -z "$BACKUP_DIR" || ! -d "$BACKUP_DIR" ]]; then
  echo "Usage: $0 <backup-directory-path>" >&2
  exit 1
fi
if [[ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
  echo "ERROR: BACKUP_ENCRYPTION_PASSPHRASE must be exported." >&2
  exit 1
fi

echo "[restore] Verifying SHA256SUMS in $BACKUP_DIR..."
(cd "$BACKUP_DIR" && sha256sum -c SHA256SUMS)

echo "[restore] Decrypting dump into $TMP_DIR..."
openssl enc -d -aes-256-cbc -pbkdf2 \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in "$BACKUP_DIR/postgres.dump.enc" \
  -out "$TMP_DIR/postgres.dump"

openssl enc -d -aes-256-cbc -pbkdf2 \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in "$BACKUP_DIR/storage.tar.gz.enc" \
  -out "$TMP_DIR/storage.tar.gz"

echo "[restore] Recreating isolated verification database '$TARGET_DB' (never touching production DB)..."
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "${POSTGRES_MIGRATION_USER:-postgres}" -d postgres -c "DROP DATABASE IF EXISTS \"$TARGET_DB\";"
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "${POSTGRES_MIGRATION_USER:-postgres}" -d postgres -c "CREATE DATABASE \"$TARGET_DB\";"

cat "$TMP_DIR/postgres.dump" | docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_restore -U "${POSTGRES_MIGRATION_USER:-postgres}" -d "$TARGET_DB" --no-owner --exit-on-error

echo "[restore] Verifying storage tarball integrity..."
tar -tzf "$TMP_DIR/storage.tar.gz" >/dev/null
mkdir -p "$TMP_DIR/storage"
tar -xzf "$TMP_DIR/storage.tar.gz" -C "$TMP_DIR/storage"

echo "[restore] Verified isolated restore into '$TARGET_DB' and temporary storage tree."
