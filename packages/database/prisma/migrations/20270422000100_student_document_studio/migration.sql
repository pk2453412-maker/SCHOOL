-- Student ID Card and Certificate Design Studio schema additions

ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'ACHIEVEMENT';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'PARTICIPATION';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'ACADEMIC_EXCELLENCE';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'SPORTS_ACHIEVEMENT';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'ATTENDANCE';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'COURSE_COMPLETION';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'MERIT';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'APPRECIATION';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'CONDUCT';
ALTER TYPE "StudentCertificateType" ADD VALUE IF NOT EXISTS 'CUSTOM';

ALTER TABLE "identity_card_templates"
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "student_identity_cards"
  ADD COLUMN IF NOT EXISTS "template_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "academic_session_id" UUID,
  ADD COLUMN IF NOT EXISTS "branch_id" UUID,
  ADD COLUMN IF NOT EXISTS "card_snapshot" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "png_file_asset_id" UUID;

ALTER TABLE "student_identity_cards"
  DROP CONSTRAINT IF EXISTS "student_id_cards_session_fkey",
  ADD CONSTRAINT "student_id_cards_session_fkey"
    FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  DROP CONSTRAINT IF EXISTS "student_id_cards_branch_fkey",
  ADD CONSTRAINT "student_id_cards_branch_fkey"
    FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  DROP CONSTRAINT IF EXISTS "student_id_cards_png_asset_fkey",
  ADD CONSTRAINT "student_id_cards_png_asset_fkey"
    FOREIGN KEY ("png_file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "student_identity_cards_qr_lookup_idx"
  ON "student_identity_cards"("qr_reference_code", "qr_token_hash");

ALTER TABLE "certificate_templates"
  ADD COLUMN IF NOT EXISTS "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "is_default" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "certificate_templates"
  DROP CONSTRAINT IF EXISTS "certificate_templates_id_school_key",
  ADD CONSTRAINT "certificate_templates_id_school_key" UNIQUE ("id", "school_id");

ALTER TABLE "student_certificates"
  ADD COLUMN IF NOT EXISTS "template_id" UUID,
  ADD COLUMN IF NOT EXISTS "template_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "qr_reference_code" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "qr_token_hash" CHAR(64),
  ADD COLUMN IF NOT EXISTS "png_file_asset_id" UUID,
  ADD COLUMN IF NOT EXISTS "reviewed_by_user_id" UUID;

ALTER TABLE "student_certificates"
  DROP CONSTRAINT IF EXISTS "student_certs_tpl_fkey",
  ADD CONSTRAINT "student_certs_tpl_fkey"
    FOREIGN KEY ("template_id", "school_id") REFERENCES "certificate_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  DROP CONSTRAINT IF EXISTS "student_certs_png_asset_fkey",
  ADD CONSTRAINT "student_certs_png_asset_fkey"
    FOREIGN KEY ("png_file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS "student_certificates_qr_unique"
  ON "student_certificates"("school_id", "qr_reference_code")
  WHERE "qr_reference_code" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "student_certificates_qr_lookup_idx"
  ON "student_certificates"("qr_reference_code", "qr_token_hash")
  WHERE "qr_reference_code" IS NOT NULL;

-- Allow the schema owner role inside SECURITY DEFINER public verification routines
-- to resolve exact opaque token matches while keeping arclivo_app strictly tenant-isolated.
DROP POLICY IF EXISTS "students_migrator_read" ON "students";
CREATE POLICY "students_migrator_read" ON "students" FOR SELECT TO arclivo_migrator USING (true);
DROP POLICY IF EXISTS "student_enrollments_migrator_read" ON "student_enrollments";
CREATE POLICY "student_enrollments_migrator_read" ON "student_enrollments" FOR SELECT TO arclivo_migrator USING (true);
DROP POLICY IF EXISTS "student_identity_cards_migrator_read" ON "student_identity_cards";
CREATE POLICY "student_identity_cards_migrator_read" ON "student_identity_cards" FOR SELECT TO arclivo_migrator USING (true);
DROP POLICY IF EXISTS "student_certificates_migrator_read" ON "student_certificates";
CREATE POLICY "student_certificates_migrator_read" ON "student_certificates" FOR SELECT TO arclivo_migrator USING (true);

CREATE OR REPLACE FUNCTION public.verify_public_student_id_card(
  p_qr_reference_code TEXT,
  p_qr_token_hash CHAR(64)
)
RETURNS TABLE (
  card_number VARCHAR(64),
  status VARCHAR(24),
  expires_at DATE,
  preferred_display_name VARCHAR(220),
  school_name VARCHAR(200),
  branch_name VARCHAR(200),
  class_name VARCHAR(100),
  section_name VARCHAR(60)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF COALESCE(length(trim(p_qr_reference_code)), 0) < 4 OR COALESCE(length(trim(p_qr_token_hash)), 0) <> 64 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    ic."card_number",
    ic."status",
    ic."expires_at",
    s."preferred_display_name",
    sch."name" AS "school_name",
    b."name" AS "branch_name",
    enr."class_name",
    enr."section_name"
  FROM public."student_identity_cards" AS ic
  INNER JOIN public."students" AS s ON s."id" = ic."student_id" AND s."school_id" = ic."school_id"
  INNER JOIN public."schools" AS sch ON sch."id" = ic."school_id"
  LEFT JOIN public."branches" AS b ON b."id" = COALESCE(ic."branch_id", s."current_branch_id") AND b."school_id" = s."school_id"
  LEFT JOIN LATERAL (
    SELECT e."class_name", e."section_name"
    FROM public."student_enrollments" AS e
    WHERE e."student_id" = s."id"
      AND e."school_id" = s."school_id"
      AND (ic."academic_session_id" IS NULL OR e."academic_session_id" = ic."academic_session_id")
      AND e."status"::text = 'ACTIVE'
    ORDER BY e."created_at" DESC
    LIMIT 1
  ) AS enr ON true
  WHERE ic."qr_reference_code" = trim(p_qr_reference_code)
    AND ic."qr_token_hash" = trim(p_qr_token_hash)
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_public_student_id_card(TEXT, CHAR(64)) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_public_student_id_card(TEXT, CHAR(64)) TO arclivo_app;

CREATE OR REPLACE FUNCTION public.verify_public_student_certificate(
  p_qr_reference_code TEXT,
  p_qr_token_hash CHAR(64)
)
RETURNS TABLE (
  certificate_number VARCHAR(64),
  certificate_type TEXT,
  status TEXT,
  issued_date DATE,
  student_name TEXT,
  school_name VARCHAR(200),
  branch_name TEXT,
  document_title TEXT,
  academic_session_name TEXT,
  signatory_title VARCHAR(120)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF COALESCE(length(trim(p_qr_reference_code)), 0) < 4 OR COALESCE(length(trim(p_qr_token_hash)), 0) <> 64 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    sc."certificate_number",
    sc."certificate_type"::text,
    sc."status"::text,
    sc."issued_date",
    COALESCE(sc."issued_snapshot"->>'studentName', s."preferred_display_name")::text AS "student_name",
    sch."name" AS "school_name",
    (sc."issued_snapshot"->>'branchName')::text AS "branch_name",
    (sc."issued_snapshot"->>'title')::text AS "document_title",
    (sc."issued_snapshot"->>'academicSessionName')::text AS "academic_session_name",
    sc."signatory_title"
  FROM public."student_certificates" AS sc
  INNER JOIN public."students" AS s ON s."id" = sc."student_id" AND s."school_id" = sc."school_id"
  INNER JOIN public."schools" AS sch ON sch."id" = sc."school_id"
  WHERE sc."qr_reference_code" = trim(p_qr_reference_code)
    AND sc."qr_token_hash" = trim(p_qr_token_hash)
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_public_student_certificate(TEXT, CHAR(64)) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_public_student_certificate(TEXT, CHAR(64)) TO arclivo_app;
