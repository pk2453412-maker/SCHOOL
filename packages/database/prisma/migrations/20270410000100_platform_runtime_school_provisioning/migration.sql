-- Keep school provisioning on the application runtime role, but only inside a
-- verified platform transaction. Tenant tables remain scoped by the selected
-- school context after the provisioning request and platform number are read.
GRANT SELECT, INSERT, UPDATE ON "provisioning_requests" TO arclivo_app;

CREATE POLICY "provisioning_requests_platform_runtime_access"
  ON "provisioning_requests"
  FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "number_series_platform_runtime_access"
  ON "number_series"
  FOR ALL TO arclivo_app
  USING (
    "school_id" IS NULL
    AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  )
  WITH CHECK (
    "school_id" IS NULL
    AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );
