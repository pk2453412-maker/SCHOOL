-- Company-wide accounting is separate from school ERP accounting and the
-- partner wallet ledger. Existing financial data is left untouched.
CREATE TABLE company_financial_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','UNDER_REVIEW','CLOSED','REOPENED')),
  closed_at timestamptz(3),
  closed_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date >= start_date),
  UNIQUE (start_date, end_date)
);
CREATE INDEX company_financial_periods_lookup_idx ON company_financial_periods(start_date, end_date, status);

CREATE TABLE company_chart_of_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_code varchar(48) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  account_type varchar(16) NOT NULL CHECK (account_type IN ('ASSET','LIABILITY','EQUITY','INCOME','EXPENSE')),
  normal_side varchar(6) NOT NULL CHECK (normal_side IN ('DEBIT','CREDIT')),
  parent_id uuid REFERENCES company_chart_of_accounts(id) ON DELETE RESTRICT,
  is_system boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX company_chart_of_accounts_parent_idx ON company_chart_of_accounts(parent_id);

CREATE TABLE company_financial_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_code varchar(48) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  account_kind varchar(12) NOT NULL CHECK (account_kind IN ('BANK','CASH','CLEARING')),
  chart_account_id uuid NOT NULL REFERENCES company_chart_of_accounts(id) ON DELETE RESTRICT,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  opening_balance_minor varchar(19) NOT NULL DEFAULT '0' CHECK (opening_balance_minor ~ '^(0|[1-9][0-9]{0,18})$' AND opening_balance_minor::numeric <= 9223372036854775807),
  bank_name varchar(140),
  account_last4 varchar(4),
  notes varchar(500),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX company_financial_accounts_kind_idx ON company_financial_accounts(account_kind, active, currency);

CREATE TABLE company_financial_journals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_number varchar(64) NOT NULL UNIQUE,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  period_id uuid NOT NULL REFERENCES company_financial_periods(id) ON DELETE RESTRICT,
  journal_date date NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  journal_type varchar(40) NOT NULL,
  description varchar(500) NOT NULL,
  source_reference varchar(180) UNIQUE,
  status varchar(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','POSTED','REVERSED')),
  reversed_journal_id uuid UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  posted_at timestamptz(3)
);
CREATE INDEX company_financial_journals_date_idx ON company_financial_journals(journal_date DESC, currency, status);
CREATE INDEX company_financial_journals_period_idx ON company_financial_journals(period_id, status, journal_date);

CREATE TABLE company_financial_journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id uuid NOT NULL REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  account_id uuid NOT NULL REFERENCES company_chart_of_accounts(id) ON DELETE RESTRICT,
  financial_account_id uuid REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  description varchar(300),
  debit_minor varchar(19) NOT NULL DEFAULT '0' CHECK (debit_minor ~ '^(0|[1-9][0-9]{0,18})$' AND debit_minor::numeric <= 9223372036854775807),
  credit_minor varchar(19) NOT NULL DEFAULT '0' CHECK (credit_minor ~ '^(0|[1-9][0-9]{0,18})$' AND credit_minor::numeric <= 9223372036854775807),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((debit_minor::numeric > 0 AND credit_minor = '0') OR (credit_minor::numeric > 0 AND debit_minor = '0'))
);
CREATE INDEX company_financial_journal_entries_account_idx ON company_financial_journal_entries(account_id, journal_id);
CREATE INDEX company_financial_journal_entries_financial_account_idx ON company_financial_journal_entries(financial_account_id, journal_id) WHERE financial_account_id IS NOT NULL;

