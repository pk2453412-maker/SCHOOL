ALTER TABLE "platform_memberships"
  ADD CONSTRAINT "platform_memberships_id_user_id_key" UNIQUE ("id", "user_id");

ALTER TABLE "auth_sessions"
  ADD COLUMN "active_platform_membership_id" UUID,
  ADD CONSTRAINT "auth_sessions_platform_membership_user_fkey"
    FOREIGN KEY ("active_platform_membership_id", "user_id")
    REFERENCES "platform_memberships" ("id", "user_id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "auth_sessions_platform_context_check"
    CHECK (
      "active_platform_membership_id" IS NULL OR
      ("school_id" IS NULL AND "active_membership_id" IS NULL AND "active_branch_id" IS NULL)
    );

CREATE INDEX "auth_sessions_platform_membership_idx"
  ON "auth_sessions" ("active_platform_membership_id", "revoked_at");

CREATE POLICY "app_platform_memberships_context" ON "platform_memberships" FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "app_platform_users_directory" ON "users" FOR SELECT TO arclivo_app
  USING (
    EXISTS (
      SELECT 1 FROM "platform_memberships"
      WHERE "platform_memberships"."user_id" = "users"."id"
        AND "platform_memberships"."status" = 'ACTIVE'
        AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    )
  );

CREATE POLICY "app_platform_system_roles" ON "roles" FOR SELECT TO arclivo_app
  USING (
    "context" = 'PLATFORM' AND "school_id" IS NULL AND "is_system" AND
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );

CREATE POLICY "app_platform_role_permissions" ON "role_permissions" FOR SELECT TO arclivo_app
  USING (EXISTS (
    SELECT 1 FROM "roles"
    WHERE "roles"."id" = "role_permissions"."role_id"
      AND "roles"."context" = 'PLATFORM'
      AND "roles"."school_id" IS NULL
      AND "roles"."is_system"
  ));

GRANT SELECT, INSERT, UPDATE ON "platform_role_assignments" TO arclivo_app;
GRANT SELECT, INSERT ON "role_assignment_history" TO arclivo_app;

CREATE POLICY "app_platform_role_assignments" ON "platform_role_assignments" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "app_platform_role_assignment_history_read" ON "role_assignment_history" FOR SELECT TO arclivo_app
  USING (
    "school_id" IS NULL AND "platform_assignment_id" IS NOT NULL AND
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );

CREATE POLICY "app_platform_role_assignment_history_insert" ON "role_assignment_history" FOR INSERT TO arclivo_app
  WITH CHECK (
    "school_id" IS NULL AND "platform_assignment_id" IS NOT NULL AND
    "actor_platform_membership_id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
  );

CREATE POLICY "app_platform_authorization_version" ON "authorization_versions" FOR ALL TO arclivo_app
  USING (
    "context" = 'PLATFORM' AND "school_id" IS NULL AND "scope_key" = 'PLATFORM' AND
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  )
  WITH CHECK (
    "context" = 'PLATFORM' AND "school_id" IS NULL AND "scope_key" = 'PLATFORM' AND
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );

CREATE POLICY "app_platform_audit_logs" ON "audit_logs" FOR INSERT TO arclivo_app
  WITH CHECK (
    "school_id" IS NULL AND
    "actor_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );
