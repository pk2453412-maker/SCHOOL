# Docker Production & Staging Configuration

- `infrastructure/docker/web.Dockerfile`: Multi-stage Node 24 build producing Next.js standalone runtime running as non-root `arclivo` UID `1001` with `/api/health` container healthcheck.
- `infrastructure/docker/worker.Dockerfile`: Multi-stage worker runtime running as non-root `arclivo` UID `1001` with Redis TCP readiness probe.
- `docker-compose.production.yml`: Runs `postgres:17-alpine`, `redis:7-alpine` (password-protected + AOF persistence), `web`, `worker`, and `nginx:1.27-alpine` on isolated `arclivo_internal` bridge network. Memory limits (`2G` Postgres, `640M` Redis, `2G` Web, `1G` Worker) prevent single-process OOM starvation.
- `docker-compose.staging.yml`: Isolated staging stack using separate volumes (`arclivo_staging_postgres_data`, `arclivo_staging_redis_data`), `.env.staging`, and loopback port `127.0.0.1:3100:3000`.
- **Prohibition**: Never execute `docker compose down -v` or mount `/var/run/docker.sock` into web containers.
