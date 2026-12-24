ALTER TABLE sales_partner_commission_policy
  ADD COLUMN active boolean NOT NULL DEFAULT false,
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN minimum_withdrawal_minor varchar(19) NOT NULL DEFAULT '50000'
    CHECK (minimum_withdrawal_minor ~ '^(0|[1-9][0-9]{0,18})$'),
  ADD COLUMN maximum_withdrawal_minor varchar(19)
    CHECK (maximum_withdrawal_minor IS NULL OR maximum_withdrawal_minor ~ '^(0|[1-9][0-9]{0,18})$'),
  ADD COLUMN payout_day_of_month integer NOT NULL DEFAULT 7 CHECK (payout_day_of_month BETWEEN 1 AND 28),
  ADD COLUMN effective_at date NOT NULL DEFAULT CURRENT_DATE;

CREATE TABLE sales_partner_commission_policy_versions (
  version integer PRIMARY KEY CHECK (version > 0),
  first_collection_rate_bps integer NOT NULL CHECK (first_collection_rate_bps BETWEEN 0 AND 10000),
  renewal_collection_rate_bps integer NOT NULL CHECK (renewal_collection_rate_bps BETWEEN 0 AND 10000),
  holding_days integer NOT NULL CHECK (holding_days BETWEEN 0 AND 90),
  minimum_withdrawal_minor varchar(19) NOT NULL CHECK (minimum_withdrawal_minor ~ '^(0|[1-9][0-9]{0,18})$'),
  maximum_withdrawal_minor varchar(19) CHECK (maximum_withdrawal_minor IS NULL OR maximum_withdrawal_minor ~ '^(0|[1-9][0-9]{0,18})$'),
  payout_day_of_month integer NOT NULL CHECK (payout_day_of_month BETWEEN 1 AND 28),
  active boolean NOT NULL,
  effective_at date NOT NULL,
  change_reason varchar(500) NOT NULL,
  changed_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE sales_partner_commission_policy_versions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON sales_partner_commission_policy_versions TO arclivo_app;
GRANT SELECT, INSERT ON sales_partner_commission_policy_versions TO arclivo_migrator;
CREATE POLICY sales_partner_commission_policy_versions_read ON sales_partner_commission_policy_versions
  FOR SELECT TO arclivo_app USING (public.company_admin_database_context() OR effective_at <= CURRENT_DATE);
CREATE POLICY sales_partner_commission_policy_versions_insert ON sales_partner_commission_policy_versions
  FOR INSERT TO arclivo_app WITH CHECK (public.company_admin_database_context());

INSERT INTO sales_partner_commission_policy_versions (
  version, first_collection_rate_bps, renewal_collection_rate_bps, holding_days,
  minimum_withdrawal_minor, maximum_withdrawal_minor, payout_day_of_month,
  active, effective_at, change_reason, changed_by
)
SELECT version, first_collection_rate_bps, renewal_collection_rate_bps, holding_days,
  minimum_withdrawal_minor, maximum_withdrawal_minor, payout_day_of_month,
  false, effective_at, 'Initial proposed policy; requires explicit Admin activation.', NULL
FROM sales_partner_commission_policy WHERE key = 'GLOBAL';

ALTER TABLE sales_partner_commission_events
  ADD COLUMN policy_version integer NOT NULL DEFAULT 1
    REFERENCES sales_partner_commission_policy_versions(version) ON DELETE RESTRICT;

DROP FUNCTION public.billing_commission_context(uuid);
CREATE FUNCTION public.billing_commission_context(target_school_id uuid)
RETURNS TABLE (partner_user_id uuid, first_rate_bps integer, renewal_rate_bps integer, holding_days integer, policy_version integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT attribution.partner_user_id, policy.first_collection_rate_bps,
    policy.renewal_collection_rate_bps, policy.holding_days, policy.version
  FROM public.sales_partner_school_attributions attribution
  CROSS JOIN LATERAL (
    SELECT version.first_collection_rate_bps, version.renewal_collection_rate_bps,
      version.holding_days, version.version, version.active
    FROM public.sales_partner_commission_policy_versions version
    WHERE version.effective_at <= CURRENT_DATE
    ORDER BY version.effective_at DESC, version.version DESC
    LIMIT 1
  ) policy
  WHERE attribution.school_id = target_school_id AND policy.active
    AND (NULLIF(current_setting('app.current_school_id', true), '')::uuid = target_school_id
      OR public.company_admin_database_context())
$$;
ALTER FUNCTION public.billing_commission_context(uuid) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.billing_commission_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.billing_commission_context(uuid) TO arclivo_app;

CREATE FUNCTION public.sales_partner_my_renewals()
RETURNS TABLE (school_id uuid, school_name text, school_code text, lifecycle text, plan_name text,
  subscription_status text, billing_cycle text, eligible_amount_minor text, attributed_at timestamptz,
  renewal_at timestamptz, last_renewal_paid_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT school.id, school.name::text, school.school_code::text, school.status::text,
    subscription.plan_name, subscription.status, subscription.billing_cycle,
    subscription.agreed_price_minor, attribution.attributed_at, subscription.renewal_at,
    subscription.last_renewal_paid_at
  FROM public.sales_partner_school_attributions attribution
  JOIN public.schools school ON school.id = attribution.school_id
  LEFT JOIN LATERAL (
    SELECT version.configuration->>'name' AS plan_name, current_subscription.billing_cycle,
      current_subscription.agreed_price_minor,
      CASE WHEN current_subscription.status = 'TRIALING' AND current_subscription.trial_ends_at <= CURRENT_TIMESTAMP
          OR current_subscription.status = 'ACTIVE' AND current_subscription.current_period_end <= CURRENT_TIMESTAMP
        THEN 'EXPIRED' ELSE current_subscription.status::text END AS status,
      CASE WHEN current_subscription.status = 'TRIALING' THEN current_subscription.trial_ends_at
        ELSE COALESCE(current_subscription.renewal_at, current_subscription.current_period_end) END AS renewal_at,
      (SELECT max(payment.captured_at) FROM public.billing_payments payment
        JOIN public.payment_allocations allocation ON allocation.payment_id = payment.id AND allocation.school_id = payment.school_id
        JOIN public.billing_invoices invoice ON invoice.id = allocation.invoice_id AND invoice.school_id = allocation.school_id
        WHERE invoice.subscription_id = current_subscription.id AND payment.status = 'CAPTURED'
          AND invoice.snapshot->>'purpose' = 'RENEWAL') AS last_renewal_paid_at
    FROM public.school_subscriptions current_subscription
    JOIN public.plan_versions version ON version.id = current_subscription.plan_version_id
    WHERE current_subscription.school_id = school.id
    ORDER BY (current_subscription.status IN ('ACTIVE','TRIALING','PENDING_PAYMENT','PAST_DUE','GRACE_PERIOD')) DESC,
      current_subscription.created_at DESC, current_subscription.id DESC
    LIMIT 1
  ) subscription ON true
  WHERE attribution.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.platform_memberships membership
      JOIN public.platform_role_assignments assignment ON assignment.membership_id = membership.id
      JOIN public.roles role ON role.id = assignment.role_id
      WHERE membership.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
        AND membership.user_id = attribution.partner_user_id AND membership.status = 'ACTIVE'
        AND assignment.status = 'ACTIVE' AND assignment.starts_at <= CURRENT_TIMESTAMP
        AND (assignment.expires_at IS NULL OR assignment.expires_at > CURRENT_TIMESTAMP)
        AND role.context = 'PLATFORM' AND role.key = 'SALES_EXECUTIVE'
        AND role.is_system AND role.is_active AND role.archived_at IS NULL
    )
  ORDER BY subscription.renewal_at NULLS LAST, school.name, school.id;
$$;
ALTER FUNCTION public.sales_partner_my_renewals() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_my_renewals() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_my_renewals() TO arclivo_app;

CREATE TABLE financial_ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_code varchar(48) NOT NULL UNIQUE,
  account_type varchar(16) NOT NULL CHECK (account_type IN ('ASSET','LIABILITY','EXPENSE','REVENUE','EQUITY')),
  normal_side varchar(6) NOT NULL CHECK (normal_side IN ('DEBIT','CREDIT')),
  description varchar(200) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO financial_ledger_accounts(account_code, account_type, normal_side, description) VALUES
  ('PLATFORM_CASH', 'ASSET', 'DEBIT', 'Platform cash and payout clearing'),
  ('COMMISSION_EXPENSE', 'EXPENSE', 'DEBIT', 'Sales Partner subscription commission expense'),
  ('BONUS_EXPENSE', 'EXPENSE', 'DEBIT', 'Sales Partner bonus expense'),
  ('PARTNER_PENDING', 'LIABILITY', 'CREDIT', 'Commission within the holding period'),
  ('PARTNER_AVAILABLE', 'LIABILITY', 'CREDIT', 'Commission available for withdrawal'),
  ('PARTNER_RESERVED', 'LIABILITY', 'CREDIT', 'Funds reserved for partner withdrawals'),
  ('PARTNER_RECOVERABLE', 'ASSET', 'DEBIT', 'Commission recoverable from future partner earnings'),
  ('PARTNER_ADJUSTMENT', 'EXPENSE', 'DEBIT', 'Authorized partner financial adjustments');

CREATE TABLE partner_withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_reference varchar(40) NOT NULL UNIQUE,
  partner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  payment_method_id uuid NOT NULL,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  currency char(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status varchar(28) NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','UNDER_REVIEW','APPROVED','PROCESSING','PAID','REJECTED','CANCELLED','FAILED','RECONCILIATION_REQUIRED')),
  idempotency_key varchar(128) NOT NULL UNIQUE,
  payment_destination_snapshot jsonb NOT NULL,
  reserved_ledger_transaction_id uuid,
  settlement_reference varchar(128),
  reason varchar(500),
  requested_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  approved_at timestamptz(3),
  processed_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  processed_at timestamptz(3),
  paid_at timestamptz(3),
  rejected_at timestamptz(3),
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX partner_withdrawal_requests_partner_idx ON partner_withdrawal_requests(partner_user_id, requested_at DESC);
CREATE INDEX partner_withdrawal_requests_admin_idx ON partner_withdrawal_requests(status, requested_at);
CREATE UNIQUE INDEX partner_withdrawal_settlement_reference_idx ON partner_withdrawal_requests(settlement_reference) WHERE settlement_reference IS NOT NULL;

CREATE TABLE partner_withdrawal_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  withdrawal_id uuid NOT NULL REFERENCES partner_withdrawal_requests(id) ON DELETE RESTRICT,
  school_id uuid REFERENCES schools(id) ON DELETE RESTRICT,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX partner_withdrawal_allocations_withdrawal_idx ON partner_withdrawal_allocations(withdrawal_id);
CREATE INDEX partner_withdrawal_allocations_school_idx ON partner_withdrawal_allocations(school_id, withdrawal_id);

CREATE TABLE partner_payout_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  withdrawal_id uuid NOT NULL REFERENCES partner_withdrawal_requests(id) ON DELETE RESTRICT,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  provider varchar(24) NOT NULL DEFAULT 'MANUAL' CHECK (provider IN ('MANUAL','RAZORPAY','OTHER')),
  status varchar(24) NOT NULL CHECK (status IN ('PROCESSING','PAID','FAILED','UNKNOWN')),
  idempotency_key varchar(180) NOT NULL UNIQUE,
  transfer_reference varchar(128),
  initiated_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  confirmed_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  reason varchar(500),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (withdrawal_id, attempt_number)
);
CREATE UNIQUE INDEX partner_payout_attempts_transfer_reference_idx ON partner_payout_attempts(transfer_reference) WHERE transfer_reference IS NOT NULL;

CREATE TABLE partner_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  method_type varchar(8) NOT NULL CHECK (method_type IN ('UPI','BANK')),
  beneficiary_name varchar(160) NOT NULL,
  upi_id_encrypted text,
  bank_name varchar(120),
  account_number_encrypted text,
  account_last4 varchar(4),
  ifsc varchar(11),
  verification_status varchar(16) NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING','VERIFIED','REJECTED')),
  is_default boolean NOT NULL DEFAULT false,
  verified_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  verified_at timestamptz(3),
  verification_note varchar(500),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((method_type = 'UPI' AND upi_id_encrypted IS NOT NULL AND account_number_encrypted IS NULL)
    OR (method_type = 'BANK' AND account_number_encrypted IS NOT NULL AND ifsc IS NOT NULL AND upi_id_encrypted IS NULL))
);
CREATE INDEX partner_payment_methods_owner_idx ON partner_payment_methods(partner_user_id, verification_status, is_default);
CREATE UNIQUE INDEX partner_payment_methods_one_default_idx ON partner_payment_methods(partner_user_id) WHERE is_default;
ALTER TABLE partner_withdrawal_requests
  ADD CONSTRAINT partner_withdrawal_payment_method_fkey FOREIGN KEY (payment_method_id) REFERENCES partner_payment_methods(id) ON DELETE RESTRICT;

CREATE TABLE financial_ledger_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_reference varchar(180) NOT NULL UNIQUE,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  transaction_type varchar(48) NOT NULL,
  partner_user_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  school_id uuid REFERENCES schools(id) ON DELETE RESTRICT,
  commission_event_id uuid UNIQUE REFERENCES sales_partner_commission_events(id) ON DELETE RESTRICT,
  source_reference varchar(180),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_membership_id uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX financial_ledger_transactions_partner_idx ON financial_ledger_transactions(partner_user_id, created_at DESC);
CREATE INDEX financial_ledger_transactions_school_idx ON financial_ledger_transactions(school_id, created_at DESC);

CREATE TABLE financial_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES financial_ledger_transactions(id) ON DELETE RESTRICT,
  account_id uuid NOT NULL REFERENCES financial_ledger_accounts(id) ON DELETE RESTRICT,
  partner_user_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  school_id uuid REFERENCES schools(id) ON DELETE RESTRICT,
  debit_minor varchar(19) NOT NULL DEFAULT '0' CHECK (debit_minor ~ '^(0|[1-9][0-9]{0,18})$' AND debit_minor::numeric <= 9223372036854775807),
  credit_minor varchar(19) NOT NULL DEFAULT '0' CHECK (credit_minor ~ '^(0|[1-9][0-9]{0,18})$' AND credit_minor::numeric <= 9223372036854775807),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((debit_minor = '0' AND credit_minor <> '0') OR (credit_minor = '0' AND debit_minor <> '0'))
);
CREATE INDEX financial_ledger_entries_partner_account_idx ON financial_ledger_entries(partner_user_id, account_id, created_at);
CREATE INDEX financial_ledger_entries_transaction_idx ON financial_ledger_entries(transaction_id);

