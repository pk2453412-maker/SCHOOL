-- Phase 24 initial vertical slice: catalog, member circulation, and reservations.
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'LIBRARY';

CREATE TYPE "LibraryCopyStatus" AS ENUM (
  'AVAILABLE', 'ON_LOAN', 'RESERVED', 'DAMAGED', 'LOST', 'UNDER_REPAIR', 'WITHDRAWN'
);
CREATE TYPE "LibraryCopyCondition" AS ENUM ('NEW', 'GOOD', 'FAIR', 'DAMAGED');
CREATE TYPE "LibraryMemberType" AS ENUM ('STUDENT', 'TEACHER', 'STAFF');
CREATE TYPE "LibraryMemberStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'EXPIRED', 'CLOSED');
CREATE TYPE "LibraryLoanStatus" AS ENUM ('ACTIVE', 'RETURNED', 'LOST');
CREATE TYPE "LibraryReservationStatus" AS ENUM ('WAITING', 'READY', 'FULFILLED', 'CANCELLED', 'EXPIRED');

CREATE TABLE "libraries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "libraries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "libraries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "libraries_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "libraries_id_school_id_key" ON "libraries"("id", "school_id");
CREATE UNIQUE INDEX "libraries_school_id_code_key" ON "libraries"("school_id", "code");
CREATE INDEX "libraries_school_id_branch_id_is_active_idx" ON "libraries"("school_id", "branch_id", "is_active");

CREATE TABLE "library_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "parent_id" UUID,
  "name" VARCHAR(120) NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "library_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_categories_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_categories_parent_id_school_id_fkey" FOREIGN KEY ("parent_id", "school_id") REFERENCES "library_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "library_categories_id_school_id_key" ON "library_categories"("id", "school_id");
CREATE UNIQUE INDEX "library_categories_school_id_code_key" ON "library_categories"("school_id", "code");
CREATE INDEX "library_categories_school_id_parent_id_is_active_idx" ON "library_categories"("school_id", "parent_id", "is_active");

CREATE TABLE "library_authors" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "normalized_name" VARCHAR(160) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "library_authors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_authors_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "library_authors_id_school_id_key" ON "library_authors"("id", "school_id");
CREATE UNIQUE INDEX "library_authors_school_id_normalized_name_key" ON "library_authors"("school_id", "normalized_name");

CREATE TABLE "library_book_titles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "title" VARCHAR(240) NOT NULL,
  "subtitle" VARCHAR(240),
  "description" TEXT,
  "language" VARCHAR(40),
  "recommended_grade" VARCHAR(80),
  "keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "library_book_titles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_book_titles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "library_book_titles_id_school_id_key" ON "library_book_titles"("id", "school_id");
CREATE INDEX "library_book_titles_school_id_title_idx" ON "library_book_titles"("school_id", "title");

CREATE TABLE "library_book_title_authors" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "title_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "sort_order" SMALLINT NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "library_book_title_authors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_book_title_authors_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_title_authors_title_id_school_id_fkey" FOREIGN KEY ("title_id", "school_id") REFERENCES "library_book_titles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_title_authors_author_id_school_id_fkey" FOREIGN KEY ("author_id", "school_id") REFERENCES "library_authors"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "library_book_title_authors_id_school_id_key" ON "library_book_title_authors"("id", "school_id");
CREATE UNIQUE INDEX "library_book_title_authors_school_id_title_id_author_id_key" ON "library_book_title_authors"("school_id", "title_id", "author_id");
CREATE INDEX "library_book_title_authors_school_id_title_id_sort_order_idx" ON "library_book_title_authors"("school_id", "title_id", "sort_order");

