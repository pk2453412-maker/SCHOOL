CREATE TYPE "SavedSectionScope" AS ENUM ('PERSONAL', 'SCHOOL', 'PLATFORM');

ALTER TABLE "websites"
  ADD COLUMN "draft_version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "website_pages"
  ADD COLUMN "draft_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "archived_at" TIMESTAMPTZ(3);

CREATE TABLE "saved_website_sections" (
  "id" UUID NOT NULL,
  "scope" "SavedSectionScope" NOT NULL DEFAULT 'SCHOOL',
  "school_id" UUID,
  "website_id" UUID,
  "owner_user_id" UUID,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(300),
  "category" VARCHAR(40) NOT NULL,
  "component_key" VARCHAR(80) NOT NULL,
  "component_version" INTEGER NOT NULL DEFAULT 1,
  "section_config" JSONB NOT NULL,
  "is_archived" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "saved_website_sections_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "saved_website_sections_scope_school_check"
    CHECK (
      ("scope" = 'PLATFORM' AND "school_id" IS NULL)
      OR ("scope" = 'SCHOOL' AND "school_id" IS NOT NULL)
      OR ("scope" = 'PERSONAL' AND "school_id" IS NOT NULL AND "owner_user_id" IS NOT NULL)
    ),
  CONSTRAINT "saved_website_sections_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "saved_website_sections_website_fkey"
    FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "saved_website_sections_owner_fkey"
    FOREIGN KEY ("owner_user_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "saved_website_sections_scope_idx"
  ON "saved_website_sections"("scope", "is_archived", "category");
CREATE INDEX "saved_website_sections_school_idx"
  ON "saved_website_sections"("school_id", "website_id", "is_archived");
CREATE INDEX "saved_website_sections_owner_idx"
  ON "saved_website_sections"("owner_user_id", "is_archived");

CREATE TABLE "website_editor_checkpoints" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "draft_version" INTEGER NOT NULL,
  "reason" VARCHAR(200) NOT NULL,
  "snapshot" JSONB NOT NULL,
  "created_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_editor_checkpoints_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_editor_checkpoints_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "website_editor_checkpoints_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_editor_checkpoints_website_fkey"
    FOREIGN KEY ("website_id", "school_id") REFERENCES "websites"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_editor_checkpoints_creator_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "website_editor_checkpoints_lookup_idx"
  ON "website_editor_checkpoints"("school_id", "website_id", "created_at");

CREATE TABLE "website_editor_preferences" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID,
  "left_panel_open" BOOLEAN NOT NULL DEFAULT true,
  "right_panel_open" BOOLEAN NOT NULL DEFAULT true,
  "left_panel_width" INTEGER NOT NULL DEFAULT 290,
  "right_panel_width" INTEGER NOT NULL DEFAULT 320,
  "default_zoom" INTEGER NOT NULL DEFAULT 100,
  "theme_mode" VARCHAR(16) NOT NULL DEFAULT 'light',
  "favorite_components" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "recent_components" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_editor_preferences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_editor_preferences_unique" UNIQUE ("user_id", "school_id"),
  CONSTRAINT "website_editor_preferences_panel_width_check"
    CHECK ("left_panel_width" BETWEEN 200 AND 520 AND "right_panel_width" BETWEEN 220 AND 560),
  CONSTRAINT "website_editor_preferences_zoom_check"
    CHECK ("default_zoom" IN (50, 75, 100, 125)),
  CONSTRAINT "website_editor_preferences_user_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_editor_preferences_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "website_editor_preferences_global_user_unique"
  ON "website_editor_preferences"("user_id") WHERE "school_id" IS NULL;
CREATE INDEX "website_editor_preferences_school_idx"
  ON "website_editor_preferences"("school_id", "user_id");

ALTER TABLE "saved_website_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saved_website_sections" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_editor_checkpoints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_editor_checkpoints" FORCE ROW LEVEL SECURITY;
ALTER TABLE "website_editor_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_editor_preferences" FORCE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "saved_website_sections", "website_editor_preferences"
TO arclivo_app;
GRANT SELECT, INSERT ON "website_editor_checkpoints" TO arclivo_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "saved_website_sections", "website_editor_checkpoints", "website_editor_preferences"
TO arclivo_migrator, arclivo_platform_admin;
GRANT SELECT ON
  "saved_website_sections", "website_editor_checkpoints", "website_editor_preferences"
TO arclivo_backup;

CREATE POLICY "saved_sections_tenant_read" ON "saved_website_sections" FOR SELECT TO arclivo_app
  USING (
    ("scope" = 'PLATFORM' AND "is_archived" = false)
    OR (
      "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
      AND (
        "scope" = 'SCHOOL'
        OR ("scope" = 'PERSONAL' AND "owner_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
      )
    )
  );

CREATE POLICY "saved_sections_tenant_write" ON "saved_website_sections" FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND (
      "scope" = 'SCHOOL'
      OR ("scope" = 'PERSONAL' AND "owner_user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "scope" IN ('SCHOOL', 'PERSONAL')
  );

CREATE POLICY "saved_sections_platform_access" ON "saved_website_sections" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "editor_checkpoints_tenant_access" ON "website_editor_checkpoints" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

CREATE POLICY "editor_checkpoints_platform_access" ON "website_editor_checkpoints" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "editor_preferences_tenant_access" ON "website_editor_preferences" FOR ALL TO arclivo_app
  USING (
    "user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND (
      ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
      OR ("school_id" IS NULL AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
    )
  )
  WITH CHECK (
    "user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND (
      ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
      OR ("school_id" IS NULL AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
    )
  );

DO $$
DECLARE
  admin_table TEXT;
BEGIN
  FOREACH admin_table IN ARRAY ARRAY[
    'saved_website_sections', 'website_editor_checkpoints', 'website_editor_preferences'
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

INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
) VALUES
  (gen_random_uuid(), 'school.website.manage_pages', 'School Website Manage Pages', 'Allows creating, duplicating, reordering, and archiving draft pages.', 'school.website', 'manage_pages', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.manage_theme', 'School Website Manage Theme', 'Allows updating global school website theme tokens.', 'school.website', 'manage_theme', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.manage_saved_sections', 'School Website Manage Saved Sections', 'Allows saving and reusing school website sections.', 'school.website', 'manage_saved_sections', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.edit_design', 'Platform Websites Edit Design', 'Allows platform website designers to edit assigned website theme and layout.', 'platform.websites', 'edit_design', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.edit_content', 'Platform Websites Edit Content', 'Allows platform website designers to edit assigned website page drafts.', 'platform.websites', 'edit_content', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.manage_saved_sections', 'Platform Websites Manage Saved Sections', 'Allows managing platform-wide and assigned saved sections.', 'platform.websites', 'manage_saved_sections', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.websites.manage_templates', 'Platform Websites Manage Templates', 'Allows managing platform website templates.', 'platform.websites', 'manage_templates', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'platform.websites.edit_design',
    'platform.websites.edit_content',
    'platform.websites.manage_saved_sections',
    'platform.websites.manage_templates'
  )
WHERE role."key" = 'SUPER_ADMIN' AND role."context" = 'PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'platform.websites.edit_design',
    'platform.websites.edit_content',
    'platform.websites.manage_saved_sections'
  )
WHERE role."key" = 'WEBSITE_DESIGNER' AND role."context" = 'PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.website.manage_pages',
    'school.website.manage_theme',
    'school.website.manage_saved_sections'
  )
WHERE role."key" IN ('SCHOOL_OWNER', 'WEBSITE_MANAGER') AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "context" = 'PLATFORM' AND "scope_key" = 'PLATFORM';