ALTER TABLE partner_withdrawal_requests ADD COLUMN paid_ledger_transaction_id uuid;
ALTER TABLE partner_withdrawal_requests
  ADD CONSTRAINT partner_withdrawal_reserved_ledger_fkey FOREIGN KEY (reserved_ledger_transaction_id) REFERENCES financial_ledger_transactions(id) ON DELETE RESTRICT,
  ADD CONSTRAINT partner_withdrawal_paid_ledger_fkey FOREIGN KEY (paid_ledger_transaction_id) REFERENCES financial_ledger_transactions(id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX partner_withdrawal_reserved_ledger_unique_idx ON partner_withdrawal_requests(reserved_ledger_transaction_id) WHERE reserved_ledger_transaction_id IS NOT NULL;
CREATE UNIQUE INDEX partner_withdrawal_paid_ledger_unique_idx ON partner_withdrawal_requests(paid_ledger_transaction_id) WHERE paid_ledger_transaction_id IS NOT NULL;

CREATE TABLE partner_bonus_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  description varchar(1000) NOT NULL,
  target_count integer CHECK (target_count IS NULL OR target_count > 0),
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  maximum_reward_minor varchar(19) CHECK (maximum_reward_minor IS NULL OR (maximum_reward_minor ~ '^[1-9][0-9]{0,18}$' AND maximum_reward_minor::numeric <= 9223372036854775807)),
  starts_at date NOT NULL,
  ends_at date,
  active boolean NOT NULL DEFAULT false,
  approval_required boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE TABLE partner_bonus_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  program_id uuid REFERENCES partner_bonus_programs(id) ON DELETE RESTRICT,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  reason varchar(500) NOT NULL,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  ledger_transaction_id uuid NOT NULL UNIQUE REFERENCES financial_ledger_transactions(id) ON DELETE RESTRICT,
  granted_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX partner_bonus_grant_once_per_program_idx ON partner_bonus_grants(program_id, partner_user_id) WHERE program_id IS NOT NULL;
CREATE INDEX partner_bonus_grants_partner_idx ON partner_bonus_grants(partner_user_id, created_at DESC);

CREATE TABLE partner_payout_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_reference varchar(48) NOT NULL UNIQUE,
  payout_month date NOT NULL UNIQUE,
  payout_date date NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','PROCESSING','RECONCILIATION','CLOSED','CANCELLED')),
  total_amount_minor varchar(19) NOT NULL DEFAULT '0' CHECK (total_amount_minor ~ '^(0|[1-9][0-9]{0,18})$'),
  item_count integer NOT NULL DEFAULT 0 CHECK (item_count >= 0),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  approved_at timestamptz(3),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX partner_payout_batches_status_idx ON partner_payout_batches(status, payout_date);
CREATE TABLE partner_payout_batch_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES partner_payout_batches(id) ON DELETE RESTRICT,
  withdrawal_id uuid NOT NULL REFERENCES partner_withdrawal_requests(id) ON DELETE RESTRICT,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$'),
  status varchar(16) NOT NULL DEFAULT 'INCLUDED' CHECK (status IN ('INCLUDED','EXCLUDED','PROCESSING','PAID','FAILED')),
  exclusion_reason varchar(500),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (batch_id, withdrawal_id),
  CHECK ((status <> 'EXCLUDED') OR exclusion_reason IS NOT NULL)
);
CREATE INDEX partner_payout_batch_items_batch_idx ON partner_payout_batch_items(batch_id, status);
CREATE UNIQUE INDEX partner_payout_batch_items_active_withdrawal_idx ON partner_payout_batch_items(withdrawal_id)
  WHERE status IN ('INCLUDED','PROCESSING');