CREATE TABLE "library_book_editions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "title_id" UUID NOT NULL,
  "category_id" UUID,
  "publisher_name" VARCHAR(160),
  "edition_label" VARCHAR(80),
  "publication_year" SMALLINT,
  "isbn_10" VARCHAR(10),
  "isbn_13" VARCHAR(13),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "library_book_editions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_book_editions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_editions_title_id_school_id_fkey" FOREIGN KEY ("title_id", "school_id") REFERENCES "library_book_titles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_editions_category_id_school_id_fkey" FOREIGN KEY ("category_id", "school_id") REFERENCES "library_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_editions_isbn_10_check" CHECK ("isbn_10" IS NULL OR "isbn_10" ~ '^[0-9]{9}[0-9X]$'),
  CONSTRAINT "library_book_editions_isbn_13_check" CHECK ("isbn_13" IS NULL OR "isbn_13" ~ '^[0-9]{13}$')
);
CREATE UNIQUE INDEX "library_book_editions_id_school_id_key" ON "library_book_editions"("id", "school_id");
CREATE UNIQUE INDEX "library_book_editions_school_id_isbn_10_key" ON "library_book_editions"("school_id", "isbn_10");
CREATE UNIQUE INDEX "library_book_editions_school_id_isbn_13_key" ON "library_book_editions"("school_id", "isbn_13");
CREATE INDEX "library_book_editions_school_id_title_id_idx" ON "library_book_editions"("school_id", "title_id");

CREATE TABLE "library_book_copies" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "library_id" UUID NOT NULL,
  "edition_id" UUID NOT NULL,
  "accession_number" VARCHAR(64) NOT NULL,
  "barcode" VARCHAR(100) NOT NULL,
  "shelf" VARCHAR(80),
  "rack" VARCHAR(80),
  "purchased_at" DATE,
  "acquisition_cost_minor" BIGINT,
  "currency_code" CHAR(3),
  "condition" "LibraryCopyCondition" NOT NULL DEFAULT 'GOOD',
  "status" "LibraryCopyStatus" NOT NULL DEFAULT 'AVAILABLE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "library_book_copies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_book_copies_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_copies_library_id_school_id_fkey" FOREIGN KEY ("library_id", "school_id") REFERENCES "libraries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_copies_edition_id_school_id_fkey" FOREIGN KEY ("edition_id", "school_id") REFERENCES "library_book_editions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_book_copies_acquisition_cost_check" CHECK ("acquisition_cost_minor" IS NULL OR "acquisition_cost_minor" >= 0),
  CONSTRAINT "library_book_copies_currency_code_check" CHECK ("currency_code" IS NULL OR "currency_code" ~ '^[A-Z]{3}$')
);
CREATE UNIQUE INDEX "library_book_copies_id_school_id_key" ON "library_book_copies"("id", "school_id");
CREATE UNIQUE INDEX "library_book_copies_id_school_id_library_id_key" ON "library_book_copies"("id", "school_id", "library_id");
CREATE UNIQUE INDEX "library_book_copies_school_id_library_id_accession_number_key" ON "library_book_copies"("school_id", "library_id", "accession_number");
CREATE UNIQUE INDEX "library_book_copies_school_id_barcode_key" ON "library_book_copies"("school_id", "barcode");
CREATE INDEX "library_book_copies_school_id_library_id_status_idx" ON "library_book_copies"("school_id", "library_id", "status");
CREATE INDEX "library_book_copies_school_id_edition_id_status_idx" ON "library_book_copies"("school_id", "edition_id", "status");

CREATE TABLE "library_members" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "library_id" UUID NOT NULL,
  "student_id" UUID,
  "employee_id" UUID,
  "member_type" "LibraryMemberType" NOT NULL,
  "membership_no" VARCHAR(64) NOT NULL,
  "status" "LibraryMemberStatus" NOT NULL DEFAULT 'ACTIVE',
  "valid_from" DATE NOT NULL,
  "valid_until" DATE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "library_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_members_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_members_library_id_school_id_fkey" FOREIGN KEY ("library_id", "school_id") REFERENCES "libraries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_members_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_members_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_members_single_identity_check" CHECK (num_nonnulls("student_id", "employee_id") = 1),
  CONSTRAINT "library_members_validity_check" CHECK ("valid_until" IS NULL OR "valid_until" >= "valid_from")
);
CREATE UNIQUE INDEX "library_members_id_school_id_key" ON "library_members"("id", "school_id");
CREATE UNIQUE INDEX "library_members_id_school_id_library_id_key" ON "library_members"("id", "school_id", "library_id");
CREATE UNIQUE INDEX "library_members_school_id_library_id_membership_no_key" ON "library_members"("school_id", "library_id", "membership_no");
CREATE UNIQUE INDEX "library_members_student_library_key" ON "library_members"("school_id", "library_id", "student_id") WHERE "student_id" IS NOT NULL;
CREATE UNIQUE INDEX "library_members_employee_library_key" ON "library_members"("school_id", "library_id", "employee_id") WHERE "employee_id" IS NOT NULL;
CREATE INDEX "library_members_school_id_library_id_status_member_type_idx" ON "library_members"("school_id", "library_id", "status", "member_type");
CREATE INDEX "library_members_school_id_student_id_idx" ON "library_members"("school_id", "student_id");
CREATE INDEX "library_members_school_id_employee_id_idx" ON "library_members"("school_id", "employee_id");

