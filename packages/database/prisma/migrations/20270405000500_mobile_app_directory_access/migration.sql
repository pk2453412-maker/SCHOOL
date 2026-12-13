CREATE POLICY mobile_app_platform_school_directory ON schools FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND current_setting('app.mobile_app_directory_read', true) = 'enabled');
CREATE POLICY mobile_app_platform_active_subscriptions ON school_subscriptions FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    AND current_setting('app.mobile_app_directory_read', true) = 'enabled'
    AND status = 'ACTIVE');
