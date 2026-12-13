-- Phase 1: immutable white-label school application configuration and build foundation

CREATE TYPE "SchoolApplicationStatus" AS ENUM (
  'DRAFT', 'CONFIGURED', 'BUILDING', 'READY', 'SUSPENDED', 'ARCHIVED'
);
CREATE TYPE "ApplicationBuildStatus" AS ENUM (
  'DRAFT', 'VALIDATING', 'QUEUED', 'PREPARING', 'BUILDING', 'SIGNING',
  'VERIFYING', 'COMPLETED', 'FAILED', 'CANCELLED'
);
CREATE TYPE "ApplicationBuildType" AS ENUM ('ANDROID', 'PWA');

CREATE TABLE "school_applications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "application_name" VARCHAR(200) NOT NULL,
  "short_name" VARCHAR(32) NOT NULL,
  "description" VARCHAR(500),
  "slug" VARCHAR(80) NOT NULL,
  "status" "SchoolApplicationStatus" NOT NULL DEFAULT 'DRAFT',
  "master_source_version" VARCHAR(80) NOT NULL DEFAULT 'master',
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_applications_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "school_applications_slug_key" ON "school_applications"("slug");
CREATE UNIQUE INDEX "school_applications_school_id_key" ON "school_applications"("school_id");
CREATE UNIQUE INDEX "school_applications_id_school_id_key" ON "school_applications"("id", "school_id");
CREATE INDEX "school_applications_status_updated_idx" ON "school_applications"("status", "updated_at");

CREATE TABLE "school_application_brandings" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "primary_color" VARCHAR(16) NOT NULL DEFAULT '#4F46E5',
  "secondary_color" VARCHAR(16) NOT NULL DEFAULT '#818CF8',
  "background_color" VARCHAR(16) NOT NULL DEFAULT '#FFFFFF',
  "dark_theme_enabled" BOOLEAN NOT NULL DEFAULT true,
  "logo_asset_key" VARCHAR(500), "android_icon_asset_key" VARCHAR(500),
  "adaptive_icon_asset_key" VARCHAR(500), "notification_icon_asset_key" VARCHAR(500),
  "iphone_icon_asset_key" VARCHAR(500), "splash_asset_key" VARCHAR(500),
  "login_background_asset_key" VARCHAR(500), "support_email" VARCHAR(254),
  "support_phone" VARCHAR(40), "branding_version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_application_brandings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_application_brandings_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_application_brandings_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "school_application_brandings_application_id_key" ON "school_application_brandings"("application_id");
CREATE UNIQUE INDEX "school_application_brandings_id_school_id_key" ON "school_application_brandings"("id", "school_id");

CREATE TABLE "school_application_configurations" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "application_version" VARCHAR(32) NOT NULL DEFAULT '1.0.0',
  "android_version_code" INTEGER NOT NULL DEFAULT 1,
  "api_base_url" VARCHAR(500) NOT NULL, "approved_start_url" VARCHAR(500) NOT NULL,
  "configuration_revision" INTEGER NOT NULL DEFAULT 1,
  "configuration_snapshot" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_application_configurations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_application_configurations_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_application_configurations_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "school_application_configurations_application_id_key" ON "school_application_configurations"("application_id");
CREATE UNIQUE INDEX "school_application_configurations_id_school_id_key" ON "school_application_configurations"("id", "school_id");

CREATE TABLE "school_application_features" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "feature_key" VARCHAR(80) NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_application_features_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_application_features_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_application_features_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "school_application_features_application_feature_key"
  ON "school_application_features"("application_id", "feature_key");
CREATE UNIQUE INDEX "school_application_features_id_school_id_key" ON "school_application_features"("id", "school_id");
CREATE INDEX "school_application_features_school_feature_enabled_idx"
  ON "school_application_features"("school_id", "feature_key", "enabled");

CREATE TABLE "application_identifiers" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "android_package" VARCHAR(255) NOT NULL,
  "pwa_stable_id" VARCHAR(255) NOT NULL, "reserved_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "application_identifiers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_identifiers_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "application_identifiers_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "application_identifiers_application_id_key" ON "application_identifiers"("application_id");
CREATE UNIQUE INDEX "application_identifiers_android_package_key" ON "application_identifiers"("android_package");
CREATE UNIQUE INDEX "application_identifiers_pwa_stable_id_key" ON "application_identifiers"("pwa_stable_id");
CREATE UNIQUE INDEX "application_identifiers_id_school_id_key" ON "application_identifiers"("id", "school_id");

CREATE TABLE "application_versions" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "version_name" VARCHAR(32) NOT NULL, "version_code" INTEGER NOT NULL,
  "branding_version" INTEGER NOT NULL DEFAULT 1, "configuration_revision" INTEGER NOT NULL DEFAULT 1,
  "snapshot" JSONB NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "application_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_versions_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "application_versions_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "application_versions_application_version_code_key" ON "application_versions"("application_id", "version_code");
