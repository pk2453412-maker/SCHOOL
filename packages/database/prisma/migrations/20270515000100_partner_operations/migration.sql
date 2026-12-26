CREATE TABLE sales_partner_operations (
  partner_user_id uuid PRIMARY KEY REFERENCES sales_partner_profiles(user_id) ON DELETE RESTRICT,
  territory varchar(160) NOT NULL DEFAULT '',
  review_status varchar(24) NOT NULL DEFAULT 'PENDING' CHECK (review_status IN ('PENDING','VERIFIED','CHANGES_REQUIRED')),
  review_note varchar(500) NOT NULL DEFAULT '',
  updated_by uuid NOT NULL REFERENCES platform_memberships(id),
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE sales_partner_operations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON sales_partner_operations TO arclivo_app, arclivo_migrator;
CREATE POLICY partner_operations_read ON sales_partner_operations FOR SELECT TO arclivo_app
 USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_operations_insert ON sales_partner_operations FOR INSERT TO arclivo_app
 WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_operations_update ON sales_partner_operations FOR UPDATE TO arclivo_app
 USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