CREATE FUNCTION company_financial_journal_post_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE debit_total numeric; credit_total numeric; period_status text; period_contains_date boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'REVERSED' THEN RAISE EXCEPTION 'Reversed company journals are immutable'; END IF;
    IF OLD.status = 'POSTED' AND NEW.status <> 'REVERSED' THEN
      RAISE EXCEPTION 'Posted company journals are immutable; create a reversing journal';
    END IF;
    IF OLD.status = 'POSTED' AND NEW.status = 'REVERSED' AND NOT EXISTS (
      SELECT 1 FROM public.company_financial_journals reversal
      WHERE reversal.reversed_journal_id = OLD.id AND reversal.status = 'POSTED'
    ) THEN RAISE EXCEPTION 'A posted reversing journal is required'; END IF;
  END IF;
  IF NEW.status = 'POSTED' THEN
    SELECT status, NEW.journal_date BETWEEN start_date AND end_date
      INTO period_status, period_contains_date FROM public.company_financial_periods WHERE id = NEW.period_id;
    IF period_status NOT IN ('OPEN','REOPENED') THEN RAISE EXCEPTION 'Financial period is closed'; END IF;
    IF NOT period_contains_date THEN RAISE EXCEPTION 'Journal date does not match its financial period'; END IF;
    SELECT COALESCE(sum(debit_minor::numeric),0), COALESCE(sum(credit_minor::numeric),0)
      INTO debit_total, credit_total FROM public.company_financial_journal_entries WHERE journal_id = NEW.id;
    IF debit_total <= 0 OR debit_total <> credit_total THEN RAISE EXCEPTION 'Company journal is not balanced'; END IF;
    NEW.posted_at := COALESCE(NEW.posted_at, CURRENT_TIMESTAMP);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER company_financial_journal_post_guard_trigger
  BEFORE INSERT OR UPDATE ON company_financial_journals FOR EACH ROW EXECUTE FUNCTION company_financial_journal_post_guard();
CREATE FUNCTION company_financial_journal_entry_immutable_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE current_status text; target_id uuid;
BEGIN
  target_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.journal_id ELSE NEW.journal_id END;
  SELECT status INTO current_status FROM public.company_financial_journals WHERE id = target_id;
  IF current_status = 'POSTED' THEN RAISE EXCEPTION 'Posted company journal entries are immutable'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER company_financial_journal_entry_immutable_guard_trigger
  BEFORE INSERT OR UPDATE OR DELETE ON company_financial_journal_entries FOR EACH ROW EXECUTE FUNCTION company_financial_journal_entry_immutable_guard();

CREATE TABLE company_expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(48) NOT NULL UNIQUE,
  name varchar(120) NOT NULL UNIQUE,
  expense_account_id uuid NOT NULL REFERENCES company_chart_of_accounts(id) ON DELETE RESTRICT,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE company_vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_code varchar(48) NOT NULL UNIQUE,
  name varchar(180) NOT NULL,
  email varchar(254),
  phone varchar(40),
  tax_registration varchar(80),
  payment_terms_days integer NOT NULL DEFAULT 30 CHECK (payment_terms_days BETWEEN 0 AND 365),
  status varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
  notes varchar(1000),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (name)
);
CREATE INDEX company_vendors_status_idx ON company_vendors(status, name);

CREATE TABLE company_recurring_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  category_id uuid NOT NULL REFERENCES company_expense_categories(id) ON DELETE RESTRICT,
  vendor_id uuid REFERENCES company_vendors(id) ON DELETE RESTRICT,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  cadence varchar(12) NOT NULL CHECK (cadence IN ('WEEKLY','MONTHLY','QUARTERLY','YEARLY')),
  next_due_date date NOT NULL,
  active boolean NOT NULL DEFAULT true,
  description varchar(500),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX company_recurring_expenses_due_idx ON company_recurring_expenses(active, next_due_date);

CREATE TABLE company_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_number varchar(64) NOT NULL UNIQUE,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  source_reference varchar(180) UNIQUE,
  recurring_expense_id uuid REFERENCES company_recurring_expenses(id) ON DELETE RESTRICT,
  recurrence_key varchar(32),
  category_id uuid NOT NULL REFERENCES company_expense_categories(id) ON DELETE RESTRICT,
  vendor_id uuid REFERENCES company_vendors(id) ON DELETE RESTRICT,
  period_id uuid NOT NULL REFERENCES company_financial_periods(id) ON DELETE RESTRICT,
  journal_id uuid NOT NULL UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  description varchar(500) NOT NULL,
  expense_date date NOT NULL,
  due_date date,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  payment_status varchar(12) NOT NULL CHECK (payment_status IN ('UNPAID','PAID')),
  financial_account_id uuid REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((payment_status = 'PAID') = (financial_account_id IS NOT NULL)),
  UNIQUE (recurring_expense_id, recurrence_key)
);
CREATE INDEX company_expenses_date_idx ON company_expenses(expense_date DESC, currency);
CREATE INDEX company_expenses_status_due_idx ON company_expenses(payment_status, due_date);