CREATE UNIQUE INDEX "application_versions_id_school_id_key" ON "application_versions"("id", "school_id");

CREATE TABLE "android_signing_key_references" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "provider" VARCHAR(32) NOT NULL DEFAULT 'LOCAL_VPS',
  "encrypted_secret_key_ref" VARCHAR(500) NOT NULL,
  "certificate_fingerprint" CHAR(95) NOT NULL,
  "ownership_documented" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rotated_at" TIMESTAMPTZ(3),
  CONSTRAINT "android_signing_key_references_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "android_signing_key_references_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "android_signing_key_references_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "android_signing_key_references_application_id_key" ON "android_signing_key_references"("application_id");
CREATE UNIQUE INDEX "android_signing_key_references_id_school_id_key" ON "android_signing_key_references"("id", "school_id");

CREATE TABLE "android_builds" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL, "version_id" UUID NOT NULL,
  "status" "ApplicationBuildStatus" NOT NULL DEFAULT 'DRAFT', "source_commit" VARCHAR(64),
  "snapshot_hash" CHAR(64) NOT NULL, "build_started_at" TIMESTAMPTZ(3),
  "build_completed_at" TIMESTAMPTZ(3), "failure_reason" VARCHAR(1000),
  "signature_verified" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "android_builds_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "android_builds_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "android_builds_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "android_builds_version_fkey"
    FOREIGN KEY ("version_id", "school_id") REFERENCES "application_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "android_builds_id_school_id_key" ON "android_builds"("id", "school_id");
CREATE INDEX "android_builds_school_application_status_created_idx"
  ON "android_builds"("school_id", "application_id", "status", "created_at");

CREATE TABLE "android_build_artifacts" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "build_id" UUID NOT NULL,
  "relative_path" VARCHAR(500) NOT NULL, "file_size_bytes" BIGINT NOT NULL DEFAULT 0,
  "sha256" CHAR(64) NOT NULL, "certificate_fingerprint" CHAR(95) NOT NULL,
  "version_name" VARCHAR(32) NOT NULL, "version_code" INTEGER NOT NULL,
  "android_package" VARCHAR(255) NOT NULL, "released" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "android_build_artifacts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "android_build_artifacts_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "android_build_artifacts_build_fkey"
    FOREIGN KEY ("build_id", "school_id") REFERENCES "android_builds"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "android_build_artifacts_id_school_id_key" ON "android_build_artifacts"("id", "school_id");

CREATE TABLE "pwa_manifest_configurations" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "stable_id" VARCHAR(255) NOT NULL, "name" VARCHAR(200) NOT NULL,
  "short_name" VARCHAR(32) NOT NULL, "start_url" VARCHAR(500) NOT NULL,
  "scope" VARCHAR(500) NOT NULL, "theme_color" VARCHAR(16) NOT NULL,
  "background_color" VARCHAR(16) NOT NULL, "asset_version" INTEGER NOT NULL DEFAULT 1,
  "manifest_json" JSONB NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pwa_manifest_configurations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pwa_manifest_configurations_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "pwa_manifest_configurations_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "pwa_manifest_configurations_application_id_key" ON "pwa_manifest_configurations"("application_id");
CREATE UNIQUE INDEX "pwa_manifest_configurations_id_school_id_key" ON "pwa_manifest_configurations"("id", "school_id");

CREATE TABLE "pwa_generated_assets" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "asset_kind" VARCHAR(40) NOT NULL, "relative_path" VARCHAR(500) NOT NULL,
  "mime_type" VARCHAR(100) NOT NULL, "size_bytes" BIGINT NOT NULL DEFAULT 0,
  "sha256" CHAR(64) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pwa_generated_assets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pwa_generated_assets_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "pwa_generated_assets_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "pwa_generated_assets_application_kind_path_key"
  ON "pwa_generated_assets"("application_id", "asset_kind", "relative_path");
CREATE UNIQUE INDEX "pwa_generated_assets_id_school_id_key" ON "pwa_generated_assets"("id", "school_id");

CREATE TABLE "application_build_jobs" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "android_build_id" UUID, "build_type" "ApplicationBuildType" NOT NULL DEFAULT 'ANDROID',
  "queue_name" VARCHAR(80) NOT NULL, "bull_job_id" VARCHAR(120),
  "status" "ApplicationBuildStatus" NOT NULL DEFAULT 'QUEUED',
  "attempt_count" INTEGER NOT NULL DEFAULT 0, "idempotency_key" VARCHAR(128) NOT NULL,
  "payload_json" JSONB NOT NULL, "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3), "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "application_build_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_build_jobs_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "application_build_jobs_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "application_build_jobs_build_fkey"
    FOREIGN KEY ("android_build_id", "school_id") REFERENCES "android_builds"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "application_build_jobs_idempotency_key_key" ON "application_build_jobs"("idempotency_key");
