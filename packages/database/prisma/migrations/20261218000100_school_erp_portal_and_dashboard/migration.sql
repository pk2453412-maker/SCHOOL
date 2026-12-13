-- Phase 16: School ERP Portal, Role-Based Dashboard, Workspace Preferences & Central Notifications

CREATE TABLE "user_workspace_preferences" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "selected_branch_id" UUID,
  "selected_academic_session_id" UUID,
  "sidebar_collapsed" BOOLEAN NOT NULL DEFAULT false,
  "recent_paths" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_workspace_preferences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_workspace_preferences_unique" UNIQUE ("user_id", "school_id"),
  CONSTRAINT "user_workspace_preferences_recent_paths_check" CHECK (jsonb_typeof("recent_paths") = 'array'),
  CONSTRAINT "user_workspace_preferences_user_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "user_workspace_preferences_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "user_workspace_preferences_branch_fkey"
    FOREIGN KEY ("selected_branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "user_workspace_preferences_session_fkey"
    FOREIGN KEY ("selected_academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "user_workspace_preferences_school_user_idx" ON "user_workspace_preferences"("school_id", "user_id");

CREATE TABLE "dashboard_preferences" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "preset_key" VARCHAR(64) NOT NULL DEFAULT 'AUTO',
  "layout_config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "default_date_range" VARCHAR(32) NOT NULL DEFAULT 'this_month',
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "dashboard_preferences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "dashboard_preferences_unique" UNIQUE ("school_id", "membership_id"),
  CONSTRAINT "dashboard_preferences_layout_check" CHECK (jsonb_typeof("layout_config") = 'object'),
  CONSTRAINT "dashboard_preferences_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "dashboard_preferences_membership_fkey"
    FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "dashboard_preferences_school_preset_idx" ON "dashboard_preferences"("school_id", "preset_key");

CREATE TABLE "user_favorite_navigation" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "module_key" VARCHAR(80) NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_favorite_navigation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_favorite_navigation_unique" UNIQUE ("school_id", "membership_id", "module_key"),
  CONSTRAINT "user_favorite_navigation_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "user_favorite_navigation_membership_fkey"
    FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "user_favorite_navigation_lookup_idx" ON "user_favorite_navigation"("school_id", "membership_id", "sort_order");

CREATE TABLE "school_notifications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "recipient_user_id" UUID NOT NULL,
  "category" VARCHAR(48) NOT NULL,
  "severity" VARCHAR(16) NOT NULL DEFAULT 'INFO',
  "title" VARCHAR(200) NOT NULL,
  "body" VARCHAR(800) NOT NULL,
  "action_href" VARCHAR(300),
  "entity_type" VARCHAR(80),
  "entity_id" VARCHAR(128),
  "dedupe_key" VARCHAR(160),
  "read_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_notifications_dedupe_unique" UNIQUE ("school_id", "recipient_user_id", "dedupe_key"),
  CONSTRAINT "school_notifications_severity_check" CHECK ("severity" IN ('INFO', 'SUCCESS', 'WARNING', 'URGENT')),
  CONSTRAINT "school_notifications_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_notifications_branch_fkey"
    FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_notifications_recipient_fkey"
    FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "school_notifications_inbox_idx" ON "school_notifications"("school_id", "recipient_user_id", "read_at", "created_at");
CREATE INDEX "school_notifications_category_idx" ON "school_notifications"("school_id", "category", "created_at");

CREATE TABLE "notification_preferences" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
  "email_enabled" BOOLEAN NOT NULL DEFAULT true,
  "categories" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "quiet_hours" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_preferences_unique" UNIQUE ("school_id", "user_id"),
  CONSTRAINT "notification_preferences_categories_check" CHECK (jsonb_typeof("categories") = 'object'),
  CONSTRAINT "notification_preferences_quiet_check" CHECK (jsonb_typeof("quiet_hours") = 'object'),
  CONSTRAINT "notification_preferences_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "notification_preferences_user_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "dashboard_metric_snapshots" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_scope_key" VARCHAR(48) NOT NULL DEFAULT 'ALL',
  "academic_session_id" UUID,
  "metric_key" VARCHAR(80) NOT NULL,
  "date_range_key" VARCHAR(48) NOT NULL DEFAULT 'current',
  "payload" JSONB NOT NULL,
  "calculated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "dashboard_metric_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "dashboard_metric_snapshots_unique"
    UNIQUE ("school_id", "branch_scope_key", "academic_session_id", "metric_key", "date_range_key"),
  CONSTRAINT "dashboard_metric_snapshots_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "dashboard_metric_snapshots_expiry_idx" ON "dashboard_metric_snapshots"("school_id", "expires_at");

-- Enable and force strict Row-Level Security
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'user_workspace_preferences',
    'dashboard_preferences',
    'user_favorite_navigation',
    'school_notifications',
    'notification_preferences',
    'dashboard_metric_snapshots'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "user_workspace_preferences",
  "dashboard_preferences",
  "user_favorite_navigation",
  "school_notifications",
  "notification_preferences",
  "dashboard_metric_snapshots"
TO arclivo_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "user_workspace_preferences",
  "dashboard_preferences",
  "user_favorite_navigation",
  "school_notifications",
  "notification_preferences",
  "dashboard_metric_snapshots"
TO arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "user_workspace_preferences",
  "dashboard_preferences",
  "user_favorite_navigation",
  "school_notifications",
  "notification_preferences",
  "dashboard_metric_snapshots"
TO arclivo_backup;

-- User-scoped + tenant-scoped policies for personal workspace, dashboard, favorites & notifications
CREATE POLICY "user_workspace_preferences_tenant_user_isolation" ON "user_workspace_preferences"
  FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_actor_id', true), '') IS NULL
      OR "user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
  );

CREATE POLICY "dashboard_preferences_tenant_membership_isolation" ON "dashboard_preferences"
  FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_actor_membership_id', true), '') IS NULL
      OR "membership_id" = NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "membership_id" = NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid
  );

