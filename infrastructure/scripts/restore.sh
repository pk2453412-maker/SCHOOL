#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-}"
RESTORE_COMPOSE_FILE="docker-compose.restore.yml"
RESTORE_ENV_FILE="${RESTORE_ENV_FILE:-.env.restore}"
RESTORE_PROJECT="arclivo-restore-$(date -u +%Y%m%dT%H%M%SZ)-$$"
TMP_DIR="$(mktemp -d)"

restore_compose() {
  docker compose --env-file "$RESTORE_ENV_FILE" \
    --project-name "$RESTORE_PROJECT" \
    --file "$RESTORE_COMPOSE_FILE" "$@"
}

cleanup() {
  if [[ "${RESTORE_STARTED:-false}" == "true" ]]; then
    restore_compose down --volumes --remove-orphans >/dev/null 2>&1 || \
      echo "WARNING: isolated restore resources could not be fully removed." >&2
  fi
  rm -rf -- "$TMP_DIR"
}
trap cleanup EXIT

if [[ -z "$BACKUP_DIR" || ! -d "$BACKUP_DIR" ]]; then
  echo "Usage: $0 <backup-directory-path>" >&2
  exit 1
fi
if [[ ! -f "$RESTORE_ENV_FILE" ]]; then
  echo "ERROR: Missing isolated restore environment file $RESTORE_ENV_FILE." >&2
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

echo "[restore] Starting a dedicated isolated PostgreSQL recovery environment..."
restore_compose config -q
RESTORE_STARTED=true
restore_compose up --detach --wait postgres

echo "[restore] Restoring only into the isolated recovery database..."
cat "$TMP_DIR/postgres.dump" | restore_compose exec -T postgres \
  pg_restore -U arclivo_restore -d arclivo_restore --no-owner --exit-on-error

echo "[restore] Verifying storage tarball integrity..."
tar -tzf "$TMP_DIR/storage.tar.gz" >/dev/null
mkdir -p "$TMP_DIR/storage"
tar -xzf "$TMP_DIR/storage.tar.gz" -C "$TMP_DIR/storage"

echo "[restore] Verified the isolated database restore and temporary storage tree."