CREATE TABLE "library_policies" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "library_id" UUID NOT NULL,
  "member_type" "LibraryMemberType" NOT NULL,
  "max_loans" SMALLINT NOT NULL,
  "loan_days" SMALLINT NOT NULL,
  "max_renewals" SMALLINT NOT NULL DEFAULT 0,
  "grace_days" SMALLINT NOT NULL DEFAULT 0,
  "reservation_hold_hours" SMALLINT NOT NULL DEFAULT 48,
  "fine_minor_per_day" BIGINT NOT NULL DEFAULT 0,
  "fine_currency_code" CHAR(3) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "library_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_policies_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_policies_library_id_school_id_fkey" FOREIGN KEY ("library_id", "school_id") REFERENCES "libraries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_policies_limits_check" CHECK ("max_loans" > 0 AND "loan_days" > 0 AND "max_renewals" >= 0 AND "grace_days" >= 0 AND "reservation_hold_hours" BETWEEN 1 AND 720 AND "fine_minor_per_day" >= 0),
  CONSTRAINT "library_policies_currency_code_check" CHECK ("fine_currency_code" ~ '^[A-Z]{3}$')
);
CREATE UNIQUE INDEX "library_policies_id_school_id_key" ON "library_policies"("id", "school_id");
CREATE UNIQUE INDEX "library_policies_school_id_library_id_member_type_key" ON "library_policies"("school_id", "library_id", "member_type");

CREATE TABLE "library_loans" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "library_id" UUID NOT NULL,
  "member_id" UUID NOT NULL,
  "copy_id" UUID NOT NULL,
  "status" "LibraryLoanStatus" NOT NULL DEFAULT 'ACTIVE',
  "issue_idempotency_key" VARCHAR(128) NOT NULL,
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "due_at" DATE NOT NULL,
  "returned_at" TIMESTAMPTZ(3),
  "returned_condition" "LibraryCopyCondition",
  "fine_quoted_minor" BIGINT,
  "created_by_user_id" UUID,
  CONSTRAINT "library_loans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_loans_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_loans_library_id_school_id_fkey" FOREIGN KEY ("library_id", "school_id") REFERENCES "libraries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_loans_member_id_school_id_library_id_fkey" FOREIGN KEY ("member_id", "school_id", "library_id") REFERENCES "library_members"("id", "school_id", "library_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_loans_copy_id_school_id_library_id_fkey" FOREIGN KEY ("copy_id", "school_id", "library_id") REFERENCES "library_book_copies"("id", "school_id", "library_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_loans_return_state_check" CHECK (("status" = 'ACTIVE' AND "returned_at" IS NULL) OR ("status" <> 'ACTIVE' AND "returned_at" IS NOT NULL)),
  CONSTRAINT "library_loans_fine_quote_check" CHECK ("fine_quoted_minor" IS NULL OR "fine_quoted_minor" >= 0)
);
CREATE UNIQUE INDEX "library_loans_id_school_id_key" ON "library_loans"("id", "school_id");
CREATE UNIQUE INDEX "library_loans_school_id_issue_idempotency_key_key" ON "library_loans"("school_id", "issue_idempotency_key");
CREATE UNIQUE INDEX "library_loans_one_active_loan_per_copy" ON "library_loans"("school_id", "copy_id") WHERE "status" = 'ACTIVE';
CREATE INDEX "library_loans_school_id_member_id_status_idx" ON "library_loans"("school_id", "member_id", "status");
CREATE INDEX "library_loans_school_id_library_id_status_due_at_idx" ON "library_loans"("school_id", "library_id", "status", "due_at");

CREATE TABLE "library_renewals" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "loan_id" UUID NOT NULL,
  "renewal_number" SMALLINT NOT NULL,
  "previous_due_at" DATE NOT NULL,
  "new_due_at" DATE NOT NULL,
  "renewed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actor_user_id" UUID NOT NULL,
  CONSTRAINT "library_renewals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_renewals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_renewals_loan_id_school_id_fkey" FOREIGN KEY ("loan_id", "school_id") REFERENCES "library_loans"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_renewals_number_check" CHECK ("renewal_number" > 0 AND "new_due_at" > "previous_due_at")
);
CREATE UNIQUE INDEX "library_renewals_id_school_id_key" ON "library_renewals"("id", "school_id");
CREATE UNIQUE INDEX "library_renewals_school_id_loan_id_renewal_number_key" ON "library_renewals"("school_id", "loan_id", "renewal_number");

