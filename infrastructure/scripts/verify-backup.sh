#!/usr/bin/env bash
set -euo pipefail

BACKUP_ROOT="${BACKUP_ROOT:-/srv/arclivo-school/backups}"
LATEST_DIR="${1:-$(find "${BACKUP_ROOT}/daily" -mindepth 1 -maxdepth 1 -type d | sort | tail -n1)}"

if [[ -z "$LATEST_DIR" || ! -d "$LATEST_DIR" ]]; then
  echo "ERROR: No encrypted backup directories found under $BACKUP_ROOT/daily" >&2
  exit 1
fi

bash infrastructure/scripts/restore.sh "$LATEST_DIR"

MANIFEST="$LATEST_DIR/manifest.json"
VERIFIED_MANIFEST="$LATEST_DIR/.manifest.json.verified"
if [[ ! -f "$MANIFEST" ]] || ! grep -Eq '"verified"[[:space:]]*:[[:space:]]*false' "$MANIFEST"; then
  echo "ERROR: Backup manifest is missing or is not marked unverified." >&2
  exit 1
fi
sed -E 's/"verified"[[:space:]]*:[[:space:]]*false/"verified":true/' "$MANIFEST" > "$VERIFIED_MANIFEST"
if ! grep -Eq '"verified"[[:space:]]*:[[:space:]]*true' "$VERIFIED_MANIFEST"; then
  rm -f -- "$VERIFIED_MANIFEST"
  echo "ERROR: Could not record backup restore verification." >&2
  exit 1
fi
mv -f -- "$VERIFIED_MANIFEST" "$MANIFEST"
echo "[verify-backup] Restore verification succeeded for $LATEST_DIR"
