ALTER TABLE "websites"
  ADD COLUMN "name" VARCHAR(200) NOT NULL DEFAULT 'School website',
  ADD COLUMN "slug" VARCHAR(80),
  ADD COLUMN "default_locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  ADD COLUMN "template_key" VARCHAR(80) NOT NULL DEFAULT 'modern-premium',
  ADD COLUMN "template_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "published_release_id" UUID;

ALTER TABLE "website_settings"
  ADD COLUMN "template_key" VARCHAR(80) NOT NULL DEFAULT 'modern-premium',
  ADD COLUMN "template_version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "website_themes"
  ADD COLUMN "layout" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "appearance" JSONB NOT NULL DEFAULT '{}';

CREATE TABLE "website_templates" (
  "id" UUID NOT NULL,
  "key" VARCHAR(80) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "name" VARCHAR(200) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "configuration" JSONB NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_templates_key_key" UNIQUE ("key")
);

CREATE TABLE "website_releases" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
  "snapshot" JSONB NOT NULL,
  "created_by" UUID,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_releases_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_releases_id_school_key" UNIQUE ("id","school_id"),
  CONSTRAINT "website_releases_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_releases_website_fkey" FOREIGN KEY ("website_id","school_id") REFERENCES "websites"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_releases_status_check" CHECK ("status" IN ('DRAFT','PUBLISHED','ARCHIVED'))
);
CREATE INDEX "website_releases_lookup_idx" ON "website_releases"("school_id","website_id","status","published_at");

CREATE TABLE "website_preview_tokens" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "token_hash" CHAR(64) NOT NULL,
  "release_id" UUID,
  "page_slug" VARCHAR(160) NOT NULL DEFAULT '',
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_preview_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_preview_tokens_id_school_key" UNIQUE ("id","school_id"),
  CONSTRAINT "website_preview_tokens_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "website_preview_tokens_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_preview_tokens_website_fkey" FOREIGN KEY ("website_id","school_id") REFERENCES "websites"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "website_preview_lookup_idx" ON "website_preview_tokens"("school_id","website_id","expires_at");

ALTER TABLE "websites" ADD CONSTRAINT "websites_published_release_check"
  FOREIGN KEY ("published_release_id","school_id") REFERENCES "website_releases"("id","school_id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "website_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_releases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_preview_tokens" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "website_templates_platform_access" ON "website_templates" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

DO $$
DECLARE tenant_table TEXT;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY['website_releases','website_preview_tokens'] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      tenant_table || '_tenant_access', tenant_table
    );
  END LOOP;
END $$;

CREATE POLICY "website_releases_platform_access" ON "website_releases" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "website_preview_platform_access" ON "website_preview_tokens" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "website_preview_public_lookup" ON "website_preview_tokens" FOR SELECT TO arclivo_app
  USING (
    "revoked_at" IS NULL
    AND "expires_at" > CURRENT_TIMESTAMP
    AND NULLIF(current_setting('app.preview_token_resolution', true), '') = 'enabled'
    AND "token_hash" = NULLIF(current_setting('app.preview_token_hash', true), '')
  );

GRANT SELECT,INSERT,UPDATE ON "website_templates","website_releases","website_preview_tokens" TO arclivo_app;

INSERT INTO "website_templates" (
  "id","key","version","name","description","category","configuration","is_active","created_at","updated_at"
) VALUES
  (gen_random_uuid(),'modern-premium',1,'Modern Premium','Professional premium school presentation','premium','{"schemaVersion":1}',true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'creative-kindergarten',1,'Creative Kindergarten','Friendly pre-primary presentation','kindergarten','{"schemaVersion":1}',true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'classic-academic',1,'Classic Academic','Traditional academic presentation','academic','{"schemaVersion":1}',true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'modern-minimal',1,'Modern Minimal','Spacious restrained modern presentation','modern','{"schemaVersion":1}',true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "permissions" (
 "id","key","display_name","description","module","action","allowed_scopes","contexts","risk","delegable","status","created_at","updated_at"
) VALUES
 (gen_random_uuid(),'platform.websites.view','Platform Websites View','Allows viewing assigned school websites.','platform.websites','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.websites.manage','Platform Websites Manage','Allows managing assigned school websites.','platform.websites','manage',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.websites.preview','Platform Websites Preview','Allows previewing assigned draft websites.','platform.websites','preview',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.websites.templates.view','Platform Website Templates View','Allows viewing website templates.','platform.websites.templates','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.websites.templates.manage','Platform Website Templates Manage','Allows managing website templates.','platform.websites.templates','manage',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.view','School Website View','Allows viewing the authorized school website.','school.website','view',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.edit_design','School Website Edit Design','Allows changing authorized school website design.','school.website','edit_design',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.edit_content','School Website Edit Content','Allows changing authorized school website content.','school.website','edit_content',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.manage_navigation','School Website Manage Navigation','Allows changing authorized school website navigation.','school.website','manage_navigation',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.manage_media','School Website Manage Media','Allows managing authorized public website media.','school.website','manage_media',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.preview','School Website Preview','Allows previewing authorized draft website releases.','school.website','preview',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.website.apply_template','School Website Apply Template','Allows applying an approved website template.','school.website','apply_template',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
 "display_name"=EXCLUDED."display_name","description"=EXCLUDED."description","module"=EXCLUDED."module","action"=EXCLUDED."action",
 "allowed_scopes"=EXCLUDED."allowed_scopes","contexts"=EXCLUDED."contexts","risk"=EXCLUDED."risk","delegable"=EXCLUDED."delegable",
 "status"=EXCLUDED."status","updated_at"=CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(),role."id",permission."id",ARRAY['PLATFORM'::"AuthorizationScope"],CURRENT_TIMESTAMP
FROM "roles" role JOIN "permissions" permission ON permission."key" IN (
 'platform.websites.view','platform.websites.manage','platform.websites.preview',
 'platform.websites.templates.view','platform.websites.templates.manage'
) WHERE role."key"='SUPER_ADMIN' AND role."context"='PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(),role."id",permission."id",ARRAY['SCHOOL'::"AuthorizationScope"],CURRENT_TIMESTAMP
FROM "roles" role JOIN "permissions" permission ON permission."key" IN (
 'school.website.view','school.website.edit_design','school.website.edit_content',
 'school.website.manage_navigation','school.website.manage_media','school.website.preview','school.website.apply_template'
) WHERE role."key"='SCHOOL_OWNER' AND role."context"='SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;