CREATE TABLE company_incomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  income_number varchar(64) NOT NULL UNIQUE,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  source_reference varchar(180) UNIQUE,
  period_id uuid NOT NULL REFERENCES company_financial_periods(id) ON DELETE RESTRICT,
  journal_id uuid NOT NULL UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  income_account_id uuid NOT NULL REFERENCES company_chart_of_accounts(id) ON DELETE RESTRICT,
  financial_account_id uuid NOT NULL REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  description varchar(500) NOT NULL,
  income_date date NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  income_kind varchar(24) NOT NULL DEFAULT 'OTHER' CHECK (income_kind IN ('OTHER','INTEREST','REIMBURSEMENT')),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX company_incomes_date_idx ON company_incomes(income_date DESC, currency);

CREATE TABLE company_expense_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES company_expenses(id) ON DELETE RESTRICT,
  financial_account_id uuid NOT NULL REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  journal_id uuid NOT NULL UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  paid_at timestamptz(3) NOT NULL,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT
);

CREATE TABLE company_employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code varchar(48) NOT NULL UNIQUE,
  full_name varchar(180) NOT NULL,
  email varchar(254),
  department varchar(120),
  job_title varchar(120),
  employment_status varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (employment_status IN ('ACTIVE','ON_LEAVE','INACTIVE')),
  joined_on date NOT NULL,
  left_on date,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (left_on IS NULL OR left_on >= joined_on)
);
CREATE INDEX company_employees_status_idx ON company_employees(employment_status, full_name);

CREATE TABLE company_employee_compensation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES company_employees(id) ON DELETE RESTRICT,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_salary_minor varchar(19) NOT NULL CHECK (base_salary_minor ~ '^[1-9][0-9]{0,18}$' AND base_salary_minor::numeric <= 9223372036854775807),
  effective_from date NOT NULL,
  effective_to date,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (effective_to IS NULL OR effective_to >= effective_from),
  UNIQUE (employee_id, effective_from)
);

CREATE TABLE company_payrolls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_reference varchar(64) NOT NULL UNIQUE,
  period_id uuid NOT NULL REFERENCES company_financial_periods(id) ON DELETE RESTRICT,
  pay_period_start date NOT NULL,
  pay_period_end date NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status varchar(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','POSTED','CANCELLED')),
  total_minor varchar(19) NOT NULL DEFAULT '0' CHECK (total_minor ~ '^(0|[1-9][0-9]{0,18})$' AND total_minor::numeric <= 9223372036854775807),
  journal_id uuid UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  posted_at timestamptz(3),
  CHECK (pay_period_end >= pay_period_start),
  UNIQUE (pay_period_start, pay_period_end, currency)
);
CREATE TABLE company_salary_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_id uuid NOT NULL REFERENCES company_payrolls(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL REFERENCES company_employees(id) ON DELETE RESTRICT,
  journal_id uuid UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  financial_account_id uuid REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  payment_status varchar(12) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING','PAID')),
  payment_reference varchar(160) UNIQUE,
  paid_at timestamptz(3),
  idempotency_key varchar(180) NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  UNIQUE (payroll_id, employee_id),
  CHECK ((payment_status = 'PAID') = (financial_account_id IS NOT NULL AND paid_at IS NOT NULL AND payment_reference IS NOT NULL))
);

