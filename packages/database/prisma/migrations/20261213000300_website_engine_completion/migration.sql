CREATE TYPE "WebsitePublicationStatus" AS ENUM ('UNPUBLISHED', 'PUBLISHED', 'SUSPENDED');
CREATE TYPE "WebsiteMediaConsentStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'VERIFIED', 'REVOKED');

ALTER TABLE "websites"
  ADD COLUMN "publication_status" "WebsitePublicationStatus" NOT NULL DEFAULT 'UNPUBLISHED',
  ADD COLUMN "current_draft_release_id" UUID,
  ADD COLUMN "primary_domain_id" UUID,
  ADD COLUMN "is_default" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "published_at" TIMESTAMPTZ(3);

ALTER TABLE "website_pages"
  ADD COLUMN "page_type" VARCHAR(64) NOT NULL DEFAULT 'standard',
  ADD COLUMN "layout" VARCHAR(32) NOT NULL DEFAULT 'standard',
  ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "is_system" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "website_pages_layout_check"
    CHECK ("layout" IN ('standard', 'narrow', 'landing', 'sidebar', 'hero-first', 'grid', 'editorial'));

ALTER TABLE "website_releases"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "label" VARCHAR(120);

ALTER TABLE "website_preview_tokens"
  ADD COLUMN "revoked_by" UUID,
  ADD COLUMN "revoke_reason" VARCHAR(200);

CREATE TABLE "website_template_versions" (
  "id" UUID NOT NULL,
  "template_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "configuration" JSONB NOT NULL,
  "is_published" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_template_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_template_versions_template_version_key" UNIQUE ("template_id", "version"),
  CONSTRAINT "website_template_versions_template_fkey"
    FOREIGN KEY ("template_id") REFERENCES "website_templates"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "website_publications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "release_id" UUID NOT NULL,
  "action" VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
  "published_by" UUID,
  "notes" VARCHAR(500),
  "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_publications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_publications_action_check" CHECK ("action" IN ('PUBLISHED', 'UNPUBLISHED', 'ROLLED_BACK')),
  CONSTRAINT "website_publications_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_publications_website_fkey"
    FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_publications_release_fkey"
    FOREIGN KEY ("release_id", "school_id") REFERENCES "website_releases"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "website_publications_lookup_idx"
  ON "website_publications"("school_id", "website_id", "published_at");

CREATE TABLE "website_media_references" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "page_id" UUID,
  "file_asset_id" UUID NOT NULL,
  "usage_kind" VARCHAR(32) NOT NULL DEFAULT 'section',
  "approved_for_public" BOOLEAN NOT NULL DEFAULT false,
  "consent_status" "WebsiteMediaConsentStatus" NOT NULL DEFAULT 'PENDING',
  "alt_text" VARCHAR(300),
  "variants" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_by" UUID,
  "approved_by" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_media_references_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_media_references_unique" UNIQUE ("school_id", "website_id", "file_asset_id", "usage_kind"),
  CONSTRAINT "website_media_references_usage_check"
    CHECK ("usage_kind" IN ('logo', 'favicon', 'hero', 'gallery', 'section', 'seo', 'document')),
  CONSTRAINT "website_media_references_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_media_references_website_fkey"
    FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_media_references_page_fkey"
    FOREIGN KEY ("page_id", "school_id") REFERENCES "website_pages"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_media_references_asset_fkey"
    FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "website_media_references_approved_idx"
  ON "website_media_references"("school_id", "website_id", "approved_for_public");
CREATE INDEX "website_media_references_asset_idx"
  ON "website_media_references"("school_id", "file_asset_id");

CREATE TABLE "website_designer_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "platform_membership_id" UUID NOT NULL,
  "assigned_by_membership_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  CONSTRAINT "website_designer_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_designer_assignments_unique" UNIQUE ("website_id", "platform_membership_id"),
  CONSTRAINT "website_designer_assignments_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_designer_assignments_website_fkey"
    FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_designer_assignments_membership_fkey"
    FOREIGN KEY ("platform_membership_id") REFERENCES "platform_memberships"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_designer_assignments_assigner_fkey"
    FOREIGN KEY ("assigned_by_membership_id") REFERENCES "platform_memberships"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "website_designer_assignments_member_idx"
  ON "website_designer_assignments"("platform_membership_id", "is_active");

ALTER TABLE "websites"
  ADD CONSTRAINT "websites_draft_release_fkey"
    FOREIGN KEY ("current_draft_release_id", "school_id") REFERENCES "website_releases"("id", "school_id")
    ON DELETE NO ACTION ON UPDATE CASCADE,
  ADD CONSTRAINT "websites_primary_domain_fkey"
    FOREIGN KEY ("primary_domain_id", "school_id") REFERENCES "domains"("id", "school_id")
    ON DELETE NO ACTION ON UPDATE CASCADE;

ALTER TABLE "website_templates" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_releases" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_preview_tokens" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_template_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_template_versions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_publications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_publications" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_media_references" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_media_references" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_designer_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_designer_assignments" FORCE ROW LEVEL SECURITY;

GRANT SELECT ON "website_template_versions" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON "website_publications", "website_media_references", "website_designer_assignments" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "website_templates", "website_template_versions", "website_releases",
  "website_preview_tokens", "website_publications", "website_media_references",
  "website_designer_assignments"
TO arclivo_migrator, arclivo_platform_admin;
GRANT SELECT ON
  "website_templates", "website_template_versions", "website_releases",
  "website_preview_tokens", "website_publications", "website_media_references",
  "website_designer_assignments"
TO arclivo_backup;

CREATE POLICY "website_template_versions_platform_access" ON "website_template_versions" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

DO $$
DECLARE
  tenant_table TEXT;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY['website_publications', 'website_media_references'] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      tenant_table || '_tenant_access', tenant_table
    );
  END LOOP;
