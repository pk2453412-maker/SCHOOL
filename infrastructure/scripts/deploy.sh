#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
ENV_FILE="${1:-.env.production}"
RELEASE_TAG="${2:-$(git rev-parse --short HEAD 2>/dev/null || date -u +%Y%m%d%H%M%S)}"
HISTORY_FILE="${BACKUP_ROOT:-/srv/arclivo-school/backups}/deployment-history.log"

bash infrastructure/scripts/preflight.sh "$ENV_FILE"

echo "[deploy] Recording pre-deploy snapshot tag..."
mkdir -p "$(dirname "$HISTORY_FILE")"
PREV_WEB_IMAGE="$(docker compose -f "$COMPOSE_FILE" images -q web 2>/dev/null || echo 'none')"

echo "[deploy] Building approved Docker images for release $RELEASE_TAG..."
docker compose -f "$COMPOSE_FILE" build web worker

echo "[deploy] Starting postgres and redis first to run reviewed production migrations..."
docker compose -f "$COMPOSE_FILE" up -d postgres redis
sleep 5

echo "[deploy] Running expand-compatible Prisma migrations (never migrate reset)..."
docker compose -f "$COMPOSE_FILE" run --rm --no-deps web \
  pnpm --filter @arclivo/database migrate:deploy

echo "[deploy] Rolling web and worker containers..."
docker compose -f "$COMPOSE_FILE" up -d --no-deps web worker nginx

echo "[deploy] Verifying /api/health and /api/ready..."
bash infrastructure/scripts/health-check.sh

echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) release=${RELEASE_TAG} prev_web=${PREV_WEB_IMAGE} status=DEPLOYED" >> "$HISTORY_FILE"
echo "[deploy] Release $RELEASE_TAG deployed cleanly."
