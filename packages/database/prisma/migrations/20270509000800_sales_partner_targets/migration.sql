CREATE TABLE sales_partner_targets (
  id uuid PRIMARY KEY,
  partner_user_id uuid NOT NULL REFERENCES sales_partner_profiles(user_id) ON DELETE RESTRICT,
  period_start date NOT NULL CHECK (EXTRACT(DAY FROM period_start) = 1),
  leads_target integer NOT NULL DEFAULT 0 CHECK (leads_target BETWEEN 0 AND 1000000),
  completed_demos_target integer NOT NULL DEFAULT 0 CHECK (completed_demos_target BETWEEN 0 AND 1000000),
  converted_schools_target integer NOT NULL DEFAULT 0 CHECK (converted_schools_target BETWEEN 0 AND 1000000),
  assigned_by_membership_id uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (partner_user_id, period_start)
);
CREATE INDEX sales_partner_targets_period_idx ON sales_partner_targets(period_start, assigned_by_membership_id);

ALTER TABLE sales_partner_targets ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON sales_partner_targets TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON sales_partner_targets TO arclivo_migrator;
CREATE POLICY sales_partner_target_read ON sales_partner_targets FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    OR public.company_admin_database_context());
CREATE POLICY sales_partner_target_admin_insert ON sales_partner_targets FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context());
CREATE POLICY sales_partner_target_admin_update ON sales_partner_targets FOR UPDATE TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