END $$;

DO $$
DECLARE
  platform_table TEXT;
BEGIN
  FOREACH platform_table IN ARRAY ARRAY[
    'websites', 'website_settings', 'website_themes', 'website_pages',
    'website_navigation', 'website_revisions', 'website_publications',
    'website_media_references', 'website_designer_assignments'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL) WITH CHECK (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)',
      platform_table || '_platform_access', platform_table
    );
  END LOOP;
END $$;

DO $$
DECLARE
  admin_table TEXT;
BEGIN
  FOREACH admin_table IN ARRAY ARRAY[
    'website_templates', 'website_template_versions', 'website_releases',
    'website_preview_tokens', 'website_publications', 'website_media_references',
    'website_designer_assignments'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true)',
      admin_table || '_platform_admin_access', admin_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true)',
      admin_table || '_migrator_access', admin_table
    );
  END LOOP;
END $$;

CREATE POLICY "websites_public_domain_resolution" ON "websites" FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.public_domain_resolution', true), '') = 'enabled');

CREATE POLICY "website_pages_public_domain_resolution" ON "website_pages" FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.public_domain_resolution', true), '') = 'enabled'
    AND "status" = 'PUBLISHED'
  );

CREATE POLICY "file_assets_public_website_resolution" ON "file_assets" FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.public_website_resolution', true), '') = 'enabled'
    AND "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "visibility" = 'PUBLIC'
    AND "lifecycle_status" = 'ACTIVE'
    AND "category" IN ('BRANDING', 'BANNERS', 'WEBSITE', 'GALLERY')
  );

CREATE POLICY "website_media_references_public_resolution" ON "website_media_references" FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.public_website_resolution', true), '') = 'enabled'
    AND "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "approved_for_public" = true
    AND "consent_status" IN ('NOT_REQUIRED', 'VERIFIED')
  );

INSERT INTO "website_template_versions" ("id", "template_id", "version", "configuration", "is_published", "created_at")
SELECT gen_random_uuid(), tpl."id", tpl."version", tpl."configuration", true, CURRENT_TIMESTAMP
FROM "website_templates" AS tpl
ON CONFLICT ("template_id", "version") DO NOTHING;

INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
) VALUES (
  gen_random_uuid(),
  'platform.websites.assign_designer',
  'Platform Websites Assign Designer',
  'Allows assigning platform website designers to authorized school websites.',
  'platform.websites',
  'assign_designer',
  ARRAY['PLATFORM'::"AuthorizationScope"],
  ARRAY['PLATFORM'::"RoleContext"],
  'HIGH'::"PermissionRisk",
  false,
  'IMPLEMENTED'::"PermissionStatus",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" = 'platform.websites.assign_designer'
WHERE role."key" = 'SUPER_ADMIN' AND role."context" = 'PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'platform.websites.view',
    'platform.websites.manage',
    'platform.websites.preview',
    'platform.websites.templates.view'
  )
WHERE role."key" = 'WEBSITE_DESIGNER' AND role."context" = 'PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.website.view',
    'school.website.edit_design',
    'school.website.edit_content',
    'school.website.manage_navigation',
    'school.website.manage_media',
    'school.website.preview',
    'school.website.apply_template'
  )
WHERE role."key" = 'WEBSITE_MANAGER' AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "context" = 'PLATFORM' AND "scope_key" = 'PLATFORM';
