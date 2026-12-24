ALTER TABLE sales_partner_support_tickets
  DROP CONSTRAINT IF EXISTS sales_partner_support_tickets_category_check;

ALTER TABLE sales_partner_support_tickets
  ADD CONSTRAINT sales_partner_support_tickets_category_check
  CHECK (category IN (
    'ACCOUNT', 'TECHNICAL', 'SALES', 'PAYMENT',
    'LEAD_OWNERSHIP', 'DUPLICATE_LEAD', 'DEMO_SUPPORT', 'SCHOOL_ONBOARDING',
    'MISSING_COMMISSION', 'INCORRECT_COMMISSION', 'WITHDRAWAL_DELAY', 'PAYMENT_FAILURE',
    'ACCOUNT_VERIFICATION', 'PARTNER_AGREEMENT', 'TRAINING'
  ));
