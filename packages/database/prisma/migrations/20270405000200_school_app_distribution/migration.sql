-- White-label distribution and immutable release history.
-- CreateEnum
CREATE TYPE "ApplicationPlatform" AS ENUM ('ANDROID', 'IPHONE_PWA');

-- CreateEnum
CREATE TYPE "ApplicationReleaseStatus" AS ENUM ('DRAFT', 'BUILD_REQUIRED', 'VALIDATING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'SUPERSEDED', 'WITHDRAWN', 'FAILED');

-- CreateEnum
CREATE TYPE "ApplicationDownloadEventType" AS ENUM ('DOWNLOAD_PAGE_VIEW', 'ANDROID_DOWNLOAD_REQUESTED', 'ANDROID_TRANSFER_STARTED', 'ANDROID_TRANSFER_FAILED', 'IPHONE_INSTALL_PAGE_VIEW', 'PWA_STANDALONE_LAUNCH', 'FIRST_AUTHENTICATED_ACTIVATION', 'UPDATE_CHECK', 'POST_UPDATE_USAGE');

-- CreateEnum
CREATE TYPE "ApplicationUpdatePolicy" AS ENUM ('OPTIONAL', 'REQUIRED', 'BLOCKED');

-- CreateTable
CREATE TABLE "school_application_releases" (
    "id" UUID NOT NULL,
    "release_identifier" VARCHAR(120) NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "platform" "ApplicationPlatform" NOT NULL,
    "status" "ApplicationReleaseStatus" NOT NULL DEFAULT 'DRAFT',
    "version_name" VARCHAR(32) NOT NULL,
    "version_code" INTEGER,
    "android_build_id" UUID,
    "android_artifact_id" UUID,
    "pwa_asset_version" INTEGER,
    "release_notes" JSONB NOT NULL DEFAULT '[]',
    "immutable_snapshot" JSONB NOT NULL,
    "verification_results" JSONB NOT NULL DEFAULT '[]',
    "verification_passed" BOOLEAN NOT NULL DEFAULT false,
    "scheduled_at" TIMESTAMPTZ(3),
    "approved_at" TIMESTAMPTZ(3),
    "approved_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(3),
    "published_by_user_id" UUID,
    "withdrawn_at" TIMESTAMPTZ(3),
    "withdrawal_reason" VARCHAR(500),
    "lock_version" INTEGER NOT NULL DEFAULT 0,
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "school_application_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_release_approvals" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "release_id" UUID NOT NULL,
    "approved" BOOLEAN NOT NULL,
    "decision_note" VARCHAR(500),
    "verification_hash" CHAR(64) NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_release_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_distribution_configurations" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "active_android_release_id" UUID,
    "active_iphone_release_id" UUID,
    "public_downloads_enabled" BOOLEAN NOT NULL DEFAULT true,
    "powered_by_enabled" BOOLEAN NOT NULL DEFAULT true,
    "privacy_policy_url" VARCHAR(500),
    "terms_url" VARCHAR(500),
    "retention_days" INTEGER NOT NULL DEFAULT 365,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "application_distribution_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_download_links" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "release_id" UUID NOT NULL,
    "platform" "ApplicationPlatform" NOT NULL,
    "public_ref" VARCHAR(96) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_download_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_download_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "release_id" UUID,
    "event_type" "ApplicationDownloadEventType" NOT NULL,
    "platform" "ApplicationPlatform",
    "outcome" VARCHAR(32),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "application_download_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_installation_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "platform" "ApplicationPlatform" NOT NULL,
    "observed_event" VARCHAR(48) NOT NULL,
    "version_code" INTEGER,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "application_installation_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_version_policies" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "platform" "ApplicationPlatform" NOT NULL,
    "minimum_supported_version_code" INTEGER NOT NULL DEFAULT 1,
    "policy" "ApplicationUpdatePolicy" NOT NULL DEFAULT 'OPTIONAL',
    "support_message" VARCHAR(500),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "application_version_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_update_notifications" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "platform" "ApplicationPlatform" NOT NULL,
    "version_code" INTEGER,
    "message" VARCHAR(500) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_update_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_rollouts" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "target_source_revision" VARCHAR(80) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "release_notes" JSONB NOT NULL DEFAULT '[]',
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_rollouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_rollout_targets" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "rollout_id" UUID NOT NULL,
    "release_id" UUID,
    "platform" "ApplicationPlatform" NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "error_code" VARCHAR(80),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "application_rollout_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_release_history" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "release_id" UUID NOT NULL,
    "from_status" "ApplicationReleaseStatus",
    "to_status" "ApplicationReleaseStatus" NOT NULL,
    "actor_user_id" UUID,
    "reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_release_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_qr_codes" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "purpose" VARCHAR(32) NOT NULL,
    "target_url" VARCHAR(500) NOT NULL,
    "svg_relative_path" VARCHAR(500) NOT NULL,
    "png_relative_path" VARCHAR(500) NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_qr_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_usage_summaries" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "summary_date" DATE NOT NULL,
    "metrics" JSONB NOT NULL DEFAULT '{}',
    "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_usage_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "school_application_releases_release_identifier_key" ON "school_application_releases"("release_identifier");

-- CreateIndex
CREATE INDEX "school_application_releases_school_id_application_id_platfo_idx" ON "school_application_releases"("school_id", "application_id", "platform", "status", "created_at");

-- CreateIndex
CREATE INDEX "school_application_releases_application_id_platform_status__idx" ON "school_application_releases"("application_id", "platform", "status", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "school_application_releases_id_school_id_key" ON "school_application_releases"("id", "school_id");

-- CreateIndex
CREATE UNIQUE INDEX "school_application_releases_application_id_platform_version_key" ON "school_application_releases"("application_id", "platform", "version_code");

-- CreateIndex
CREATE INDEX "application_release_approvals_school_id_release_id_created__idx" ON "application_release_approvals"("school_id", "release_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "application_release_approvals_release_id_actor_user_id_key" ON "application_release_approvals"("release_id", "actor_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_distribution_configurations_application_id_key" ON "application_distribution_configurations"("application_id");

-- CreateIndex
CREATE INDEX "application_distribution_configurations_school_id_idx" ON "application_distribution_configurations"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_distribution_configurations_application_id_scho_key" ON "application_distribution_configurations"("application_id", "school_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_download_links_public_ref_key" ON "application_download_links"("public_ref");

-- CreateIndex
CREATE INDEX "application_download_links_school_id_application_id_platfor_idx" ON "application_download_links"("school_id", "application_id", "platform", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "application_download_links_id_school_id_key" ON "application_download_links"("id", "school_id");

-- CreateIndex
CREATE INDEX "application_download_events_school_id_application_id_event__idx" ON "application_download_events"("school_id", "application_id", "event_type", "occurred_at");

-- CreateIndex
CREATE INDEX "application_installation_events_school_id_application_id_pl_idx" ON "application_installation_events"("school_id", "application_id", "platform", "occurred_at");

-- CreateIndex
CREATE INDEX "application_version_policies_school_id_idx" ON "application_version_policies"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_version_policies_application_id_platform_key" ON "application_version_policies"("application_id", "platform");

-- CreateIndex
CREATE INDEX "application_update_notifications_school_id_application_id_p_idx" ON "application_update_notifications"("school_id", "application_id", "platform", "active");

-- CreateIndex
CREATE INDEX "application_rollouts_school_id_status_created_at_idx" ON "application_rollouts"("school_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "application_rollouts_id_school_id_key" ON "application_rollouts"("id", "school_id");

-- CreateIndex
CREATE INDEX "application_rollout_targets_school_id_status_idx" ON "application_rollout_targets"("school_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "application_rollout_targets_rollout_id_platform_key" ON "application_rollout_targets"("rollout_id", "platform");

-- CreateIndex
CREATE INDEX "application_release_history_school_id_application_id_create_idx" ON "application_release_history"("school_id", "application_id", "created_at");

-- CreateIndex
CREATE INDEX "application_qr_codes_school_id_idx" ON "application_qr_codes"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_qr_codes_application_id_purpose_key" ON "application_qr_codes"("application_id", "purpose");

-- CreateIndex
CREATE INDEX "application_usage_summaries_school_id_summary_date_idx" ON "application_usage_summaries"("school_id", "summary_date");

-- CreateIndex
CREATE UNIQUE INDEX "application_usage_summaries_application_id_summary_date_key" ON "application_usage_summaries"("application_id", "summary_date");

-- AddForeignKey
ALTER TABLE "school_application_releases" ADD CONSTRAINT "school_application_releases_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_application_releases" ADD CONSTRAINT "school_application_releases_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_application_releases" ADD CONSTRAINT "school_application_releases_android_build_id_school_id_fkey" FOREIGN KEY ("android_build_id", "school_id") REFERENCES "android_builds"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_application_releases" ADD CONSTRAINT "school_application_releases_android_artifact_id_school_id_fkey" FOREIGN KEY ("android_artifact_id", "school_id") REFERENCES "android_build_artifacts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_release_approvals" ADD CONSTRAINT "application_release_approvals_release_id_school_id_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "school_application_releases"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_distribution_configurations" ADD CONSTRAINT "application_distribution_configurations_application_id_sch_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_download_links" ADD CONSTRAINT "application_download_links_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_download_links" ADD CONSTRAINT "application_download_links_release_id_school_id_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "school_application_releases"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_download_events" ADD CONSTRAINT "application_download_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_download_events" ADD CONSTRAINT "application_download_events_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_installation_events" ADD CONSTRAINT "application_installation_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_installation_events" ADD CONSTRAINT "application_installation_events_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_version_policies" ADD CONSTRAINT "application_version_policies_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_update_notifications" ADD CONSTRAINT "application_update_notifications_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_rollouts" ADD CONSTRAINT "application_rollouts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_rollouts" ADD CONSTRAINT "application_rollouts_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_rollout_targets" ADD CONSTRAINT "application_rollout_targets_rollout_id_school_id_fkey" FOREIGN KEY ("rollout_id", "school_id") REFERENCES "application_rollouts"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_rollout_targets" ADD CONSTRAINT "application_rollout_targets_release_id_school_id_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "school_application_releases"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_release_history" ADD CONSTRAINT "application_release_history_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_release_history" ADD CONSTRAINT "application_release_history_release_id_school_id_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "school_application_releases"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_qr_codes" ADD CONSTRAINT "application_qr_codes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_qr_codes" ADD CONSTRAINT "application_qr_codes_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_usage_summaries" ADD CONSTRAINT "application_usage_summaries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_usage_summaries" ADD CONSTRAINT "application_usage_summaries_application_id_school_id_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "school_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;
-- A single currently published release may exist for each platform.
CREATE UNIQUE INDEX school_application_release_one_published
  ON school_application_releases (application_id, platform) WHERE status = 'PUBLISHED';
CREATE UNIQUE INDEX school_application_release_scope
  ON school_application_releases (id, school_id, application_id);
ALTER TABLE application_distribution_configurations
  ADD CONSTRAINT distribution_android_scope FOREIGN KEY (active_android_release_id, school_id, application_id)
    REFERENCES school_application_releases (id, school_id, application_id),
  ADD CONSTRAINT distribution_iphone_scope FOREIGN KEY (active_iphone_release_id, school_id, application_id)
    REFERENCES school_application_releases (id, school_id, application_id);
ALTER TABLE application_download_events ADD CONSTRAINT download_event_release_scope
  FOREIGN KEY (release_id, school_id, application_id)
  REFERENCES school_application_releases (id, school_id, application_id);
ALTER TABLE school_application_releases ADD CONSTRAINT release_platform_fields CHECK (
  (platform = 'ANDROID' AND version_code IS NOT NULL AND version_code BETWEEN 1 AND 2100000000
    AND android_build_id IS NOT NULL AND android_artifact_id IS NOT NULL AND pwa_asset_version IS NULL)
  OR (platform = 'IPHONE_PWA' AND pwa_asset_version IS NOT NULL AND pwa_asset_version > 0
    AND android_build_id IS NULL AND android_artifact_id IS NULL AND version_code IS NULL)
);
ALTER TABLE school_application_releases ADD CONSTRAINT release_verification_required CHECK (
  status NOT IN ('APPROVED', 'SCHEDULED', 'PUBLISHED', 'SUPERSEDED')
  OR (verification_passed AND approved_at IS NOT NULL AND approved_by_user_id IS NOT NULL)
);

CREATE FUNCTION protect_school_application_release_snapshot() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF ROW(NEW.id, NEW.school_id, NEW.application_id, NEW.platform, NEW.release_identifier, NEW.version_name,
    NEW.version_code, NEW.android_build_id, NEW.android_artifact_id, NEW.pwa_asset_version, NEW.release_notes,
    NEW.immutable_snapshot, NEW.created_by_user_id, NEW.created_at) IS DISTINCT FROM
    ROW(OLD.id, OLD.school_id, OLD.application_id, OLD.platform, OLD.release_identifier, OLD.version_name,
    OLD.version_code, OLD.android_build_id, OLD.android_artifact_id, OLD.pwa_asset_version, OLD.release_notes,
    OLD.immutable_snapshot, OLD.created_by_user_id, OLD.created_at)
    OR (OLD.approved_at IS NOT NULL AND ROW(NEW.verification_results, NEW.verification_passed, NEW.approved_at, NEW.approved_by_user_id)
      IS DISTINCT FROM ROW(OLD.verification_results, OLD.verification_passed, OLD.approved_at, OLD.approved_by_user_id))
  THEN RAISE EXCEPTION 'Release snapshots and approved evidence are immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_school_application_release_snapshot
  BEFORE UPDATE ON school_application_releases FOR EACH ROW
  EXECUTE FUNCTION protect_school_application_release_snapshot();

DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY[
    'school_application_releases', 'application_release_approvals', 'application_distribution_configurations',
    'application_download_links', 'application_download_events', 'application_installation_events',
    'application_version_policies', 'application_update_notifications', 'application_rollouts',
    'application_rollout_targets', 'application_release_history', 'application_qr_codes', 'application_usage_summaries'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I TO arclivo_app', relation_name);
    EXECUTE format(
      'CREATE POLICY platform_select_insert ON %I FOR SELECT TO arclivo_app USING (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)', relation_name);
    EXECUTE format(
      'CREATE POLICY platform_insert ON %I FOR INSERT TO arclivo_app WITH CHECK (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)', relation_name);
    EXECUTE format('CREATE POLICY operator_read ON %I FOR SELECT TO arclivo_platform_admin USING (true)', relation_name);
    EXECUTE format('GRANT SELECT ON TABLE %I TO arclivo_platform_admin, arclivo_backup', relation_name);
    IF relation_name NOT IN ('application_release_approvals', 'application_release_history', 'application_download_events', 'application_installation_events') THEN
      EXECUTE format('GRANT UPDATE ON TABLE %I TO arclivo_app', relation_name);
      EXECUTE format(
        'CREATE POLICY platform_update ON %I FOR UPDATE TO arclivo_app USING (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL) WITH CHECK (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)', relation_name);
    END IF;
    IF relation_name NOT IN ('application_release_approvals', 'application_download_links', 'application_rollouts', 'application_rollout_targets') THEN
      EXECUTE format(
        'CREATE POLICY tenant_read ON %I FOR SELECT TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', relation_name);
    END IF;
    IF relation_name IN ('application_download_events', 'application_installation_events') THEN
      EXECUTE format(
        'CREATE POLICY tenant_event_insert ON %I FOR INSERT TO arclivo_app WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', relation_name);
    END IF;
  END LOOP;
END;
$$;
REVOKE UPDATE, DELETE ON application_release_history, application_release_approvals FROM arclivo_app;

GRANT SELECT, INSERT, UPDATE ON school_applications, school_application_brandings,
  school_application_configurations, school_application_features, application_identifiers,
  application_versions, android_signing_key_references, android_builds, android_build_artifacts,
  pwa_manifest_configurations, pwa_generated_assets, application_build_jobs, application_build_logs,
  application_previews, application_audit_events TO arclivo_app;
GRANT SELECT ON school_applications, school_application_brandings, school_application_configurations,
  school_application_features, application_identifiers, application_versions, android_signing_key_references,
  android_builds, android_build_artifacts, pwa_manifest_configurations, pwa_generated_assets,
  application_build_jobs, application_build_logs, application_previews, application_audit_events TO arclivo_backup;

INSERT INTO permissions (id, key, display_name, description, module, action,
  allowed_scopes, contexts, risk, delegable, status, created_at, updated_at)
SELECT gen_random_uuid(), 'platform.mobile.' || action, label, label, 'platform.mobile', action,
  ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], risk::"PermissionRisk", false,
  'IMPLEMENTED', now(), now()
FROM (VALUES
  ('manage_releases', 'Prepare and validate school app releases', 'HIGH'),
  ('approve', 'Approve school app releases', 'HIGH'),
  ('publish', 'Publish school app releases', 'HIGH'),
  ('withdraw', 'Withdraw school app releases', 'HIGH'),
  ('analytics', 'View school app distribution aggregates', 'LOW')
) definitions(action, label, risk)
ON CONFLICT (key) DO NOTHING;
INSERT INTO role_permissions (id, role_id, permission_id, allowed_scopes, created_at)
SELECT gen_random_uuid(), roles.id, permissions.id, ARRAY['PLATFORM'::"AuthorizationScope"], now()
FROM roles CROSS JOIN permissions
WHERE roles.key = 'SUPER_ADMIN' AND permissions.key IN (
  'platform.mobile.manage_releases', 'platform.mobile.approve', 'platform.mobile.publish',
  'platform.mobile.withdraw', 'platform.mobile.analytics'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;
UPDATE authorization_versions SET version = version + 1, updated_at = now();