CREATE TABLE company_vendor_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES company_vendors(id) ON DELETE RESTRICT,
  expense_id uuid UNIQUE REFERENCES company_expenses(id) ON DELETE RESTRICT,
  vendor_invoice_number varchar(100) NOT NULL,
  issue_date date NOT NULL,
  due_date date NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  total_minor varchar(19) NOT NULL CHECK (total_minor ~ '^[1-9][0-9]{0,18}$' AND total_minor::numeric <= 9223372036854775807),
  paid_minor varchar(19) NOT NULL DEFAULT '0' CHECK (paid_minor ~ '^(0|[1-9][0-9]{0,18})$' AND paid_minor::numeric <= total_minor::numeric),
  status varchar(16) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','PARTIALLY_PAID','PAID','VOID')),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (vendor_id, vendor_invoice_number),
  CHECK (due_date >= issue_date)
);
CREATE INDEX company_vendor_bills_due_idx ON company_vendor_bills(status, due_date);
CREATE TABLE company_vendor_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_bill_id uuid NOT NULL REFERENCES company_vendor_bills(id) ON DELETE RESTRICT,
  financial_account_id uuid NOT NULL REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  journal_id uuid NOT NULL UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  payment_reference varchar(160) NOT NULL UNIQUE,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  paid_at timestamptz(3) NOT NULL,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT
);

CREATE TABLE company_account_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_account_id uuid NOT NULL REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  to_account_id uuid NOT NULL REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  journal_id uuid NOT NULL UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  idempotency_key varchar(180) NOT NULL UNIQUE,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  transfer_date date NOT NULL,
  reference varchar(160),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  CHECK (from_account_id <> to_account_id)
);

CREATE TABLE company_bank_statements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  financial_account_id uuid NOT NULL REFERENCES company_financial_accounts(id) ON DELETE RESTRICT,
  statement_reference varchar(140) NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  opening_balance_minor varchar(19) NOT NULL CHECK (opening_balance_minor ~ '^(0|[1-9][0-9]{0,18})$' AND opening_balance_minor::numeric <= 9223372036854775807),
  closing_balance_minor varchar(19) NOT NULL CHECK (closing_balance_minor ~ '^(0|[1-9][0-9]{0,18})$' AND closing_balance_minor::numeric <= 9223372036854775807),
  import_hash char(64) NOT NULL UNIQUE,
  imported_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  imported_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (financial_account_id, statement_reference),
  CHECK (end_date >= start_date)
);
CREATE TABLE company_bank_statement_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id uuid NOT NULL REFERENCES company_bank_statements(id) ON DELETE RESTRICT,
  external_reference varchar(180),
  line_hash char(64) NOT NULL,
  transaction_date date NOT NULL,
  description varchar(500) NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  debit_minor varchar(19) NOT NULL DEFAULT '0' CHECK (debit_minor ~ '^(0|[1-9][0-9]{0,18})$' AND debit_minor::numeric <= 9223372036854775807),
  credit_minor varchar(19) NOT NULL DEFAULT '0' CHECK (credit_minor ~ '^(0|[1-9][0-9]{0,18})$' AND credit_minor::numeric <= 9223372036854775807),
  matched_journal_entry_id uuid UNIQUE REFERENCES company_financial_journal_entries(id) ON DELETE RESTRICT,
  matched_at timestamptz(3),
  UNIQUE (statement_id, line_hash),
  CHECK ((debit_minor::numeric > 0 AND credit_minor = '0') OR (credit_minor::numeric > 0 AND debit_minor = '0'))
);
CREATE TABLE company_financial_reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id uuid NOT NULL REFERENCES company_bank_statements(id) ON DELETE RESTRICT,
  status varchar(16) NOT NULL DEFAULT 'IN_REVIEW' CHECK (status IN ('IN_REVIEW','COMPLETED','DISCREPANCY')),
  matched_count integer NOT NULL DEFAULT 0 CHECK (matched_count >= 0),
  unmatched_count integer NOT NULL DEFAULT 0 CHECK (unmatched_count >= 0),
  difference_minor varchar(19) NOT NULL DEFAULT '0' CHECK (difference_minor ~ '^(0|[1-9][0-9]{0,18})$' AND difference_minor::numeric <= 9223372036854775807),
  completed_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  completed_at timestamptz(3),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE company_revenue_recognition_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_reference varchar(180) NOT NULL UNIQUE,
  source_kind varchar(24) NOT NULL CHECK (source_kind IN ('SUBSCRIPTION_INVOICE','MANUAL')),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  total_minor varchar(19) NOT NULL CHECK (total_minor ~ '^[1-9][0-9]{0,18}$' AND total_minor::numeric <= 9223372036854775807),
  recognized_minor varchar(19) NOT NULL DEFAULT '0' CHECK (recognized_minor ~ '^(0|[1-9][0-9]{0,18})$' AND recognized_minor::numeric <= total_minor::numeric),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','COMPLETED','CANCELLED')),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date >= start_date)
);
CREATE TABLE company_revenue_recognition_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL REFERENCES company_revenue_recognition_schedules(id) ON DELETE RESTRICT,
  journal_id uuid NOT NULL UNIQUE REFERENCES company_financial_journals(id) ON DELETE RESTRICT,
  period_id uuid NOT NULL REFERENCES company_financial_periods(id) ON DELETE RESTRICT,
  recognition_date date NOT NULL,
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  UNIQUE (schedule_id, recognition_date)
);

