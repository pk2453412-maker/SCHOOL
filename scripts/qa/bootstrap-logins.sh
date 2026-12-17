#!/usr/bin/env sh
set -eu

: "${QA_DATABASE_RUNTIME_PASSWORD:?QA_DATABASE_RUNTIME_PASSWORD must be set}"
: "${QA_DATABASE_MIGRATION_PASSWORD:?QA_DATABASE_MIGRATION_PASSWORD must be set}"
: "${QA_PLATFORM_DATABASE_PASSWORD:?QA_PLATFORM_DATABASE_PASSWORD must be set}"
: "${QA_AUTH_DATABASE_PASSWORD:?QA_AUTH_DATABASE_PASSWORD must be set}"
: "${QA_DATABASE_INSTANCE_ID:?QA_DATABASE_INSTANCE_ID must be set}"
export QA_DATABASE_RUNTIME_PASSWORD QA_DATABASE_MIGRATION_PASSWORD
export QA_PLATFORM_DATABASE_PASSWORD QA_AUTH_DATABASE_PASSWORD QA_DATABASE_INSTANCE_ID

psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set=ON_ERROR_STOP=1 <<'SQL'
\getenv runtime_password QA_DATABASE_RUNTIME_PASSWORD
\getenv migration_password QA_DATABASE_MIGRATION_PASSWORD
\getenv platform_password QA_PLATFORM_DATABASE_PASSWORD
\getenv auth_password QA_AUTH_DATABASE_PASSWORD
\getenv qa_instance_id QA_DATABASE_INSTANCE_ID
CREATE ROLE arclivo_app_runtime
  WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'runtime_password'
  IN ROLE arclivo_app;
CREATE ROLE arclivo_migration
  WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'migration_password'
  IN ROLE arclivo_migrator;
CREATE ROLE arclivo_platform_admin_runtime
  WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'platform_password'
  IN ROLE arclivo_platform_admin;
CREATE ROLE arclivo_auth_runtime
  WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'auth_password'
  IN ROLE arclivo_auth;

ALTER DATABASE arclivo_qa OWNER TO arclivo_migrator;
CREATE SCHEMA qa_control AUTHORIZATION arclivo_migrator;
CREATE TABLE qa_control.environment_marker (
  marker_name text PRIMARY KEY,
  marker text NOT NULL,
  instance_id text NOT NULL
);
INSERT INTO qa_control.environment_marker(marker_name, marker, instance_id)
VALUES ('environment', 'ARCLIVO_QA_ISOLATED_V1', :'qa_instance_id');
GRANT USAGE ON SCHEMA qa_control TO arclivo_app, arclivo_platform_admin, arclivo_auth, arclivo_migrator;
GRANT SELECT ON qa_control.environment_marker TO arclivo_app, arclivo_platform_admin, arclivo_auth, arclivo_migrator;
SQL
