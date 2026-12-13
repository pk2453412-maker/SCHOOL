#!/usr/bin/env bash
set -euo pipefail

BACKUP_ROOT="${BACKUP_ROOT:-/srv/arclivo-school/backups}"
LATEST_DIR="${1:-$(find "${BACKUP_ROOT}/daily" -mindepth 1 -maxdepth 1 -type d | sort | tail -n1)}"

if [[ -z "$LATEST_DIR" || ! -d "$LATEST_DIR" ]]; then
  echo "ERROR: No encrypted backup directories found under $BACKUP_ROOT/daily" >&2
  exit 1
fi

bash infrastructure/scripts/restore.sh "$LATEST_DIR"
echo "[verify-backup] Restore verification succeeded for $LATEST_DIR"