CREATE TABLE partner_financial_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_reference varchar(48) NOT NULL UNIQUE,
  partner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  related_ledger_transaction_id uuid REFERENCES financial_ledger_transactions(id) ON DELETE RESTRICT,
  category varchar(32) NOT NULL CHECK (category IN ('MISSING_COMMISSION','INCORRECT_COMMISSION','SCHOOL_ATTRIBUTION','MISSING_RENEWAL','WITHDRAWAL_DELAY','INCORRECT_DEDUCTION','PAYMENT_FAILURE','REFUND_ADJUSTMENT','OTHER')),
  subject varchar(180) NOT NULL,
  description varchar(4000) NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','WAITING_FOR_ADMIN','WAITING_FOR_PARTNER','ADJUSTMENT_PENDING_APPROVAL','RESOLVED','REJECTED','CLOSED')),
  resolution varchar(1000),
  resolved_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  resolved_at timestamptz(3),
  adjustment_amount_minor varchar(19) CHECK (adjustment_amount_minor IS NULL OR (adjustment_amount_minor ~ '^[1-9][0-9]{0,18}$' AND adjustment_amount_minor::numeric <= 9223372036854775807)),
  adjustment_proposed_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  adjustment_approved_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  adjustment_ledger_transaction_id uuid UNIQUE REFERENCES financial_ledger_transactions(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX partner_financial_disputes_partner_idx ON partner_financial_disputes(partner_user_id, updated_at DESC);
CREATE INDEX partner_financial_disputes_admin_idx ON partner_financial_disputes(status, created_at);
CREATE TABLE partner_financial_dispute_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dispute_id uuid NOT NULL REFERENCES partner_financial_disputes(id) ON DELETE RESTRICT,
  author_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  visibility varchar(12) NOT NULL DEFAULT 'PUBLIC' CHECK (visibility IN ('PUBLIC','INTERNAL')),
  body varchar(4000) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX partner_financial_dispute_messages_dispute_idx ON partner_financial_dispute_messages(dispute_id, created_at);

CREATE FUNCTION public.assert_financial_ledger_transaction_balanced()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  target_transaction uuid;
  debit_total numeric;
  credit_total numeric;
BEGIN
  IF TG_TABLE_NAME = 'financial_ledger_transactions' THEN
    target_transaction := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    target_transaction := OLD.transaction_id;
  ELSE
    target_transaction := NEW.transaction_id;
  END IF;
  SELECT COALESCE(sum(debit_minor::numeric), 0), COALESCE(sum(credit_minor::numeric), 0)
    INTO debit_total, credit_total FROM public.financial_ledger_entries WHERE transaction_id = target_transaction;
  IF debit_total = 0 OR debit_total <> credit_total THEN
    RAISE EXCEPTION 'Financial ledger transaction % is not balanced', target_transaction;
  END IF;
  RETURN NULL;
END;
$$;
ALTER FUNCTION public.assert_financial_ledger_transaction_balanced() OWNER TO arclivo_migrator;
CREATE CONSTRAINT TRIGGER financial_ledger_must_balance
  AFTER INSERT OR UPDATE OR DELETE ON financial_ledger_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.assert_financial_ledger_transaction_balanced();
CREATE CONSTRAINT TRIGGER financial_ledger_transaction_must_balance
  AFTER INSERT ON financial_ledger_transactions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.assert_financial_ledger_transaction_balanced();

-- Historical commission ledger postings require a separately reviewed backfill policy.
ALTER TABLE financial_ledger_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_withdrawal_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_payout_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_bonus_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_bonus_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_payout_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_payout_batch_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_financial_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_financial_dispute_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON financial_ledger_accounts TO arclivo_app;
GRANT SELECT, INSERT ON financial_ledger_transactions TO arclivo_app;
GRANT SELECT, INSERT ON financial_ledger_entries TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_withdrawal_requests TO arclivo_app;
GRANT SELECT, INSERT ON partner_withdrawal_allocations TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_payment_methods TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_payout_attempts TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_bonus_programs TO arclivo_app;
GRANT SELECT, INSERT ON partner_bonus_grants TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_payout_batches TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_payout_batch_items TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON partner_financial_disputes TO arclivo_app;
GRANT SELECT, INSERT ON partner_financial_dispute_messages TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON financial_ledger_accounts, financial_ledger_transactions, financial_ledger_entries,
  partner_withdrawal_requests, partner_payment_methods TO arclivo_migrator;
GRANT SELECT, INSERT ON partner_withdrawal_allocations TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE ON partner_payout_attempts TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE ON partner_bonus_programs TO arclivo_migrator;
GRANT SELECT, INSERT ON partner_bonus_grants TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE ON partner_payout_batches TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE ON partner_payout_batch_items TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE ON partner_financial_disputes TO arclivo_migrator;
GRANT SELECT, INSERT ON partner_financial_dispute_messages TO arclivo_migrator;
CREATE POLICY financial_ledger_accounts_read ON financial_ledger_accounts FOR SELECT TO arclivo_app USING (true);
CREATE POLICY financial_ledger_transaction_read ON financial_ledger_transactions FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context() OR partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    OR school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY financial_ledger_transaction_insert ON financial_ledger_transactions FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context()
    OR (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
      AND transaction_type IN ('WITHDRAWAL_RESERVE','WITHDRAWAL_RELEASE','COMMISSION_RELEASE'))
    OR (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
      AND commission_event_id IS NOT NULL));
