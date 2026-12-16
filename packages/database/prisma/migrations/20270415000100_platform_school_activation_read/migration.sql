-- Platform school activation is scoped to a single selected school. These
-- read policies expose only its active memberships, role assignments, and
-- users for the duration of a verified platform transaction.
CREATE POLICY "platform_selected_school_memberships_read"
  ON "school_memberships"
  FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND "school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  );

CREATE POLICY "platform_selected_school_role_assignments_read"
  ON "school_role_assignments"
  FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND "school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  );

CREATE POLICY "platform_selected_school_users_read"
  ON "users"
  FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM "school_memberships" AS membership
      WHERE membership."user_id" = users."id"
        AND membership."school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
        AND membership."status" = 'ACTIVE'
    )
  );
