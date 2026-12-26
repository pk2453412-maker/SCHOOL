-- The migration login owns these tables. The existing security-definer functions
-- run as the non-login group arclivo_migrator and need their own RLS policies.
-- The application role continues to use the existing actor-specific policies.
CREATE POLICY partner_identity_lookup ON sales_partner_profiles
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_identity_assignment ON sales_partner_profiles
  FOR INSERT TO arclivo_migrator WITH CHECK (status = 'ACTIVE');
CREATE POLICY partner_application_lookup ON sales_partner_applications
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_application_create ON sales_partner_applications
  FOR INSERT TO arclivo_migrator WITH CHECK (true);
CREATE POLICY partner_application_resubmit ON sales_partner_applications
  FOR UPDATE TO arclivo_migrator USING (true) WITH CHECK (true);

CREATE POLICY partner_release_accounts ON financial_ledger_accounts
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_release_events ON sales_partner_commission_events
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_release_eligible ON sales_partner_commission_events
  FOR UPDATE TO arclivo_migrator USING (status = 'PENDING_HOLD') WITH CHECK (status = 'ELIGIBLE');
CREATE POLICY partner_release_history ON financial_ledger_transactions
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_release_post ON financial_ledger_transactions
  FOR INSERT TO arclivo_migrator WITH CHECK (transaction_type IN ('COMMISSION_RELEASE','BONUS_CREDIT'));
CREATE POLICY partner_release_entries_read ON financial_ledger_entries
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_release_entries_post ON financial_ledger_entries
  FOR INSERT TO arclivo_migrator WITH CHECK (EXISTS (
    SELECT 1 FROM financial_ledger_transactions t WHERE t.id = transaction_id
      AND t.transaction_type IN ('COMMISSION_RELEASE','BONUS_CREDIT')
  ));
CREATE POLICY partner_release_bonus_programs ON partner_bonus_programs
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_release_bonus_history ON partner_bonus_grants
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_release_bonus_post ON partner_bonus_grants
  FOR INSERT TO arclivo_migrator WITH CHECK (program_id IS NOT NULL);

-- Seed/bootstrap assignments may run before a platform session exists.
CREATE POLICY partner_assignment_membership_lookup ON platform_memberships
  FOR SELECT TO arclivo_migrator USING (pg_trigger_depth() > 0);

-- Existing role assignments may have been hidden by forced RLS during the
-- earlier identity migration. Only provision missing active identities.
BEGIN;
CREATE POLICY partner_identity_backfill ON platform_memberships
  FOR SELECT TO arclivo_migrator USING (status = 'ACTIVE');
INSERT INTO sales_partner_profiles (user_id, partner_id, referral_code)
SELECT m.user_id, 'ARC-SP-' || lpad(nextval('sales_partner_public_id_seq')::text, 6, '0'),
  'ARC' || upper(substr(md5(m.user_id::text), 1, 12))
FROM platform_memberships m
WHERE m.status = 'ACTIVE' AND NOT EXISTS (
  SELECT 1 FROM sales_partner_profiles p WHERE p.user_id = m.user_id
) AND EXISTS (
  SELECT 1 FROM platform_role_assignments a JOIN roles r ON r.id = a.role_id
  WHERE a.membership_id = m.id AND a.status = 'ACTIVE' AND a.revoked_at IS NULL
    AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
    AND r.key = 'SALES_EXECUTIVE' AND r.context = 'PLATFORM' AND r.is_active AND r.is_system AND r.archived_at IS NULL
) ON CONFLICT (user_id) DO NOTHING;
DROP POLICY partner_identity_backfill ON platform_memberships;
COMMIT;

-- Target and bonus queries need attribution dates, never the full school record.
ALTER TABLE sales_partner_school_attributions ENABLE ROW LEVEL SECURITY;
GRANT SELECT (partner_user_id, attributed_at) ON sales_partner_school_attributions TO arclivo_app;
CREATE POLICY partner_attribution_progress ON sales_partner_school_attributions
  FOR SELECT TO arclivo_app USING (
    public.company_admin_database_context() OR (
      partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
      AND EXISTS (
        SELECT 1 FROM sales_partner_profiles p WHERE p.user_id = partner_user_id AND p.status = 'ACTIVE'
      )
    )
  );
CREATE POLICY partner_attribution_reporting ON sales_partner_school_attributions
  FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_attribution_capture ON sales_partner_school_attributions
  FOR INSERT TO arclivo_migrator WITH CHECK (pg_trigger_depth() > 0);