CREATE POLICY "user_favorite_navigation_tenant_membership_isolation" ON "user_favorite_navigation"
  FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_actor_membership_id', true), '') IS NULL
      OR "membership_id" = NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "membership_id" = NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid
  );

CREATE POLICY "school_notifications_tenant_recipient_isolation" ON "school_notifications"
  FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_actor_id', true), '') IS NULL
      OR "recipient_user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  );

CREATE POLICY "notification_preferences_tenant_user_isolation" ON "notification_preferences"
  FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_actor_id', true), '') IS NULL
      OR "user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND "user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
  );

CREATE POLICY "dashboard_metric_snapshots_tenant_isolation" ON "dashboard_metric_snapshots"
  FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

DO $$
DECLARE
  admin_table TEXT;
BEGIN
  FOREACH admin_table IN ARRAY ARRAY[
    'user_workspace_preferences',
    'dashboard_preferences',
    'user_favorite_navigation',
    'school_notifications',
    'notification_preferences',
    'dashboard_metric_snapshots'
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

-- Seed & activate Phase 16 permissions
INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
) VALUES
  (gen_random_uuid(), 'school.dashboard.view', 'School Dashboard View', 'Allows viewing the role-based school ERP dashboard.', 'school.dashboard', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.dashboard.customize', 'School Dashboard Customize', 'Allows customizing personal dashboard widget layout and preset.', 'school.dashboard', 'customize', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.workspace.switch_school', 'School Workspace Switch School', 'Allows switching among authorized school memberships.', 'school.workspace', 'switch_school', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.workspace.switch_branch', 'School Workspace Switch Branch', 'Allows switching among authorized school branches.', 'school.workspace', 'switch_branch', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.workspace.view_all_branches', 'School Workspace View All Branches', 'Allows viewing aggregated authorized branches across the school.', 'school.workspace', 'view_all_branches', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.workspace.view_historical_sessions', 'School Workspace View Historical Sessions', 'Allows viewing historical and locked academic sessions.', 'school.workspace', 'view_historical_sessions', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.activity.view', 'School Activity View', 'Allows viewing safe school activity timeline events.', 'school.activity', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.calendar.view', 'School Calendar View', 'Allows viewing the shared school ERP calendar.', 'school.calendar', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.tasks.view', 'School Tasks View', 'Allows viewing authorized pending operational actions.', 'school.tasks', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.search.use', 'School Search Use', 'Allows using authorized global ERP search.', 'school.search', 'use', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.notifications.view', 'School Notifications View', 'Allows viewing own school notification inbox.', 'school.notifications', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.notifications.manage_preferences', 'School Notifications Manage Preferences', 'Allows updating own notification delivery preferences.', 'school.notifications', 'manage_preferences', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "allowed_scopes" = EXCLUDED."allowed_scopes",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

-- Activate already-registered permissions integrated by Phase 16
UPDATE "permissions"
SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'school.view', 'school.update',
  'branches.view', 'branches.create', 'branches.update', 'branches.manage',
  'academic_sessions.view', 'academic_sessions.create', 'academic_sessions.update', 'academic_sessions.manage',
  'users.invite', 'users.update', 'users.suspend',
  'audit_logs.view', 'reports.view', 'settings.view', 'settings.update',
  'school.billing.view', 'school.billing.manage_profile', 'school.billing.download_invoice'
);

