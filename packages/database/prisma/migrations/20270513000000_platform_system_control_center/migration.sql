-- Platform operational control records. This migration is intentionally staged
-- and must be reviewed/applied with the Phase 10 migration verification.

CREATE TABLE platform_system_settings (
  key varchar(120) PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_by uuid,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE platform_system_setting_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key varchar(120) NOT NULL REFERENCES platform_system_settings(key) ON DELETE RESTRICT ON UPDATE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  value jsonb NOT NULL,
  reason varchar(500) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(key, version)
);
CREATE INDEX platform_system_setting_versions_history_idx
  ON platform_system_setting_versions(key, created_at DESC);

CREATE TABLE platform_backup_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(140) NOT NULL,
  backup_type varchar(40) NOT NULL CHECK (backup_type IN ('DATABASE','SCHOOL_EXPORT','FILES','WEBSITE','CONFIGURATION','COMPLETE')),
  source varchar(40) NOT NULL CHECK (source IN ('POSTGRESQL','FILE_STORAGE','PLATFORM')),
  destination_ref varchar(120) NOT NULL,
  frequency varchar(24) NOT NULL CHECK (frequency IN ('HOURLY','DAILY','WEEKLY','MONTHLY','CUSTOM')),
  schedule_time varchar(5) NOT NULL CHECK (schedule_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  schedule_expression varchar(120),
  timezone varchar(64) NOT NULL,
  retention_days integer NOT NULL CHECK (retention_days BETWEEN 1 AND 3650),
  compression_enabled boolean NOT NULL DEFAULT true,
  protected_storage boolean NOT NULL DEFAULT true,
  failure_notification_enabled boolean NOT NULL DEFAULT true,
  enabled boolean NOT NULL DEFAULT false,
  verification_required boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((frequency = 'CUSTOM') = (schedule_expression IS NOT NULL)),
  CHECK (schedule_expression IS NULL OR schedule_expression ~ '^[0-9*/,-]+( [0-9*/,-]+){4}$')
);
CREATE INDEX platform_backup_schedules_due_idx
  ON platform_backup_schedules(enabled, frequency, schedule_time);

CREATE TABLE platform_backup_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid REFERENCES platform_backup_schedules(id) ON DELETE SET NULL ON UPDATE CASCADE,
  scheduled_key varchar(180) UNIQUE,
  backup_type varchar(40) NOT NULL CHECK (backup_type IN ('DATABASE','SCHOOL_EXPORT','FILES','WEBSITE','CONFIGURATION','COMPLETE')),
  status varchar(32) NOT NULL CHECK (status IN ('DRAFT','SCHEDULED','QUEUED','IN_PROGRESS','COMPLETED','VERIFICATION_PENDING','VERIFIED','FAILED','EXPIRED','ARCHIVED')),
  storage_reference varchar(500),
  size_bytes bigint CHECK (size_bytes >= 0),
  checksum_sha256 char(64),
  manifest jsonb,
  safe_failure_summary varchar(500),
  started_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at timestamptz(3),
  integrity_verified_at timestamptz(3),
  restore_verified_at timestamptz(3),
  retention_until timestamptz(3),
  CHECK (status <> 'VERIFIED' OR (integrity_verified_at IS NOT NULL AND restore_verified_at IS NOT NULL AND checksum_sha256 IS NOT NULL))
);
CREATE INDEX platform_backup_records_history_idx ON platform_backup_records(status, started_at DESC);
CREATE INDEX platform_backup_records_schedule_idx ON platform_backup_records(schedule_id, started_at DESC);

CREATE TABLE platform_restore_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_id uuid NOT NULL REFERENCES platform_backup_records(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  scope varchar(24) NOT NULL CHECK (scope IN ('PLATFORM','SCHOOL','FILES','WEBSITE','CONFIGURATION')),
  school_id uuid REFERENCES schools(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  target_environment varchar(40) NOT NULL,
  reason varchar(500) NOT NULL,
  impact_preview jsonb NOT NULL DEFAULT '{}'::jsonb,
  status varchar(24) NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','AWAITING_APPROVAL','BLOCKED','EXECUTING','COMPLETED','FAILED','VERIFIED','CANCELLED')),
  requested_by uuid NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_at timestamptz(3),
  verification_evidence jsonb,
  CHECK ((scope = 'SCHOOL') = (school_id IS NOT NULL)),
  CHECK (status <> 'VERIFIED' OR (verified_at IS NOT NULL AND verification_evidence IS NOT NULL))
);
CREATE INDEX platform_restore_requests_history_idx ON platform_restore_requests(status, created_at DESC);
CREATE INDEX platform_restore_requests_school_idx ON platform_restore_requests(school_id, created_at DESC);

CREATE TABLE platform_api_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_start timestamptz(3) NOT NULL,
  service varchar(80) NOT NULL,
  module varchar(80) NOT NULL,
  status_category varchar(16) NOT NULL CHECK (status_category IN ('SUCCESS','CLIENT_ERROR','SERVER_ERROR','TIMEOUT')),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  duration_total_ms bigint NOT NULL DEFAULT 0 CHECK (duration_total_ms >= 0),
  duration_max_ms integer NOT NULL DEFAULT 0 CHECK (duration_max_ms >= 0),
  UNIQUE(bucket_start, service, module, status_category)
);
CREATE INDEX platform_api_metrics_window_idx ON platform_api_metrics(bucket_start DESC, service, module);

