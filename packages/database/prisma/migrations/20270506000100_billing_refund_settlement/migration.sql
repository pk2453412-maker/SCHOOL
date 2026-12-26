ALTER TABLE billing_refunds ADD COLUMN settlement_reference varchar(128);
CREATE UNIQUE INDEX billing_refunds_school_settlement_reference_key
  ON billing_refunds (school_id, lower(settlement_reference)) WHERE settlement_reference IS NOT NULL;
ALTER TABLE billing_credit_notes ADD COLUMN refund_id uuid;
ALTER TABLE billing_credit_notes ADD CONSTRAINT billing_credit_notes_refund_school_fkey
  FOREIGN KEY (school_id, refund_id) REFERENCES billing_refunds (school_id, id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE billing_credit_notes ADD CONSTRAINT billing_credit_notes_refund_id_key UNIQUE (refund_id);
ALTER TABLE billing_credit_notes ADD CONSTRAINT billing_credit_notes_school_id_refund_id_key UNIQUE (school_id, refund_id);

WITH permission AS (
  INSERT INTO permissions(id, key, display_name, description, module, action, allowed_scopes, contexts, risk, delegable, status, updated_at)
  VALUES (gen_random_uuid(), 'platform.billing.coupons.manage', 'Manage billing coupons', 'Manage invoice discount rules.',
    'platform.billing.coupons', 'manage', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH', false, 'IMPLEMENTED', CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'platform.billing.invoices.void', 'Void unpaid invoices', 'Void unsettled subscription invoices.',
    'platform.billing.invoices', 'void', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'CRITICAL', false, 'IMPLEMENTED', CURRENT_TIMESTAMP)
  ON CONFLICT (key) DO UPDATE SET status = 'IMPLEMENTED', updated_at = CURRENT_TIMESTAMP RETURNING id
)
INSERT INTO role_permissions(id, role_id, permission_id, allowed_scopes)
SELECT gen_random_uuid(), roles.id, permission.id, ARRAY['PLATFORM'::"AuthorizationScope"]
FROM roles CROSS JOIN permission WHERE roles.context = 'PLATFORM' AND roles.key = 'SUPER_ADMIN' AND roles.is_system AND roles.school_id IS NULL
ON CONFLICT (role_id, permission_id) DO NOTHING;
UPDATE authorization_versions SET version = version + 1 WHERE scope_key = 'PLATFORM';


CREATE POLICY billing_credit_notes_company_read ON billing_credit_notes FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context());
CREATE TABLE company_school_invoice_tax (
  school_id uuid PRIMARY KEY REFERENCES schools(id) ON DELETE RESTRICT,
  settings jsonb NOT NULL,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE company_school_invoice_tax ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON company_school_invoice_tax TO arclivo_app;
CREATE POLICY company_school_invoice_tax_admin ON company_school_invoice_tax TO arclivo_app
  USING (public.company_admin_database_context())
  WITH CHECK (public.company_admin_database_context());


CREATE POLICY company_billing_school_directory_read ON schools FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context());

CREATE FUNCTION public.prevent_issued_invoice_period_reassignment()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND (
    NEW.school_id IS DISTINCT FROM OLD.school_id
    OR NEW.subscription_id IS DISTINCT FROM OLD.subscription_id
    OR NEW.period_start IS DISTINCT FROM OLD.period_start
    OR NEW.period_end IS DISTINCT FROM OLD.period_end
  ) THEN
    RAISE EXCEPTION 'Issued invoice ownership and period are immutable' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_issued_invoice_period_reassignment() FROM PUBLIC;
CREATE TRIGGER billing_invoice_period_immutable BEFORE UPDATE ON billing_invoices
  FOR EACH ROW EXECUTE FUNCTION public.prevent_issued_invoice_period_reassignment();


CREATE TABLE billing_add_on_catalog (
  code varchar(40) PRIMARY KEY,
  name varchar(120) NOT NULL,
  currency char(3) NOT NULL,
  billing_cycle varchar(16) NOT NULL CHECK (billing_cycle IN ('MONTHLY','QUARTERLY','HALF_YEARLY','YEARLY')),
  price_minor varchar(19) NOT NULL CHECK (price_minor ~ '^[0-9]{1,19}$' AND price_minor::numeric BETWEEN 1 AND 9223372036854775807),
  active boolean NOT NULL DEFAULT true
);
CREATE TABLE billing_subscription_add_ons (
  school_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  code varchar(40) NOT NULL REFERENCES billing_add_on_catalog(code) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 0 AND 1000),
  name varchar(120) NOT NULL,
  unit_minor varchar(19) NOT NULL,
  PRIMARY KEY (subscription_id, code),
  FOREIGN KEY (school_id, subscription_id) REFERENCES school_subscriptions(school_id,id) ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE billing_add_on_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_subscription_add_ons ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON billing_add_on_catalog, billing_subscription_add_ons TO arclivo_app;
CREATE POLICY billing_add_on_catalog_admin ON billing_add_on_catalog TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY billing_subscription_add_ons_admin ON billing_subscription_add_ons TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
