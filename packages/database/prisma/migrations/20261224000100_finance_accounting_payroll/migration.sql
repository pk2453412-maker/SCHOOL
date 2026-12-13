-- Phase 21: Enterprise School Fees, Double-Entry Accounting, Finance & Payroll
-- Additive schema migration matching packages/database/prisma/schema.prisma

-- 1. Extend FileCategory enum cleanly
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'FINANCE';
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'PAYROLL';

-- 2. Create Phase 21 enums
DO $$ BEGIN CREATE TYPE "FinancialPeriodStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'CLOSED', 'REOPENED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FinanceAccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "JournalStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'REVERSED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FeeStructureStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ACTIVE', 'ARCHIVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "StudentFeeInvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FeePaymentStatus" AS ENUM ('PENDING_VERIFICATION', 'VERIFIED', 'FAILED', 'REVERSED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FeePaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ChequeLifecycleStatus" AS ENUM ('NONE', 'RECEIVED', 'DEPOSITED', 'CLEARED', 'RETURNED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "VoucherType" AS ENUM ('RECEIPT', 'PAYMENT', 'JOURNAL', 'CONTRA'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FeeRefundStatus" AS ENUM ('REQUESTED', 'APPROVED', 'PENDING', 'FAILED', 'PARTIALLY_COMPLETED', 'COMPLETED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FinanceApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'CALCULATING', 'REVIEW_REQUIRED', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'PARTIALLY_PAID', 'PAID', 'FAILED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PayrollEntryStatus" AS ENUM ('REVIEW_REQUIRED', 'APPROVED', 'POSTED', 'PARTIALLY_PAID', 'PAID', 'FAILED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Pre-existing composite unique alignment (additive for Prisma 7 composite 1-to-1 relation validation)
CREATE UNIQUE INDEX IF NOT EXISTS "website_seo_settings_website_id_school_id_key" ON "website_seo_settings"("website_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "website_page_seo_website_page_id_school_id_key" ON "website_page_seo"("website_page_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_profiles_student_id_school_id_key" ON "student_profiles"("student_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "guardian_profiles_guardian_id_school_id_key" ON "guardian_profiles"("guardian_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_profiles_employee_id_school_id_key" ON "employee_profiles"("employee_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "teacher_profiles_employee_id_school_id_key" ON "teacher_profiles"("employee_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_account_links_employee_id_school_id_key" ON "employee_account_links"("employee_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "recruitment_candidates_converted_employee_id_school_id_key" ON "recruitment_candidates"("converted_employee_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_onboardings_employee_id_school_id_key" ON "employee_onboardings"("employee_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_bank_details_employee_id_school_id_key" ON "employee_bank_details"("employee_id", "school_id");

-- 4. Create Phase 21 tables (72 tables)
CREATE TABLE IF NOT EXISTS "school_finance_settings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "fiscal_year_start_month" SMALLINT NOT NULL DEFAULT 4,
  "accounting_basis" VARCHAR(16) NOT NULL DEFAULT 'ACCRUAL',
  "receipt_prefix" VARCHAR(24) NOT NULL DEFAULT 'REC-',
  "invoice_prefix" VARCHAR(24) NOT NULL DEFAULT 'INV-',
  "journal_prefix" VARCHAR(24) NOT NULL DEFAULT 'JRN-',
  "voucher_prefix" VARCHAR(24) NOT NULL DEFAULT 'VCH-',
  "default_accounts" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_finance_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "financial_years" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(24) NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "opening_balances_posted" BOOLEAN NOT NULL DEFAULT false,
  "is_closed" BOOLEAN NOT NULL DEFAULT false,
  "closed_at" TIMESTAMPTZ(3),
  "closed_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "financial_years_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "accounting_periods" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "financial_year_id" UUID NOT NULL,
  "period_number" SMALLINT NOT NULL,
  "name" VARCHAR(40) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "status" "FinancialPeriodStatus" NOT NULL DEFAULT 'OPEN',
  "closed_at" TIMESTAMPTZ(3),
  "closed_by_user_id" UUID,
  "reopened_at" TIMESTAMPTZ(3),
  "reopened_by_user_id" UUID,
  "reopen_reason" VARCHAR(500),
  CONSTRAINT "accounting_periods_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cost_centers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "branch_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cost_centers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "chart_of_accounts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "description" VARCHAR(300),
  "account_type" "FinanceAccountType" NOT NULL,
  "parent_account_id" UUID,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "opening_debit_minor" BIGINT NOT NULL DEFAULT 0,
  "opening_credit_minor" BIGINT NOT NULL DEFAULT 0,
  "is_control_account" BOOLEAN NOT NULL DEFAULT false,
  "is_system_account" BOOLEAN NOT NULL DEFAULT false,
  "allow_manual_posting" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chart_of_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "accounting_journals" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "journal_number" VARCHAR(48) NOT NULL,
  "accounting_period_id" UUID NOT NULL,
  "transaction_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "source_module" VARCHAR(48) NOT NULL,
  "source_id" VARCHAR(128) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "status" "JournalStatus" NOT NULL DEFAULT 'DRAFT',
  "total_debit_minor" BIGINT NOT NULL DEFAULT 0,
  "total_credit_minor" BIGINT NOT NULL DEFAULT 0,
  "created_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "posted_at" TIMESTAMPTZ(3),
  "reversed_journal_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "accounting_journals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "accounting_journal_lines" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "journal_id" UUID NOT NULL,
  "line_number" SMALLINT NOT NULL,
  "account_id" UUID NOT NULL,
  "branch_id" UUID,
  "cost_center_id" UUID,
  "account_code_snapshot" VARCHAR(32) NOT NULL,
  "account_name_snapshot" VARCHAR(160) NOT NULL,
  "description" VARCHAR(300),
  "currency" CHAR(3) NOT NULL,
  "debit_minor" BIGINT NOT NULL DEFAULT 0,
  "credit_minor" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "accounting_journal_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "accounting_vouchers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "voucher_number" VARCHAR(48) NOT NULL,
  "voucher_type" "VoucherType" NOT NULL,
  "journal_id" UUID NOT NULL,
  "branch_id" UUID,
  "cost_center_id" UUID,
  "payee_or_payer_name" VARCHAR(180),
  "narration" VARCHAR(500) NOT NULL,
  "supporting_file_id" UUID,
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issued_by_user_id" UUID NOT NULL,
  CONSTRAINT "accounting_vouchers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "income_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "income_number" VARCHAR(48) NOT NULL,
  "category" VARCHAR(120) NOT NULL,
  "payer_name" VARCHAR(160),
  "description" VARCHAR(500) NOT NULL,
  "transaction_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "account_id" UUID NOT NULL,
  "deposit_account_id" UUID,
  "payment_method" "FeePaymentMethod" NOT NULL,
  "branch_id" UUID,
  "cost_center_id" UUID,
  "restricted_grant" BOOLEAN NOT NULL DEFAULT false,
  "status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "source_reference" VARCHAR(160),
  "supporting_file_id" UUID,
  "posted_journal_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "rejection_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "income_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "expense_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "expense_account_id" UUID NOT NULL,
  "requires_approval" BOOLEAN NOT NULL DEFAULT true,
  "approval_threshold_minor" BIGINT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "vendors" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "vendor_code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "email" VARCHAR(254),
  "phone" VARCHAR(40),
  "address" VARCHAR(400),
  "tax_registration" VARCHAR(80),
  "payment_terms_days" INTEGER NOT NULL DEFAULT 30,
  "payable_account_id" UUID,
  "bank_details_encrypted" TEXT,
  "bank_account_last4" VARCHAR(4),
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "expense_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "expense_number" VARCHAR(48) NOT NULL,
  "category_id" UUID NOT NULL,
  "vendor_id" UUID,
  "branch_id" UUID,
  "cost_center_id" UUID,
  "payment_account_id" UUID,
  "description" VARCHAR(500) NOT NULL,
  "transaction_date" DATE NOT NULL,
  "due_date" DATE,
  "currency" CHAR(3) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "paid_minor" BIGINT NOT NULL DEFAULT 0,
  "payment_method" "FeePaymentMethod",
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL',
  "source_module" VARCHAR(48),
  "source_id" VARCHAR(128),
  "idempotency_key" VARCHAR(128),
  "supporting_file_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "paid_by_user_id" UUID,
  "paid_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "posted_journal_id" UUID,
  CONSTRAINT "expense_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "expense_approvals" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "expense_id" UUID NOT NULL,
  "step_number" SMALLINT NOT NULL,
  "status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "actor_user_id" UUID,
  "reason" VARCHAR(500),
  "decided_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "expense_approvals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "vendor_bills" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "vendor_id" UUID NOT NULL,
  "expense_record_id" UUID,
  "branch_id" UUID,
  "cost_center_id" UUID,
  "expense_account_id" UUID,
  "vendor_invoice_number" VARCHAR(100) NOT NULL,
  "bill_kind" VARCHAR(24) NOT NULL DEFAULT 'BILL',
  "issue_date" DATE NOT NULL,
  "due_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "total_minor" BIGINT NOT NULL,
  "paid_minor" BIGINT NOT NULL DEFAULT 0,
  "credited_minor" BIGINT NOT NULL DEFAULT 0,
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "supporting_file_id" UUID,
  "posted_journal_id" UUID,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vendor_bills_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "vendor_payments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "vendor_bill_id" UUID NOT NULL,
  "bank_account_id" UUID,
  "amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "payment_method" "FeePaymentMethod" NOT NULL,
  "reference" VARCHAR(160),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "paid_at" TIMESTAMPTZ(3),
  "posted_journal_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  CONSTRAINT "vendor_payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bank_accounts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "code" VARCHAR(40) NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "bank_name" VARCHAR(140) NOT NULL,
  "account_number_encrypted" TEXT NOT NULL,
  "account_number_last4" VARCHAR(4) NOT NULL,
  "routing_code_encrypted" TEXT,
  "routing_code_last4" VARCHAR(4),
  "currency" CHAR(3) NOT NULL,
  "opening_balance_minor" BIGINT NOT NULL DEFAULT 0,
  "account_id" UUID NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bank_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bank_transfers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "transfer_number" VARCHAR(48) NOT NULL,
  "from_bank_account_id" UUID NOT NULL,
  "to_bank_account_id" UUID NOT NULL,
  "transfer_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "reference" VARCHAR(160),
  "notes" VARCHAR(400),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "posted_journal_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bank_transfers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bank_statements" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "bank_account_id" UUID NOT NULL,
  "statement_reference" VARCHAR(120) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "opening_balance_minor" BIGINT NOT NULL,
  "closing_balance_minor" BIGINT NOT NULL,
  "source_file_id" UUID,
  "imported_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "imported_by_user_id" UUID NOT NULL,
  CONSTRAINT "bank_statements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bank_statement_transactions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "statement_id" UUID NOT NULL,
  "bank_transaction_id" VARCHAR(160) NOT NULL,
  "transaction_date" DATE NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "reference" VARCHAR(160),
  "currency" CHAR(3) NOT NULL,
  "debit_minor" BIGINT NOT NULL DEFAULT 0,
  "credit_minor" BIGINT NOT NULL DEFAULT 0,
  "running_balance_minor" BIGINT,
  CONSTRAINT "bank_statement_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bank_reconciliations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "statement_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'IN_REVIEW',
  "started_by_user_id" UUID NOT NULL,
  "completed_by_user_id" UUID,
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bank_reconciliations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bank_reconciliation_matches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "reconciliation_id" UUID NOT NULL,
  "statement_transaction_id" UUID NOT NULL,
  "source_module" VARCHAR(48) NOT NULL,
  "source_id" VARCHAR(128) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'CONFIRMED',
  "confirmed_by_user_id" UUID,
  "confirmed_at" TIMESTAMPTZ(3),
  CONSTRAINT "bank_reconciliation_matches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cash_registers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "branch_id" UUID,
  "cash_account_id" UUID NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "cash_registers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cash_register_sessions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "register_id" UUID NOT NULL,
  "cashier_user_id" UUID NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "opening_balance_minor" BIGINT NOT NULL,
  "expected_closing_minor" BIGINT,
  "counted_closing_minor" BIGINT,
  "variance_minor" BIGINT,
  "variance_notes" VARCHAR(400),
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "opened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closed_at" TIMESTAMPTZ(3),
  "reviewed_by_user_id" UUID,
  CONSTRAINT "cash_register_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cash_register_transactions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "session_id" UUID NOT NULL,
  "entry_type" VARCHAR(32) NOT NULL,
  "direction" VARCHAR(8) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "description" VARCHAR(300) NOT NULL,
  "source_module" VARCHAR(48) NOT NULL,
  "source_id" VARCHAR(128) NOT NULL,
  "posted_journal_id" UUID,
  "recorded_by_id" UUID NOT NULL,
  "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cash_register_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "budgets" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "financial_year_id" UUID NOT NULL,
  "branch_id" UUID,
  "cost_center_id" UUID,
  "department_name" VARCHAR(120),
  "name" VARCHAR(140) NOT NULL,
  "warning_threshold_percent" SMALLINT NOT NULL DEFAULT 80,
  "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "budget_lines" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "budget_id" UUID NOT NULL,
  "account_id" UUID NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "approved_amount_minor" BIGINT NOT NULL,
  "notes" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "budget_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(400),
  "frequency" VARCHAR(24) NOT NULL DEFAULT 'CUSTOM',
  "applicable_grades" JSONB NOT NULL DEFAULT '[]',
  "is_compulsory" BOOLEAN NOT NULL DEFAULT true,
  "is_refundable" BOOLEAN NOT NULL DEFAULT false,
  "refund_policy" VARCHAR(32) NOT NULL DEFAULT 'NON_REFUNDABLE',
  "income_account_id" UUID,
  "deposit_liability_account_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "fee_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_structures" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "branch_id" UUID,
  "grade_level_id" UUID,
  "academic_class_id" UUID,
  "stream_id" UUID,
  "student_category" VARCHAR(48),
  "name" VARCHAR(160) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "currency" CHAR(3) NOT NULL,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "discount_eligible" BOOLEAN NOT NULL DEFAULT true,
  "status" "FeeStructureStatus" NOT NULL DEFAULT 'DRAFT',
  "late_fee_rule_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_structure_versions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "structure_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "snapshot_payload" JSONB NOT NULL,
  "change_notes" VARCHAR(400),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_structure_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_structure_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "structure_id" UUID NOT NULL,
  "structure_version_id" UUID,
  "fee_category_id" UUID NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "optional" BOOLEAN NOT NULL DEFAULT false,
  "refund_policy" VARCHAR(24) NOT NULL DEFAULT 'NON_REFUNDABLE',
  "schedule_key" VARCHAR(48),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_structure_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_installment_plans" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "structure_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "plan_cadence" VARCHAR(24) NOT NULL DEFAULT 'CUSTOM',
  "is_default" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_installment_plans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_installments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "structure_id" UUID NOT NULL,
  "installment_plan_id" UUID,
  "installment_key" VARCHAR(48) NOT NULL,
  "label" VARCHAR(80) NOT NULL,
  "fee_category_id" UUID,
  "due_date" DATE NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "grace_period_days" INTEGER NOT NULL DEFAULT 0,
  "late_fee_eligible" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_installments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_fee_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "enrollment_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "structure_id" UUID NOT NULL,
  "structure_version" INTEGER NOT NULL,
  "selected_optional_cat_ids" JSONB NOT NULL DEFAULT '[]',
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "override_snapshot" JSONB NOT NULL DEFAULT '{}',
  "idempotency_key" VARCHAR(128) NOT NULL,
  "assigned_by_user_id" UUID NOT NULL,
  "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_fee_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_fee_invoices" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "assignment_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "invoice_number" VARCHAR(48) NOT NULL,
  "billing_period_key" VARCHAR(48) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "issue_date" DATE,
  "due_date" DATE NOT NULL,
  "subtotal_minor" BIGINT NOT NULL,
  "discount_minor" BIGINT NOT NULL DEFAULT 0,
  "adjustment_minor" BIGINT NOT NULL DEFAULT 0,
  "total_minor" BIGINT NOT NULL,
  "status" "StudentFeeInvoiceStatus" NOT NULL DEFAULT 'DRAFT',
  "issued_snapshot" JSONB NOT NULL DEFAULT '{}',
  "posted_journal_id" UUID,
  "issued_by_user_id" UUID,
  "issued_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_fee_invoices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_fee_invoice_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "fee_category_id" UUID NOT NULL,
  "description" VARCHAR(240) NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "unit_amount_minor" BIGINT NOT NULL,
  "discount_minor" BIGINT NOT NULL DEFAULT 0,
  "amount_minor" BIGINT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_fee_invoice_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_fee_invoice_adjustments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "adjustment_key" VARCHAR(80) NOT NULL,
  "adjustment_type" VARCHAR(24) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "reason" VARCHAR(400) NOT NULL,
  "status" "FinanceApprovalStatus" NOT NULL DEFAULT 'APPROVED',
  "posted_journal_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_fee_invoice_adjustments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_payments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "method" "FeePaymentMethod" NOT NULL,
  "status" "FeePaymentStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "cheque_status" "ChequeLifecycleStatus" NOT NULL DEFAULT 'NONE',
  "cheque_number" VARCHAR(64),
  "cheque_date" DATE,
  "cheque_bank_name" VARCHAR(120),
  "reference" VARCHAR(160),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "cash_register_session_id" UUID,
  "bank_account_id" UUID,
  "payment_order_id" UUID,
  "proof_asset_id" UUID,
  "posted_journal_id" UUID,
  "claimed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verified_at" TIMESTAMPTZ(3),
  "verified_by_user_id" UUID,
  "reversed_payment_id" UUID,
  "reversal_reason" VARCHAR(400),
  "created_by_user_id" UUID NOT NULL,
  CONSTRAINT "fee_payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_payment_allocations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "payment_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "fee_category_id" UUID,
  "amount_minor" BIGINT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_payment_allocations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_receipts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "payment_id" UUID NOT NULL,
  "receipt_number" VARCHAR(48) NOT NULL,
  "snapshot" JSONB NOT NULL,
  "storage_key" VARCHAR(500),
  "pdf_file_id" UUID,
  "verification_code_hash" CHAR(64),
  "reprint_count" INTEGER NOT NULL DEFAULT 0,
  "last_reprinted_at" TIMESTAMPTZ(3),
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issued_by_user_id" UUID NOT NULL,
  "cancelled_at" TIMESTAMPTZ(3),
  "cancelled_by_user_id" UUID,
  "cancellation_reason" VARCHAR(400),
  CONSTRAINT "fee_receipts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_credits" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "source_payment_id" UUID NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_credits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "credit_allocations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "credit_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "allocated_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "credit_allocations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_discounts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(140) NOT NULL,
  "discount_category" VARCHAR(32) NOT NULL DEFAULT 'SPECIAL',
  "discount_kind" VARCHAR(16) NOT NULL,
  "amount_minor" BIGINT,
  "basis_points" INTEGER,
  "maximum_minor" BIGINT,
  "category_ids" JSONB NOT NULL DEFAULT '[]',
  "eligibility_rules" JSONB NOT NULL DEFAULT '{}',
  "expense_account_id" UUID,
  "valid_from" DATE NOT NULL,
  "valid_to" DATE,
  "approval_required" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_discounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_concessions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "discount_id" UUID NOT NULL,
  "assignment_id" UUID,
  "currency" CHAR(3) NOT NULL,
  "approved_cap_minor" BIGINT,
  "reason" VARCHAR(400) NOT NULL,
  "status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_concessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "scholarships" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "funding_source" VARCHAR(160) NOT NULL,
  "external_funding" BOOLEAN NOT NULL DEFAULT false,
  "fund_account_id" UUID,
  "rules" JSONB NOT NULL DEFAULT '{}',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_scholarships" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "scholarship_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "approved_amount_minor" BIGINT NOT NULL,
  "disbursed_minor" BIGINT NOT NULL DEFAULT 0,
  "currency" CHAR(3) NOT NULL,
  "applicable_category_ids" JSONB NOT NULL DEFAULT '[]',
  "renewal_conditions" VARCHAR(400),
  "status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_scholarships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_refunds" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "payment_id" UUID NOT NULL,
  "credit_id" UUID,
  "refund_number" VARCHAR(48) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "refunded_minor" BIGINT NOT NULL DEFAULT 0,
  "currency" CHAR(3) NOT NULL,
  "refund_method" "FeePaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
  "refund_category" VARCHAR(32) NOT NULL DEFAULT 'EXCESS_PAYMENT',
  "reason" VARCHAR(500) NOT NULL,
  "status" "FeeRefundStatus" NOT NULL DEFAULT 'REQUESTED',
  "idempotency_key" VARCHAR(128) NOT NULL,
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "provider_reference" VARCHAR(160),
  "failed_reason" VARCHAR(300),
  "posted_journal_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_refunds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "late_fee_rules" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "calculation_kind" VARCHAR(16) NOT NULL,
  "fixed_amount_minor" BIGINT,
  "daily_amount_minor" BIGINT,
  "basis_points" INTEGER,
  "grace_period_days" INTEGER NOT NULL DEFAULT 0,
  "maximum_minor" BIGINT,
  "applicable_categories" JSONB NOT NULL DEFAULT '[]',
  "late_fee_account_id" UUID,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "late_fee_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_reminder_rules" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "name" VARCHAR(120) NOT NULL,
  "trigger_kind" VARCHAR(32) NOT NULL,
  "offset_days" INTEGER NOT NULL DEFAULT 0,
  "cooldown_hours" INTEGER NOT NULL DEFAULT 48,
  "channels" JSONB NOT NULL DEFAULT '["IN_APP"]',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_reminder_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fee_reminder_logs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "recipient_user_id" UUID NOT NULL,
  "channel" VARCHAR(24) NOT NULL,
  "reminder_kind" VARCHAR(32) NOT NULL,
  "dedupe_key" VARCHAR(140) NOT NULL,
  "sent_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_reminder_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payment_gateway_accounts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "merchant_account_id" VARCHAR(160) NOT NULL,
  "bank_account_id" UUID,
  "credential_secret_ref" VARCHAR(240),
  "webhook_secret_ref" VARCHAR(240),
  "mode" VARCHAR(12) NOT NULL DEFAULT 'TEST',
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_gateway_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_payment_orders" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "gateway_account_id" UUID NOT NULL,
  "invoice_ids" JSONB NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "provider_order_id" VARCHAR(160),
  "provider_payment_id" VARCHAR(160),
  "checkout_url" VARCHAR(500),
  "status" VARCHAR(24) NOT NULL DEFAULT 'CREATED',
  "initiated_by_user_id" UUID,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_payment_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_payment_webhook_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "gateway_account_id" UUID NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "provider_event_id" VARCHAR(160) NOT NULL,
  "body_sha256" CHAR(64) NOT NULL,
  "event_type" VARCHAR(80) NOT NULL,
  "processing_status" VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',
  "error_reason" VARCHAR(300),
  "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processed_at" TIMESTAMPTZ(3),
  CONSTRAINT "school_payment_webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_payment_reconciliations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "gateway_account_id" UUID NOT NULL,
  "period_start" DATE NOT NULL,
  "period_end" DATE NOT NULL,
  "matched_count" INTEGER NOT NULL DEFAULT 0,
  "mismatch_count" INTEGER NOT NULL DEFAULT 0,
  "status" VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
  "summary" JSONB NOT NULL DEFAULT '{}',
  "run_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_payment_reconciliations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "finance_job_runs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "job_name" VARCHAR(80) NOT NULL,
  "idempotency_key" VARCHAR(140) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
  "payload" JSONB NOT NULL DEFAULT '{}',
  "result_summary" JSONB,
  "error_message" VARCHAR(400),
  "triggered_by_id" UUID,
  "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_job_runs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "finance_import_batches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "import_kind" VARCHAR(40) NOT NULL,
  "file_name" VARCHAR(255) NOT NULL,
  "source_file_id" UUID,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PREVIEW',
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "valid_rows" INTEGER NOT NULL DEFAULT 0,
  "invalid_rows" INTEGER NOT NULL DEFAULT 0,
  "imported_rows" INTEGER NOT NULL DEFAULT 0,
  "summary" JSONB NOT NULL DEFAULT '{}',
  "created_by_user_id" UUID,
  "confirmed_by_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "finance_import_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "finance_import_rows" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "batch_id" UUID NOT NULL,
  "row_number" INTEGER NOT NULL,
  "raw_payload" JSONB NOT NULL,
  "validation_errors" JSONB NOT NULL DEFAULT '[]',
  "row_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "error_message" VARCHAR(400),
  CONSTRAINT "finance_import_rows_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_periods" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "frequency" VARCHAR(24) NOT NULL DEFAULT 'MONTHLY',
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "payment_date" DATE NOT NULL,
  "branch_id" UUID,
  "attendance_lock_ids" JSONB NOT NULL DEFAULT '[]',
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_periods_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_runs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "period_id" UUID NOT NULL,
  "branch_id" UUID,
  "run_number" INTEGER NOT NULL,
  "run_kind" VARCHAR(24) NOT NULL DEFAULT 'REGULAR',
  "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
  "currency" CHAR(3) NOT NULL,
  "snapshot_hash" CHAR(64),
  "statutory_config_snapshot" JSONB NOT NULL DEFAULT '{}',
  "total_gross_minor" BIGINT NOT NULL DEFAULT 0,
  "total_deductions_minor" BIGINT NOT NULL DEFAULT 0,
  "total_net_minor" BIGINT NOT NULL DEFAULT 0,
  "total_employer_minor" BIGINT NOT NULL DEFAULT 0,
  "idempotency_key" VARCHAR(128),
  "prepared_by_user_id" UUID NOT NULL,
  "reviewer_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(3),
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "posted_by_user_id" UUID,
  "posted_at" TIMESTAMPTZ(3),
  "posted_journal_id" UUID,
  "failure_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_employee_snapshots" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "run_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "compensation_id" UUID NOT NULL,
  "attendance_snapshot_id" UUID,
  "employee_code" VARCHAR(64) NOT NULL,
  "employee_name" VARCHAR(220) NOT NULL,
  "department_name" VARCHAR(120),
  "designation_name" VARCHAR(120),
  "bank_last4" VARCHAR(4),
  "snapshot_payload" JSONB NOT NULL DEFAULT '{}',
  "snapshot_hash" CHAR(64) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_employee_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_entries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "run_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "branch_id" UUID,
  "compensation_id" UUID NOT NULL,
  "attendance_snapshot_ids" JSONB NOT NULL DEFAULT '[]',
  "currency" CHAR(3) NOT NULL,
  "gross_minor" BIGINT NOT NULL,
  "deductions_minor" BIGINT NOT NULL,
  "net_minor" BIGINT NOT NULL,
  "employer_contrib_minor" BIGINT NOT NULL DEFAULT 0,
  "payable_days_hundredths" INTEGER NOT NULL DEFAULT 0,
  "denominator_units" INTEGER NOT NULL DEFAULT 30,
  "proration_basis" VARCHAR(32) NOT NULL DEFAULT 'CALENDAR_DAYS',
  "present_days_hundredths" INTEGER NOT NULL DEFAULT 0,
  "paid_leave_hundredths" INTEGER NOT NULL DEFAULT 0,
  "unpaid_leave_hundredths" INTEGER NOT NULL DEFAULT 0,
  "approved_overtime_minutes" INTEGER NOT NULL DEFAULT 0,
  "unresolved_exceptions_count" INTEGER NOT NULL DEFAULT 0,
  "status" "PayrollEntryStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
  "review_reasons" JSONB NOT NULL DEFAULT '[]',
  "review_notes" VARCHAR(400),
  "snapshot" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_components" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "entry_id" UUID NOT NULL,
  "code" VARCHAR(48) NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "component_kind" VARCHAR(28) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "is_employer_cost" BOOLEAN NOT NULL DEFAULT false,
  "account_id" UUID,
  CONSTRAINT "payroll_components_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_adjustments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "period_id" UUID NOT NULL,
  "code" VARCHAR(48) NOT NULL,
  "label" VARCHAR(160) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "adjustment_kind" VARCHAR(28) NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "supporting_file_id" UUID,
  "status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "applied_run_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_adjustments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_approvals" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "run_id" UUID NOT NULL,
  "stage" VARCHAR(24) NOT NULL,
  "snapshot_hash" CHAR(64) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "decision" VARCHAR(24) NOT NULL,
  "reason" VARCHAR(500),
  "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_approvals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "salary_advances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "advance_number" VARCHAR(48) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "principal_minor" BIGINT NOT NULL,
  "recovered_minor" BIGINT NOT NULL DEFAULT 0,
  "monthly_recovery_minor" BIGINT NOT NULL,
  "reason" VARCHAR(400),
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approval_status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "disbursed_at" TIMESTAMPTZ(3),
  "posted_journal_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "salary_advances_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "salary_advance_recoveries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "advance_id" UUID NOT NULL,
  "payroll_entry_id" UUID NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "salary_advance_recoveries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "employee_loans" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "loan_number" VARCHAR(48) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "principal_minor" BIGINT NOT NULL,
  "recovered_minor" BIGINT NOT NULL DEFAULT 0,
  "monthly_recovery_minor" BIGINT NOT NULL,
  "installment_count" INTEGER NOT NULL DEFAULT 12,
  "repayment_schedule" JSONB NOT NULL DEFAULT '[]',
  "reason" VARCHAR(400),
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approval_status" "FinanceApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "disbursed_at" TIMESTAMPTZ(3),
  "posted_journal_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_loans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "employee_loan_repayments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "loan_id" UUID NOT NULL,
  "payroll_entry_id" UUID,
  "amount_minor" BIGINT NOT NULL,
  "source_kind" VARCHAR(24) NOT NULL DEFAULT 'PAYROLL',
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_loan_repayments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_disbursements" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "run_id" UUID NOT NULL,
  "bank_account_id" UUID,
  "payment_method" "FeePaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "total_minor" BIGINT NOT NULL DEFAULT 0,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "authorized_by_user_id" UUID NOT NULL,
  "payment_file_id" UUID,
  "posted_journal_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "payroll_disbursements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payroll_disbursement_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "disbursement_id" UUID NOT NULL,
  "payroll_entry_id" UUID NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "payment_method" "FeePaymentMethod" NOT NULL,
  "payment_reference" VARCHAR(160),
  "failure_reason" VARCHAR(300),
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "paid_at" TIMESTAMPTZ(3),
  CONSTRAINT "payroll_disbursement_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payslips" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "payroll_entry_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "period_id" UUID NOT NULL,
  "run_id" UUID NOT NULL,
  "payslip_number" VARCHAR(48) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "snapshot_hash" CHAR(64) NOT NULL,
  "snapshot" JSONB NOT NULL,
  "storage_key" VARCHAR(500),
  "pdf_file_id" UUID,
  "is_corrected" BOOLEAN NOT NULL DEFAULT false,
  "correction_reason" VARCHAR(400),
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issued_by_user_id" UUID NOT NULL,
  "corrected_from_id" UUID,
  CONSTRAINT "payslips_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "employee_final_settlements" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "separation_id" UUID,
  "settlement_number" VARCHAR(48) NOT NULL,
  "employment_end_date" DATE NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "unpaid_salary_minor" BIGINT NOT NULL DEFAULT 0,
  "reimbursement_minor" BIGINT NOT NULL DEFAULT 0,
  "leave_encashment_minor" BIGINT NOT NULL DEFAULT 0,
  "advance_recovery_minor" BIGINT NOT NULL DEFAULT 0,
  "loan_recovery_minor" BIGINT NOT NULL DEFAULT 0,
  "statutory_deduction_minor" BIGINT NOT NULL DEFAULT 0,
  "components_snapshot" JSONB NOT NULL DEFAULT '{}',
  "total_minor" BIGINT NOT NULL,
  "clearance_verified" BOOLEAN NOT NULL DEFAULT false,
  "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
  "idempotency_key" VARCHAR(128),
  "prepared_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "posted_journal_id" UUID,
  "paid_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_final_settlements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "statutory_payroll_rule_versions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(48) NOT NULL,
  "name" VARCHAR(140) NOT NULL,
  "statutory_category" VARCHAR(24) NOT NULL DEFAULT 'OTHER',
  "jurisdiction" VARCHAR(80) NOT NULL,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "configuration" JSONB NOT NULL,
  "source_reference" VARCHAR(500),
  "reviewed_by_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(3),
  "is_enabled" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "statutory_payroll_rule_versions_pkey" PRIMARY KEY ("id")
);

-- 5. Create Phase 21 unique & query indexes
CREATE UNIQUE INDEX IF NOT EXISTS "school_finance_settings_school_id_key" ON "school_finance_settings"("school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "financial_years_id_school_id_key" ON "financial_years"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "financial_years_school_id_code_key" ON "financial_years"("school_id", "code");
CREATE INDEX IF NOT EXISTS "financial_years_school_id_start_date_end_date_idx" ON "financial_years"("school_id", "start_date", "end_date");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_periods_id_school_id_key" ON "accounting_periods"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_periods_school_id_financial_year_id_period_number" ON "accounting_periods"("school_id", "financial_year_id", "period_number");
CREATE INDEX IF NOT EXISTS "accounting_periods_school_id_status_start_date_end_date_idx" ON "accounting_periods"("school_id", "status", "start_date", "end_date");
CREATE UNIQUE INDEX IF NOT EXISTS "cost_centers_id_school_id_key" ON "cost_centers"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "cost_centers_school_id_code_key" ON "cost_centers"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "chart_of_accounts_id_school_id_key" ON "chart_of_accounts"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "chart_of_accounts_school_id_code_key" ON "chart_of_accounts"("school_id", "code");
CREATE INDEX IF NOT EXISTS "chart_of_accounts_school_id_parent_account_id_idx" ON "chart_of_accounts"("school_id", "parent_account_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_journals_id_school_id_key" ON "accounting_journals"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_journals_school_id_journal_number_key" ON "accounting_journals"("school_id", "journal_number");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_journals_school_id_source_module_source_id_key" ON "accounting_journals"("school_id", "source_module", "source_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_journals_school_id_idempotency_key_key" ON "accounting_journals"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "accounting_journals_school_id_accounting_period_id_transacti" ON "accounting_journals"("school_id", "accounting_period_id", "transaction_date", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_journal_lines_school_id_journal_id_line_number_ke" ON "accounting_journal_lines"("school_id", "journal_id", "line_number");
CREATE INDEX IF NOT EXISTS "accounting_journal_lines_school_id_account_id_journal_id_idx" ON "accounting_journal_lines"("school_id", "account_id", "journal_id");
CREATE INDEX IF NOT EXISTS "accounting_journal_lines_school_id_branch_id_cost_center_id_" ON "accounting_journal_lines"("school_id", "branch_id", "cost_center_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_vouchers_id_school_id_key" ON "accounting_vouchers"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "accounting_vouchers_school_id_voucher_number_key" ON "accounting_vouchers"("school_id", "voucher_number");
CREATE UNIQUE INDEX IF NOT EXISTS "income_records_id_school_id_key" ON "income_records"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "income_records_school_id_income_number_key" ON "income_records"("school_id", "income_number");
CREATE INDEX IF NOT EXISTS "income_records_school_id_transaction_date_status_idx" ON "income_records"("school_id", "transaction_date", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_categories_id_school_id_key" ON "expense_categories"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_categories_school_id_code_key" ON "expense_categories"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "vendors_id_school_id_key" ON "vendors"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "vendors_school_id_vendor_code_key" ON "vendors"("school_id", "vendor_code");
CREATE UNIQUE INDEX IF NOT EXISTS "vendors_school_id_name_key" ON "vendors"("school_id", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_records_id_school_id_key" ON "expense_records"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_records_school_id_expense_number_key" ON "expense_records"("school_id", "expense_number");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_records_school_id_source_module_source_id_key" ON "expense_records"("school_id", "source_module", "source_id");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_records_school_id_idempotency_key_key" ON "expense_records"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "expense_records_school_id_transaction_date_status_idx" ON "expense_records"("school_id", "transaction_date", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_approvals_school_id_expense_id_step_number_key" ON "expense_approvals"("school_id", "expense_id", "step_number");
CREATE INDEX IF NOT EXISTS "expense_approvals_school_id_status_created_at_idx" ON "expense_approvals"("school_id", "status", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "vendor_bills_id_school_id_key" ON "vendor_bills"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "vendor_bills_school_id_vendor_id_vendor_invoice_number_key" ON "vendor_bills"("school_id", "vendor_id", "vendor_invoice_number");
CREATE INDEX IF NOT EXISTS "vendor_bills_school_id_due_date_status_idx" ON "vendor_bills"("school_id", "due_date", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "vendor_payments_id_school_id_key" ON "vendor_payments"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "vendor_payments_school_id_idempotency_key_key" ON "vendor_payments"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "vendor_payments_school_id_vendor_bill_id_status_idx" ON "vendor_payments"("school_id", "vendor_bill_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_accounts_id_school_id_key" ON "bank_accounts"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_accounts_school_id_code_key" ON "bank_accounts"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_transfers_id_school_id_key" ON "bank_transfers"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_transfers_school_id_transfer_number_key" ON "bank_transfers"("school_id", "transfer_number");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_transfers_school_id_idempotency_key_key" ON "bank_transfers"("school_id", "idempotency_key");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_statements_id_school_id_key" ON "bank_statements"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_statements_school_id_bank_account_id_statement_referenc" ON "bank_statements"("school_id", "bank_account_id", "statement_reference");
CREATE INDEX IF NOT EXISTS "bank_statements_school_id_bank_account_id_start_date_end_dat" ON "bank_statements"("school_id", "bank_account_id", "start_date", "end_date");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_statement_transactions_id_school_id_key" ON "bank_statement_transactions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_statement_transactions_school_id_statement_id_bank_tran" ON "bank_statement_transactions"("school_id", "statement_id", "bank_transaction_id");
CREATE INDEX IF NOT EXISTS "bank_statement_transactions_school_id_transaction_date_refer" ON "bank_statement_transactions"("school_id", "transaction_date", "reference");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_reconciliations_id_school_id_key" ON "bank_reconciliations"("id", "school_id");
CREATE INDEX IF NOT EXISTS "bank_reconciliations_school_id_status_created_at_idx" ON "bank_reconciliations"("school_id", "status", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_reconciliation_matches_school_id_reconciliation_id_stat" ON "bank_reconciliation_matches"("school_id", "reconciliation_id", "statement_transaction_id", "source_module", "source_id");
CREATE INDEX IF NOT EXISTS "bank_reconciliation_matches_school_id_statement_transaction_" ON "bank_reconciliation_matches"("school_id", "statement_transaction_id");
CREATE UNIQUE INDEX IF NOT EXISTS "cash_registers_id_school_id_key" ON "cash_registers"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "cash_registers_school_id_code_key" ON "cash_registers"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "cash_register_sessions_id_school_id_key" ON "cash_register_sessions"("id", "school_id");
CREATE INDEX IF NOT EXISTS "cash_register_sessions_school_id_register_id_status_opened_a" ON "cash_register_sessions"("school_id", "register_id", "status", "opened_at");
CREATE UNIQUE INDEX IF NOT EXISTS "cash_register_transactions_school_id_source_module_source_id" ON "cash_register_transactions"("school_id", "source_module", "source_id");
CREATE INDEX IF NOT EXISTS "cash_register_transactions_school_id_session_id_recorded_at_" ON "cash_register_transactions"("school_id", "session_id", "recorded_at");
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_id_school_id_key" ON "budgets"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_school_id_financial_year_id_branch_id_cost_center_id" ON "budgets"("school_id", "financial_year_id", "branch_id", "cost_center_id", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "budget_lines_school_id_budget_id_account_id_key" ON "budget_lines"("school_id", "budget_id", "account_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_categories_id_school_id_key" ON "fee_categories"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_categories_school_id_code_key" ON "fee_categories"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_structures_id_school_id_key" ON "fee_structures"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_structures_school_id_academic_session_id_branch_id_acade" ON "fee_structures"("school_id", "academic_session_id", "branch_id", "academic_class_id", "name", "version");
CREATE INDEX IF NOT EXISTS "fee_structures_school_id_academic_session_id_status_effectiv" ON "fee_structures"("school_id", "academic_session_id", "status", "effective_from", "effective_to");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_structure_versions_id_school_id_key" ON "fee_structure_versions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_structure_versions_school_id_structure_id_version_number" ON "fee_structure_versions"("school_id", "structure_id", "version_number");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_structure_items_school_id_structure_id_fee_category_id_k" ON "fee_structure_items"("school_id", "structure_id", "fee_category_id");
CREATE INDEX IF NOT EXISTS "fee_structure_items_school_id_structure_id_idx" ON "fee_structure_items"("school_id", "structure_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_installment_plans_id_school_id_key" ON "fee_installment_plans"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_installment_plans_school_id_structure_id_code_key" ON "fee_installment_plans"("school_id", "structure_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_installments_id_school_id_key" ON "fee_installments"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_installments_school_id_structure_id_installment_key_key" ON "fee_installments"("school_id", "structure_id", "installment_key");
CREATE INDEX IF NOT EXISTS "fee_installments_school_id_structure_id_due_date_idx" ON "fee_installments"("school_id", "structure_id", "due_date");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_assignments_id_school_id_key" ON "student_fee_assignments"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_assignments_school_id_student_id_academic_sessio" ON "student_fee_assignments"("school_id", "student_id", "academic_session_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_assignments_school_id_idempotency_key_key" ON "student_fee_assignments"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "student_fee_assignments_school_id_branch_id_structure_id_sta" ON "student_fee_assignments"("school_id", "branch_id", "structure_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_invoices_id_school_id_key" ON "student_fee_invoices"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_invoices_school_id_invoice_number_key" ON "student_fee_invoices"("school_id", "invoice_number");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_invoices_school_id_assignment_id_billing_period_" ON "student_fee_invoices"("school_id", "assignment_id", "billing_period_key");
CREATE INDEX IF NOT EXISTS "student_fee_invoices_school_id_student_id_status_due_date_id" ON "student_fee_invoices"("school_id", "student_id", "status", "due_date");
CREATE INDEX IF NOT EXISTS "student_fee_invoices_school_id_branch_id_status_due_date_idx" ON "student_fee_invoices"("school_id", "branch_id", "status", "due_date");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_invoice_items_id_school_id_key" ON "student_fee_invoice_items"("id", "school_id");
CREATE INDEX IF NOT EXISTS "student_fee_invoice_items_school_id_invoice_id_idx" ON "student_fee_invoice_items"("school_id", "invoice_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_invoice_adjustments_id_school_id_key" ON "student_fee_invoice_adjustments"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_fee_invoice_adjustments_school_id_invoice_id_adjustm" ON "student_fee_invoice_adjustments"("school_id", "invoice_id", "adjustment_key");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_payments_id_school_id_key" ON "fee_payments"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_payments_school_id_idempotency_key_key" ON "fee_payments"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "fee_payments_school_id_student_id_status_claimed_at_idx" ON "fee_payments"("school_id", "student_id", "status", "claimed_at");
CREATE INDEX IF NOT EXISTS "fee_payments_school_id_branch_id_claimed_at_idx" ON "fee_payments"("school_id", "branch_id", "claimed_at");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_payment_allocations_school_id_payment_id_invoice_id_fee_" ON "fee_payment_allocations"("school_id", "payment_id", "invoice_id", "fee_category_id");
CREATE INDEX IF NOT EXISTS "fee_payment_allocations_school_id_invoice_id_idx" ON "fee_payment_allocations"("school_id", "invoice_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_receipts_id_school_id_key" ON "fee_receipts"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_receipts_payment_id_school_id_key" ON "fee_receipts"("payment_id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_receipts_school_id_receipt_number_key" ON "fee_receipts"("school_id", "receipt_number");
CREATE UNIQUE INDEX IF NOT EXISTS "student_credits_id_school_id_key" ON "student_credits"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_credits_source_payment_id_school_id_key" ON "student_credits"("source_payment_id", "school_id");
CREATE INDEX IF NOT EXISTS "student_credits_school_id_student_id_idx" ON "student_credits"("school_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "credit_allocations_school_id_credit_id_invoice_id_key" ON "credit_allocations"("school_id", "credit_id", "invoice_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_discounts_id_school_id_key" ON "fee_discounts"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_discounts_school_id_code_key" ON "fee_discounts"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_concessions_id_school_id_key" ON "fee_concessions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_concessions_school_id_student_id_academic_session_id_dis" ON "fee_concessions"("school_id", "student_id", "academic_session_id", "discount_id");
CREATE UNIQUE INDEX IF NOT EXISTS "scholarships_id_school_id_key" ON "scholarships"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "scholarships_school_id_code_key" ON "scholarships"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "student_scholarships_id_school_id_key" ON "student_scholarships"("id", "school_id");
CREATE INDEX IF NOT EXISTS "student_scholarships_school_id_student_id_academic_session_i" ON "student_scholarships"("school_id", "student_id", "academic_session_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_refunds_id_school_id_key" ON "fee_refunds"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_refunds_school_id_refund_number_key" ON "fee_refunds"("school_id", "refund_number");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_refunds_school_id_idempotency_key_key" ON "fee_refunds"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "fee_refunds_school_id_payment_id_status_idx" ON "fee_refunds"("school_id", "payment_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "late_fee_rules_id_school_id_key" ON "late_fee_rules"("id", "school_id");
CREATE INDEX IF NOT EXISTS "late_fee_rules_school_id_is_active_effective_from_effective_" ON "late_fee_rules"("school_id", "is_active", "effective_from", "effective_to");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_reminder_rules_id_school_id_key" ON "fee_reminder_rules"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_reminder_logs_school_id_dedupe_key_key" ON "fee_reminder_logs"("school_id", "dedupe_key");
CREATE INDEX IF NOT EXISTS "fee_reminder_logs_school_id_invoice_id_sent_at_idx" ON "fee_reminder_logs"("school_id", "invoice_id", "sent_at");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateway_accounts_id_school_id_key" ON "payment_gateway_accounts"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateway_accounts_school_id_provider_merchant_account" ON "payment_gateway_accounts"("school_id", "provider", "merchant_account_id");
CREATE UNIQUE INDEX IF NOT EXISTS "school_payment_orders_id_school_id_key" ON "school_payment_orders"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "school_payment_orders_school_id_idempotency_key_key" ON "school_payment_orders"("school_id", "idempotency_key");
CREATE UNIQUE INDEX IF NOT EXISTS "school_payment_orders_school_id_gateway_account_id_provider_" ON "school_payment_orders"("school_id", "gateway_account_id", "provider_order_id");
CREATE INDEX IF NOT EXISTS "school_payment_orders_school_id_student_id_status_expires_at" ON "school_payment_orders"("school_id", "student_id", "status", "expires_at");
CREATE UNIQUE INDEX IF NOT EXISTS "school_payment_webhook_events_school_id_provider_provider_ev" ON "school_payment_webhook_events"("school_id", "provider", "provider_event_id");
CREATE INDEX IF NOT EXISTS "school_payment_webhook_events_school_id_processing_status_re" ON "school_payment_webhook_events"("school_id", "processing_status", "received_at");
CREATE UNIQUE INDEX IF NOT EXISTS "school_payment_reconciliations_id_school_id_key" ON "school_payment_reconciliations"("id", "school_id");
CREATE INDEX IF NOT EXISTS "school_payment_reconciliations_school_id_gateway_account_id_" ON "school_payment_reconciliations"("school_id", "gateway_account_id", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "finance_job_runs_id_school_id_key" ON "finance_job_runs"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "finance_job_runs_school_id_job_name_idempotency_key_key" ON "finance_job_runs"("school_id", "job_name", "idempotency_key");
CREATE INDEX IF NOT EXISTS "finance_job_runs_school_id_job_name_status_created_at_idx" ON "finance_job_runs"("school_id", "job_name", "status", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "finance_import_batches_id_school_id_key" ON "finance_import_batches"("id", "school_id");
CREATE INDEX IF NOT EXISTS "finance_import_batches_school_id_import_kind_status_created_" ON "finance_import_batches"("school_id", "import_kind", "status", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "finance_import_rows_school_id_batch_id_row_number_key" ON "finance_import_rows"("school_id", "batch_id", "row_number");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_periods_id_school_id_key" ON "payroll_periods"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_periods_school_id_code_branch_id_key" ON "payroll_periods"("school_id", "code", "branch_id");
CREATE INDEX IF NOT EXISTS "payroll_periods_school_id_start_date_end_date_status_idx" ON "payroll_periods"("school_id", "start_date", "end_date", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_runs_id_school_id_key" ON "payroll_runs"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_runs_school_id_period_id_run_number_key" ON "payroll_runs"("school_id", "period_id", "run_number");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_runs_school_id_idempotency_key_key" ON "payroll_runs"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "payroll_runs_school_id_period_id_status_idx" ON "payroll_runs"("school_id", "period_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_employee_snapshots_id_school_id_key" ON "payroll_employee_snapshots"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_employee_snapshots_school_id_run_id_employee_id_key" ON "payroll_employee_snapshots"("school_id", "run_id", "employee_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_entries_id_school_id_key" ON "payroll_entries"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_entries_school_id_run_id_employee_id_key" ON "payroll_entries"("school_id", "run_id", "employee_id");
CREATE INDEX IF NOT EXISTS "payroll_entries_school_id_employee_id_created_at_idx" ON "payroll_entries"("school_id", "employee_id", "created_at");
CREATE INDEX IF NOT EXISTS "payroll_components_school_id_entry_id_idx" ON "payroll_components"("school_id", "entry_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_adjustments_id_school_id_key" ON "payroll_adjustments"("id", "school_id");
CREATE INDEX IF NOT EXISTS "payroll_adjustments_school_id_employee_id_period_id_status_i" ON "payroll_adjustments"("school_id", "employee_id", "period_id", "status");
CREATE INDEX IF NOT EXISTS "payroll_approvals_school_id_run_id_decided_at_idx" ON "payroll_approvals"("school_id", "run_id", "decided_at");
CREATE UNIQUE INDEX IF NOT EXISTS "salary_advances_id_school_id_key" ON "salary_advances"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "salary_advances_school_id_advance_number_key" ON "salary_advances"("school_id", "advance_number");
CREATE INDEX IF NOT EXISTS "salary_advances_school_id_employee_id_approval_status_idx" ON "salary_advances"("school_id", "employee_id", "approval_status");
CREATE UNIQUE INDEX IF NOT EXISTS "salary_advance_recoveries_school_id_advance_id_payroll_entry" ON "salary_advance_recoveries"("school_id", "advance_id", "payroll_entry_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_loans_id_school_id_key" ON "employee_loans"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_loans_school_id_loan_number_key" ON "employee_loans"("school_id", "loan_number");
CREATE INDEX IF NOT EXISTS "employee_loans_school_id_employee_id_approval_status_idx" ON "employee_loans"("school_id", "employee_id", "approval_status");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_loan_repayments_school_id_idempotency_key_key" ON "employee_loan_repayments"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "employee_loan_repayments_school_id_loan_id_idx" ON "employee_loan_repayments"("school_id", "loan_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_disbursements_id_school_id_key" ON "payroll_disbursements"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_disbursements_school_id_idempotency_key_key" ON "payroll_disbursements"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "payroll_disbursements_school_id_run_id_status_idx" ON "payroll_disbursements"("school_id", "run_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_disbursement_items_school_id_disbursement_id_payroll" ON "payroll_disbursement_items"("school_id", "disbursement_id", "payroll_entry_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payslips_id_school_id_key" ON "payslips"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payslips_school_id_payslip_number_key" ON "payslips"("school_id", "payslip_number");
CREATE UNIQUE INDEX IF NOT EXISTS "payslips_school_id_payroll_entry_id_version_key" ON "payslips"("school_id", "payroll_entry_id", "version");
CREATE INDEX IF NOT EXISTS "payslips_school_id_employee_id_issued_at_idx" ON "payslips"("school_id", "employee_id", "issued_at");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_final_settlements_id_school_id_key" ON "employee_final_settlements"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_final_settlements_school_id_settlement_number_key" ON "employee_final_settlements"("school_id", "settlement_number");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_final_settlements_school_id_idempotency_key_key" ON "employee_final_settlements"("school_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "employee_final_settlements_school_id_employee_id_status_idx" ON "employee_final_settlements"("school_id", "employee_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "statutory_payroll_rule_versions_id_school_id_key" ON "statutory_payroll_rule_versions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "statutory_payroll_rule_versions_school_id_code_effective_fro" ON "statutory_payroll_rule_versions"("school_id", "code", "effective_from");
CREATE INDEX IF NOT EXISTS "statutory_payroll_rule_versions_school_id_is_enabled_effecti" ON "statutory_payroll_rule_versions"("school_id", "is_enabled", "effective_from", "effective_to");

-- 6. Composite tenant-safe foreign keys (no destructive cascades)
DO $$ BEGIN
  ALTER TABLE "school_finance_settings" ADD CONSTRAINT "school_finance_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "financial_years" ADD CONSTRAINT "financial_years_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_financial_year_id_school_id_fkey" FOREIGN KEY ("financial_year_id", "school_id") REFERENCES "financial_years"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cost_centers" ADD CONSTRAINT "cost_centers_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cost_centers" ADD CONSTRAINT "cost_centers_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_parent_account_id_school_id_fkey" FOREIGN KEY ("parent_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journals" ADD CONSTRAINT "accounting_journals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journals" ADD CONSTRAINT "accounting_journals_accounting_period_id_school_id_fkey" FOREIGN KEY ("accounting_period_id", "school_id") REFERENCES "accounting_periods"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journals" ADD CONSTRAINT "accounting_journals_reversed_journal_id_school_id_fkey" FOREIGN KEY ("reversed_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journal_lines" ADD CONSTRAINT "accounting_journal_lines_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journal_lines" ADD CONSTRAINT "accounting_journal_lines_journal_id_school_id_fkey" FOREIGN KEY ("journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journal_lines" ADD CONSTRAINT "accounting_journal_lines_account_id_school_id_fkey" FOREIGN KEY ("account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journal_lines" ADD CONSTRAINT "accounting_journal_lines_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_journal_lines" ADD CONSTRAINT "accounting_journal_lines_cost_center_id_school_id_fkey" FOREIGN KEY ("cost_center_id", "school_id") REFERENCES "cost_centers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_journal_id_school_id_fkey" FOREIGN KEY ("journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_cost_center_id_school_id_fkey" FOREIGN KEY ("cost_center_id", "school_id") REFERENCES "cost_centers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "accounting_vouchers" ADD CONSTRAINT "accounting_vouchers_supporting_file_id_school_id_fkey" FOREIGN KEY ("supporting_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_account_id_school_id_fkey" FOREIGN KEY ("account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_deposit_account_id_school_id_fkey" FOREIGN KEY ("deposit_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_cost_center_id_school_id_fkey" FOREIGN KEY ("cost_center_id", "school_id") REFERENCES "cost_centers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_supporting_file_id_school_id_fkey" FOREIGN KEY ("supporting_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "income_records" ADD CONSTRAINT "income_records_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_expense_account_id_school_id_fkey" FOREIGN KEY ("expense_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendors" ADD CONSTRAINT "vendors_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendors" ADD CONSTRAINT "vendors_payable_account_id_school_id_fkey" FOREIGN KEY ("payable_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_category_id_school_id_fkey" FOREIGN KEY ("category_id", "school_id") REFERENCES "expense_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_vendor_id_school_id_fkey" FOREIGN KEY ("vendor_id", "school_id") REFERENCES "vendors"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_cost_center_id_school_id_fkey" FOREIGN KEY ("cost_center_id", "school_id") REFERENCES "cost_centers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_payment_account_id_school_id_fkey" FOREIGN KEY ("payment_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_supporting_file_id_school_id_fkey" FOREIGN KEY ("supporting_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_approvals" ADD CONSTRAINT "expense_approvals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "expense_approvals" ADD CONSTRAINT "expense_approvals_expense_id_school_id_fkey" FOREIGN KEY ("expense_id", "school_id") REFERENCES "expense_records"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_vendor_id_school_id_fkey" FOREIGN KEY ("vendor_id", "school_id") REFERENCES "vendors"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_expense_record_id_school_id_fkey" FOREIGN KEY ("expense_record_id", "school_id") REFERENCES "expense_records"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_cost_center_id_school_id_fkey" FOREIGN KEY ("cost_center_id", "school_id") REFERENCES "cost_centers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_expense_account_id_school_id_fkey" FOREIGN KEY ("expense_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_supporting_file_id_school_id_fkey" FOREIGN KEY ("supporting_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_bills" ADD CONSTRAINT "vendor_bills_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_vendor_bill_id_school_id_fkey" FOREIGN KEY ("vendor_bill_id", "school_id") REFERENCES "vendor_bills"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_bank_account_id_school_id_fkey" FOREIGN KEY ("bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_account_id_school_id_fkey" FOREIGN KEY ("account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_transfers" ADD CONSTRAINT "bank_transfers_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_transfers" ADD CONSTRAINT "bank_transfers_from_bank_account_id_school_id_fkey" FOREIGN KEY ("from_bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_transfers" ADD CONSTRAINT "bank_transfers_to_bank_account_id_school_id_fkey" FOREIGN KEY ("to_bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_transfers" ADD CONSTRAINT "bank_transfers_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_bank_account_id_school_id_fkey" FOREIGN KEY ("bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_source_file_id_school_id_fkey" FOREIGN KEY ("source_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_statement_transactions" ADD CONSTRAINT "bank_statement_transactions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_statement_transactions" ADD CONSTRAINT "bank_statement_transactions_statement_id_school_id_fkey" FOREIGN KEY ("statement_id", "school_id") REFERENCES "bank_statements"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_statement_id_school_id_fkey" FOREIGN KEY ("statement_id", "school_id") REFERENCES "bank_statements"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_reconciliation_matches" ADD CONSTRAINT "bank_reconciliation_matches_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_reconciliation_matches" ADD CONSTRAINT "bank_reconciliation_matches_reconciliation_id_school_id_fkey" FOREIGN KEY ("reconciliation_id", "school_id") REFERENCES "bank_reconciliations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "bank_reconciliation_matches" ADD CONSTRAINT "bank_reconciliation_matches_statement_transaction_id_school_" FOREIGN KEY ("statement_transaction_id", "school_id") REFERENCES "bank_statement_transactions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_registers" ADD CONSTRAINT "cash_registers_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_registers" ADD CONSTRAINT "cash_registers_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_registers" ADD CONSTRAINT "cash_registers_cash_account_id_school_id_fkey" FOREIGN KEY ("cash_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_register_sessions" ADD CONSTRAINT "cash_register_sessions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_register_sessions" ADD CONSTRAINT "cash_register_sessions_register_id_school_id_fkey" FOREIGN KEY ("register_id", "school_id") REFERENCES "cash_registers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_register_transactions" ADD CONSTRAINT "cash_register_transactions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_register_transactions" ADD CONSTRAINT "cash_register_transactions_session_id_school_id_fkey" FOREIGN KEY ("session_id", "school_id") REFERENCES "cash_register_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "cash_register_transactions" ADD CONSTRAINT "cash_register_transactions_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_financial_year_id_school_id_fkey" FOREIGN KEY ("financial_year_id", "school_id") REFERENCES "financial_years"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_cost_center_id_school_id_fkey" FOREIGN KEY ("cost_center_id", "school_id") REFERENCES "cost_centers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_budget_id_school_id_fkey" FOREIGN KEY ("budget_id", "school_id") REFERENCES "budgets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_account_id_school_id_fkey" FOREIGN KEY ("account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_categories" ADD CONSTRAINT "fee_categories_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_categories" ADD CONSTRAINT "fee_categories_income_account_id_school_id_fkey" FOREIGN KEY ("income_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_categories" ADD CONSTRAINT "fee_categories_deposit_liability_account_id_school_id_fkey" FOREIGN KEY ("deposit_liability_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_grade_level_id_school_id_fkey" FOREIGN KEY ("grade_level_id", "school_id") REFERENCES "grade_levels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_stream_id_school_id_fkey" FOREIGN KEY ("stream_id", "school_id") REFERENCES "academic_streams"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_late_fee_rule_id_school_id_fkey" FOREIGN KEY ("late_fee_rule_id", "school_id") REFERENCES "late_fee_rules"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structure_versions" ADD CONSTRAINT "fee_structure_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structure_versions" ADD CONSTRAINT "fee_structure_versions_structure_id_school_id_fkey" FOREIGN KEY ("structure_id", "school_id") REFERENCES "fee_structures"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structure_items" ADD CONSTRAINT "fee_structure_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structure_items" ADD CONSTRAINT "fee_structure_items_structure_id_school_id_fkey" FOREIGN KEY ("structure_id", "school_id") REFERENCES "fee_structures"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structure_items" ADD CONSTRAINT "fee_structure_items_structure_version_id_school_id_fkey" FOREIGN KEY ("structure_version_id", "school_id") REFERENCES "fee_structure_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_structure_items" ADD CONSTRAINT "fee_structure_items_fee_category_id_school_id_fkey" FOREIGN KEY ("fee_category_id", "school_id") REFERENCES "fee_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_installment_plans" ADD CONSTRAINT "fee_installment_plans_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_installment_plans" ADD CONSTRAINT "fee_installment_plans_structure_id_school_id_fkey" FOREIGN KEY ("structure_id", "school_id") REFERENCES "fee_structures"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_installments" ADD CONSTRAINT "fee_installments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_installments" ADD CONSTRAINT "fee_installments_structure_id_school_id_fkey" FOREIGN KEY ("structure_id", "school_id") REFERENCES "fee_structures"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_installments" ADD CONSTRAINT "fee_installments_installment_plan_id_school_id_fkey" FOREIGN KEY ("installment_plan_id", "school_id") REFERENCES "fee_installment_plans"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_installments" ADD CONSTRAINT "fee_installments_fee_category_id_school_id_fkey" FOREIGN KEY ("fee_category_id", "school_id") REFERENCES "fee_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_enrollment_id_school_id_fkey" FOREIGN KEY ("enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_structure_id_school_id_fkey" FOREIGN KEY ("structure_id", "school_id") REFERENCES "fee_structures"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoices" ADD CONSTRAINT "student_fee_invoices_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoices" ADD CONSTRAINT "student_fee_invoices_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoices" ADD CONSTRAINT "student_fee_invoices_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "student_fee_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoices" ADD CONSTRAINT "student_fee_invoices_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoices" ADD CONSTRAINT "student_fee_invoices_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoices" ADD CONSTRAINT "student_fee_invoices_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoice_items" ADD CONSTRAINT "student_fee_invoice_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoice_items" ADD CONSTRAINT "student_fee_invoice_items_invoice_id_school_id_fkey" FOREIGN KEY ("invoice_id", "school_id") REFERENCES "student_fee_invoices"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoice_items" ADD CONSTRAINT "student_fee_invoice_items_fee_category_id_school_id_fkey" FOREIGN KEY ("fee_category_id", "school_id") REFERENCES "fee_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoice_adjustments" ADD CONSTRAINT "student_fee_invoice_adjustments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoice_adjustments" ADD CONSTRAINT "student_fee_invoice_adjustments_invoice_id_school_id_fkey" FOREIGN KEY ("invoice_id", "school_id") REFERENCES "student_fee_invoices"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_fee_invoice_adjustments" ADD CONSTRAINT "student_fee_invoice_adjustments_posted_journal_id_school_id_" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_cash_register_session_id_school_id_fkey" FOREIGN KEY ("cash_register_session_id", "school_id") REFERENCES "cash_register_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_bank_account_id_school_id_fkey" FOREIGN KEY ("bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_payment_order_id_school_id_fkey" FOREIGN KEY ("payment_order_id", "school_id") REFERENCES "school_payment_orders"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_proof_asset_id_school_id_fkey" FOREIGN KEY ("proof_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_reversed_payment_id_school_id_fkey" FOREIGN KEY ("reversed_payment_id", "school_id") REFERENCES "fee_payments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payment_allocations" ADD CONSTRAINT "fee_payment_allocations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payment_allocations" ADD CONSTRAINT "fee_payment_allocations_payment_id_school_id_fkey" FOREIGN KEY ("payment_id", "school_id") REFERENCES "fee_payments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payment_allocations" ADD CONSTRAINT "fee_payment_allocations_invoice_id_school_id_fkey" FOREIGN KEY ("invoice_id", "school_id") REFERENCES "student_fee_invoices"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_payment_allocations" ADD CONSTRAINT "fee_payment_allocations_fee_category_id_school_id_fkey" FOREIGN KEY ("fee_category_id", "school_id") REFERENCES "fee_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_receipts" ADD CONSTRAINT "fee_receipts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_receipts" ADD CONSTRAINT "fee_receipts_payment_id_school_id_fkey" FOREIGN KEY ("payment_id", "school_id") REFERENCES "fee_payments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_receipts" ADD CONSTRAINT "fee_receipts_pdf_file_id_school_id_fkey" FOREIGN KEY ("pdf_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_credits" ADD CONSTRAINT "student_credits_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_credits" ADD CONSTRAINT "student_credits_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_credits" ADD CONSTRAINT "student_credits_source_payment_id_school_id_fkey" FOREIGN KEY ("source_payment_id", "school_id") REFERENCES "fee_payments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "credit_allocations" ADD CONSTRAINT "credit_allocations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "credit_allocations" ADD CONSTRAINT "credit_allocations_credit_id_school_id_fkey" FOREIGN KEY ("credit_id", "school_id") REFERENCES "student_credits"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "credit_allocations" ADD CONSTRAINT "credit_allocations_invoice_id_school_id_fkey" FOREIGN KEY ("invoice_id", "school_id") REFERENCES "student_fee_invoices"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_discounts" ADD CONSTRAINT "fee_discounts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_discounts" ADD CONSTRAINT "fee_discounts_expense_account_id_school_id_fkey" FOREIGN KEY ("expense_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_concessions" ADD CONSTRAINT "fee_concessions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_concessions" ADD CONSTRAINT "fee_concessions_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_concessions" ADD CONSTRAINT "fee_concessions_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_concessions" ADD CONSTRAINT "fee_concessions_discount_id_school_id_fkey" FOREIGN KEY ("discount_id", "school_id") REFERENCES "fee_discounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_concessions" ADD CONSTRAINT "fee_concessions_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "student_fee_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "scholarships" ADD CONSTRAINT "scholarships_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "scholarships" ADD CONSTRAINT "scholarships_fund_account_id_school_id_fkey" FOREIGN KEY ("fund_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_scholarships" ADD CONSTRAINT "student_scholarships_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_scholarships" ADD CONSTRAINT "student_scholarships_scholarship_id_school_id_fkey" FOREIGN KEY ("scholarship_id", "school_id") REFERENCES "scholarships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_scholarships" ADD CONSTRAINT "student_scholarships_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "student_scholarships" ADD CONSTRAINT "student_scholarships_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_payment_id_school_id_fkey" FOREIGN KEY ("payment_id", "school_id") REFERENCES "fee_payments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_credit_id_school_id_fkey" FOREIGN KEY ("credit_id", "school_id") REFERENCES "student_credits"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "late_fee_rules" ADD CONSTRAINT "late_fee_rules_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "late_fee_rules" ADD CONSTRAINT "late_fee_rules_late_fee_account_id_school_id_fkey" FOREIGN KEY ("late_fee_account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_reminder_rules" ADD CONSTRAINT "fee_reminder_rules_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_reminder_rules" ADD CONSTRAINT "fee_reminder_rules_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_reminder_logs" ADD CONSTRAINT "fee_reminder_logs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_reminder_logs" ADD CONSTRAINT "fee_reminder_logs_invoice_id_school_id_fkey" FOREIGN KEY ("invoice_id", "school_id") REFERENCES "student_fee_invoices"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "fee_reminder_logs" ADD CONSTRAINT "fee_reminder_logs_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payment_gateway_accounts" ADD CONSTRAINT "payment_gateway_accounts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payment_gateway_accounts" ADD CONSTRAINT "payment_gateway_accounts_bank_account_id_school_id_fkey" FOREIGN KEY ("bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_orders" ADD CONSTRAINT "school_payment_orders_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_orders" ADD CONSTRAINT "school_payment_orders_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_orders" ADD CONSTRAINT "school_payment_orders_gateway_account_id_school_id_fkey" FOREIGN KEY ("gateway_account_id", "school_id") REFERENCES "payment_gateway_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_webhook_events" ADD CONSTRAINT "school_payment_webhook_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_webhook_events" ADD CONSTRAINT "school_payment_webhook_events_gateway_account_id_school_id_f" FOREIGN KEY ("gateway_account_id", "school_id") REFERENCES "payment_gateway_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_reconciliations" ADD CONSTRAINT "school_payment_reconciliations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "school_payment_reconciliations" ADD CONSTRAINT "school_payment_reconciliations_gateway_account_id_school_id_" FOREIGN KEY ("gateway_account_id", "school_id") REFERENCES "payment_gateway_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "finance_job_runs" ADD CONSTRAINT "finance_job_runs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "finance_import_batches" ADD CONSTRAINT "finance_import_batches_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "finance_import_batches" ADD CONSTRAINT "finance_import_batches_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "finance_import_batches" ADD CONSTRAINT "finance_import_batches_source_file_id_school_id_fkey" FOREIGN KEY ("source_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "finance_import_rows" ADD CONSTRAINT "finance_import_rows_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "finance_import_rows" ADD CONSTRAINT "finance_import_rows_batch_id_school_id_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "finance_import_batches"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_periods" ADD CONSTRAINT "payroll_periods_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_periods" ADD CONSTRAINT "payroll_periods_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_period_id_school_id_fkey" FOREIGN KEY ("period_id", "school_id") REFERENCES "payroll_periods"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_employee_snapshots" ADD CONSTRAINT "payroll_employee_snapshots_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_employee_snapshots" ADD CONSTRAINT "payroll_employee_snapshots_run_id_school_id_fkey" FOREIGN KEY ("run_id", "school_id") REFERENCES "payroll_runs"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_employee_snapshots" ADD CONSTRAINT "payroll_employee_snapshots_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE UNIQUE INDEX IF NOT EXISTS "employee_compensations_id_school_id_key" ON "employee_compensations"("id", "school_id");
  ALTER TABLE "payroll_employee_snapshots" ADD CONSTRAINT "payroll_employee_snapshots_compensation_id_school_id_fkey" FOREIGN KEY ("compensation_id", "school_id") REFERENCES "employee_compensations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE UNIQUE INDEX IF NOT EXISTS "payroll_attendance_snapshots_id_school_id_key" ON "payroll_attendance_snapshots"("id", "school_id");
  ALTER TABLE "payroll_employee_snapshots" ADD CONSTRAINT "payroll_employee_snapshots_attendance_snapshot_id_school_id_" FOREIGN KEY ("attendance_snapshot_id", "school_id") REFERENCES "payroll_attendance_snapshots"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_run_id_school_id_fkey" FOREIGN KEY ("run_id", "school_id") REFERENCES "payroll_runs"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_compensation_id_school_id_fkey" FOREIGN KEY ("compensation_id", "school_id") REFERENCES "employee_compensations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_components" ADD CONSTRAINT "payroll_components_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_components" ADD CONSTRAINT "payroll_components_entry_id_school_id_fkey" FOREIGN KEY ("entry_id", "school_id") REFERENCES "payroll_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_components" ADD CONSTRAINT "payroll_components_account_id_school_id_fkey" FOREIGN KEY ("account_id", "school_id") REFERENCES "chart_of_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_period_id_school_id_fkey" FOREIGN KEY ("period_id", "school_id") REFERENCES "payroll_periods"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_supporting_file_id_school_id_fkey" FOREIGN KEY ("supporting_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_approvals" ADD CONSTRAINT "payroll_approvals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_approvals" ADD CONSTRAINT "payroll_approvals_run_id_school_id_fkey" FOREIGN KEY ("run_id", "school_id") REFERENCES "payroll_runs"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "salary_advances" ADD CONSTRAINT "salary_advances_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "salary_advances" ADD CONSTRAINT "salary_advances_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "salary_advances" ADD CONSTRAINT "salary_advances_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "salary_advance_recoveries" ADD CONSTRAINT "salary_advance_recoveries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "salary_advance_recoveries" ADD CONSTRAINT "salary_advance_recoveries_advance_id_school_id_fkey" FOREIGN KEY ("advance_id", "school_id") REFERENCES "salary_advances"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "salary_advance_recoveries" ADD CONSTRAINT "salary_advance_recoveries_payroll_entry_id_school_id_fkey" FOREIGN KEY ("payroll_entry_id", "school_id") REFERENCES "payroll_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_loans" ADD CONSTRAINT "employee_loans_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_loans" ADD CONSTRAINT "employee_loans_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_loans" ADD CONSTRAINT "employee_loans_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_loan_repayments" ADD CONSTRAINT "employee_loan_repayments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_loan_repayments" ADD CONSTRAINT "employee_loan_repayments_loan_id_school_id_fkey" FOREIGN KEY ("loan_id", "school_id") REFERENCES "employee_loans"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_loan_repayments" ADD CONSTRAINT "employee_loan_repayments_payroll_entry_id_school_id_fkey" FOREIGN KEY ("payroll_entry_id", "school_id") REFERENCES "payroll_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursements" ADD CONSTRAINT "payroll_disbursements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursements" ADD CONSTRAINT "payroll_disbursements_run_id_school_id_fkey" FOREIGN KEY ("run_id", "school_id") REFERENCES "payroll_runs"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursements" ADD CONSTRAINT "payroll_disbursements_bank_account_id_school_id_fkey" FOREIGN KEY ("bank_account_id", "school_id") REFERENCES "bank_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursements" ADD CONSTRAINT "payroll_disbursements_payment_file_id_school_id_fkey" FOREIGN KEY ("payment_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursements" ADD CONSTRAINT "payroll_disbursements_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursement_items" ADD CONSTRAINT "payroll_disbursement_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursement_items" ADD CONSTRAINT "payroll_disbursement_items_disbursement_id_school_id_fkey" FOREIGN KEY ("disbursement_id", "school_id") REFERENCES "payroll_disbursements"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payroll_disbursement_items" ADD CONSTRAINT "payroll_disbursement_items_payroll_entry_id_school_id_fkey" FOREIGN KEY ("payroll_entry_id", "school_id") REFERENCES "payroll_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payslips" ADD CONSTRAINT "payslips_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payslips" ADD CONSTRAINT "payslips_payroll_entry_id_school_id_fkey" FOREIGN KEY ("payroll_entry_id", "school_id") REFERENCES "payroll_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payslips" ADD CONSTRAINT "payslips_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payslips" ADD CONSTRAINT "payslips_period_id_school_id_fkey" FOREIGN KEY ("period_id", "school_id") REFERENCES "payroll_periods"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payslips" ADD CONSTRAINT "payslips_run_id_school_id_fkey" FOREIGN KEY ("run_id", "school_id") REFERENCES "payroll_runs"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "payslips" ADD CONSTRAINT "payslips_pdf_file_id_school_id_fkey" FOREIGN KEY ("pdf_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_final_settlements" ADD CONSTRAINT "employee_final_settlements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_final_settlements" ADD CONSTRAINT "employee_final_settlements_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_final_settlements" ADD CONSTRAINT "employee_final_settlements_separation_id_school_id_fkey" FOREIGN KEY ("separation_id", "school_id") REFERENCES "employee_separations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "employee_final_settlements" ADD CONSTRAINT "employee_final_settlements_posted_journal_id_school_id_fkey" FOREIGN KEY ("posted_journal_id", "school_id") REFERENCES "accounting_journals"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "statutory_payroll_rule_versions" ADD CONSTRAINT "statutory_payroll_rule_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 7. Immutability protection on posted financial records (database-level defense in depth)
CREATE OR REPLACE FUNCTION enforce_phase21_posted_immutability()
RETURNS trigger AS $$
BEGIN
  IF TG_TABLE_NAME = 'accounting_journals' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'accounting_journals cannot be deleted';
    END IF;
    IF OLD.status = 'POSTED' AND (
      NEW.journal_number IS DISTINCT FROM OLD.journal_number OR
      NEW.accounting_period_id IS DISTINCT FROM OLD.accounting_period_id OR
      NEW.transaction_date IS DISTINCT FROM OLD.transaction_date OR
      NEW.total_debit_minor IS DISTINCT FROM OLD.total_debit_minor OR
      NEW.total_credit_minor IS DISTINCT FROM OLD.total_credit_minor OR
      NEW.status NOT IN ('POSTED', 'REVERSED')
    ) THEN
      RAISE EXCEPTION 'Posted accounting journal % is immutable; create a reversal entry', OLD.id;
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'accounting_journal_lines' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'accounting_journal_lines cannot be deleted';
    END IF;
    IF EXISTS (SELECT 1 FROM "accounting_journals" j WHERE j.id = OLD.journal_id AND j.status IN ('POSTED', 'REVERSED')) THEN
      RAISE EXCEPTION 'Journal lines belonging to posted journal % cannot be modified', OLD.journal_id;
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'fee_receipts' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'fee_receipts cannot be deleted';
    END IF;
    IF NEW.receipt_number IS DISTINCT FROM OLD.receipt_number OR NEW.snapshot IS DISTINCT FROM OLD.snapshot OR NEW.payment_id IS DISTINCT FROM OLD.payment_id THEN
      RAISE EXCEPTION 'Issued fee receipt % snapshot and number are immutable', OLD.id;
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'payslips' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'payslips cannot be deleted';
    END IF;
    IF NEW.payslip_number IS DISTINCT FROM OLD.payslip_number OR NEW.snapshot IS DISTINCT FROM OLD.snapshot OR NEW.net_salary_minor IS DISTINCT FROM OLD.net_salary_minor THEN
      RAISE EXCEPTION 'Issued payslip % snapshot and net pay are immutable', OLD.id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_accounting_journals_immutable ON "accounting_journals";
CREATE TRIGGER trg_accounting_journals_immutable BEFORE UPDATE OR DELETE ON "accounting_journals" FOR EACH ROW EXECUTE FUNCTION enforce_phase21_posted_immutability();

DROP TRIGGER IF EXISTS trg_accounting_journal_lines_immutable ON "accounting_journal_lines";
CREATE TRIGGER trg_accounting_journal_lines_immutable BEFORE UPDATE OR DELETE ON "accounting_journal_lines" FOR EACH ROW EXECUTE FUNCTION enforce_phase21_posted_immutability();

DROP TRIGGER IF EXISTS trg_fee_receipts_immutable ON "fee_receipts";
CREATE TRIGGER trg_fee_receipts_immutable BEFORE UPDATE OR DELETE ON "fee_receipts" FOR EACH ROW EXECUTE FUNCTION enforce_phase21_posted_immutability();

DROP TRIGGER IF EXISTS trg_payslips_immutable ON "payslips";
CREATE TRIGGER trg_payslips_immutable BEFORE UPDATE OR DELETE ON "payslips" FOR EACH ROW EXECUTE FUNCTION enforce_phase21_posted_immutability();

CREATE UNIQUE INDEX IF NOT EXISTS "cash_register_sessions_one_open_per_register"
  ON "cash_register_sessions"("school_id", "register_id")
  WHERE "status" = 'OPEN';

-- 8. Enforce PostgreSQL Row-Level Security (tenant isolation) & Runtime Grants across all Phase 21 tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'school_finance_settings',
    'financial_years',
    'accounting_periods',
    'cost_centers',
    'chart_of_accounts',
    'accounting_journals',
    'accounting_journal_lines',
    'accounting_vouchers',
    'income_records',
    'expense_categories',
    'vendors',
    'expense_records',
    'expense_approvals',
    'vendor_bills',
    'vendor_payments',
    'bank_accounts',
    'bank_transfers',
    'bank_statements',
    'bank_statement_transactions',
    'bank_reconciliations',
    'bank_reconciliation_matches',
    'cash_registers',
    'cash_register_sessions',
    'cash_register_transactions',
    'budgets',
    'budget_lines',
    'fee_categories',
    'fee_structures',
    'fee_structure_versions',
    'fee_structure_items',
    'fee_installment_plans',
    'fee_installments',
    'student_fee_assignments',
    'student_fee_invoices',
    'student_fee_invoice_items',
    'student_fee_invoice_adjustments',
    'fee_payments',
    'fee_payment_allocations',
    'fee_receipts',
    'student_credits',
    'credit_allocations',
    'fee_discounts',
    'fee_concessions',
    'scholarships',
    'student_scholarships',
    'fee_refunds',
    'late_fee_rules',
    'fee_reminder_rules',
    'fee_reminder_logs',
    'payment_gateway_accounts',
    'school_payment_orders',
    'school_payment_webhook_events',
    'school_payment_reconciliations',
    'finance_job_runs',
    'finance_import_batches',
    'finance_import_rows',
    'payroll_periods',
    'payroll_runs',
    'payroll_employee_snapshots',
    'payroll_entries',
    'payroll_components',
    'payroll_adjustments',
    'payroll_approvals',
    'salary_advances',
    'salary_advance_recoveries',
    'employee_loans',
    'employee_loan_repayments',
    'payroll_disbursements',
    'payroll_disbursement_items',
    'payslips',
    'employee_final_settlements',
    'statutory_payroll_rule_versions'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', t, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "school_finance_settings",
  "financial_years",
  "accounting_periods",
  "cost_centers",
  "chart_of_accounts",
  "accounting_journals",
  "accounting_journal_lines",
  "accounting_vouchers",
  "income_records",
  "expense_categories",
  "vendors",
  "expense_records",
  "expense_approvals",
  "vendor_bills",
  "vendor_payments",
  "bank_accounts",
  "bank_transfers",
  "bank_statements",
  "bank_statement_transactions",
  "bank_reconciliations",
  "bank_reconciliation_matches",
  "cash_registers",
  "cash_register_sessions",
  "cash_register_transactions",
  "budgets",
  "budget_lines",
  "fee_categories",
  "fee_structures",
  "fee_structure_versions",
  "fee_structure_items",
  "fee_installment_plans",
  "fee_installments",
  "student_fee_assignments",
  "student_fee_invoices",
  "student_fee_invoice_items",
  "student_fee_invoice_adjustments",
  "fee_payments",
  "fee_payment_allocations",
  "fee_receipts",
  "student_credits",
  "credit_allocations",
  "fee_discounts",
  "fee_concessions",
  "scholarships",
  "student_scholarships",
  "fee_refunds",
  "late_fee_rules",
  "fee_reminder_rules",
  "fee_reminder_logs",
  "payment_gateway_accounts",
  "school_payment_orders",
  "school_payment_webhook_events",
  "school_payment_reconciliations",
  "finance_job_runs",
  "finance_import_batches",
  "finance_import_rows",
  "payroll_periods",
  "payroll_runs",
  "payroll_employee_snapshots",
  "payroll_entries",
  "payroll_components",
  "payroll_adjustments",
  "payroll_approvals",
  "salary_advances",
  "salary_advance_recoveries",
  "employee_loans",
  "employee_loan_repayments",
  "payroll_disbursements",
  "payroll_disbursement_items",
  "payslips",
  "employee_final_settlements",
  "statutory_payroll_rule_versions"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "school_finance_settings",
  "financial_years",
  "accounting_periods",
  "cost_centers",
  "chart_of_accounts",
  "accounting_journals",
  "accounting_journal_lines",
  "accounting_vouchers",
  "income_records",
  "expense_categories",
  "vendors",
  "expense_records",
  "expense_approvals",
  "vendor_bills",
  "vendor_payments",
  "bank_accounts",
  "bank_transfers",
  "bank_statements",
  "bank_statement_transactions",
  "bank_reconciliations",
  "bank_reconciliation_matches",
  "cash_registers",
  "cash_register_sessions",
  "cash_register_transactions",
  "budgets",
  "budget_lines",
  "fee_categories",
  "fee_structures",
  "fee_structure_versions",
  "fee_structure_items",
  "fee_installment_plans",
  "fee_installments",
  "student_fee_assignments",
  "student_fee_invoices",
  "student_fee_invoice_items",
  "student_fee_invoice_adjustments",
  "fee_payments",
  "fee_payment_allocations",
  "fee_receipts",
  "student_credits",
  "credit_allocations",
  "fee_discounts",
  "fee_concessions",
  "scholarships",
  "student_scholarships",
  "fee_refunds",
  "late_fee_rules",
  "fee_reminder_rules",
  "fee_reminder_logs",
  "payment_gateway_accounts",
  "school_payment_orders",
  "school_payment_webhook_events",
  "school_payment_reconciliations",
  "finance_job_runs",
  "finance_import_batches",
  "finance_import_rows",
  "payroll_periods",
  "payroll_runs",
  "payroll_employee_snapshots",
  "payroll_entries",
  "payroll_components",
  "payroll_adjustments",
  "payroll_approvals",
  "salary_advances",
  "salary_advance_recoveries",
  "employee_loans",
  "employee_loan_repayments",
  "payroll_disbursements",
  "payroll_disbursement_items",
  "payslips",
  "employee_final_settlements",
  "statutory_payroll_rule_versions"
TO arclivo_backup;

-- 9. Register & Activate Phase 21 Finance & Payroll Permissions
INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at") VALUES
  (gen_random_uuid(), 'school.finance.dashboard.view', 'Finance Dashboard View', 'Allows viewing school finance overview widgets and treasury summaries.', 'accounts', 'dashboard_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.view', 'School Fees View', 'Allows viewing fee categories, structures, invoices, and ledgers.', 'fees', 'school_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.structures.manage', 'Fee Structures Manage', 'Allows creating and versioning fee categories, fee structures, installments, and late fee rules.', 'fees', 'structures_manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.assign', 'School Fees Assign', 'Allows assigning fee structures to students and generating fee invoices.', 'fees', 'assign', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.collect', 'School Fees Collect', 'Allows recording cash, bank, cheque, UPI, and online student fee payments.', 'fees', 'school_collect', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.verify_payment', 'Verify Student Fee Payments', 'Allows verifying claimed UPI/bank payments and clearing cheques.', 'fees', 'verify_payment', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.issue_receipt', 'Issue Fee Receipts', 'Allows generating and reprinting immutable student fee receipts.', 'fees', 'issue_receipt', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.manage_discounts', 'Manage Fee Discounts & Scholarships', 'Allows creating fee discount concessions and student scholarships.', 'fees', 'manage_discounts', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.approve_discounts', 'Approve Fee Discounts & Scholarships', 'Allows approving or rejecting student concessions and scholarship awards.', 'fees', 'approve_discounts', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.refund', 'Initiate Fee Refunds', 'Allows creating student fee refund requests up to eligible refundable amounts.', 'fees', 'school_refund', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.approve_refund', 'Approve Fee Refunds', 'Allows authorizing and completing fee refund disbursements.', 'fees', 'school_approve_refund', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.fees.reverse_payment', 'Reverse Fee Payments', 'Allows creating linked reversal entries for disputed, returned, or erroneous fee payments.', 'fees', 'reverse_payment', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.view', 'Accounting View', 'Allows viewing chart of accounts, journals, general ledger, and trial balance.', 'accounts', 'accounting_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.accounts.manage', 'Chart of Accounts Manage', 'Allows configuring school chart of accounts, cost centers, and financial years.', 'accounts', 'accounts_manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.journals.create', 'Accounting Journals Create', 'Allows creating draft manual journal entries and vouchers.', 'accounts', 'journals_create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.journals.approve', 'Accounting Journals Approve', 'Allows approving pending journal entries prior to posting.', 'accounts', 'journals_approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.journals.post', 'Accounting Journals Post', 'Allows posting balanced double-entry journals to the immutable general ledger.', 'accounts', 'journals_post', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.journals.reverse', 'Accounting Journals Reverse', 'Allows creating balanced reversal journals for posted entries.', 'accounts', 'journals_reverse', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.periods.close', 'Accounting Periods Close', 'Allows closing monthly accounting periods and financial years.', 'accounts', 'periods_close', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.accounting.periods.reopen', 'Accounting Periods Reopen', 'Allows audited reopening of closed accounting periods.', 'accounts', 'periods_reopen', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.expenses.create', 'Finance Expenses Create', 'Allows recording school expenses, non-fee income, and vendor bills.', 'accounts', 'expenses_create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.expenses.approve', 'Finance Expenses Approve', 'Allows approving or rejecting pending expenses and vendor bills.', 'accounts', 'expenses_approve', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.expenses.pay', 'Finance Expenses Pay', 'Allows settling approved expenses and vendor bills.', 'accounts', 'expenses_pay', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.bank_accounts.manage', 'Bank & Cash Registers Manage', 'Allows managing school bank accounts, cash registers, and budgets.', 'accounts', 'bank_accounts_manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.reconcile', 'Bank Reconciliation Manage', 'Allows importing bank statements and reconciling transactions.', 'accounts', 'reconcile', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.view', 'School Payroll View', 'Allows viewing payroll periods, runs, and own employee payslips.', 'payroll', 'school_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'OWN'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.calculate', 'School Payroll Calculate', 'Allows initiating payroll runs and executing deterministic payroll calculations.', 'payroll', 'calculate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.review', 'School Payroll Review', 'Allows marking calculated payroll runs as reviewed prior to approval.', 'payroll', 'review', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.approve', 'School Payroll Approve', 'Allows approving reviewed payroll runs using separation of duties.', 'payroll', 'school_approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.post', 'School Payroll Post', 'Allows posting approved payroll liability journals to the general ledger.', 'payroll', 'post', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.disburse', 'School Payroll Disburse', 'Allows recording authorized salary disbursements and generating bank files.', 'payroll', 'disburse', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.manage_advances', 'Salary Advances & Loans Manage', 'Allows issuing and recovering salary advances and employee loans.', 'payroll', 'manage_advances', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.generate_payslips', 'Generate Employee Payslips', 'Allows generating immutable private payslip PDFs.', 'payroll', 'generate_payslips', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.reports.view', 'Financial Statements View', 'Allows viewing Trial Balance, P&L, Balance Sheet, Cash Flow, Cashbook, and Bankbook.', 'accounts', 'reports_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.finance.reports.export', 'Financial Reports Export', 'Allows exporting CSV, XLSX, and PDF financial statements.', 'accounts', 'reports_export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.payroll.reports.export', 'Payroll Reports Export', 'Allows exporting sensitive payroll registers and statutory summaries.', 'payroll', 'reports_export', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

UPDATE "permissions" SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP WHERE "module" IN ('fees', 'payments', 'accounts', 'payroll');

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN') AND p."module" IN ('fees', 'payments', 'accounts', 'payroll')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" = 'ACCOUNTANT' AND p."module" IN ('fees', 'payments', 'accounts')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" = 'HR_MANAGER' AND p."module" = 'payroll'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
