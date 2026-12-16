-- Platform provisioning may clear only the selected school's plan-included
-- feature overrides. The platform transaction supplies the school id after
-- the actor passes the existing platform.schools.create authorization check.
CREATE POLICY "platform_selected_school_feature_overrides_delete"
  ON "school_feature_overrides"
  FOR DELETE TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND "school_id" = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
  );
