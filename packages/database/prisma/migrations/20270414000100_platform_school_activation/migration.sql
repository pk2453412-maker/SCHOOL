-- School activation remains available only through the platform application
-- after its service verifies the school-creation permission and prerequisites.
CREATE POLICY "schools_platform_runtime_activate"
  ON "schools"
  FOR UPDATE TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
