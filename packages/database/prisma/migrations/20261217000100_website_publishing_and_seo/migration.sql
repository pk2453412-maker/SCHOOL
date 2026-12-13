-- Phase 15: Website Publishing, Release Version Control, Rollback, Technical SEO & Analytics

ALTER TABLE "website_releases"
  ALTER COLUMN "status" TYPE VARCHAR(32),
  ADD COLUMN IF NOT EXISTS "change_summary" VARCHAR(600),
  ADD COLUMN IF NOT EXISTS "source_draft_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "validation_hash" CHAR(64),
  ADD COLUMN IF NOT EXISTS "approved_by" UUID,
  ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "published_by" UUID;

CREATE UNIQUE INDEX IF NOT EXISTS "website_releases_school_website_version_key"
  ON "website_releases"("school_id", "website_id", "version");

CREATE TABLE "website_release_assets" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "release_id" UUID NOT NULL,
  "file_asset_id" UUID NOT NULL,
  "usage_kind" VARCHAR(40) NOT NULL DEFAULT 'section',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_release_assets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_release_assets_unique" UNIQUE ("school_id", "release_id", "file_asset_id", "usage_kind"),
  CONSTRAINT "website_release_assets_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_release_assets_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_release_assets_asset_idx" ON "website_release_assets"("school_id", "file_asset_id");

CREATE TABLE "website_publication_approvals" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID NOT NULL,
  "validation_hash" CHAR(64) NOT NULL,
  "source_draft_version" INTEGER NOT NULL DEFAULT 1,
  "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  "submitted_by" UUID NOT NULL,
  "assigned_reviewer" UUID,
  "decided_by" UUID,
  "comment" VARCHAR(1000),
  "decided_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_publication_approvals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_publication_approvals_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "website_publication_approvals_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_publication_approvals_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_publication_approvals_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_publication_approvals_lookup_idx" ON "website_publication_approvals"("school_id", "website_id", "status", "created_at");
CREATE INDEX "website_publication_approvals_release_hash_idx" ON "website_publication_approvals"("school_id", "release_id", "validation_hash");

CREATE TABLE "website_publication_schedules" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID NOT NULL,
  "scheduled_for" TIMESTAMPTZ(3) NOT NULL,
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
  "scheduled_by" UUID NOT NULL,
  "cancelled_by" UUID,
  "cancel_reason" VARCHAR(300),
  "failure_reason" VARCHAR(500),
  "executed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_publication_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_publication_schedules_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "website_publication_schedules_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_publication_schedules_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_publication_schedules_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_publication_schedules_lookup_idx" ON "website_publication_schedules"("school_id", "website_id", "status", "scheduled_for");

CREATE TABLE "website_publication_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID,
  "event_type" VARCHAR(40) NOT NULL,
  "actor_id" UUID,
  "reason" VARCHAR(500),
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_publication_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_publication_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_publication_events_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_publication_events_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "website_publication_events_lookup_idx" ON "website_publication_events"("school_id", "website_id", "created_at");

CREATE TABLE "website_seo_settings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "display_title" VARCHAR(200) NOT NULL DEFAULT '',
  "title_template" VARCHAR(120) NOT NULL DEFAULT '%s',
  "default_description" VARCHAR(320),
  "default_language" VARCHAR(16) NOT NULL DEFAULT 'en',
  "default_og_image_asset_id" UUID,
  "favicon_asset_id" UUID,
  "allow_search_indexing" BOOLEAN NOT NULL DEFAULT true,
  "organization_type" VARCHAR(48) NOT NULL DEFAULT 'School',
  "robots_rules" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "social_metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_seo_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_seo_settings_school_unique" UNIQUE ("school_id"),
  CONSTRAINT "website_seo_settings_website_unique" UNIQUE ("website_id"),
  CONSTRAINT "website_seo_settings_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_seo_settings_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "website_page_seo" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "website_page_id" UUID NOT NULL,
  "seo_title" VARCHAR(200),
  "meta_description" VARCHAR(320),
  "canonical_path" VARCHAR(200),
  "no_index" BOOLEAN NOT NULL DEFAULT false,
  "no_follow" BOOLEAN NOT NULL DEFAULT false,
  "og_title" VARCHAR(200),
  "og_description" VARCHAR(320),
  "og_image_asset_id" UUID,
  "structured_data_kind" VARCHAR(48) NOT NULL DEFAULT 'WebPage',
  "alternate_languages" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_page_seo_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_page_seo_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "website_page_seo_page_unique" UNIQUE ("website_page_id"),
  CONSTRAINT "website_page_seo_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_page_seo_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_page_seo_page_fkey" FOREIGN KEY ("website_page_id", "school_id") REFERENCES "website_pages"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_page_seo_lookup_idx" ON "website_page_seo"("school_id", "website_id");

CREATE TABLE "website_redirects" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "source_path" VARCHAR(240) NOT NULL,
  "destination" VARCHAR(400) NOT NULL,
  "status_code" SMALLINT NOT NULL DEFAULT 301,
  "is_enabled" BOOLEAN NOT NULL DEFAULT true,
  "reason" VARCHAR(300),
  "created_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_redirects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_redirects_source_unique" UNIQUE ("school_id", "source_path"),
  CONSTRAINT "website_redirects_status_check" CHECK ("status_code" IN (301, 302, 307, 308)),
  CONSTRAINT "website_redirects_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_redirects_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_redirects_enabled_idx" ON "website_redirects"("school_id", "website_id", "is_enabled");

CREATE TABLE "website_verification_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "provider" VARCHAR(32) NOT NULL,
  "method" VARCHAR(24) NOT NULL,
  "verification_token" VARCHAR(256) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'CONFIGURED',
  "created_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_verification_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_verification_records_unique" UNIQUE ("school_id", "website_id", "provider", "method"),
  CONSTRAINT "website_verification_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_verification_records_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "website_seo_audits" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID,
  "score" SMALLINT NOT NULL,
  "category_scores" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "blocking_errors" INTEGER NOT NULL DEFAULT 0,
  "warnings_count" INTEGER NOT NULL DEFAULT 0,
  "passed_checks" INTEGER NOT NULL DEFAULT 0,
  "triggered_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_seo_audits_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_seo_audits_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "website_seo_audits_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_seo_audits_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_seo_audits_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "website_seo_audits_lookup_idx" ON "website_seo_audits"("school_id", "website_id", "created_at");

CREATE TABLE "website_seo_issues" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "audit_id" UUID NOT NULL,
  "severity" VARCHAR(16) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "code" VARCHAR(64) NOT NULL,
  "page_slug" VARCHAR(160),
  "message" VARCHAR(500) NOT NULL,
  "remediation" VARCHAR(500),
  CONSTRAINT "website_seo_issues_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_seo_issues_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_seo_issues_audit_fkey" FOREIGN KEY ("audit_id", "school_id") REFERENCES "website_seo_audits"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_seo_issues_lookup_idx" ON "website_seo_issues"("school_id", "audit_id", "severity");

CREATE TABLE "website_link_checks" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "source_slug" VARCHAR(160) NOT NULL,
  "target_href" VARCHAR(400) NOT NULL,
  "link_kind" VARCHAR(24) NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "http_status" SMALLINT,
  "checked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_link_checks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_link_checks_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_link_checks_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_link_checks_lookup_idx" ON "website_link_checks"("school_id", "website_id", "status", "checked_at");

CREATE TABLE "website_health_snapshots" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID,
  "release_activated" BOOLEAN NOT NULL DEFAULT false,
  "routing_available" BOOLEAN NOT NULL DEFAULT false,
  "https_verified" BOOLEAN NOT NULL DEFAULT false,
  "health_checks_ok" BOOLEAN NOT NULL DEFAULT false,
  "details" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "checked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_health_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_health_snapshots_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_health_snapshots_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_health_snapshots_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "website_health_snapshots_lookup_idx" ON "website_health_snapshots"("school_id", "website_id", "checked_at");

CREATE TABLE "website_analytics_daily" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "metric_date" DATE NOT NULL,
  "page_path" VARCHAR(200) NOT NULL,
  "device_category" VARCHAR(16) NOT NULL DEFAULT 'desktop',
  "referrer_domain" VARCHAR(120),
  "page_views" INTEGER NOT NULL DEFAULT 0,
  "enquiry_submissions" INTEGER NOT NULL DEFAULT 0,
  "contact_submissions" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "website_analytics_daily_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_analytics_daily_unique" UNIQUE ("school_id", "website_id", "metric_date", "page_path", "device_category"),
  CONSTRAINT "website_analytics_daily_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_analytics_daily_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_analytics_daily_lookup_idx" ON "website_analytics_daily"("school_id", "website_id", "metric_date");

CREATE TABLE "website_performance_snapshots" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "measurement_mode" VARCHAR(24) NOT NULL DEFAULT 'synthetic',
  "page_path" VARCHAR(200) NOT NULL,
  "ttfb_ms" INTEGER,
  "lcp_ms" INTEGER,
  "cls_score" DOUBLE PRECISION,
  "inp_ms" INTEGER,
  "html_bytes" INTEGER,
  "js_bytes" INTEGER,
  "measured_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_performance_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_performance_snapshots_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_performance_snapshots_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "website_performance_snapshots_lookup_idx" ON "website_performance_snapshots"("school_id", "website_id", "measured_at");

CREATE TABLE "publication_outbox_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID,
  "event_type" VARCHAR(64) NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "attempts" SMALLINT NOT NULL DEFAULT 0,
  "last_error" VARCHAR(400),
  "processed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "publication_outbox_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "publication_outbox_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "publication_outbox_events_website_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "publication_outbox_events_release_fkey" FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "publication_outbox_events_lookup_idx" ON "publication_outbox_events"("school_id", "status", "created_at");