CREATE UNIQUE INDEX "application_build_jobs_id_school_id_key" ON "application_build_jobs"("id", "school_id");
CREATE INDEX "application_build_jobs_school_status_created_idx"
  ON "application_build_jobs"("school_id", "status", "created_at");

CREATE TABLE "application_build_logs" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "build_id" UUID, "stage" VARCHAR(32) NOT NULL, "level" VARCHAR(16) NOT NULL DEFAULT 'INFO',
  "message" VARCHAR(2000) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "application_build_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_build_logs_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "application_build_logs_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "application_build_logs_build_fkey"
    FOREIGN KEY ("build_id", "school_id") REFERENCES "android_builds"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "application_build_logs_id_school_id_key" ON "application_build_logs"("id", "school_id");
CREATE INDEX "application_build_logs_school_build_created_idx"
  ON "application_build_logs"("school_id", "build_id", "created_at");

CREATE TABLE "application_previews" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID NOT NULL,
  "platform" VARCHAR(16) NOT NULL, "theme" VARCHAR(16) NOT NULL,
  "route_key" VARCHAR(80) NOT NULL, "preview_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "application_previews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_previews_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "application_previews_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "application_previews_application_platform_theme_route_key"
  ON "application_previews"("application_id", "platform", "theme", "route_key");
CREATE UNIQUE INDEX "application_previews_id_school_id_key" ON "application_previews"("id", "school_id");

CREATE TABLE "application_audit_events" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "application_id" UUID,
  "actor_id" UUID, "action" VARCHAR(100) NOT NULL, "entity_type" VARCHAR(100) NOT NULL,
  "entity_id" VARCHAR(128), "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "application_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_audit_events_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "application_audit_events_application_fkey"
    FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "application_audit_events_school_application_created_idx"
  ON "application_audit_events"("school_id", "application_id", "created_at");

ALTER TABLE "school_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_applications" FORCE ROW LEVEL SECURITY;
ALTER TABLE "school_application_brandings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_application_brandings" FORCE ROW LEVEL SECURITY;
ALTER TABLE "school_application_configurations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_application_configurations" FORCE ROW LEVEL SECURITY;
ALTER TABLE "school_application_features" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_application_features" FORCE ROW LEVEL SECURITY;
ALTER TABLE "application_identifiers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_identifiers" FORCE ROW LEVEL SECURITY;
ALTER TABLE "application_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_versions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "android_signing_key_references" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "android_signing_key_references" FORCE ROW LEVEL SECURITY;
ALTER TABLE "android_builds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "android_builds" FORCE ROW LEVEL SECURITY;
ALTER TABLE "android_build_artifacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "android_build_artifacts" FORCE ROW LEVEL SECURITY;
ALTER TABLE "pwa_manifest_configurations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pwa_manifest_configurations" FORCE ROW LEVEL SECURITY;
ALTER TABLE "pwa_generated_assets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pwa_generated_assets" FORCE ROW LEVEL SECURITY;
ALTER TABLE "application_build_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_build_jobs" FORCE ROW LEVEL SECURITY;
ALTER TABLE "application_build_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_build_logs" FORCE ROW LEVEL SECURITY;
ALTER TABLE "application_previews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_previews" FORCE ROW LEVEL SECURITY;
ALTER TABLE "application_audit_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_audit_events" FORCE ROW LEVEL SECURITY;

-- Platform administrators manage school applications; ordinary app transactions
-- remain tenant-scoped and cannot read or write another school's configuration.
CREATE POLICY "school_applications_platform_manage" ON "school_applications" FOR ALL TO arclivo_platform_admin
  USING (true) WITH CHECK (true);
CREATE POLICY "school_applications_app_platform_context" ON "school_applications" FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );

CREATE POLICY "school_application_brandings_tenant" ON "school_application_brandings" FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );
CREATE POLICY "school_application_brandings_platform" ON "school_application_brandings" FOR ALL TO arclivo_platform_admin
  USING (true) WITH CHECK (true);

DO $$
DECLARE tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'school_application_configurations',
    'school_application_features',
    'application_identifiers',
    'application_versions',
    'android_signing_key_references',
    'android_builds',
    'android_build_artifacts',
    'pwa_manifest_configurations',
    'pwa_generated_assets',
    'application_build_jobs',
    'application_build_logs',
    'application_previews',
    'application_audit_events'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid OR NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid OR NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)',
      tenant_table || '_tenant_isolation',
      tenant_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true)',
      tenant_table || '_platform_manage',
      tenant_table
    );
  END LOOP;
END $$;
