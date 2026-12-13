# Docker deployment

The root `docker-compose.yml` runs local PostgreSQL and Redis. Production and
staging Compose files include web, worker, PostgreSQL, Redis, and Nginx
services. Production database migrations use the dedicated `migrator` image
target rather than the web runtime image, which intentionally does not contain
pnpm or the Prisma CLI.

Copy the production and staging web/worker environment examples to the paths
referenced by their Compose files. Keep migration, platform-admin, and backup
credentials out of web and worker environment files. Compose validation,
image builds, live service health, RLS tests, staging deployment, and backup
recovery still require external Linux/Docker/PostgreSQL infrastructure; source
configuration alone does not establish deployment readiness.