CREATE POLICY financial_ledger_entry_read ON financial_ledger_entries FOR SELECT TO arclivo_app
  USING (EXISTS (SELECT 1 FROM financial_ledger_transactions t WHERE t.id = transaction_id));
CREATE POLICY financial_ledger_entry_insert ON financial_ledger_entries FOR INSERT TO arclivo_app
  WITH CHECK (EXISTS (SELECT 1 FROM financial_ledger_transactions t WHERE t.id = transaction_id
    AND (public.company_admin_database_context()
      OR t.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
      OR t.school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid)));
CREATE POLICY partner_withdrawal_read ON partner_withdrawal_requests FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_withdrawal_insert ON partner_withdrawal_requests FOR INSERT TO arclivo_app
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);
CREATE POLICY partner_withdrawal_update ON partner_withdrawal_requests FOR UPDATE TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context())
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_withdrawal_allocation_read ON partner_withdrawal_allocations FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context() OR EXISTS (SELECT 1 FROM partner_withdrawal_requests w
    WHERE w.id = withdrawal_id AND w.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid));
CREATE POLICY partner_withdrawal_allocation_insert ON partner_withdrawal_allocations FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context() OR EXISTS (SELECT 1 FROM partner_withdrawal_requests w
    WHERE w.id = withdrawal_id AND w.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid));