CREATE TABLE platform_application_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint char(64) NOT NULL UNIQUE,
  service varchar(80) NOT NULL,
  module varchar(80) NOT NULL,
  severity varchar(16) NOT NULL CHECK (severity IN ('INFORMATION','WARNING','ERROR','CRITICAL')),
  safe_message varchar(500) NOT NULL,
  environment varchar(32) NOT NULL,
  application_version varchar(80),
  status varchar(24) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','ACKNOWLEDGED','INVESTIGATING','IN_PROGRESS','RESOLVED','REOPENED','IGNORED')),
  occurrence_count integer NOT NULL DEFAULT 1 CHECK (occurrence_count > 0),
  first_seen_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolution_notes varchar(1000),
  related_incident_id uuid REFERENCES platform_incidents(id) ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX platform_application_errors_open_idx ON platform_application_errors(status, severity, last_seen_at DESC);
CREATE INDEX platform_application_errors_service_idx ON platform_application_errors(service, module, last_seen_at DESC);

CREATE TABLE platform_release_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version varchar(80) NOT NULL,
  title varchar(180) NOT NULL,
  source_revision varchar(80),
  environment varchar(32) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','DEVELOPMENT','VERIFICATION_PENDING','VERIFIED','APPROVED','DEPLOYED','FAILED','WITHDRAWN')),
  release_notes text NOT NULL DEFAULT '',
  migration_required boolean NOT NULL DEFAULT false,
  application_compatibility jsonb NOT NULL DEFAULT '[]'::jsonb,
  known_issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deployed_at timestamptz(3),
  verified_at timestamptz(3),
  CHECK (status <> 'VERIFIED' OR verified_at IS NOT NULL),
  CHECK (status <> 'DEPLOYED' OR deployed_at IS NOT NULL)
);
CREATE INDEX platform_release_history_idx ON platform_release_records(created_at DESC, status);

CREATE TABLE platform_system_alert_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key varchar(100) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  metric varchar(100) NOT NULL,
  threshold numeric(12,3),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  severity varchar(16) NOT NULL CHECK (severity IN ('INFORMATION','WARNING','ERROR','CRITICAL')),
  cooldown_seconds integer NOT NULL DEFAULT 900 CHECK (cooldown_seconds >= 0),
  enabled boolean NOT NULL DEFAULT false,
  notification_channels jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_by uuid,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX platform_system_alert_rules_enabled_idx ON platform_system_alert_rules(enabled, severity);

INSERT INTO platform_system_alert_rules(key, name, metric, threshold, severity) VALUES
  ('service_unavailable', 'Service unavailable', 'service.availability', NULL, 'CRITICAL'),
  ('database_pool_pressure', 'Database connection pool pressure', 'postgres.connections.utilization', 85, 'WARNING'),
  ('backup_failed', 'Backup failed', 'backup.failed', NULL, 'ERROR'),
  ('backup_verification_failed', 'Backup verification failed', 'backup.verification', NULL, 'CRITICAL'),
  ('critical_application_error', 'Critical application error', 'application.errors.critical', NULL, 'CRITICAL'),
  ('storage_allowance_near', 'School storage allowance approaching', 'school.storage.utilization', 85, 'WARNING'),
  ('migration_attention', 'Database migration attention required', 'database.migrations.pending', 1, 'WARNING');