-- Grant school-wide Phase 16 permissions to school-wide leadership roles
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.dashboard.view', 'school.dashboard.customize',
    'school.workspace.switch_school', 'school.workspace.switch_branch',
    'school.workspace.view_all_branches', 'school.workspace.view_historical_sessions',
    'school.activity.view', 'school.calendar.view', 'school.tasks.view',
    'school.search.use', 'school.notifications.view', 'school.notifications.manage_preferences',
    'school.view', 'branches.view', 'academic_sessions.view', 'audit_logs.view', 'reports.view', 'settings.view'
  )
WHERE role."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'PRINCIPAL') AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.update', 'branches.create', 'branches.update', 'branches.manage',
    'academic_sessions.create', 'academic_sessions.update', 'academic_sessions.manage',
    'users.suspend', 'settings.update', 'school.billing.view', 'school.billing.manage_profile', 'school.billing.download_invoice'
  )
WHERE role."key" = 'SCHOOL_OWNER' AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- Grant branch-scoped Phase 16 permissions strictly with BRANCH scope to branch-level roles
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['BRANCH'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.dashboard.view', 'school.dashboard.customize',
    'school.workspace.switch_branch', 'school.workspace.view_historical_sessions',
    'school.activity.view', 'school.calendar.view', 'school.tasks.view',
    'school.search.use', 'school.notifications.view', 'school.notifications.manage_preferences',
    'school.view', 'branches.view', 'academic_sessions.view', 'settings.view',
    'school.admission_enquiries.view', 'school.admission_enquiries.manage',
    'school.admission_applications.view', 'school.admission_applications.review'
  )
WHERE role."key" IN ('BRANCH_ADMIN', 'ADMISSION_MANAGER', 'ACCOUNTANT', 'RECEPTIONIST', 'LIBRARIAN', 'TRANSPORT_MANAGER', 'HOSTEL_WARDEN')
  AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- Grant remaining school roles baseline dashboard, calendar, notifications & search access
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.dashboard.view', 'school.calendar.view',
    'school.notifications.view', 'school.notifications.manage_preferences',
    'school.search.use', 'school.view'
  )
WHERE role."key" IN (
  'VICE_PRINCIPAL', 'ACADEMIC_COORDINATOR', 'EXAMINATION_CONTROLLER',
  'TEACHER', 'CLASS_TEACHER', 'HR_MANAGER', 'WEBSITE_MANAGER', 'STUDENT', 'PARENT'
) AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- Invalidate cached school and platform authorization snapshots
UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