CREATE TABLE "library_reservations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "library_id" UUID NOT NULL,
  "edition_id" UUID NOT NULL,
  "member_id" UUID NOT NULL,
  "copy_id" UUID,
  "status" "LibraryReservationStatus" NOT NULL DEFAULT 'WAITING',
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ready_until" TIMESTAMPTZ(3),
  CONSTRAINT "library_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "library_reservations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_reservations_library_id_school_id_fkey" FOREIGN KEY ("library_id", "school_id") REFERENCES "libraries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_reservations_edition_id_school_id_fkey" FOREIGN KEY ("edition_id", "school_id") REFERENCES "library_book_editions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_reservations_member_id_school_id_library_id_fkey" FOREIGN KEY ("member_id", "school_id", "library_id") REFERENCES "library_members"("id", "school_id", "library_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_reservations_copy_id_school_id_library_id_fkey" FOREIGN KEY ("copy_id", "school_id", "library_id") REFERENCES "library_book_copies"("id", "school_id", "library_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "library_reservations_ready_copy_check" CHECK (("status" = 'READY' AND "copy_id" IS NOT NULL AND "ready_until" IS NOT NULL) OR ("status" <> 'READY'))
);
CREATE UNIQUE INDEX "library_reservations_id_school_id_key" ON "library_reservations"("id", "school_id");
CREATE UNIQUE INDEX "library_reservations_school_id_idempotency_key_key" ON "library_reservations"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "library_reservations_one_open_reservation_per_member_edition"
  ON "library_reservations"("school_id", "library_id", "edition_id", "member_id")
  WHERE "status" IN ('WAITING', 'READY');
CREATE UNIQUE INDEX "library_reservations_one_active_claim_per_copy"
  ON "library_reservations"("school_id", "copy_id")
  WHERE "status" = 'READY';
CREATE INDEX "library_reservations_queue_idx"
  ON "library_reservations"("school_id", "library_id", "edition_id", "created_at")
  WHERE "status" = 'WAITING';

CREATE OR REPLACE FUNCTION "prevent_library_history_delete"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Library circulation history in table % cannot be hard-deleted.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "trg_preserve_library_loans" BEFORE DELETE ON "library_loans"
  FOR EACH ROW EXECUTE FUNCTION "prevent_library_history_delete"();
CREATE TRIGGER "trg_preserve_library_renewals" BEFORE DELETE ON "library_renewals"
  FOR EACH ROW EXECUTE FUNCTION "prevent_library_history_delete"();

DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'libraries',
    'library_categories',
    'library_authors',
    'library_book_titles',
    'library_book_title_authors',
    'library_book_editions',
    'library_book_copies',
    'library_members',
    'library_policies',
    'library_loans',
    'library_renewals',
    'library_reservations'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', table_name, table_name);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "libraries", "library_categories", "library_authors", "library_book_titles",
  "library_book_title_authors", "library_book_editions", "library_book_copies",
  "library_members", "library_policies", "library_loans", "library_renewals",
  "library_reservations"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;
GRANT SELECT ON
  "libraries", "library_categories", "library_authors", "library_book_titles",
  "library_book_title_authors", "library_book_editions", "library_book_copies",
  "library_members", "library_policies", "library_loans", "library_renewals",
  "library_reservations"
TO arclivo_backup;

UPDATE "permissions"
SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'library.view',
  'library.manage_books',
  'library.issue',
  'library.return'
);
