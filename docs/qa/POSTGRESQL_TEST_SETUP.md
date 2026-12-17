# PostgreSQL QA setup

docker-compose.qa.yml uses a separate arclivo_qa database, named volume, loopback port 55433, and a private Docker network. It reuses the repository's database role bootstrap and creates distinct login roles for runtime, migration, platform-admin, and auth resolution. Runtime roles are explicitly NOSUPERUSER and NOBYPASSRLS.

The QA bootstrap creates qa_control.environment_marker outside the application schema. The guard verifies both its fixed marker value and configured instance ID before a data-backed suite or reset can run. It also checks the server-side address and current runtime role.

## Local preparation

1. Install Docker Desktop with Compose support.
2. Copy .env.test.example to .env.test.local.
3. Replace each placeholder with a unique local-only password; URL-encode passwords placed in connection URLs. Set the matching values for the database logins and Redis.
4. Keep the allowed server address aligned with the QA Compose network address 172.30.250.2.
5. Run pnpm qa:setup. It starts only the QA Compose project, verifies the marker, applies the repository migration chain, verifies Redis and storage, and checks browser launch.

The QA volumes are named arclivo_qa_postgres_data and arclivo_qa_redis_data. The QA Compose file does not reference development or production volumes. It never runs down -v.

pnpm qa:reset requires QA_RESET_CONFIRMATION=RESET_ARCLIVO_QA_DATABASE_ONLY, repeats the environment and marker checks, and resets only the public schema using the migration login. Keep that confirmation out of routine test commands.

## Current result

Docker is unavailable in the current Windows environment. No QA database has been created, connected, migrated, or reset. The existing development database was not queried.
