-- School entitlement checks need to read only the selected school's active
-- subscription and the plan version attached to that same subscription.
CREATE POLICY "school_subscription_tenant_entitlement_read"
  ON "school_subscriptions"
  FOR SELECT TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  );

CREATE POLICY "plan_version_tenant_entitlement_read"
  ON "plan_versions"
  FOR SELECT TO arclivo_app
  USING (
    EXISTS (
      SELECT 1
      FROM "school_subscriptions" AS subscription
      WHERE subscription."plan_version_id" = "plan_versions"."id"
        AND subscription."school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    )
  );