CREATE POLICY partner_payment_method_read ON partner_payment_methods FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_payment_method_insert ON partner_payment_methods FOR INSERT TO arclivo_app
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);
CREATE POLICY partner_payment_method_update ON partner_payment_methods FOR UPDATE TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context())
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_payout_attempt_read ON partner_payout_attempts FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context() OR EXISTS (SELECT 1 FROM partner_withdrawal_requests w
    WHERE w.id = withdrawal_id AND w.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid));
CREATE POLICY partner_payout_attempt_admin_insert ON partner_payout_attempts FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_payout_attempt_admin_update ON partner_payout_attempts FOR UPDATE TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_bonus_program_read ON partner_bonus_programs FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context() OR active OR EXISTS (SELECT 1 FROM partner_bonus_grants g
    WHERE g.program_id = id AND g.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid));
CREATE POLICY partner_bonus_program_admin_write ON partner_bonus_programs FOR ALL TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_bonus_grant_read ON partner_bonus_grants FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_bonus_grant_admin_insert ON partner_bonus_grants FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_payout_batch_admin_read ON partner_payout_batches FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context());
CREATE POLICY partner_payout_batch_admin_write ON partner_payout_batches FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_payout_batch_admin_update ON partner_payout_batches FOR UPDATE TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_payout_batch_item_admin_read ON partner_payout_batch_items FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context());
CREATE POLICY partner_payout_batch_item_admin_insert ON partner_payout_batch_items FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_payout_batch_item_admin_update ON partner_payout_batch_items FOR UPDATE TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_financial_dispute_read ON partner_financial_disputes FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_financial_dispute_partner_insert ON partner_financial_disputes FOR INSERT TO arclivo_app
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);
CREATE POLICY partner_financial_dispute_admin_update ON partner_financial_disputes FOR UPDATE TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY partner_financial_dispute_message_read ON partner_financial_dispute_messages FOR SELECT TO arclivo_app
  USING (EXISTS (SELECT 1 FROM partner_financial_disputes d WHERE d.id = dispute_id
    AND (public.company_admin_database_context() OR (d.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND visibility = 'PUBLIC'))));
