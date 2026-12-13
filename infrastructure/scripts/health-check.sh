#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3000}"
RETRIES="${HEALTH_RETRIES:-15}"
SLEEP_SECS="${HEALTH_SLEEP_SECS:-3}"

for ((i=1; i<=RETRIES; i++)); do
  health_code="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/health" || echo "000")"
  ready_code="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/ready" || echo "000")"
  if [[ "$health_code" == "200" && "$ready_code" == "200" ]]; then
    echo "[health-check] PASS (health=200 ready=200)"
    exit 0
  fi
  echo "[health-check] Attempt $i/$RETRIES: health=$health_code ready=$ready_code"
  sleep "$SLEEP_SECS"
done

echo "ERROR: Service did not pass readiness check within $((RETRIES * SLEEP_SECS))s." >&2
exit 1
