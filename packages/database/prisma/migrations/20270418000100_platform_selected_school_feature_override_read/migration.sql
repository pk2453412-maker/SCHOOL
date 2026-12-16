-- DELETE statements that target rows also require a matching SELECT policy.
-- Keep that read visible only for the school selected by a verified platform
-- transaction, alongside the matching DELETE policy from the prior migration.
CREATE POLICY "platform_selected_school_feature_overrides_read"
  ON "school_feature_overrides"
  FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND "school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  );