CREATE POLICY partner_financial_dispute_message_insert ON partner_financial_dispute_messages FOR INSERT TO arclivo_app
  WITH CHECK (EXISTS (SELECT 1 FROM partner_financial_disputes d WHERE d.id = dispute_id AND (
    (public.company_admin_database_context() AND author_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid)
    OR (d.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND author_user_id = d.partner_user_id AND visibility = 'PUBLIC'))));

CREATE FUNCTION public.protect_partner_payment_method_verification()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT public.company_admin_database_context() AND (
    (NEW.verification_status IS DISTINCT FROM OLD.verification_status AND NEW.verification_status <> 'PENDING')
    OR NEW.verified_by IS DISTINCT FROM OLD.verified_by OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
    OR NEW.verification_note IS DISTINCT FROM OLD.verification_note
  ) THEN
    RAISE EXCEPTION 'Only an authorized Admin can verify a partner payment method';
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.protect_partner_payment_method_verification() OWNER TO arclivo_migrator;
CREATE TRIGGER partner_payment_method_verification_guard BEFORE UPDATE ON partner_payment_methods
  FOR EACH ROW EXECUTE FUNCTION public.protect_partner_payment_method_verification();

ALTER TABLE sales_partner_commission_events ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.release_matured_sales_partner_commissions(target_partner_user_id uuid DEFAULT NULL)
RETURNS TABLE (released_minor text, released_events integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  event_row record;
  pending_account_id uuid;
  available_account_id uuid;
  created_ledger_id uuid;
  ledger_id uuid;
  ledger_reference text;
  event_pending_minor numeric;
  amount_to_release numeric;
  total_released_minor numeric := 0;
  total_released_events integer := 0;
BEGIN
  SELECT id INTO pending_account_id FROM public.financial_ledger_accounts WHERE account_code = 'PARTNER_PENDING';
  SELECT id INTO available_account_id FROM public.financial_ledger_accounts WHERE account_code = 'PARTNER_AVAILABLE';
  IF pending_account_id IS NULL OR available_account_id IS NULL THEN
    RAISE EXCEPTION 'Partner commission release accounts are not configured';
  END IF;

  FOR event_row IN
    SELECT commission_event.id, commission_event.school_id, commission_event.partner_user_id,
      commission_event.commission_minor, commission_event.currency
    FROM public.sales_partner_commission_events commission_event
    WHERE commission_event.status = 'PENDING_HOLD'
      AND commission_event.hold_until <= clock_timestamp()
      AND commission_event.kind IN ('FIRST_COLLECTION', 'RENEWAL_COLLECTION')
      AND (target_partner_user_id IS NULL OR commission_event.partner_user_id = target_partner_user_id)
    ORDER BY commission_event.hold_until, commission_event.created_at, commission_event.id
    FOR UPDATE SKIP LOCKED
  LOOP
    -- Do not release historic events until their reviewed backfill has posted the earning transaction.
    IF NOT EXISTS (
      SELECT 1 FROM public.financial_ledger_transactions existing_earned
      WHERE existing_earned.commission_event_id = event_row.id
        AND existing_earned.transaction_type = 'COMMISSION_EARNED'
    ) THEN
      CONTINUE;
    END IF;

    SELECT GREATEST(0,
      COALESCE((
        SELECT sum(entry.credit_minor::numeric - entry.debit_minor::numeric)
        FROM public.financial_ledger_transactions ledger_tx
        JOIN public.financial_ledger_entries entry ON entry.transaction_id = ledger_tx.id
        JOIN public.financial_ledger_accounts account ON account.id = entry.account_id
        WHERE ledger_tx.commission_event_id = event_row.id AND account.account_code = 'PARTNER_PENDING'
      ), 0)
      + COALESCE((
        SELECT sum(entry.credit_minor::numeric - entry.debit_minor::numeric)
        FROM public.financial_ledger_transactions ledger_tx
        JOIN public.financial_ledger_entries entry ON entry.transaction_id = ledger_tx.id
        JOIN public.financial_ledger_accounts account ON account.id = entry.account_id
        WHERE ledger_tx.transaction_type = 'COMMISSION_REVERSAL'
          AND ledger_tx.metadata->>'originalCommissionEventId' = event_row.id::text
          AND account.account_code = 'PARTNER_PENDING'
      ), 0)
    ) INTO event_pending_minor;
    amount_to_release := LEAST(event_pending_minor, event_row.commission_minor::numeric);

    IF amount_to_release > 0 THEN
      ledger_id := gen_random_uuid();
      ledger_reference := 'ARC-LED-' || upper(replace(ledger_id::text, '-', ''));
      created_ledger_id := NULL;
      INSERT INTO public.financial_ledger_transactions
        (id, transaction_reference, idempotency_key, transaction_type, partner_user_id, school_id,
         source_reference, currency, metadata)
      VALUES
        (ledger_id, ledger_reference, 'commission-release:' || event_row.id::text, 'COMMISSION_RELEASE',
         event_row.partner_user_id, event_row.school_id, event_row.id::text, event_row.currency,
         jsonb_build_object('commissionEventId', event_row.id, 'releasedMinor', amount_to_release::text))
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id INTO created_ledger_id;

      IF created_ledger_id IS NOT NULL THEN
        INSERT INTO public.financial_ledger_entries
          (transaction_id, account_id, partner_user_id, school_id, debit_minor, credit_minor)
        VALUES
          (created_ledger_id, pending_account_id, event_row.partner_user_id, event_row.school_id,
           amount_to_release::text, '0'),
          (created_ledger_id, available_account_id, event_row.partner_user_id, event_row.school_id,
           '0', amount_to_release::text);
        total_released_minor := total_released_minor + amount_to_release;
      END IF;
    END IF;

    UPDATE public.sales_partner_commission_events
      SET status = 'ELIGIBLE'
      WHERE id = event_row.id AND status = 'PENDING_HOLD';
    total_released_events := total_released_events + 1;
  END LOOP;

  RETURN QUERY SELECT total_released_minor::text, total_released_events;
END;
$$;
ALTER FUNCTION public.release_matured_sales_partner_commissions(uuid) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.release_matured_sales_partner_commissions(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_matured_sales_partner_commissions(uuid) TO arclivo_app;

CREATE FUNCTION public.grant_eligible_sales_partner_target_bonuses()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  candidate record;
  grant_id uuid;
  ledger_id uuid;
  transaction_reference text;
  idempotency_key text;
  expense_account_id uuid;
  available_account_id uuid;
  granted_count integer := 0;
BEGIN
  SELECT id INTO expense_account_id FROM public.financial_ledger_accounts WHERE account_code = 'BONUS_EXPENSE';
  SELECT id INTO available_account_id FROM public.financial_ledger_accounts WHERE account_code = 'PARTNER_AVAILABLE';
  IF expense_account_id IS NULL OR available_account_id IS NULL THEN
    RAISE EXCEPTION 'Partner bonus ledger accounts are not configured';
  END IF;

  FOR candidate IN
    SELECT program.id AS program_id, program.name, program.amount_minor, program.target_count,
      program.created_by, attribution.partner_user_id, count(*)::integer AS progress_count
    FROM public.partner_bonus_programs program
    JOIN public.sales_partner_school_attributions attribution
      ON attribution.attributed_at::date >= program.starts_at
      AND attribution.attributed_at::date <= LEAST(CURRENT_DATE, COALESCE(program.ends_at, CURRENT_DATE))
    JOIN public.sales_partner_profiles partner
      ON partner.user_id = attribution.partner_user_id AND partner.status = 'ACTIVE'
    WHERE program.active AND NOT program.approval_required AND program.target_count IS NOT NULL
      AND program.starts_at <= CURRENT_DATE
    GROUP BY program.id, program.name, program.amount_minor, program.target_count, program.created_by,
      attribution.partner_user_id
    HAVING count(*) >= program.target_count
    ORDER BY program.id, attribution.partner_user_id
  LOOP
    idempotency_key := 'partner-bonus-program:' || candidate.program_id::text || ':' || candidate.partner_user_id::text;
    PERFORM pg_advisory_xact_lock(hashtextextended(idempotency_key, 0));
    IF EXISTS (
      SELECT 1 FROM public.partner_bonus_grants existing
      WHERE existing.program_id = candidate.program_id AND existing.partner_user_id = candidate.partner_user_id
    ) THEN
      CONTINUE;
    END IF;

    grant_id := gen_random_uuid();
    ledger_id := gen_random_uuid();
    transaction_reference := 'ARC-LED-' || upper(replace(ledger_id::text, '-', ''));
    INSERT INTO public.financial_ledger_transactions
      (id, transaction_reference, idempotency_key, transaction_type, partner_user_id, source_reference, currency,
       metadata, created_by_membership_id)
    VALUES (ledger_id, transaction_reference, idempotency_key, 'BONUS_CREDIT', candidate.partner_user_id,
      candidate.program_id::text, 'INR',
      jsonb_build_object('programId', candidate.program_id, 'programName', candidate.name,
        'targetCount', candidate.target_count, 'progressCount', candidate.progress_count, 'automated', true),
      candidate.created_by);
    INSERT INTO public.financial_ledger_entries
      (transaction_id, account_id, partner_user_id, debit_minor, credit_minor)
    VALUES (ledger_id, expense_account_id, NULL, candidate.amount_minor, '0'),
      (ledger_id, available_account_id, candidate.partner_user_id, '0', candidate.amount_minor);
    INSERT INTO public.partner_bonus_grants
      (id, partner_user_id, program_id, amount_minor, reason, idempotency_key, ledger_transaction_id, granted_by)
    VALUES (grant_id, candidate.partner_user_id, candidate.program_id, candidate.amount_minor,
      'Automatically awarded for reaching ' || candidate.progress_count::text || ' attributed schools; target ' || candidate.target_count::text || '.',
      idempotency_key, ledger_id, candidate.created_by);
    granted_count := granted_count + 1;
  END LOOP;
  RETURN granted_count;
END;
$$;
ALTER FUNCTION public.grant_eligible_sales_partner_target_bonuses() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.grant_eligible_sales_partner_target_bonuses() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grant_eligible_sales_partner_target_bonuses() TO arclivo_app;
