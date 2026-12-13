#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
echo "=== Arclivo Production Service Status ==="
docker compose -f "$COMPOSE_FILE" ps
echo "=== Disk Usage ==="
df -h / /srv/arclivo-school 2>/dev/null || df -h /
echo "=== Memory ==="
free -m
echo "=== Health Probes ==="
curl -s http://127.0.0.1:3000/api/health || echo "web health unreachable"
echo ""
curl -s http://127.0.0.1:3000/api/ready || echo "web ready unreachable"
echo ""