CREATE TABLE company_budget_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(48) NOT NULL UNIQUE,
  name varchar(120) NOT NULL UNIQUE,
  account_id uuid REFERENCES company_chart_of_accounts(id) ON DELETE RESTRICT,
  active boolean NOT NULL DEFAULT true
);
CREATE TABLE company_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_reference varchar(64) NOT NULL UNIQUE,
  period_id uuid NOT NULL REFERENCES company_financial_periods(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES company_budget_categories(id) ON DELETE RESTRICT,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor varchar(19) NOT NULL CHECK (amount_minor ~ '^[1-9][0-9]{0,18}$' AND amount_minor::numeric <= 9223372036854775807),
  status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT','ACTIVE','CLOSED')),
  idempotency_key varchar(180) NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (period_id, category_id, currency)
);

CREATE TABLE company_tax_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_kind varchar(40) NOT NULL,
  tax_period varchar(32) NOT NULL,
  due_date date,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor varchar(19) CHECK (amount_minor IS NULL OR (amount_minor ~ '^(0|[1-9][0-9]{0,18})$' AND amount_minor::numeric <= 9223372036854775807)),
  status varchar(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','DUE','PAID','FILED')),
  external_reference varchar(160),
  notes varchar(1000),
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tax_kind, tax_period)
);
CREATE TABLE company_financial_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_kind varchar(40) NOT NULL,
  entity_kind varchar(40),
  entity_reference varchar(180),
  file_reference varchar(500) NOT NULL,
  sha256 char(64) NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  uploaded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (sha256)
);
CREATE TABLE company_revenue_forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  forecast_reference varchar(64) NOT NULL UNIQUE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  revenue_minor varchar(19) NOT NULL CHECK (revenue_minor ~ '^(0|[1-9][0-9]{0,18})$' AND revenue_minor::numeric <= 9223372036854775807),
  expense_minor varchar(19) NOT NULL CHECK (expense_minor ~ '^(0|[1-9][0-9]{0,18})$' AND expense_minor::numeric <= 9223372036854775807),
  method varchar(24) NOT NULL CHECK (method IN ('RUN_RATE','MANUAL_SCENARIO')),
  assumptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (period_end >= period_start)
);
CREATE TABLE company_financial_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_reference varchar(64) NOT NULL UNIQUE,
  report_kind varchar(40) NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  currency char(3),
  report_data jsonb NOT NULL,
  created_by uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (period_end >= period_start)
);
CREATE TABLE company_financial_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_kind varchar(40) NOT NULL,
  source_reference varchar(180) NOT NULL UNIQUE,
  severity varchar(12) NOT NULL CHECK (severity IN ('INFO','WARNING','CRITICAL')),
  message varchar(500) NOT NULL,
  due_at timestamptz(3),
  acknowledged_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  acknowledged_at timestamptz(3),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE company_financial_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_membership_id uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  action varchar(80) NOT NULL,
  entity_kind varchar(48) NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX company_financial_audit_logs_entity_idx ON company_financial_audit_logs(entity_kind, entity_id, created_at DESC);
CREATE FUNCTION company_financial_audit_immutable_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN RAISE EXCEPTION 'Company financial audit history is append-only'; END $$;
CREATE TRIGGER company_financial_audit_immutable_guard_trigger
  BEFORE UPDATE OR DELETE ON company_financial_audit_logs FOR EACH ROW EXECUTE FUNCTION company_financial_audit_immutable_guard();