-- Row-Level Security (strict tenant isolation + platform scope)
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'website_release_assets',
    'website_publication_approvals',
    'website_publication_schedules',
    'website_publication_events',
    'website_seo_settings',
    'website_page_seo',
    'website_redirects',
    'website_verification_records',
    'website_seo_audits',
    'website_seo_issues',
    'website_link_checks',
    'website_health_snapshots',
    'website_analytics_daily',
    'website_performance_snapshots',
    'publication_outbox_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_isolation ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_tenant_isolation ON %I USING (current_setting(''app.current_platform_user_id'', true) IS NOT NULL OR "school_id"::text = current_setting(''app.current_school_id'', true)) WITH CHECK (current_setting(''app.current_platform_user_id'', true) IS NOT NULL OR "school_id"::text = current_setting(''app.current_school_id'', true))',
      t, t
    );
  END LOOP;
END $$;

-- Public-read RLS policies only on public SEO, redirect & verification routing metadata
CREATE POLICY "website_seo_settings_public_read" ON "website_seo_settings" FOR SELECT USING (
  current_setting('app.public_website_resolution', true) = 'enabled'
  AND "school_id"::text = current_setting('app.current_school_id', true)
);
CREATE POLICY "website_page_seo_public_read" ON "website_page_seo" FOR SELECT USING (
  current_setting('app.public_website_resolution', true) = 'enabled'
  AND "school_id"::text = current_setting('app.current_school_id', true)
);
CREATE POLICY "website_redirects_public_read" ON "website_redirects" FOR SELECT USING (
  current_setting('app.public_website_resolution', true) = 'enabled'
  AND "school_id"::text = current_setting('app.current_school_id', true)
  AND "is_enabled" = true
);
CREATE POLICY "website_verification_records_public_read" ON "website_verification_records" FOR SELECT USING (
  current_setting('app.public_website_resolution', true) = 'enabled'
  AND "school_id"::text = current_setting('app.current_school_id', true)
);

-- Seed Phase 15 website publishing & SEO permissions
INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'school.website.request_publication', 'Request Website Publication', 'Allows submitting website releases for publication review.', 'school.website', 'request_publication', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.approve_publication', 'Approve Website Publication', 'Allows approving candidate website releases.', 'school.website', 'approve_publication', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.schedule_publication', 'Schedule Website Publication', 'Allows scheduling future website releases.', 'school.website', 'schedule_publication', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.rollback', 'Rollback Website Release', 'Allows rolling back active website to an eligible historical release.', 'school.website', 'rollback', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.unpublish', 'Unpublish School Website', 'Allows temporarily taking a published school website offline.', 'school.website', 'unpublish', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.view_versions', 'View Website Releases', 'Allows inspecting release version history and comparisons.', 'school.website', 'view_versions', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.manage_seo', 'Manage Website SEO', 'Allows configuring website SEO metadata, sitemaps, and audits.', 'school.website', 'manage_seo', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.manage_redirects', 'Manage Website Redirects', 'Allows creating and disabling URL redirects.', 'school.website', 'manage_redirects', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.manage_verification', 'Manage Search Verification', 'Allows configuring Google/Bing website verification tokens.', 'school.website', 'manage_verification', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.view_analytics', 'View Website Analytics', 'Allows viewing aggregated website traffic and health telemetry.', 'school.website', 'view_analytics', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.publish', 'Platform Publish Websites', 'Allows authorized platform admins to publish school websites.', 'platform.websites', 'publish', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.approve', 'Platform Approve Releases', 'Allows authorized platform admins to approve candidate releases.', 'platform.websites', 'approve', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.rollback', 'Platform Rollback Releases', 'Allows authorized platform admins to trigger safe release rollbacks.', 'platform.websites', 'rollback', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.unpublish', 'Platform Unpublish Websites', 'Allows authorized platform admins to unpublish websites.', 'platform.websites', 'unpublish', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.manage_seo', 'Platform Manage SEO', 'Allows inspecting and assisting with website SEO metadata.', 'platform.websites', 'manage_seo', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.manage_redirects', 'Platform Manage Redirects', 'Allows inspecting and configuring website URL redirects.', 'platform.websites', 'manage_redirects', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.view_analytics', 'Platform View Website Analytics', 'Allows inspecting website analytics aggregates.', 'platform.websites', 'view_analytics', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.website.request_publication', 'school.website.approve_publication', 'school.website.schedule_publication',
    'school.website.rollback', 'school.website.unpublish', 'school.website.view_versions',
    'school.website.manage_seo', 'school.website.manage_redirects', 'school.website.manage_verification', 'school.website.view_analytics'
  )
WHERE role."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN') AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.website.request_publication', 'school.website.view_versions',
    'school.website.manage_seo', 'school.website.manage_redirects', 'school.website.manage_verification', 'school.website.view_analytics'
  )
WHERE role."key" = 'WEBSITE_MANAGER' AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'platform.websites.publish', 'platform.websites.approve', 'platform.websites.rollback', 'platform.websites.unpublish',
    'platform.websites.manage_seo', 'platform.websites.manage_redirects', 'platform.websites.view_analytics'
  )
WHERE role."key" = 'SUPER_ADMIN' AND role."context" = 'PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "context" = 'PLATFORM' AND "scope_key" = 'PLATFORM';
