# Docker Production & Staging Configuration

- `infrastructure/docker/web.Dockerfile`: Multi-stage Node 24 build producing Next.js standalone runtime running as non-root `arclivo` UID `1001` with `/api/health` container healthcheck.
- `infrastructure/docker/worker.Dockerfile`: Multi-stage worker runtime running as non-root `arclivo` UID `1001` with Redis TCP readiness probe.
- `docker-compose.production.yml`: Defines `postgres:17-alpine`, password-protected Redis with AOF, web, worker, a one-shot `migrator` profile, and `nginx:1.27-alpine` on an isolated bridge network. Web and worker receive separate `.env.production.web` and `.env.production.worker` files, not the operator/migration environment. Memory limits are configured but require VPS-specific measurement.
- `docker-compose.staging.yml`: Uses separate volumes and `.env.staging.web` / `.env.staging.worker` runtime configuration, with the web port bound to loopback. Keep the staging database, Redis credentials, and storage independent of production.
- `infrastructure/scripts/deploy.sh`: Uses `.env.production` for Compose interpolation and runs migrations in the dedicated builder-based migrator target; do not pass migration credentials to web or worker.
- **Prohibition**: Never execute `docker compose down -v` or mount `/var/run/docker.sock` into web containers.
- Docker Compose syntax, image builds, runtime health, migration execution, and staging/production deployment have not been verified without Docker and a Linux host.
