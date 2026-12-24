CREATE TABLE billing_payment_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  payment_id uuid,
  provider_link_id varchar(128) NOT NULL UNIQUE CHECK (provider_link_id ~ '^plink_[A-Za-z0-9]+$'),
  short_url varchar(500) NOT NULL CHECK (short_url ~ '^https://rzp[.]io/'),
  status varchar(24) NOT NULL DEFAULT 'CREATED'
    CHECK (status IN ('CREATED','PAID','PARTIALLY_PAID','CANCELLED','EXPIRED','RECONCILIATION_REQUIRED')),
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  expires_at timestamptz(3),
  paid_at timestamptz(3),
  cancelled_at timestamptz(3),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT billing_payment_links_school_id_id_key UNIQUE (school_id, id),
  CONSTRAINT billing_payment_links_invoice_school_fkey FOREIGN KEY (invoice_id, school_id)
    REFERENCES billing_invoices(id, school_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT billing_payment_links_payment_school_fkey FOREIGN KEY (payment_id, school_id)
    REFERENCES billing_payments(id, school_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT billing_payment_links_payment_id_key UNIQUE (payment_id)
);
CREATE INDEX billing_payment_links_school_status_created_idx ON billing_payment_links(school_id, status, created_at DESC);
CREATE INDEX billing_payment_links_school_invoice_created_idx ON billing_payment_links(school_id, invoice_id, created_at DESC);

ALTER TABLE billing_payment_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON billing_payment_links TO arclivo_app;
CREATE POLICY billing_payment_links_tenant_admin ON billing_payment_links FOR ALL TO arclivo_app
  USING (
    school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR public.company_admin_database_context()
  )
  WITH CHECK (
    school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR public.company_admin_database_context()
  );

CREATE FUNCTION public.billing_webhook_school_for_payment_link(target_link_id text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  target_school_id uuid;
BEGIN
  IF NULLIF(current_setting('app.webhook_provider', true), '') IS DISTINCT FROM 'razorpay'
     OR target_link_id !~ '^plink_[A-Za-z0-9]+$' THEN
    RETURN NULL;
  END IF;
  SELECT l.school_id INTO target_school_id
    FROM public.billing_payment_links l
   WHERE l.provider_link_id = target_link_id;
  RETURN target_school_id;
END;
$$;
REVOKE ALL ON FUNCTION public.billing_webhook_school_for_payment_link(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.billing_webhook_school_for_payment_link(text) TO arclivo_app;

INSERT INTO permissions (
  id, key, display_name, description, module, action, allowed_scopes, contexts, risk, delegable, status, created_at, updated_at
) VALUES (
  gen_random_uuid(), 'platform.billing.payment_links.manage', 'Manage billing payment links',
  'Create, review, and cancel school subscription payment links.', 'platform.billing.payment_links', 'manage',
  ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH', false, 'IMPLEMENTED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
) ON CONFLICT (key) DO UPDATE SET
  display_name = EXCLUDED.display_name, description = EXCLUDED.description, module = EXCLUDED.module,
  action = EXCLUDED.action, allowed_scopes = EXCLUDED.allowed_scopes, contexts = EXCLUDED.contexts,
  risk = EXCLUDED.risk, delegable = false, status = 'IMPLEMENTED', updated_at = CURRENT_TIMESTAMP;

INSERT INTO role_permissions (id, role_id, permission_id, allowed_scopes, created_at)
SELECT gen_random_uuid(), r.id, p.id, ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
  FROM roles r CROSS JOIN permissions p
 WHERE r.key = 'SUPER_ADMIN' AND r.context = 'PLATFORM' AND r.school_id IS NULL AND r.is_system
   AND p.key = 'platform.billing.payment_links.manage'
ON CONFLICT (role_id, permission_id) DO NOTHING;

UPDATE authorization_versions SET version = version + 1 WHERE scope_key = 'PLATFORM';
