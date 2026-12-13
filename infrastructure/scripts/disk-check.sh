#!/usr/bin/env bash
set -euo pipefail

STORAGE_ROOT="${STORAGE_ROOT:-/srv/arclivo-school/storage}"
WARN_PCT="${OPERATIONS_DISK_WARNING_PERCENT:-80}"

usage_pct="$(df -P "$STORAGE_ROOT" | awk 'NR==2 {gsub("%",""); print $5}')"
echo "[disk-check] $STORAGE_ROOT disk usage: ${usage_pct}% (threshold: ${WARN_PCT}%)"
if (( usage_pct >= WARN_PCT )); then
  echo "WARNING: Storage volume exceeded ${WARN_PCT}% threshold (${usage_pct}%)." >&2
  exit 2
fi
