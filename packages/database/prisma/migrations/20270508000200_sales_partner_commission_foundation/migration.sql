ALTER TABLE sales_partner_school_attributions
  ADD CONSTRAINT sales_partner_school_attributions_school_partner_key UNIQUE (school_id, partner_user_id);

CREATE TABLE sales_partner_commission_policy (
  key varchar(16) PRIMARY KEY CHECK (key = 'GLOBAL'),
  first_collection_rate_bps integer NOT NULL DEFAULT 2000 CHECK (first_collection_rate_bps BETWEEN 0 AND 10000),
  renewal_collection_rate_bps integer NOT NULL DEFAULT 1000 CHECK (renewal_collection_rate_bps BETWEEN 0 AND 10000),
  holding_days integer NOT NULL DEFAULT 15 CHECK (holding_days BETWEEN 0 AND 90),
  updated_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO sales_partner_commission_policy(key) VALUES ('GLOBAL');
ALTER TABLE sales_partner_commission_policy ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON sales_partner_commission_policy TO arclivo_app;
CREATE POLICY sales_partner_commission_policy_read ON sales_partner_commission_policy
  FOR SELECT TO arclivo_app USING (true);
CREATE POLICY sales_partner_commission_policy_admin ON sales_partner_commission_policy
  FOR UPDATE TO arclivo_app
  USING (public.company_admin_database_context())
  WITH CHECK (public.company_admin_database_context());

CREATE TABLE sales_partner_commission_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_reference varchar(180) NOT NULL UNIQUE,
  source_reference varchar(180) NOT NULL,
  school_id uuid NOT NULL,
  partner_user_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  payment_id uuid NOT NULL,
  kind varchar(32) NOT NULL CHECK (kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION','REFUND_ADJUSTMENT')),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  collected_amount_minor varchar(19) NOT NULL CHECK (collected_amount_minor ~ '^[1-9][0-9]{0,18}$' AND collected_amount_minor::numeric <= 9223372036854775807),
  eligible_basis_minor varchar(19) NOT NULL CHECK (eligible_basis_minor ~ '^(0|[1-9][0-9]{0,18})$' AND eligible_basis_minor::numeric <= 9223372036854775807),
  commission_minor varchar(19) NOT NULL CHECK (commission_minor ~ '^(0|[1-9][0-9]{0,18})$' AND commission_minor::numeric <= 9223372036854775807),
  rate_basis_points integer NOT NULL CHECK (rate_basis_points BETWEEN 0 AND 10000),
  status varchar(24) NOT NULL CHECK (status IN ('PENDING_HOLD','ELIGIBLE','ADJUSTMENT')),
  hold_until timestamptz(3) NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sales_partner_commission_events_source_key UNIQUE (kind, source_reference, invoice_id),
  CONSTRAINT sales_partner_commission_events_attribution_fkey
    FOREIGN KEY (school_id, partner_user_id) REFERENCES sales_partner_school_attributions(school_id, partner_user_id) ON DELETE RESTRICT,
  CONSTRAINT sales_partner_commission_events_subscription_fkey
    FOREIGN KEY (school_id, subscription_id) REFERENCES school_subscriptions(school_id, id) ON DELETE RESTRICT,
  CONSTRAINT sales_partner_commission_events_invoice_fkey
    FOREIGN KEY (school_id, invoice_id) REFERENCES billing_invoices(school_id, id) ON DELETE RESTRICT,
  CONSTRAINT sales_partner_commission_events_payment_fkey
    FOREIGN KEY (school_id, payment_id) REFERENCES billing_payments(school_id, id) ON DELETE RESTRICT
);
CREATE INDEX sales_partner_commission_events_partner_hold_idx
  ON sales_partner_commission_events(partner_user_id, status, hold_until, created_at);
CREATE INDEX sales_partner_commission_events_school_invoice_idx
  ON sales_partner_commission_events(school_id, invoice_id, created_at);
ALTER TABLE sales_partner_commission_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON sales_partner_commission_events TO arclivo_app;
CREATE POLICY sales_partner_commission_events_school_access ON sales_partner_commission_events
  FOR SELECT TO arclivo_app
  USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR public.company_admin_database_context());
CREATE POLICY sales_partner_commission_events_school_insert ON sales_partner_commission_events
  FOR INSERT TO arclivo_app
  WITH CHECK (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR public.company_admin_database_context());
CREATE POLICY sales_partner_commission_events_partner_read ON sales_partner_commission_events
  FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND EXISTS (
    SELECT 1 FROM platform_memberships m
    JOIN platform_role_assignments a ON a.membership_id = m.id
    JOIN roles r ON r.id = a.role_id
    WHERE m.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
      AND m.user_id = sales_partner_commission_events.partner_user_id
      AND m.status = 'ACTIVE' AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP
      AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system
      AND r.is_active AND r.archived_at IS NULL
  ));

CREATE FUNCTION public.billing_commission_context(target_school_id uuid)
RETURNS TABLE (partner_user_id uuid, first_rate_bps integer, renewal_rate_bps integer, holding_days integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT attribution.partner_user_id, policy.first_collection_rate_bps,
    policy.renewal_collection_rate_bps, policy.holding_days
  FROM public.sales_partner_school_attributions attribution
  CROSS JOIN public.sales_partner_commission_policy policy
  WHERE attribution.school_id = target_school_id AND policy.key = 'GLOBAL'
    AND (NULLIF(current_setting('app.current_school_id', true), '')::uuid = target_school_id
      OR public.company_admin_database_context())
$$;
ALTER FUNCTION public.billing_commission_context(uuid) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.billing_commission_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.billing_commission_context(uuid) TO arclivo_app;
