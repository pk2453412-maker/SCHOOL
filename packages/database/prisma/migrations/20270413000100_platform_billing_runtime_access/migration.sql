-- Platform billing services authorize every operation before entering this
-- verified platform transaction. The lifecycle tables previously had tenant
-- RLS policies only, so legitimate platform subscription creation failed.
DO $$
DECLARE
  billing_table TEXT;
BEGIN
  FOREACH billing_table IN ARRAY ARRAY[
    'school_subscriptions',
    'subscription_events',
    'billing_invoices',
    'billing_invoice_items',
    'billing_payments',
    'manual_payments',
    'payment_allocations',
    'billing_refunds'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', billing_table);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL) WITH CHECK (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)',
      billing_table || '_platform_access',
      billing_table
    );
  END LOOP;
END $$;