-- Runtime access is scoped to the existing verified Admin database context.
DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY[
    'platform_system_settings', 'platform_system_setting_versions',
    'platform_backup_schedules', 'platform_backup_records', 'platform_restore_requests',
    'platform_api_metrics', 'platform_application_errors', 'platform_release_records',
    'platform_system_alert_rules'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('CREATE POLICY %I ON public.%I TO arclivo_app USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context())', relation_name || '_admin_only', relation_name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO arclivo_app', relation_name);
  END LOOP;
END $$;

GRANT SELECT ON platform_backup_records TO arclivo_backup;

-- Keep system control history immutable to the application role. The Admin UI
-- can append system audit events to the existing audit log through its writer.
CREATE OR REPLACE FUNCTION platform_setting_version_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Platform setting version history is append-only';
END $$;
REVOKE ALL ON FUNCTION platform_setting_version_immutable() FROM PUBLIC;
CREATE TRIGGER platform_setting_version_immutable_trigger
  BEFORE UPDATE OR DELETE ON platform_system_setting_versions
  FOR EACH ROW EXECUTE FUNCTION platform_setting_version_immutable();

-- Register narrowly scoped platform operations permissions for the Admin role.
WITH catalog(module, action, label, risk) AS (VALUES
  ('platform.operations', 'view_logs', 'View sanitized system operations logs', 'HIGH'),
  ('platform.operations', 'view_backups', 'View backup and restore operations', 'HIGH'),
  ('platform.operations', 'retry_jobs', 'Retry eligible platform background jobs', 'HIGH'),
  ('platform.operations', 'manage_alerts', 'Manage platform operational alerts', 'HIGH'),
  ('platform.maintenance', 'manage', 'Manage platform maintenance windows', 'HIGH')
), saved AS (
  INSERT INTO permissions(id, key, display_name, description, module, action, allowed_scopes, contexts, risk, delegable, status, updated_at)
  SELECT gen_random_uuid(), module || '.' || action, label, label, module, action,
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], risk::"PermissionRisk", false, 'IMPLEMENTED', CURRENT_TIMESTAMP
  FROM catalog
  ON CONFLICT (key) DO UPDATE SET status = 'IMPLEMENTED', updated_at = CURRENT_TIMESTAMP
  RETURNING id
)
INSERT INTO role_permissions(id, role_id, permission_id, allowed_scopes)
SELECT gen_random_uuid(), r.id, p.id, ARRAY['PLATFORM'::"AuthorizationScope"]
FROM roles r CROSS JOIN saved p
WHERE r.context = 'PLATFORM' AND r.school_id IS NULL AND r.key = 'SUPER_ADMIN' AND r.is_system
ON CONFLICT (role_id, permission_id) DO NOTHING;

CREATE FUNCTION public.company_system_security_summary()
RETURNS TABLE(admins integer, partners integer, suspended integer, enrolled_mfa integer,
  active_admin_sessions integer, recent_admin_sessions integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT count(DISTINCT m.user_id) FILTER (WHERE m.type IN ('SUPER_ADMIN','PLATFORM_ADMIN') AND m.status = 'ACTIVE')::int,
    count(DISTINCT m.user_id) FILTER (WHERE m.type = 'SALES_EXECUTIVE' AND m.status = 'ACTIVE')::int,
    count(*) FILTER (WHERE m.status = 'SUSPENDED')::int,
    count(DISTINCT m.user_id) FILTER (WHERE m.type IN ('SUPER_ADMIN','PLATFORM_ADMIN') AND m.status = 'ACTIVE' AND tf.is_enabled)::int,
    (SELECT count(*)::int FROM public.auth_sessions s JOIN public.platform_memberships pm ON pm.id = s.active_platform_membership_id
      WHERE pm.type IN ('SUPER_ADMIN','PLATFORM_ADMIN') AND pm.status = 'ACTIVE'
        AND s.revoked_at IS NULL AND least(s.expires_at, s.absolute_expires_at) > now()),
    (SELECT count(*)::int FROM public.auth_sessions s JOIN public.platform_memberships pm ON pm.id = s.active_platform_membership_id
      WHERE pm.type IN ('SUPER_ADMIN','PLATFORM_ADMIN') AND pm.status = 'ACTIVE'
        AND s.created_at >= now() - interval '24 hours')
  FROM public.platform_memberships m LEFT JOIN public.two_factor_methods tf ON tf.user_id = m.user_id
  WHERE public.company_admin_database_context();
$$;
REVOKE ALL ON FUNCTION public.company_system_security_summary() FROM PUBLIC;
ALTER FUNCTION public.company_system_security_summary() OWNER TO arclivo_migrator;
GRANT EXECUTE ON FUNCTION public.company_system_security_summary() TO arclivo_app;

CREATE FUNCTION public.company_system_migration_summary()
RETURNS TABLE(applied_count integer, last_migration_name text, last_applied_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT count(*) FILTER (WHERE migration.finished_at IS NOT NULL AND migration.rolled_back_at IS NULL)::int,
    (SELECT latest.migration_name FROM public._prisma_migrations latest
      WHERE latest.finished_at IS NOT NULL AND latest.rolled_back_at IS NULL
      ORDER BY latest.finished_at DESC LIMIT 1),
    max(migration.finished_at)
  FROM public._prisma_migrations migration
  WHERE public.company_admin_database_context();
$$;
REVOKE ALL ON FUNCTION public.company_system_migration_summary() FROM PUBLIC;
ALTER FUNCTION public.company_system_migration_summary() OWNER TO arclivo_migrator;
GRANT EXECUTE ON FUNCTION public.company_system_migration_summary() TO arclivo_app;