CREATE TABLE company_infrastructure_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL UNIQUE REFERENCES company_expenses(id) ON DELETE RESTRICT,
  provider varchar(120) NOT NULL,
  service_name varchar(160) NOT NULL,
  usage_period_start date,
  usage_period_end date,
  CHECK (usage_period_end IS NULL OR usage_period_start IS NULL OR usage_period_end >= usage_period_start)
);
CREATE TABLE company_communication_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL UNIQUE REFERENCES company_expenses(id) ON DELETE RESTRICT,
  channel varchar(16) NOT NULL CHECK (channel IN ('EMAIL','SMS','WHATSAPP','VOICE','API','OTHER')),
  provider varchar(120) NOT NULL,
  units bigint CHECK (units IS NULL OR units >= 0)
);
CREATE TABLE company_marketing_campaign_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL UNIQUE REFERENCES company_expenses(id) ON DELETE RESTRICT,
  campaign_name varchar(180) NOT NULL,
  channel varchar(80),
  attributed_acquisitions integer CHECK (attributed_acquisitions IS NULL OR attributed_acquisitions >= 0)
);

INSERT INTO company_chart_of_accounts(account_code, name, account_type, normal_side, is_system) VALUES
  ('COMPANY_CASH', 'Cash on hand', 'ASSET', 'DEBIT', true),
  ('COMPANY_BANK', 'Company bank balances', 'ASSET', 'DEBIT', true),
  ('COMPANY_RECEIVABLE', 'Accounts receivable', 'ASSET', 'DEBIT', true),
  ('COMPANY_PAYABLE', 'Accounts payable', 'LIABILITY', 'CREDIT', true),
  ('COMPANY_PARTNER_COMMISSION', 'Sales Partner commission payable', 'LIABILITY', 'CREDIT', true),
  ('COMPANY_DEFERRED_REVENUE', 'Deferred subscription revenue', 'LIABILITY', 'CREDIT', true),
  ('COMPANY_EQUITY', 'Opening equity', 'EQUITY', 'CREDIT', true),
  ('COMPANY_SUBSCRIPTION_REVENUE', 'Subscription revenue', 'INCOME', 'CREDIT', true),
  ('COMPANY_OTHER_INCOME', 'Other company income', 'INCOME', 'CREDIT', true),
  ('COMPANY_OPERATING_EXPENSE', 'Operating expenses', 'EXPENSE', 'DEBIT', true),
  ('COMPANY_INFRASTRUCTURE_EXPENSE', 'Infrastructure expenses', 'EXPENSE', 'DEBIT', true),
  ('COMPANY_COMMUNICATION_EXPENSE', 'Communication expenses', 'EXPENSE', 'DEBIT', true),
  ('COMPANY_MARKETING_EXPENSE', 'Marketing expenses', 'EXPENSE', 'DEBIT', true),
  ('COMPANY_SALARY_EXPENSE', 'Employee compensation', 'EXPENSE', 'DEBIT', true);
INSERT INTO company_expense_categories(code, name, expense_account_id)
SELECT mapping.code, mapping.name, account.id FROM (VALUES
  ('OPERATING','Operating', 'COMPANY_OPERATING_EXPENSE'),
  ('INFRASTRUCTURE','Infrastructure', 'COMPANY_INFRASTRUCTURE_EXPENSE'),
  ('COMMUNICATION','Communication', 'COMPANY_COMMUNICATION_EXPENSE'),
  ('MARKETING','Marketing', 'COMPANY_MARKETING_EXPENSE'),
  ('SALARY','Salary', 'COMPANY_SALARY_EXPENSE')
) AS mapping(code, name, account_code)
JOIN company_chart_of_accounts account ON account.account_code = mapping.account_code;
INSERT INTO company_budget_categories(code, name, account_id)
SELECT account_code, name, id FROM company_chart_of_accounts WHERE account_type = 'EXPENSE';

CREATE FUNCTION public.generate_due_company_recurring_expenses(p_run_date date DEFAULT CURRENT_DATE)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE schedule_row record; period_id uuid; conflict_id uuid; category_account_id uuid; journal_id uuid;
  next_date date; year_start date; year_end date; creator_user_id uuid; generated integer := 0;
  original_actor_id text := current_setting('app.current_actor_id', true);
  original_membership_id text := current_setting('app.current_platform_membership_id', true);
