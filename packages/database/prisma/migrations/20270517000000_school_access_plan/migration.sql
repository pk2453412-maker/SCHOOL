CREATE TABLE school_access_plans (
  school_id uuid PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  selection jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (jsonb_typeof(selection) = 'object' AND selection @> '{"roles":["SCHOOL_OWNER"]}')
);
ALTER TABLE school_access_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_access_plans FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON school_access_plans TO arclivo_app;
CREATE POLICY plan_school_read ON school_access_plans FOR SELECT TO arclivo_app
  USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY plan_company_write ON school_access_plans FOR ALL TO arclivo_app
  USING (public.company_admin_database_context()
    AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid)
  WITH CHECK (public.company_admin_database_context()
    AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid);
