-- The idempotent provisioner resolves the previously completed request to its
-- school and reserved platform subdomain inside the verified platform context.
CREATE POLICY "schools_platform_runtime_read"
  ON "schools"
  FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "domains_platform_runtime_read"
  ON "domains"
  FOR SELECT TO arclivo_app
  USING (
    "type" = 'PLATFORM_SUBDOMAIN'
    AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );
