-- Activation readiness reads the selected school's active campus and current
-- session. Keep those platform reads scoped to the one school in context.
CREATE POLICY "platform_selected_school_branches_read"
  ON "branches"
  FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND "school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  );

CREATE POLICY "platform_selected_school_academic_sessions_read"
  ON "academic_sessions"
  FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND "school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  );