BEGIN
  FOR schedule_row IN
    SELECT * FROM public.company_recurring_expenses
    WHERE active AND next_due_date <= p_run_date
    ORDER BY next_due_date, id FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      SELECT user_id INTO creator_user_id FROM public.platform_memberships
      WHERE id = schedule_row.created_by AND status = 'ACTIVE';
      IF creator_user_id IS NULL THEN RAISE EXCEPTION 'Recurring expense creator is no longer an active platform Admin'; END IF;
      PERFORM set_config('app.current_actor_id', creator_user_id::text, true);
      PERFORM set_config('app.current_platform_membership_id', schedule_row.created_by::text, true);
      IF NOT public.company_admin_database_context() THEN RAISE EXCEPTION 'Recurring expense creator no longer has company finance access'; END IF;
      WHILE schedule_row.active AND schedule_row.next_due_date <= p_run_date AND generated < 200 LOOP
      SELECT id INTO period_id FROM public.company_financial_periods
      WHERE start_date <= schedule_row.next_due_date AND end_date >= schedule_row.next_due_date FOR UPDATE;
      IF period_id IS NULL THEN
        year_start := make_date(extract(year FROM schedule_row.next_due_date)::integer, 1, 1);
        year_end := make_date(extract(year FROM schedule_row.next_due_date)::integer, 12, 31);
        PERFORM pg_advisory_xact_lock(hashtextextended('company-financial-periods-global', 0));
        SELECT id INTO period_id FROM public.company_financial_periods
        WHERE start_date <= schedule_row.next_due_date AND end_date >= schedule_row.next_due_date FOR UPDATE;
        IF period_id IS NULL THEN
          SELECT id INTO conflict_id FROM public.company_financial_periods
          WHERE start_date <= year_end AND end_date >= year_start LIMIT 1;
          IF conflict_id IS NOT NULL THEN RAISE EXCEPTION 'Configure an open company financial period for recurring expense date %', schedule_row.next_due_date; END IF;
          INSERT INTO public.company_financial_periods(name, start_date, end_date, status)
          VALUES ('Calendar year ' || extract(year FROM schedule_row.next_due_date)::text, year_start, year_end, 'OPEN') RETURNING id INTO period_id;
        END IF;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM public.company_financial_periods WHERE id = period_id AND status IN ('OPEN','REOPENED')) THEN
        RAISE EXCEPTION 'Recurring expense is due inside a closed financial period';
      END IF;
      SELECT expense_account_id INTO category_account_id FROM public.company_expense_categories
      WHERE id = schedule_row.category_id AND active;
      IF category_account_id IS NULL THEN RAISE EXCEPTION 'Recurring expense category is not active'; END IF;
      journal_id := gen_random_uuid();
      INSERT INTO public.company_financial_journals
        (id, journal_number, idempotency_key, period_id, journal_date, currency, journal_type, description,
         source_reference, status, created_by)
      VALUES (journal_id, 'ARC-FJ-' || to_char(schedule_row.next_due_date, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''),1,8)),
        'recurring-expense:' || schedule_row.id::text || ':' || schedule_row.next_due_date::text,
        period_id, schedule_row.next_due_date, schedule_row.currency, 'RECURRING_EXPENSE', schedule_row.name,
        'recurring-expense:' || schedule_row.id::text || ':' || schedule_row.next_due_date::text, 'DRAFT', schedule_row.created_by);
      INSERT INTO public.company_financial_journal_entries(journal_id, account_id, description, debit_minor, credit_minor)
      VALUES (journal_id, category_account_id, schedule_row.name, schedule_row.amount_minor, '0'),
        (journal_id, (SELECT id FROM public.company_chart_of_accounts WHERE account_code = 'COMPANY_PAYABLE'), schedule_row.name, '0', schedule_row.amount_minor);
      UPDATE public.company_financial_journals SET status = 'POSTED' WHERE id = journal_id;
      INSERT INTO public.company_expenses
        (expense_number, idempotency_key, source_reference, recurring_expense_id, recurrence_key, category_id,
         vendor_id, period_id, journal_id, description, expense_date, due_date, currency, amount_minor, payment_status, created_by)
      VALUES ('ARC-EX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''),1,10)),
        'recurring-expense:' || schedule_row.id::text || ':' || schedule_row.next_due_date::text,
        'recurring-expense:' || schedule_row.id::text || ':' || schedule_row.next_due_date::text,
        schedule_row.id, schedule_row.next_due_date::text, schedule_row.category_id, schedule_row.vendor_id,
        period_id, journal_id, schedule_row.description, schedule_row.next_due_date, schedule_row.next_due_date,
        schedule_row.currency, schedule_row.amount_minor, 'UNPAID', schedule_row.created_by);
      INSERT INTO public.company_financial_audit_logs(actor_membership_id, action, entity_kind, entity_id, metadata)
      VALUES (schedule_row.created_by, 'company_recurring_expense.generated', 'CompanyRecurringExpense', schedule_row.id,
        jsonb_build_object('expenseDate', schedule_row.next_due_date, 'amountMinor', schedule_row.amount_minor, 'currency', schedule_row.currency));
      next_date := CASE schedule_row.cadence
        WHEN 'WEEKLY' THEN schedule_row.next_due_date + 7
        WHEN 'MONTHLY' THEN (schedule_row.next_due_date + interval '1 month')::date
        WHEN 'QUARTERLY' THEN (schedule_row.next_due_date + interval '3 months')::date
        WHEN 'YEARLY' THEN (schedule_row.next_due_date + interval '1 year')::date
      END;
      UPDATE public.company_recurring_expenses SET next_due_date = next_date WHERE id = schedule_row.id;
      schedule_row.next_due_date := next_date;
      generated := generated + 1;
      END LOOP;
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.company_recurring_expenses SET active = false WHERE id = schedule_row.id;
      INSERT INTO public.company_financial_alerts(alert_kind, source_reference, severity, message)
      VALUES ('RECURRING_EXPENSE_FAILED', 'recurring-expense-error:' || schedule_row.id::text || ':' || schedule_row.next_due_date::text,
        'CRITICAL', left('Recurring expense schedule paused after a posting error: ' || SQLERRM, 500))
      ON CONFLICT (source_reference) DO NOTHING;
      INSERT INTO public.company_financial_audit_logs(actor_membership_id, action, entity_kind, entity_id, metadata)
      VALUES (schedule_row.created_by, 'company_recurring_expense.paused_after_error', 'CompanyRecurringExpense', schedule_row.id,
        jsonb_build_object('expenseDate', schedule_row.next_due_date, 'error', left(SQLERRM, 300)));
    END;
    IF generated >= 200 THEN EXIT; END IF;
  END LOOP;
  PERFORM set_config('app.current_actor_id', COALESCE(original_actor_id, ''), true);
  PERFORM set_config('app.current_platform_membership_id', COALESCE(original_membership_id, ''), true);
  RETURN generated;
END $$;
ALTER FUNCTION public.generate_due_company_recurring_expenses(date) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.generate_due_company_recurring_expenses(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_due_company_recurring_expenses(date) TO arclivo_app;

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'company_financial_periods','company_chart_of_accounts','company_financial_accounts',
    'company_financial_journals','company_financial_journal_entries','company_expense_categories',
    'company_vendors','company_recurring_expenses','company_expenses','company_incomes',
    'company_expense_payments','company_employees','company_employee_compensation','company_payrolls',
    'company_salary_payments','company_vendor_bills','company_vendor_payments','company_account_transfers',
    'company_bank_statements','company_bank_statement_entries','company_financial_reconciliations',
    'company_revenue_recognition_schedules','company_revenue_recognition_entries','company_budget_categories',
    'company_budgets','company_tax_records','company_financial_documents','company_revenue_forecasts',
    'company_financial_reports','company_financial_alerts','company_financial_audit_logs',
    'company_infrastructure_expenses','company_communication_expenses','company_marketing_campaign_expenses'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON %I TO arclivo_app', table_name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO arclivo_migrator', table_name);
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context())', table_name || '_company_admin_all', table_name);
  END LOOP;
END $$;
