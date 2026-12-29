import "server-only";
import { fileCheckpoint } from "@arclivo/database/tenant";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { writeAuditEvent } from "@arclivo/database/audit";
import { type Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { schoolSettingsSchema } from "@arclivo/database/settings";
import {
  assertUploadSize,
  createSchoolStorageKey,
  createStudentPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveSafeStoragePath,
  resolveStudentPrivateStoragePath,
  sanitizeFilename,
} from "@arclivo/storage";
import {
  buildStudentDocumentsZip,
  generateBulkCertificatesPdf,
  generateStudentCertificatePdf,
  generateStudentIdCardPairPdf,
  generateStudentIdCardPrintSheetPdf,
  renderDocumentSceneToPng,
} from "@arclivo/students/documents";
import {
  buildCertificateScene,
  buildIdCardBackScene,
  buildIdCardFrontScene,
  certificateDesignConfigSchema,
  getCertificateCatalogEntry,
  idCardDesignConfigSchema,
  interpolateCertificateText,
  printSheetOptionsSchema,
  resolveCertificateDesign,
  resolveIdCardDesign,
  sanitizeCertificatePlainText,
  type CertificateType,
  type CertificateVariableContext,
  type IdCardRenderData,
  type StudentCertificateSnapshot,
  type StudentIdCardDesignConfig,
} from "@arclivo/students/studio";
import sharp from "sharp";
import { z } from "zod";
import {
  assertBranchAuthorized,
  getAllowedBranchFilterList,
  invalidateStudentWorkspaceCaches,
  runStudentTransaction,
  StudentServiceError,
  type StudentTransactionScope,
} from "./student-auth";

const BULK_CHUNK_SIZE = 10;
const ALLOWED_BRANDING_MIMES = ["image/png", "image/jpeg", "image/webp"] as const;

export interface StudioSchoolBrandingDTO {
  schoolId: string;
  schoolName: string;
  legalName: string | null;
  schoolCode: string;
  educationBoard: string | null;
  affiliationNumber: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  primaryColorHex: string;
  secondaryColorHex: string;
  accentColorHex: string;
  signatoryName: string;
  signatoryTitle: string;
  hasLogo: boolean;
  logoDataUri: string | null;
  hasSignature: boolean;
  signatureDataUri: string | null;
  hasSeal: boolean;
  sealDataUri: string | null;
  defaultIdCardTemplateId: string | null;
  defaultCertificateTemplates: Record<string, string>;
}

export interface StudioStudentDTO {
  id: string;
  admissionNumber: string;
  fullName: string;
  rollNumber: string | null;
  className: string | null;
  sectionName: string | null;
  branchId: string;
  branchName: string;
  academicSessionId: string | null;
  academicSessionName: string | null;
  lifecycleStatus: string;
  hasActiveEnrollment: boolean;
  hasPhoto: boolean;
  photoAssetId: string | null;
  admissionDate: string | null;
  dateOfBirth: string | null;
  guardianPrimaryName: string | null;
  latestIdCardId: string | null;
  latestIdCardNumber: string | null;
  latestIdCardStatus: string | null;
}

const studioBrandingUpdateSchema = z
  .object({
    primaryColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    secondaryColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    accentColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    signatoryName: z.string().trim().max(120).optional(),
    signatoryTitle: z.string().trim().max(120).optional(),
    defaultIdCardTemplateId: z.string().trim().max(80).nullable().optional(),
    defaultCertificateTemplates: z.record(z.string().max(48), z.string().max(80)).optional(),
    clearSignatureAsset: z.boolean().optional(),
    clearSealAsset: z.boolean().optional(),
  })
  .strict();

const sampleExportIdCardSchema = z
  .object({
    studentId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    format: z.enum(["PDF", "PNG_FRONT", "PNG_BACK", "ZIP"]).default("PDF"),
    usePrintSheet: z.boolean().default(false),
    design: idCardDesignConfigSchema.partial().optional(),
    printSheet: printSheetOptionsSchema.partial().optional(),
  })
  .strict();

const studioIdCardIssueSchema = z
  .object({
    studentIds: z.array(z.uuid()).min(1).max(100),
    templateId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    reissueCardId: z.uuid().optional(),
    reissueReason: z.string().trim().min(3).max(400).optional(),
    idempotencyKey: z.string().trim().max(80).optional(),
    design: idCardDesignConfigSchema.partial().optional(),
    printSheet: printSheetOptionsSchema.partial().optional(),
    exportFormat: z
      .enum(["NONE", "PDF_INDIVIDUAL", "PDF_A4_SHEET", "ZIP_BUNDLE", "PNG_FRONT"])
      .default("NONE"),
  })
  .strict();

const studioIdCardExportExistingSchema = z
  .object({
    cardIds: z.array(z.uuid()).min(1).max(100),
    format: z.enum(["PDF_INDIVIDUAL", "PDF_A4_SHEET", "ZIP_BUNDLE", "PNG_FRONT", "PNG_BACK"]),
    printSheet: printSheetOptionsSchema.partial().optional(),
    overrideDesign: idCardDesignConfigSchema.partial().optional(),
  })
  .strict();

const sampleExportCertificateSchema = z
  .object({
    studentId: z.uuid().optional(),
    certificateType: z.string().min(2).max(48),
    title: z.string().trim().max(200).optional(),
    introText: z.string().trim().max(500).optional().nullable(),
    bodyText: z.string().trim().min(5).max(4000),
    closingText: z.string().trim().max(500).optional().nullable(),
    achievement: z.string().trim().max(300).optional().nullable(),
    eventName: z.string().trim().max(200).optional().nullable(),
    eventDate: z.string().trim().max(64).optional().nullable(),
    purpose: z.string().trim().max(240).optional().nullable(),
    remarks: z.string().trim().max(500).optional().nullable(),
    signatoryName: z.string().trim().max(120).optional().nullable(),
    signatoryTitle: z.string().trim().max(120).default("Principal"),
    academicSessionId: z.uuid().optional().nullable(),
    format: z.enum(["PDF", "PNG"]).default("PDF"),
    design: certificateDesignConfigSchema.partial().optional(),
  })
  .strict();

const bulkCertificateGenerateSchema = z
  .object({
    studentIds: z.array(z.uuid()).min(1).max(100),
    certificateType: z.string().min(2).max(48),
    title: z.string().trim().max(200).optional(),
    introText: z.string().trim().max(500).optional().nullable(),
    bodyTemplate: z.string().trim().min(10).max(4000),
    closingText: z.string().trim().max(500).optional().nullable(),
    achievement: z.string().trim().max(300).optional().nullable(),
    eventName: z.string().trim().max(200).optional().nullable(),
    eventDate: z.string().trim().max(64).optional().nullable(),
    purpose: z.string().trim().max(240).optional().nullable(),
    remarks: z.string().trim().max(500).optional().nullable(),
    signatoryName: z.string().trim().max(120).optional().nullable(),
    signatoryTitle: z.string().trim().max(120).default("Principal"),
    academicSessionId: z.uuid().optional().nullable(),
    templateId: z.uuid().optional().nullable(),
    templateVersion: z.number().int().min(1).max(999).default(1),
    design: certificateDesignConfigSchema.partial().optional(),
    actionMode: z.enum(["DRAFT_ONLY", "ISSUE_IMMEDIATELY"]).default("DRAFT_ONLY"),
    exportFormat: z.enum(["NONE", "PDF_COMBINED", "ZIP_INDIVIDUAL"]).default("NONE"),
    idempotencyKey: z.string().trim().max(80).optional(),
  })
  .strict();

async function allocateUniqueDocumentNumber(
  tx: Prisma.TransactionClient,
  scope: { schoolId: string; actorId: string; actorMembershipId: string },
  kind: "ID_CARD" | "CERTIFICATE",
  year: number,
): Promise<string> {
  const seriesKey = kind === "ID_CARD" ? `STU_IDC_${year}` : `STU_CERT_${year}`;
  const prefix = kind === "ID_CARD" ? `IDC-${year}-` : `CERT-${year}-`;

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = await nextTenantNumber(
      tx,
      scope,
      { seriesKey, prefix, padding: 4 },
    );
    const existing =
      kind === "ID_CARD"
        ? await tx.$queryRaw<Array<{ hit: number }>>`
            SELECT 1 AS hit FROM "student_identity_cards"
            WHERE "school_id" = ${scope.schoolId}::uuid AND "card_number" = ${candidate}
            LIMIT 1
          `
        : await tx.$queryRaw<Array<{ hit: number }>>`
            SELECT 1 AS hit FROM "student_certificates"
            WHERE "school_id" = ${scope.schoolId}::uuid AND "certificate_number" = ${candidate}
            LIMIT 1
          `;
    if (existing.length === 0) return candidate;
  }

  throw new StudentServiceError(
    `Could not allocate a unique ${kind === "ID_CARD" ? "ID card" : "certificate"} reference number.`,
    409,
    "NUMBER_SERIES_EXHAUSTED",
  );
}

async function readStorageKeyAsDataUri(
  storageKey: string,
  mimeType: string,
): Promise<string | null> {
  try {
    const absPath = resolveSafeStoragePath(getStorageRoot(), ...storageKey.split("/"));
    const bytes = await readFile(absPath);
    if (bytes.length === 0) return null;
    const safeMime = mimeType.startsWith("image/") ? mimeType : "image/png";
    return `data:${safeMime};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

async function readStorageKeyAsBuffer(
  storageKey: string,
): Promise<Buffer | null> {
  try {
    const absPath = resolveSafeStoragePath(getStorageRoot(), ...storageKey.split("/"));
    return await readFile(absPath);
  } catch {
    return null;
  }
}

function getBaseVerifyOrigin(): string {
  const configured =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";
  return configured.replace(/\/+$/, "");
}

function formatSchoolAddress(profile?: {
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state_province?: string | null;
  postal_code?: string | null;
} | null): string | null {
  if (!profile) return null;
  const parts = [
    profile.address_line_1,
    profile.address_line_2,
    profile.city,
    profile.state_province,
    profile.postal_code,
  ]
    .map((p) => (p ? p.trim() : ""))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

async function loadSchoolBrandingBundleInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  includePrivateAssets: boolean,
): Promise<StudioSchoolBrandingDTO> {
  const [schoolRows, profileRows, themeRows, settingsRows] = await Promise.all([
    tx.$queryRaw<Array<{ id: string; name: string; school_code: string }>>`
      SELECT "id"::text, "name", "school_code"
      FROM "schools"
      WHERE "id" = ${schoolId}::uuid
      LIMIT 1
    `,
    tx.$queryRaw<
      Array<{
        legal_name: string | null;
        education_board: string | null;
        affiliation_number: string | null;
        email: string | null;
        phone: string | null;
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        state_province: string | null;
        postal_code: string | null;
        logo_asset_id: string | null;
      }>
    >`
      SELECT
        "legal_name", "education_board", "affiliation_number",
        "email", "phone", "address_line_1", "address_line_2",
        "city", "state_province", "postal_code", "logo_asset_id"::text
      FROM "school_profiles"
      WHERE "school_id" = ${schoolId}::uuid
      LIMIT 1
    `,
    tx.$queryRaw<Array<{ colors: Record<string, unknown> | null }>>`
      SELECT "colors" FROM "website_themes"
      WHERE "school_id" = ${schoolId}::uuid
      LIMIT 1
    `,
    tx.$queryRaw<Array<{ settings: Record<string, unknown> | null }>>`
      SELECT "settings" FROM "school_settings"
      WHERE "school_id" = ${schoolId}::uuid
      LIMIT 1
    `,
  ]);

  const school = schoolRows[0];
  if (!school) {
    throw new StudentServiceError("School record not found.", 404, "SCHOOL_NOT_FOUND");
  }

  const profile = profileRows[0] ?? null;
  const themeColors = (themeRows[0]?.colors ?? {}) as Record<string, unknown>;
  const settingsObj = (settingsRows[0]?.settings ?? {}) as Record<string, unknown>;
  const docStudio =
    settingsObj.documentStudio && typeof settingsObj.documentStudio === "object"
      ? (settingsObj.documentStudio as Record<string, unknown>)
      : {};

  // Load logo asset (profile.logo_asset_id or latest PUBLIC BRANDING image for this school)
  let logoAsset: { storage_key: string; mime_type: string } | null = null;
  if (profile?.logo_asset_id) {
    const explicitLogos = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string }>>`
      SELECT "storage_key", "mime_type"
      FROM "file_assets"
      WHERE "id" = ${profile.logo_asset_id}::uuid
        AND "school_id" = ${schoolId}::uuid
        AND "lifecycle_status" = 'ACTIVE'
      LIMIT 1
    `;
    logoAsset = explicitLogos[0] ?? null;
  }
  if (!logoAsset) {
    const fallbackLogos = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string }>>`
      SELECT "storage_key", "mime_type"
      FROM "file_assets"
      WHERE "school_id" = ${schoolId}::uuid
        AND "visibility" = 'PUBLIC'
        AND "lifecycle_status" = 'ACTIVE'
        AND "category" IN ('BRANDING', 'WEBSITE')
        AND "mime_type" IN ('image/png', 'image/jpeg', 'image/webp')
      ORDER BY CASE WHEN "category" = 'BRANDING' THEN 0 ELSE 1 END, "created_at" DESC
      LIMIT 1
    `;
    logoAsset = fallbackLogos[0] ?? null;
  }

  const logoDataUri = logoAsset
    ? await readStorageKeyAsDataUri(logoAsset.storage_key, logoAsset.mime_type)
    : null;

  const signatureAssetId =
    typeof docStudio.signatureFileAssetId === "string" ? docStudio.signatureFileAssetId : null;
  const sealAssetId =
    typeof docStudio.sealFileAssetId === "string" ? docStudio.sealFileAssetId : null;

  let signatureDataUri: string | null = null;
  let sealDataUri: string | null = null;
  let hasSignature = Boolean(signatureAssetId);
  let hasSeal = Boolean(sealAssetId);

  if (signatureAssetId) {
    const sigRows = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string }>>`
      SELECT "storage_key", "mime_type"
      FROM "file_assets"
      WHERE "id" = ${signatureAssetId}::uuid
        AND "school_id" = ${schoolId}::uuid
        AND "lifecycle_status" = 'ACTIVE'
      LIMIT 1
    `;
    if (!sigRows[0]) {
      hasSignature = false;
    } else if (includePrivateAssets) {
      signatureDataUri = await readStorageKeyAsDataUri(sigRows[0].storage_key, sigRows[0].mime_type);
    }
  }

  if (sealAssetId) {
    const sealRows = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string }>>`
      SELECT "storage_key", "mime_type"
      FROM "file_assets"
      WHERE "id" = ${sealAssetId}::uuid
        AND "school_id" = ${schoolId}::uuid
        AND "lifecycle_status" = 'ACTIVE'
      LIMIT 1
    `;
    if (!sealRows[0]) {
      hasSeal = false;
    } else if (includePrivateAssets) {
      sealDataUri = await readStorageKeyAsDataUri(sealRows[0].storage_key, sealRows[0].mime_type);
    }
  }

  const hexOr = (val: unknown, fallback: string) =>
    typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;

  return {
    schoolId: school.id,
    schoolName: school.name,
    legalName: profile?.legal_name ?? null,
    schoolCode: school.school_code,
    educationBoard: profile?.education_board ?? null,
    affiliationNumber: profile?.affiliation_number ?? null,
    address: formatSchoolAddress(profile),
    phone: profile?.phone ?? null,
    email: profile?.email ?? null,
    primaryColorHex: hexOr(docStudio.primaryColorHex ?? themeColors.primary, "#172554"),
    secondaryColorHex: hexOr(docStudio.secondaryColorHex ?? themeColors.secondary, "#3156D8"),
    accentColorHex: hexOr(docStudio.accentColorHex ?? themeColors.accent, "#D4A853"),
    signatoryName:
      typeof docStudio.signatoryName === "string" && docStudio.signatoryName.trim()
        ? docStudio.signatoryName.trim()
        : "Principal",
    signatoryTitle:
      typeof docStudio.signatoryTitle === "string" && docStudio.signatoryTitle.trim()
        ? docStudio.signatoryTitle.trim()
        : "Authorized Signatory",
    hasLogo: Boolean(logoDataUri),
    logoDataUri,
    hasSignature,
    signatureDataUri,
    hasSeal,
    sealDataUri,
    defaultIdCardTemplateId:
      typeof docStudio.defaultIdCardTemplateId === "string" ? docStudio.defaultIdCardTemplateId : null,
    defaultCertificateTemplates:
      docStudio.defaultCertificateTemplates && typeof docStudio.defaultCertificateTemplates === "object"
        ? (docStudio.defaultCertificateTemplates as Record<string, string>)
        : {},
  };
}

interface InternalAuthorizedStudentRecord extends StudioStudentDTO {
  photoStorageKey: string | null;
  photoMimeType: string | null;
}

async function loadAuthorizedStudentsInTx(
  tx: Prisma.TransactionClient,
  scope: StudentTransactionScope,
  options?: {
    studentIds?: string[];
    academicSessionId?: string | null;
    enforceBranchIds?: string[];
  },
): Promise<InternalAuthorizedStudentRecord[]> {
  const allowedBranches = getAllowedBranchFilterList(scope);
  const filterStudentIds = options?.studentIds && options.studentIds.length > 0 ? options.studentIds : null;

  if (allowedBranches !== null && allowedBranches.length === 0) {
    return [];
  }

  const branchClause = allowedBranches !== null ? allowedBranches : null;
  const sessionFilter = options?.academicSessionId ?? null;

  const rows = await tx.$queryRaw<
    Array<{
      id: string;
      admission_number: string;
      preferred_display_name: string;
      current_branch_id: string;
      branch_name: string;
      lifecycle_status: string;
      photo_asset_id: string | null;
      photo_storage_key: string | null;
      photo_mime_type: string | null;
      admission_date: Date | string | null;
      date_of_birth: Date | string | null;
      class_name: string | null;
      section_name: string | null;
      roll_number: string | null;
      academic_session_id: string | null;
      academic_session_name: string | null;
      enrollment_status: string | null;
      guardian_primary_name: string | null;
      latest_card_id: string | null;
      latest_card_number: string | null;
      latest_card_status: string | null;
    }>
  >`
    SELECT
      s."id"::text,
      s."admission_number",
      s."preferred_display_name",
      s."current_branch_id"::text,
      b."name" AS "branch_name",
      s."status"::text AS "lifecycle_status",
      s."photo_asset_id"::text,
      fa."storage_key" AS "photo_storage_key",
      fa."mime_type" AS "photo_mime_type",
      s."admission_date",
      s."date_of_birth",
      enr."class_name",
      enr."section_name",
      enr."roll_number",
      enr."academic_session_id"::text,
      sess."name" AS "academic_session_name",
      enr."status"::text AS "enrollment_status",
      g."full_name" AS "guardian_primary_name",
      lc."id"::text AS "latest_card_id",
      lc."card_number" AS "latest_card_number",
      lc."status" AS "latest_card_status"
    FROM "students" s
    INNER JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
    LEFT JOIN "file_assets" fa
      ON fa."id" = s."photo_asset_id"
      AND fa."school_id" = s."school_id"
      AND fa."lifecycle_status" = 'ACTIVE'
    LEFT JOIN LATERAL (
      SELECT e."class_name", e."section_name", e."roll_number", e."academic_session_id", e."status"
      FROM "student_enrollments" e
      WHERE e."student_id" = s."id"
        AND e."school_id" = s."school_id"
        AND (${sessionFilter}::uuid IS NULL OR e."academic_session_id" = ${sessionFilter}::uuid)
      ORDER BY
        CASE WHEN e."status"::text = 'ACTIVE' THEN 0 ELSE 1 END,
        e."created_at" DESC
      LIMIT 1
    ) enr ON true
    LEFT JOIN "academic_sessions" sess
      ON sess."id" = enr."academic_session_id" AND sess."school_id" = s."school_id"
    LEFT JOIN LATERAL (
      SELECT sg."full_name"
      FROM "student_guardian_relationships" sgr
      INNER JOIN "student_guardians" sg
        ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
      WHERE sgr."student_id" = s."id"
        AND sgr."school_id" = s."school_id"
        AND sgr."status"::text <> 'REVOKED'
      ORDER BY sgr."is_primary_contact" DESC, sgr."created_at" ASC
      LIMIT 1
    ) g ON true
    LEFT JOIN LATERAL (
      SELECT ic."id", ic."card_number", ic."status"
      FROM "student_identity_cards" ic
      WHERE ic."student_id" = s."id" AND ic."school_id" = s."school_id"
      ORDER BY ic."issued_at" DESC
      LIMIT 1
    ) lc ON true
    WHERE s."school_id" = ${scope.schoolId}::uuid
      AND s."archived_at" IS NULL
    ORDER BY s."preferred_display_name" ASC
  `;

  const branchAllowedSet = branchClause ? new Set(branchClause) : null;
  const studentIdSet = filterStudentIds ? new Set(filterStudentIds) : null;

  const filtered = rows.filter((row) => {
    if (branchAllowedSet && !branchAllowedSet.has(row.current_branch_id)) return false;
    if (studentIdSet && !studentIdSet.has(row.id)) return false;
    return true;
  });

  if (filterStudentIds) {
    // Enforce explicit existence & branch authorization for requested explicit IDs
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const reqId of filterStudentIds) {
      const match = byId.get(reqId);
      if (!match) {
        throw new StudentServiceError("Student record was not found in this school.", 404, "STUDENT_NOT_FOUND");
      }
      assertBranchAuthorized(scope, match.current_branch_id);
    }
  }

  return filtered.map((row) => ({
    id: row.id,
    admissionNumber: row.admission_number,
    fullName: row.preferred_display_name,
    rollNumber: row.roll_number ?? null,
    className: row.class_name ?? null,
    sectionName: row.section_name ?? null,
    branchId: row.current_branch_id,
    branchName: row.branch_name,
    academicSessionId: row.academic_session_id ?? null,
    academicSessionName: row.academic_session_name ?? null,
    lifecycleStatus: row.lifecycle_status,
    hasActiveEnrollment: row.enrollment_status === "ACTIVE",
    hasPhoto: Boolean(row.photo_asset_id && row.photo_storage_key),
    photoAssetId: row.photo_asset_id,
    photoStorageKey: row.photo_storage_key,
    photoMimeType: row.photo_mime_type,
    admissionDate: row.admission_date ? String(row.admission_date).slice(0, 10) : null,
    dateOfBirth: row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : null,
    guardianPrimaryName: row.guardian_primary_name ?? null,
    latestIdCardId: row.latest_card_id ?? null,
    latestIdCardNumber: row.latest_card_number ?? null,
    latestIdCardStatus: row.latest_card_status ?? null,
  }));
}

export async function getStudentDocumentStudioContext(mode: "id-cards" | "certificates") {
  return runStudentTransaction("students.view", async (tx, scope) => {
    const canGenerateIdCard = scope.permissions.has("students.generate_id_card");
    const canIssueCertificate = scope.permissions.has("students.issue_certificate");
    const canApproveCertificate = scope.permissions.has("students.approve_certificate");
    const canManageSettings =
      scope.permissions.has("settings.update") || scope.permissions.has("school.update");
    const canManageDocuments = scope.permissions.has("students.manage_documents");

    const includePrivateAssets =
      canGenerateIdCard || canIssueCertificate || canApproveCertificate || canManageSettings;

    const [
      branding,
      allStudents,
      branchRows,
      sessionRows,
      idTemplates,
      certTemplates,
      idCardHistory,
      certHistory,
    ] = await Promise.all([
      loadSchoolBrandingBundleInTx(tx, scope.schoolId, includePrivateAssets),
      loadAuthorizedStudentsInTx(tx, scope),
      tx.$queryRaw<Array<{ id: string; name: string; code: string; is_main: boolean }>>`
        SELECT "id"::text, "name", "code", "is_primary" AS "is_main"
        FROM "branches"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_primary" DESC, "name" ASC
      `,
      tx.$queryRaw<Array<{ id: string; name: string; is_current: boolean; start_date: Date; end_date: Date }>>`
        SELECT "id"::text, "name", "is_current", "start_date", "end_date"
        FROM "academic_sessions"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_current" DESC, "start_date" DESC
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          name: string;
          orientation: string;
          config: Record<string, unknown>;
          version: number;
          is_default: boolean;
          updated_at: Date;
        }>
      >`
        SELECT "id"::text, "name", "orientation", "config", "version", "is_default", "updated_at"
        FROM "identity_card_templates"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_default" DESC, "updated_at" DESC
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          certificate_type: string;
          name: string;
          header_title: string;
          body_template: string;
          signatory_name: string;
          signatory_title: string;
          config: Record<string, unknown>;
          version: number;
          is_default: boolean;
          is_reviewed: boolean;
          updated_at: Date;
        }>
      >`
        SELECT
          "id"::text, "certificate_type"::text, "name", "header_title", "body_template",
          "signatory_name", "signatory_title", "config", "version", "is_default",
          "is_reviewed", "updated_at"
        FROM "certificate_templates"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_default" DESC, "updated_at" DESC
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          student_id: string;
          student_name: string;
          admission_number: string;
          branch_name: string | null;
          card_number: string;
          status: string;
          template_id: string | null;
          template_name: string | null;
          template_version: number;
          qr_reference_code: string;
          pdf_file_asset_id: string | null;
          png_file_asset_id: string | null;
          issued_at: Date;
          expires_at: Date | null;
          revoked_reason: string | null;
          issued_by_name: string | null;
          card_snapshot: Record<string, unknown> | null;
        }>
      >`
        SELECT
          ic."id"::text,
          ic."student_id"::text,
          s."preferred_display_name" AS "student_name",
          s."admission_number",
          b."name" AS "branch_name",
          ic."card_number",
          ic."status",
          ic."template_id"::text,
          tpl."name" AS "template_name",
          ic."template_version",
          ic."qr_reference_code",
          ic."pdf_file_asset_id"::text,
          ic."png_file_asset_id"::text,
          ic."issued_at",
          ic."expires_at",
          ic."revocation_reason" AS "revoked_reason",
          u."display_name" AS "issued_by_name",
          ic."card_snapshot"
        FROM "student_identity_cards" ic
        INNER JOIN "students" s ON s."id" = ic."student_id" AND s."school_id" = ic."school_id"
        LEFT JOIN "branches" b ON b."id" = COALESCE(ic."branch_id", s."current_branch_id") AND b."school_id" = s."school_id"
        LEFT JOIN "identity_card_templates" tpl ON tpl."id" = ic."template_id" AND tpl."school_id" = ic."school_id"
        LEFT JOIN "users" u ON u."id" = ic."issued_by_user_id"
        WHERE ic."school_id" = ${scope.schoolId}::uuid
        ORDER BY ic."issued_at" DESC
        LIMIT 250
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          student_id: string;
          student_name: string;
          admission_number: string;
          certificate_type: string;
          certificate_number: string;
          status: string;
          template_id: string | null;
          template_version: number;
          qr_reference_code: string | null;
          pdf_file_asset_id: string | null;
          png_file_asset_id: string | null;
          issued_date: Date | null;
          signatory_name: string | null;
          signatory_title: string;
          remarks: string | null;
          cancellation_reason: string | null;
          issued_snapshot: Record<string, unknown>;
          approved_by_name: string | null;
          issued_by_name: string | null;
          created_at: Date;
        }>
      >`
        SELECT
          sc."id"::text,
          sc."student_id"::text,
          s."preferred_display_name" AS "student_name",
          s."admission_number",
          sc."certificate_type"::text,
          sc."certificate_number",
          sc."status"::text,
          sc."template_id"::text,
          sc."template_version",
          sc."qr_reference_code",
          sc."pdf_file_asset_id"::text,
          sc."png_file_asset_id"::text,
          sc."issued_date",
          sc."signatory_name",
          sc."signatory_title",
          (sc."issued_snapshot"->>'remarks')::text AS "remarks",
          sc."cancellation_reason",
          sc."issued_snapshot",
          au."display_name" AS "approved_by_name",
          iu."display_name" AS "issued_by_name",
          sc."created_at"
        FROM "student_certificates" sc
        INNER JOIN "students" s ON s."id" = sc."student_id" AND s."school_id" = sc."school_id"
        LEFT JOIN "users" au ON au."id" = sc."approved_by_user_id"
        LEFT JOIN "users" iu ON iu."id" = sc."issued_by_user_id"
        WHERE sc."school_id" = ${scope.schoolId}::uuid
        ORDER BY sc."created_at" DESC
        LIMIT 250
      `,
    ]);

    const allowedBranches = getAllowedBranchFilterList(scope);
    const visibleBranches =
      allowedBranches === null
        ? branchRows
        : branchRows.filter((b) => allowedBranches.includes(b.id));
    const authorizedStudentSet = new Set(allStudents.map((s) => s.id));

    const students: StudioStudentDTO[] = allStudents.map((s) => ({
      id: s.id,
      admissionNumber: s.admissionNumber,
      fullName: s.fullName,
      rollNumber: s.rollNumber,
      className: s.className,
      sectionName: s.sectionName,
      branchId: s.branchId,
      branchName: s.branchName,
      academicSessionId: s.academicSessionId,
      academicSessionName: s.academicSessionName,
      lifecycleStatus: s.lifecycleStatus,
      hasActiveEnrollment: s.hasActiveEnrollment,
      hasPhoto: s.hasPhoto,
      photoAssetId: s.photoAssetId,
      admissionDate: s.admissionDate,
      dateOfBirth: mode === "certificates" ? s.dateOfBirth : null,
      guardianPrimaryName: mode === "certificates" ? s.guardianPrimaryName : null,
      latestIdCardId: s.latestIdCardId,
      latestIdCardNumber: s.latestIdCardNumber,
      latestIdCardStatus: s.latestIdCardStatus,
    }));

    const classes = [...new Set(students.map((s) => s.className).filter((c): c is string => Boolean(c)))].sort();
    const sections = [...new Set(students.map((s) => s.sectionName).filter((c): c is string => Boolean(c)))].sort();

    const filteredCardHistory = idCardHistory.filter((r) => authorizedStudentSet.has(r.student_id));
    const filteredCertHistory = certHistory.filter((r) => authorizedStudentSet.has(r.student_id));

    return {
      permissions: {
        canGenerateIdCard,
        canIssueCertificate,
        canApproveCertificate,
        canManageSettings,
        canManageDocuments,
      },
      branding,
      branches: visibleBranches.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        isMain: b.is_main,
      })),
      academicSessions: sessionRows.map((s) => ({
        id: s.id,
        name: s.name,
        isCurrent: s.is_current,
        startDate: s.start_date.toISOString().slice(0, 10),
        endDate: s.end_date.toISOString().slice(0, 10),
      })),
      classes,
      sections,
      students,
      idCardTemplates: idTemplates.map((t) => ({
        id: t.id,
        name: t.name,
        orientation: (t.orientation === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT") as "PORTRAIT" | "LANDSCAPE",
        config: t.config,
        version: t.version,
        isDefault: t.is_default,
        updatedAt: t.updated_at.toISOString(),
      })),
      certificateTemplates: certTemplates.map((t) => ({
        id: t.id,
        certificateType: t.certificate_type,
        name: t.name,
        headerTitle: t.header_title,
        bodyTemplate: t.body_template,
        signatoryName: t.signatory_name,
        signatoryTitle: t.signatory_title,
        config: t.config,
        version: t.version,
        isDefault: t.is_default,
        isReviewed: t.is_reviewed,
        updatedAt: t.updated_at.toISOString(),
      })),
      idCardHistory: filteredCardHistory.map((row) => ({
        id: row.id,
        studentId: row.student_id,
        studentName: row.student_name,
        admissionNumber: row.admission_number,
        branchName: row.branch_name,
        cardNumber: row.card_number,
        status: row.status,
        templateId: row.template_id,
        templateName: row.template_name ?? "Custom Studio Design",
        templateVersion: row.template_version,
        qrReferenceCode: row.qr_reference_code,
        pdfFileAssetId: row.pdf_file_asset_id,
        pngFileAssetId: row.png_file_asset_id,
        issuedAt: row.issued_at.toISOString(),
        expiresAt: row.expires_at ? row.expires_at.toISOString().slice(0, 10) : null,
        revokedReason: row.revoked_reason,
        issuedByName: row.issued_by_name,
      })),
      certificateHistory: filteredCertHistory.map((row) => ({
        id: row.id,
        studentId: row.student_id,
        studentName: row.student_name,
        admissionNumber: row.admission_number,
        certificateType: row.certificate_type,
        certificateNumber: row.certificate_number,
        status: row.status,
        templateId: row.template_id,
        templateVersion: row.template_version,
        qrReferenceCode: row.qr_reference_code,
        pdfFileAssetId: row.pdf_file_asset_id,
        pngFileAssetId: row.png_file_asset_id,
        issuedDate: row.issued_date ? row.issued_date.toISOString().slice(0, 10) : null,
        signatoryName: row.signatory_name,
        signatoryTitle: row.signatory_title,
        remarks: row.remarks,
        cancellationReason: row.cancellation_reason,
        snapshot: row.issued_snapshot,
        approvedByName: row.approved_by_name,
        issuedByName: row.issued_by_name,
        createdAt: row.created_at.toISOString(),
      })),
      stats: {
        totalStudents: students.length,
        studentsWithPhoto: students.filter((s) => s.hasPhoto).length,
        activeIdCards: filteredCardHistory.filter((c) => c.status === "ACTIVE").length,
        revokedOrReplacedCards: filteredCardHistory.filter((c) => c.status !== "ACTIVE").length,
        draftCertificates: filteredCertHistory.filter((c) => c.status === "DRAFT").length,
        approvedCertificates: filteredCertHistory.filter((c) => c.status === "APPROVED").length,
        issuedCertificates: filteredCertHistory.filter((c) => c.status === "ISSUED").length,
        customTemplates: mode === "id-cards" ? idTemplates.length : certTemplates.length,
      },
    };
  });
}

export async function readSchoolDocumentBrandingAsset(kind: "logo" | "signature" | "seal") {
  const requiredPerm = kind === "logo" ? "students.view" : "students.view";
  return runStudentTransaction(requiredPerm, async (tx, scope) => {
    const canViewPrivateSignatory =
      scope.permissions.has("students.generate_id_card") ||
      scope.permissions.has("students.issue_certificate") ||
      scope.permissions.has("students.approve_certificate") ||
      scope.permissions.has("settings.update") ||
      scope.permissions.has("school.update");

    if (kind !== "logo" && !canViewPrivateSignatory) {
      throw new StudentServiceError(
        "Official school signatory assets require document issuance or school settings permissions.",
        403,
        "FORBIDDEN",
      );
    }

    if (kind === "logo") {
      const profileRows = await tx.$queryRaw<Array<{ logo_asset_id: string | null }>>`
        SELECT "logo_asset_id"::text FROM "school_profiles" WHERE "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      let assetRows = profileRows[0]?.logo_asset_id
        ? await tx.$queryRaw<Array<{ storage_key: string; mime_type: string; original_filename: string }>>`
            SELECT "storage_key", "mime_type", "original_filename" FROM "file_assets"
            WHERE "id" = ${profileRows[0].logo_asset_id}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "lifecycle_status" = 'ACTIVE'
            LIMIT 1
          `
        : [];
      if (assetRows.length === 0) {
        assetRows = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string; original_filename: string }>>`
          SELECT "storage_key", "mime_type", "original_filename" FROM "file_assets"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "visibility" = 'PUBLIC' AND "lifecycle_status" = 'ACTIVE'
            AND "category" IN ('BRANDING', 'WEBSITE')
          ORDER BY CASE WHEN "category" = 'BRANDING' THEN 0 ELSE 1 END, "created_at" DESC LIMIT 1
        `;
      }
      const asset = assetRows[0];
      if (!asset) {
        throw new StudentServiceError("School logo not configured.", 404, "ASSET_NOT_FOUND");
      }
      const bytes = await readStorageKeyAsBuffer(asset.storage_key);
      if (!bytes) {
        throw new StudentServiceError("Logo file missing in storage.", 404, "ASSET_NOT_FOUND");
      }
      return { buffer: bytes, mimeType: asset.mime_type, fileName: asset.original_filename };
    }

    const settingsRows = await tx.$queryRaw<Array<{ settings: Record<string, unknown> | null }>>`
      SELECT "settings" FROM "school_settings" WHERE "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const docStudio =
      settingsRows[0]?.settings && typeof settingsRows[0].settings === "object"
        ? ((settingsRows[0].settings as Record<string, unknown>).documentStudio as Record<string, unknown> | undefined)
        : undefined;
    const assetId =
      kind === "signature" ? docStudio?.signatureFileAssetId : docStudio?.sealFileAssetId;
    if (typeof assetId !== "string") {
      throw new StudentServiceError(`School ${kind} asset not uploaded yet.`, 404, "ASSET_NOT_FOUND");
    }
    const rows = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string; original_filename: string }>>`
      SELECT "storage_key", "mime_type", "original_filename" FROM "file_assets"
      WHERE "id" = ${assetId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "lifecycle_status" = 'ACTIVE'
      LIMIT 1
    `;
    if (!rows[0]) {
      throw new StudentServiceError(`School ${kind} file asset not found.`, 404, "ASSET_NOT_FOUND");
    }
    const bytes = await readStorageKeyAsBuffer(rows[0].storage_key);
    if (!bytes) {
      throw new StudentServiceError(`School ${kind} file unavailable on disk.`, 404, "ASSET_NOT_FOUND");
    }
    return { buffer: bytes, mimeType: rows[0].mime_type, fileName: rows[0].original_filename };
  });
}

export async function saveSchoolDocumentBranding(rawInput: unknown) {
  const parsed = studioBrandingUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Document branding preferences payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  return runStudentTransaction("settings.update", async (tx, scope) => {
    const existingRows = await tx.$queryRaw<Array<{ settings: Record<string, unknown> | null }>>`
      SELECT "settings" FROM "school_settings" WHERE "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const current = existingRows[0]?.settings && typeof existingRows[0].settings === "object"
      ? { ...existingRows[0].settings }
      : {};
    const prevDocStudio =
      current.documentStudio && typeof current.documentStudio === "object"
        ? { ...(current.documentStudio as Record<string, unknown>) }
        : {};

    const nextDocStudio: Record<string, unknown> = {
      ...prevDocStudio,
      ...(input.primaryColorHex ? { primaryColorHex: input.primaryColorHex } : {}),
      ...(input.secondaryColorHex ? { secondaryColorHex: input.secondaryColorHex } : {}),
      ...(input.accentColorHex ? { accentColorHex: input.accentColorHex } : {}),
      ...(input.signatoryName !== undefined ? { signatoryName: input.signatoryName } : {}),
      ...(input.signatoryTitle !== undefined ? { signatoryTitle: input.signatoryTitle } : {}),
      ...(input.defaultIdCardTemplateId !== undefined
        ? { defaultIdCardTemplateId: input.defaultIdCardTemplateId ?? undefined }
        : {}),
      ...(input.defaultCertificateTemplates !== undefined
        ? { defaultCertificateTemplates: input.defaultCertificateTemplates }
        : {}),
    };
    if (input.clearSignatureAsset) delete nextDocStudio.signatureFileAssetId;
    if (input.clearSealAsset) delete nextDocStudio.sealFileAssetId;

    const merged = schoolSettingsSchema.parse({
      ...current,
      documentStudio: nextDocStudio,
    });

    await tx.schoolSettings.upsert({
      where: { schoolId: scope.schoolId },
      create: { id: randomUUID(), schoolId: scope.schoolId, settings: merged as Prisma.InputJsonValue },
      update: { settings: merged as Prisma.InputJsonValue },
    });

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "students.document_branding.updated",
        entityType: "SchoolSettings",
        entityId: scope.schoolId,
        metadata: { updatedKeys: Object.keys(input).join(",") },
      },
    );

    return loadSchoolBrandingBundleInTx(tx, scope.schoolId, true);
  });
}

export async function uploadSchoolDocumentBrandingAsset(input: {
  kind: "signature" | "seal";
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}) {
  if (!ALLOWED_BRANDING_MIMES.includes(input.mimeType as (typeof ALLOWED_BRANDING_MIMES)[number])) {
    throw new StudentServiceError(
      "Signature and seal assets must be PNG, JPEG, or WEBP images.",
      400,
      "UNSUPPORTED_FILE_TYPE",
    );
  }
  try {
    assertUploadSize(input.bytes.byteLength, 2);
  } catch (err) {
    throw new StudentServiceError(
      err instanceof Error ? err.message : "Image exceeds 2 MB maximum upload size.",
      400,
      "FILE_TOO_LARGE",
    );
  }
  const sigCheck = inspectUploadedFileSignature(input.mimeType, input.bytes);
  if (!sigCheck.valid) {
    throw new StudentServiceError(
      sigCheck.reason ?? "Uploaded image signature failed verification.",
      400,
      "INVALID_FILE_SIGNATURE",
    );
  }

  let normalizedPng: Buffer;
  try {
    const meta = await sharp(input.bytes).metadata();
    if (!meta.width || !meta.height || meta.width < 48 || meta.height < 24 || meta.width > 4096 || meta.height > 4096) {
      throw new StudentServiceError(
        "Image dimensions must be between 48x24 and 4096x4096 pixels.",
        400,
        "INVALID_IMAGE_DIMENSIONS",
      );
    }
    normalizedPng = await sharp(input.bytes).png({ compressionLevel: 9 }).toBuffer();
  } catch (err) {
    if (err instanceof StudentServiceError) throw err;
    throw new StudentServiceError("Could not decode uploaded image cleanly.", 400, "CORRUPT_IMAGE");
  }

  return runStudentTransaction("settings.update", async (tx, scope) => {
    const fileId = randomUUID();
    const storageKey = createSchoolStorageKey("private", scope.schoolId, "documents");
    const root = getStorageRoot();
    const absPath = resolveSafeStoragePath(root, ...storageKey.split("/"));
    await ensureStorageDirectory(path.dirname(absPath), root);
    await writeSchoolFiles(tx, scope.schoolId, [{ path: absPath, bytes: normalizedPng }], StudentServiceError);

    const safeName = sanitizeFilename(`${input.kind}-${input.fileName.replace(/\.[^.]+$/, "")}.png`);
    const checksum = createHash("sha256").update(normalizedPng).digest("hex");

    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "original_filename", "storage_key", "mime_type",
        "size_bytes", "checksum_sha256", "visibility", "category", "lifecycle_status", "updated_at"
      ) VALUES (
        ${fileId}::uuid, ${scope.schoolId}::uuid, ${safeName}, ${storageKey},
        'image/png', ${normalizedPng.byteLength}, ${checksum},
        'PRIVATE'::"FileVisibility", 'DOCUMENTS'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
      )
    `;

    const existingRows = await tx.$queryRaw<Array<{ settings: Record<string, unknown> | null }>>`
      SELECT "settings" FROM "school_settings" WHERE "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const current = existingRows[0]?.settings && typeof existingRows[0].settings === "object"
      ? { ...existingRows[0].settings }
      : {};
    const prevDocStudio =
      current.documentStudio && typeof current.documentStudio === "object"
        ? { ...(current.documentStudio as Record<string, unknown>) }
        : {};
    const nextDocStudio = {
      ...prevDocStudio,
      ...(input.kind === "signature" ? { signatureFileAssetId: fileId } : { sealFileAssetId: fileId }),
    };

    const merged = schoolSettingsSchema.parse({ ...current, documentStudio: nextDocStudio });
    await tx.schoolSettings.upsert({
      where: { schoolId: scope.schoolId },
      create: { id: randomUUID(), schoolId: scope.schoolId, settings: merged as Prisma.InputJsonValue },
      update: { settings: merged as Prisma.InputJsonValue },
    });

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: `students.document_${input.kind}.uploaded`,
        entityType: "FileAsset",
        entityId: fileId,
        metadata: { sizeBytes: normalizedPng.byteLength },
      },
    );

    return {
      assetId: fileId,
      kind: input.kind,
      branding: await loadSchoolBrandingBundleInTx(tx, scope.schoolId, true),
    };
  });
}

async function buildIdCardRenderDataFromRecord(
  student: InternalAuthorizedStudentRecord,
  branding: StudioSchoolBrandingDTO,
  cardNumber: string,
  issuedAt: string,
  expiresAt: string | null,
  qrVerifyUrl: string | null,
  qrShortCode: string | null,
  isDraftSample: boolean,
  canUseSignature: boolean,
): Promise<IdCardRenderData> {
  const photoUri =
    student.photoStorageKey && student.photoMimeType
      ? await readStorageKeyAsDataUri(student.photoStorageKey, student.photoMimeType)
      : null;

  return {
    cardNumber,
    studentName: student.fullName,
    admissionNumber: student.admissionNumber,
    rollNumber: student.rollNumber,
    className: student.className,
    sectionName: student.sectionName,
    classSection: student.className
      ? `${student.className}${student.sectionName ? ` - ${student.sectionName}` : ""}`
      : null,
    academicSessionName: student.academicSessionName,
    branchName: student.branchName,
    schoolName: branding.schoolName,
    schoolCode: branding.schoolCode,
    schoolAddress: branding.address,
    schoolPhone: branding.phone,
    schoolEmail: branding.email,
    schoolLogoSrc: branding.logoDataUri,
    studentPhotoSrc: photoUri,
    signatureImageSrc: canUseSignature ? branding.signatureDataUri : null,
    signatoryName: branding.signatoryName,
    signatoryTitle: branding.signatoryTitle,
    qrVerifyUrl,
    qrShortCode,
    issuedAt,
    expiresAt,
    isDraftSample,
  };
}

export async function exportSampleIdCardArtifact(rawInput: unknown) {
  const parsed = sampleExportIdCardSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Sample export options are invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  const prep = await runStudentTransaction("students.view", async (tx, scope) => {
    const canSign = scope.permissions.has("students.generate_id_card") || scope.permissions.has("settings.update");
    const [branding, students] = await Promise.all([
      loadSchoolBrandingBundleInTx(tx, scope.schoolId, canSign),
      loadAuthorizedStudentsInTx(tx, scope, {
        studentIds: input.studentId ? [input.studentId] : undefined,
        academicSessionId: input.academicSessionId ?? null,
      }),
    ]);

    const student = students[0];
    if (!student) {
      throw new StudentServiceError("Select an authorized student to export a sample ID card.", 404, "STUDENT_NOT_FOUND");
    }

    const design = resolveIdCardDesign(
      { ...input.design, showDraftWatermark: true },
      {
        schoolName: branding.schoolName,
        primaryColorHex: branding.primaryColorHex,
        secondaryColorHex: branding.secondaryColorHex,
        accentColorHex: branding.accentColorHex,
      },
    );

    const today = new Date().toISOString().slice(0, 10);
    const data = await buildIdCardRenderDataFromRecord(
      student,
      branding,
      "SAMPLE-PREVIEW",
      today,
      null,
      `${getBaseVerifyOrigin()}/verify/id-card?sample=1`,
      "SAMPLE-PREVIEW",
      true,
      canSign,
    );

    return { data, design };
  });

  const item = { ...prep.data, design: prep.design };
  if (input.format === "PNG_FRONT") {
    const frontScene = buildIdCardFrontScene(prep.data, prep.design);
    const buf = await renderDocumentSceneToPng(frontScene, 300);
    return {
      buffer: buf,
      mimeType: "image/png",
      fileName: `sample-id-card-front-${prep.design.templateKey}.png`,
    };
  }
  if (input.format === "PNG_BACK") {
    const backScene = buildIdCardBackScene(prep.data, prep.design);
    const buf = await renderDocumentSceneToPng(backScene, 300);
    return {
      buffer: buf,
      mimeType: "image/png",
      fileName: `sample-id-card-back-${prep.design.templateKey}.png`,
    };
  }
  if (input.format === "ZIP") {
    const frontScene = buildIdCardFrontScene(prep.data, prep.design);
    const backScene = buildIdCardBackScene(prep.data, prep.design);
    const [pdfBuf, frontPng, backPng] = await Promise.all([
      generateStudentIdCardPairPdf([item], prep.design),
      renderDocumentSceneToPng(frontScene, 300),
      renderDocumentSceneToPng(backScene, 300),
    ]);
    const zipBuf = buildStudentDocumentsZip([
      { name: `sample-${prep.data.admissionNumber}-id-card.pdf`, data: pdfBuf },
      { name: `sample-${prep.data.admissionNumber}-front-300dpi.png`, data: frontPng },
      { name: `sample-${prep.data.admissionNumber}-back-300dpi.png`, data: backPng },
    ]);
    return {
      buffer: zipBuf,
      mimeType: "application/zip",
      fileName: `sample-id-card-${prep.data.admissionNumber}.zip`,
    };
  }

  const pdfBuf = input.usePrintSheet
    ? await generateStudentIdCardPrintSheetPdf([item], prep.design, input.printSheet)
    : await generateStudentIdCardPairPdf([item], prep.design);

  return {
    buffer: pdfBuf,
    mimeType: "application/pdf",
    fileName: `sample-id-card-${prep.data.admissionNumber}.pdf`,
  };
}

export async function issueStudioIdCards(rawInput: unknown) {
  const parsed = studioIdCardIssueSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Invalid ID card issuance request.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  if (input.reissueCardId && !input.reissueReason) {
    throw new StudentServiceError("A reason is required to replace or reissue an ID card.", 400, "REASON_REQUIRED");
  }

  const txResult = await runStudentTransaction("students.generate_id_card", async (tx, scope) => {
    const [branding, students, templateRows] = await Promise.all([
      loadSchoolBrandingBundleInTx(tx, scope.schoolId, true),
      loadAuthorizedStudentsInTx(tx, scope, {
        studentIds: input.studentIds,
        academicSessionId: input.academicSessionId ?? null,
      }),
      input.templateId
        ? tx.$queryRaw<Array<{ id: string; orientation: string; config: Record<string, unknown>; version: number }>>`
            SELECT "id"::text, "orientation", "config", "version"
            FROM "identity_card_templates"
            WHERE "id" = ${input.templateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
            LIMIT 1
          `
        : Promise.resolve([]),
    ]);

    const tpl = templateRows[0] ?? null;
    if (input.templateId && !tpl) {
      throw new StudentServiceError("Selected custom ID card template does not belong to this school.", 404, "TEMPLATE_NOT_FOUND");
    }

    const tplDesign = tpl?.config?.design && typeof tpl.config.design === "object"
      ? (tpl.config.design as Partial<StudentIdCardDesignConfig>)
      : tpl?.config
        ? (tpl.config as Partial<StudentIdCardDesignConfig>)
        : {};

    const resolvedDesign = resolveIdCardDesign(
      {
        ...tplDesign,
        ...(input.design ?? {}),
        showDraftWatermark: false,
      },
      {
        schoolName: branding.schoolName,
        primaryColorHex: branding.primaryColorHex,
        secondaryColorHex: branding.secondaryColorHex,
        accentColorHex: branding.accentColorHex,
      },
    );

    if (input.reissueCardId) {
      const updated = await tx.$executeRaw`
        UPDATE "student_identity_cards"
        SET "status" = 'REPLACED',
            "revoked_at" = CURRENT_TIMESTAMP,
            "revoked_by_user_id" = ${scope.actorId}::uuid,
            "revocation_reason" = ${input.reissueReason ?? "Reissued"}
        WHERE "id" = ${input.reissueCardId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "status" = 'ACTIVE'
      `;
      if (updated === 0) {
        throw new StudentServiceError("Original active ID card was not found for reissue.", 404, "CARD_NOT_FOUND");
      }
    }

    const byId = new Map(students.map((s) => [s.id, s]));
    const issuedEntries: Array<{
      cardId: string;
      studentId: string;
      studentName: string;
      admissionNumber: string;
      cardNumber: string;
      qrReferenceCode: string;
      pdfAssetId: string;
      pngAssetId: string;
      renderData: IdCardRenderData;
      pdfBytes: Buffer;
      frontPngBytes: Buffer;
    }> = [];
    const failed: Array<{ studentId: string; reason: string }> = [];

    const today = new Date().toISOString().slice(0, 10);
    const expiresAt =
      input.validUntil ??
      `${new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10)}`;
    const year = new Date().getUTCFullYear();
    const root = getStorageRoot();
    const origin = getBaseVerifyOrigin();

    for (let i = 0; i < input.studentIds.length; i += BULK_CHUNK_SIZE) {
      const batchIds = input.studentIds.slice(i, i + BULK_CHUNK_SIZE);
      for (const stuId of batchIds) {
        const stu = byId.get(stuId);
        if (!stu) {
          failed.push({ studentId: stuId, reason: "Student not found or unauthorized for branch." });
          continue;
        }
        const rollbackFiles = fileCheckpoint(tx);
        await tx.$executeRawUnsafe("SAVEPOINT sp_stu_id_card");
        try {
          const cardNumber = await allocateUniqueDocumentNumber(
            tx,
            { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
            "ID_CARD",
            year,
          );
          const cardId = randomUUID();
          const qrReferenceCode = `IDC_${randomBytes(6).toString("hex").toUpperCase()}`;
          const secretToken = randomBytes(24).toString("hex");
          const qrTokenHash = createHash("sha256").update(secretToken).digest("hex");
          const qrVerifyUrl = `${origin}/verify/id-card?ref=${encodeURIComponent(qrReferenceCode)}&t=${encodeURIComponent(secretToken)}`;

          const renderData = await buildIdCardRenderDataFromRecord(
            stu,
            branding,
            cardNumber,
            today,
            expiresAt,
            qrVerifyUrl,
            qrReferenceCode,
            false,
            true,
          );

          const frontScene = buildIdCardFrontScene(renderData, resolvedDesign);
          const [pdfBytes, frontPngBytes] = await Promise.all([
            generateStudentIdCardPairPdf([{ ...renderData, design: resolvedDesign }], resolvedDesign),
            renderDocumentSceneToPng(frontScene, 300),
          ]);

          const pdfSlot = createStudentPrivateStorageKey(scope.schoolId, stu.id, "id-cards");
          const pngSlot = createStudentPrivateStorageKey(scope.schoolId, stu.id, "id-cards");
          const pdfPath = resolveStudentPrivateStoragePath(root, scope.schoolId, stu.id, "id-cards", pdfSlot.fileId);
          const pngPath = resolveStudentPrivateStoragePath(root, scope.schoolId, stu.id, "id-cards", pngSlot.fileId);

          await ensureStorageDirectory(path.dirname(pdfPath), root);
          await writeSchoolFiles(tx, scope.schoolId, [
            { path: pdfPath, bytes: pdfBytes },
            { path: pngPath, bytes: frontPngBytes },
          ], StudentServiceError);

          const pdfChecksum = createHash("sha256").update(pdfBytes).digest("hex");
          const pngChecksum = createHash("sha256").update(frontPngBytes).digest("hex");

          await tx.$executeRaw`
            INSERT INTO "file_assets" (
              "id", "school_id", "branch_id", "original_filename", "storage_key",
              "mime_type", "size_bytes", "checksum_sha256", "visibility", "category", "lifecycle_status", "updated_at"
            ) VALUES (
              ${pdfSlot.fileId}::uuid, ${scope.schoolId}::uuid, ${stu.branchId}::uuid,
              ${sanitizeFilename(`${cardNumber}.pdf`)}, ${pdfSlot.storageKey},
              'application/pdf', ${pdfBytes.byteLength}, ${pdfChecksum},
              'PRIVATE'::"FileVisibility", 'DOCUMENTS'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
            ), (
              ${pngSlot.fileId}::uuid, ${scope.schoolId}::uuid, ${stu.branchId}::uuid,
              ${sanitizeFilename(`${cardNumber}-front-300dpi.png`)}, ${pngSlot.storageKey},
              'image/png', ${frontPngBytes.byteLength}, ${pngChecksum},
              'PRIVATE'::"FileVisibility", 'DOCUMENTS'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
            )
          `;

          const cardSnapshot = {
            renderData: {
              ...renderData,
              // Omit large embedded image data URIs inside DB snapshot; reload fresh authorized assets on reprint
              schoolLogoSrc: null,
              studentPhotoSrc: null,
              signatureImageSrc: null,
            },
            design: resolvedDesign,
          };

          await tx.$executeRaw`
            INSERT INTO "student_identity_cards" (
              "id", "school_id", "student_id", "template_id", "template_version",
              "academic_session_id", "branch_id", "card_number", "qr_reference_code",
              "qr_token_hash", "status", "card_snapshot", "pdf_file_asset_id",
              "png_file_asset_id", "expires_at", "issued_by_user_id"
            ) VALUES (
              ${cardId}::uuid, ${scope.schoolId}::uuid, ${stu.id}::uuid, ${tpl?.id ?? null}::uuid, ${tpl?.version ?? 1},
              ${input.academicSessionId ?? stu.academicSessionId ?? null}::uuid, ${stu.branchId}::uuid,
              ${cardNumber}, ${qrReferenceCode}, ${qrTokenHash}, 'ACTIVE',
              ${JSON.stringify(cardSnapshot)}::jsonb, ${pdfSlot.fileId}::uuid,
              ${pngSlot.fileId}::uuid, ${expiresAt}::date, ${scope.actorId}::uuid
            )
          `;

          await writeAuditEvent(
            tx,
            {
              schoolId: scope.schoolId,
              branchId: stu.branchId,
              actorId: scope.actorId,
              actorMembershipId: scope.actorMembershipId,
            },
            {
              action: input.reissueCardId ? "students.id_card.reissued" : "students.id_card.issued",
              entityType: "StudentIdentityCard",
              entityId: cardId,
              metadata: { cardNumber, templateKey: resolvedDesign.templateKey, targetRecordId: stu.id },
            },
          );

          issuedEntries.push({
            cardId,
            studentId: stu.id,
            studentName: stu.fullName,
            admissionNumber: stu.admissionNumber,
            cardNumber,
            qrReferenceCode,
            pdfAssetId: pdfSlot.fileId,
            pngAssetId: pngSlot.fileId,
            renderData,
            pdfBytes,
            frontPngBytes,
          });
          await tx.$executeRawUnsafe("RELEASE SAVEPOINT sp_stu_id_card");
        } catch (err) {
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT sp_stu_id_card");
          await rollbackFiles();
          await tx.$executeRawUnsafe("RELEASE SAVEPOINT sp_stu_id_card");
          failed.push({
            studentId: stuId,
            reason: err instanceof Error ? err.message : "Failed to generate ID card",
          });
        }
      }
    }

    return { schoolId: scope.schoolId, issuedEntries, failed, resolvedDesign };
  });

  await invalidateStudentWorkspaceCaches(txResult.schoolId).catch(() => undefined);

  let exportArtifact: { buffer: Buffer; mimeType: string; fileName: string } | null = null;
  if (txResult.issuedEntries.length > 0 && input.exportFormat !== "NONE") {
    const items = txResult.issuedEntries.map((e) => ({
      ...e.renderData,
      design: txResult.resolvedDesign,
    }));
    if (input.exportFormat === "PDF_A4_SHEET") {
      exportArtifact = {
        buffer: await generateStudentIdCardPrintSheetPdf(items, txResult.resolvedDesign, input.printSheet),
        mimeType: "application/pdf",
        fileName: `id-cards-print-sheet-${items.length}.pdf`,
      };
    } else if (input.exportFormat === "PDF_INDIVIDUAL") {
      exportArtifact = {
        buffer: await generateStudentIdCardPairPdf(items, txResult.resolvedDesign),
        mimeType: "application/pdf",
        fileName: `id-cards-${items.length}.pdf`,
      };
    } else if (input.exportFormat === "PNG_FRONT") {
      exportArtifact = {
        buffer: txResult.issuedEntries[0]!.frontPngBytes,
        mimeType: "image/png",
        fileName: `${txResult.issuedEntries[0]!.cardNumber}-front-300dpi.png`,
      };
    } else if (input.exportFormat === "ZIP_BUNDLE") {
      const zipEntries = txResult.issuedEntries.flatMap((entry) => [
        { name: `${entry.cardNumber}-${sanitizeFilename(entry.admissionNumber)}.pdf`, data: entry.pdfBytes },
        { name: `png/${entry.cardNumber}-front-300dpi.png`, data: entry.frontPngBytes },
      ]);
      if (txResult.issuedEntries.length > 1) {
        const sheet = await generateStudentIdCardPrintSheetPdf(items, txResult.resolvedDesign, input.printSheet);
        zipEntries.push({ name: "print-sheet-a4.pdf", data: sheet });
      }
      exportArtifact = {
        buffer: buildStudentDocumentsZip(zipEntries),
        mimeType: "application/zip",
        fileName: `student-id-cards-bundle-${txResult.issuedEntries.length}.zip`,
      };
    }
  }

  return {
    issued: txResult.issuedEntries.map((e) => ({
      cardId: e.cardId,
      studentId: e.studentId,
      studentName: e.studentName,
      admissionNumber: e.admissionNumber,
      cardNumber: e.cardNumber,
      qrReferenceCode: e.qrReferenceCode,
      qrVerifyUrl: e.renderData.qrVerifyUrl,
      pdfAssetId: e.pdfAssetId,
      pngAssetId: e.pngAssetId,
    })),
    failed: txResult.failed,
    exportArtifact,
  };
}

export async function exportExistingIdCardsBundle(rawInput: unknown) {
  const parsed = studioIdCardExportExistingSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Invalid ID card export request.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  const prep = await runStudentTransaction("students.generate_id_card", async (tx, scope) => {
    const branding = await loadSchoolBrandingBundleInTx(tx, scope.schoolId, true);
    const cards = await tx.$queryRaw<
      Array<{
        id: string;
        student_id: string;
        branch_id: string | null;
        current_branch_id: string;
        card_number: string;
        qr_reference_code: string;
        issued_at: Date;
        expires_at: Date | null;
        pdf_file_asset_id: string | null;
        png_file_asset_id: string | null;
        card_snapshot: Record<string, unknown> | null;
      }>
    >`
      SELECT
        ic."id"::text,
        ic."student_id"::text,
        ic."branch_id"::text,
        s."current_branch_id"::text,
        ic."card_number",
        ic."qr_reference_code",
        ic."issued_at",
        ic."expires_at",
        ic."pdf_file_asset_id"::text,
        ic."png_file_asset_id"::text,
        ic."card_snapshot"
      FROM "student_identity_cards" ic
      INNER JOIN "students" s ON s."id" = ic."student_id" AND s."school_id" = ic."school_id"
      WHERE ic."school_id" = ${scope.schoolId}::uuid
    `;

    const cardMap = new Map(cards.map((c) => [c.id, c]));
    const selected = input.cardIds.map((id) => {
      const row = cardMap.get(id);
      if (!row) {
        throw new StudentServiceError("Requested ID card does not exist in this school.", 404, "CARD_NOT_FOUND");
      }
      assertBranchAuthorized(scope, row.branch_id ?? row.current_branch_id);
      return row;
    });

    const students = await loadAuthorizedStudentsInTx(tx, scope, {
      studentIds: selected.map((c) => c.student_id),
    });
    const studentMap = new Map(students.map((s) => [s.id, s]));

    const items: Array<{ cardNumber: string; data: IdCardRenderData; design: StudentIdCardDesignConfig }> = [];
    for (const card of selected) {
      const snap = card.card_snapshot ?? {};
      const snapData = (snap.renderData && typeof snap.renderData === "object"
        ? snap.renderData
        : {}) as Partial<IdCardRenderData>;
      const snapDesign = (snap.design && typeof snap.design === "object"
        ? snap.design
        : {}) as Partial<StudentIdCardDesignConfig>;
      const stu = studentMap.get(card.student_id);
      const design = resolveIdCardDesign(
        { ...snapDesign, ...(input.overrideDesign ?? {}), showDraftWatermark: false },
        { schoolName: branding.schoolName, primaryColorHex: branding.primaryColorHex, secondaryColorHex: branding.secondaryColorHex, accentColorHex: branding.accentColorHex },
      );

      const photoUri =
        stu?.photoStorageKey && stu.photoMimeType
          ? await readStorageKeyAsDataUri(stu.photoStorageKey, stu.photoMimeType)
          : null;

      const data: IdCardRenderData = {
        cardNumber: card.card_number,
        studentName: snapData.studentName ?? stu?.fullName ?? "Student",
        admissionNumber: snapData.admissionNumber ?? stu?.admissionNumber ?? "",
        rollNumber: snapData.rollNumber ?? stu?.rollNumber ?? null,
        className: snapData.className ?? stu?.className ?? null,
        sectionName: snapData.sectionName ?? stu?.sectionName ?? null,
        classSection: snapData.classSection ?? (stu?.className ? `${stu.className}${stu.sectionName ? ` - ${stu.sectionName}` : ""}` : null),
        academicSessionName: snapData.academicSessionName ?? stu?.academicSessionName ?? null,
        branchName: snapData.branchName ?? stu?.branchName ?? null,
        schoolName: snapData.schoolName ?? branding.schoolName,
        schoolCode: snapData.schoolCode ?? branding.schoolCode,
        schoolAddress: snapData.schoolAddress ?? branding.address,
        schoolPhone: snapData.schoolPhone ?? branding.phone,
        schoolEmail: snapData.schoolEmail ?? branding.email,
        schoolLogoSrc: branding.logoDataUri,
        studentPhotoSrc: photoUri,
        signatureImageSrc: branding.signatureDataUri,
        signatoryName: snapData.signatoryName ?? branding.signatoryName,
        signatoryTitle: snapData.signatoryTitle ?? branding.signatoryTitle,
        qrVerifyUrl: snapData.qrVerifyUrl ?? `${getBaseVerifyOrigin()}/verify/id-card?ref=${encodeURIComponent(card.qr_reference_code)}`,
        qrShortCode: card.qr_reference_code,
        issuedAt: card.issued_at.toISOString().slice(0, 10),
        expiresAt: card.expires_at ? card.expires_at.toISOString().slice(0, 10) : null,
        isDraftSample: false,
      };
      items.push({ cardNumber: card.card_number, data, design });
    }
    return items;
  });

  if (input.format === "PNG_FRONT") {
    const first = prep[0]!;
    const buf = await renderDocumentSceneToPng(buildIdCardFrontScene(first.data, first.design), 300);
    return { buffer: buf, mimeType: "image/png", fileName: `${first.cardNumber}-front-300dpi.png` };
  }
  if (input.format === "PNG_BACK") {
    const first = prep[0]!;
    const buf = await renderDocumentSceneToPng(buildIdCardBackScene(first.data, first.design), 300);
    return { buffer: buf, mimeType: "image/png", fileName: `${first.cardNumber}-back-300dpi.png` };
  }
  if (input.format === "PDF_A4_SHEET") {
    const buf = await generateStudentIdCardPrintSheetPdf(
      prep.map((p) => ({ ...p.data, design: p.design })),
      prep[0]!.design,
      input.printSheet,
    );
    return { buffer: buf, mimeType: "application/pdf", fileName: `reprint-id-cards-sheet-${prep.length}.pdf` };
  }
  if (input.format === "ZIP_BUNDLE") {
    const entries: Array<{ name: string; data: Buffer }> = [];
    for (const p of prep) {
      const [pdfBuf, pngBuf] = await Promise.all([
        generateStudentIdCardPairPdf([{ ...p.data, design: p.design }], p.design),
        renderDocumentSceneToPng(buildIdCardFrontScene(p.data, p.design), 300),
      ]);
      entries.push({ name: `${p.cardNumber}.pdf`, data: pdfBuf });
      entries.push({ name: `png/${p.cardNumber}-front-300dpi.png`, data: pngBuf });
    }
    return {
      buffer: buildStudentDocumentsZip(entries),
      mimeType: "application/zip",
      fileName: `reprint-id-cards-${prep.length}.zip`,
    };
  }
  const pdfBuf = await generateStudentIdCardPairPdf(
    prep.map((p) => ({ ...p.data, design: p.design })),
    prep[0]!.design,
  );
  return { buffer: pdfBuf, mimeType: "application/pdf", fileName: `reprint-id-cards-${prep.length}.pdf` };
}

function buildCertificateVariableContext(
  student: InternalAuthorizedStudentRecord,
  branding: StudioSchoolBrandingDTO,
  cert: {
    certificateNumber: string;
    issueDate: string;
    purpose?: string | null;
    achievement?: string | null;
    eventName?: string | null;
    eventDate?: string | null;
    remarks?: string | null;
    signatoryName?: string | null;
    signatoryTitle: string;
    sessionNameOverride?: string | null;
  },
): CertificateVariableContext {
  const clsSec = student.className
    ? `${student.className}${student.sectionName ? ` (${student.sectionName})` : ""}`
    : null;
  return {
    "student.fullName": student.fullName,
    "student.admissionNumber": student.admissionNumber,
    "student.rollNumber": student.rollNumber,
    "student.className": student.className,
    "student.sectionName": student.sectionName,
    "student.classSection": clsSec,
    "student.branchName": student.branchName,
    "student.admissionDate": student.admissionDate,
    "school.name": branding.schoolName,
    "school.legalName": branding.legalName,
    "school.code": branding.schoolCode,
    "school.address": branding.address,
    "school.phone": branding.phone,
    "school.email": branding.email,
    "school.educationBoard": branding.educationBoard,
    "school.affiliationNumber": branding.affiliationNumber,
    "academicSession.name": cert.sessionNameOverride ?? student.academicSessionName,
    "certificate.number": cert.certificateNumber,
    "certificate.issueDate": cert.issueDate,
    "certificate.purpose": cert.purpose ?? null,
    "certificate.achievement": cert.achievement ?? null,
    "certificate.eventName": cert.eventName ?? null,
    "certificate.eventDate": cert.eventDate ?? null,
    "certificate.remarks": cert.remarks ?? null,
    "signatory.name": cert.signatoryName ?? branding.signatoryName,
    "signatory.designation": cert.signatoryTitle || branding.signatoryTitle,
  };
}

export async function exportSampleCertificateArtifact(rawInput: unknown) {
  const parsed = sampleExportCertificateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Invalid sample certificate payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  const prep = await runStudentTransaction("students.view", async (tx, scope) => {
    const canSign =
      scope.permissions.has("students.issue_certificate") ||
      scope.permissions.has("students.approve_certificate") ||
      scope.permissions.has("settings.update");

    const [branding, students] = await Promise.all([
      loadSchoolBrandingBundleInTx(tx, scope.schoolId, canSign),
      loadAuthorizedStudentsInTx(tx, scope, {
        studentIds: input.studentId ? [input.studentId] : undefined,
        academicSessionId: input.academicSessionId ?? null,
      }),
    ]);

    const student = students[0];
    if (!student) {
      throw new StudentServiceError("Select an authorized student to export a sample certificate.", 404, "STUDENT_NOT_FOUND");
    }

    const catalogEntry = getCertificateCatalogEntry(input.certificateType as CertificateType);
    const today = new Date().toISOString().slice(0, 10);
    const varCtx = buildCertificateVariableContext(student, branding, {
      certificateNumber: "SAMPLE-PREVIEW",
      issueDate: today,
      purpose: input.purpose,
      achievement: input.achievement,
      eventName: input.eventName,
      eventDate: input.eventDate,
      remarks: input.remarks,
      signatoryName: input.signatoryName ?? branding.signatoryName,
      signatoryTitle: input.signatoryTitle || branding.signatoryTitle,
    });

    const interpolatedBody = interpolateCertificateText(input.bodyText, varCtx);
    const interpolatedIntro = input.introText ? interpolateCertificateText(input.introText, varCtx).renderedText : null;
    const interpolatedClosing = input.closingText ? interpolateCertificateText(input.closingText, varCtx).renderedText : null;

    const resolvedDesign = resolveCertificateDesign(
      { templateKey: catalogEntry.recommendedTemplateKey, ...input.design },
      {
        primaryColorHex: branding.primaryColorHex,
        secondaryColorHex: branding.secondaryColorHex,
        accentColorHex: branding.accentColorHex,
      },
    );

    const snapshot: StudentCertificateSnapshot = {
      certificateNumber: "SAMPLE-PREVIEW",
      certificateType: catalogEntry.type,
      schoolName: branding.schoolName,
      schoolLegalName: branding.legalName,
      schoolCode: branding.schoolCode,
      schoolAddress: branding.address,
      schoolPhone: branding.phone,
      schoolEmail: branding.email,
      educationBoard: branding.educationBoard,
      affiliationNumber: branding.affiliationNumber,
      branchName: student.branchName,
      studentName: student.fullName,
      admissionNumber: student.admissionNumber,
      rollNumber: student.rollNumber,
      dateOfBirth: student.dateOfBirth,
      academicSessionName: student.academicSessionName,
      className: student.className,
      sectionName: student.sectionName,
      guardianPrimaryName: student.guardianPrimaryName,
      admissionDate: student.admissionDate ?? today,
      issuedAt: today,
      signatoryTitle: input.signatoryTitle || branding.signatoryTitle,
      signatoryName: input.signatoryName ?? branding.signatoryName,
      remarks: input.remarks ?? null,
      title: sanitizeCertificatePlainText(input.title || catalogEntry.defaultTitle),
      introText: interpolatedIntro,
      bodyText: interpolatedBody.renderedText,
      closingText: interpolatedClosing,
      achievement: input.achievement ?? null,
      eventName: input.eventName ?? null,
      eventDate: input.eventDate ?? null,
      purpose: input.purpose ?? null,
      qrVerifyUrl: `${getBaseVerifyOrigin()}/verify/certificate?sample=1`,
      qrShortCode: "SAMPLE-PREVIEW",
      templateKey: resolvedDesign.templateKey,
      design: resolvedDesign,
      isDraftWatermark: true,
    };

    return {
      snapshot,
      assets: {
        schoolLogoSrc: branding.logoDataUri,
        signatureImageSrc: canSign ? branding.signatureDataUri : null,
        sealImageSrc: canSign ? branding.sealDataUri : null,
      },
    };
  });

  if (input.format === "PNG") {
    const scene = buildCertificateScene(prep.snapshot, prep.assets);
    const pngBuf = await renderDocumentSceneToPng(scene, 200);
    return {
      buffer: pngBuf,
      mimeType: "image/png",
      fileName: `sample-certificate-${prep.snapshot.certificateType.toLowerCase()}.png`,
    };
  }

  const pdfBuf = await generateStudentCertificatePdf(prep.snapshot, prep.assets);
  return {
    buffer: pdfBuf,
    mimeType: "application/pdf",
    fileName: `sample-certificate-${prep.snapshot.certificateType.toLowerCase()}.pdf`,
  };
}

export async function bulkGenerateStudioCertificates(rawInput: unknown) {
  const parsed = bulkCertificateGenerateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Bulk certificate payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const requiredPerm =
    input.actionMode === "ISSUE_IMMEDIATELY" ? "students.approve_certificate" : "students.issue_certificate";

  const result = await runStudentTransaction(requiredPerm, async (tx, scope) => {
    if (input.actionMode === "ISSUE_IMMEDIATELY" && !scope.permissions.has("students.issue_certificate")) {
      throw new StudentServiceError(
        "Certificate issuance requires both approval and issuance permissions.",
        403,
        "FORBIDDEN",
      );
    }

    const catalogEntry = getCertificateCatalogEntry(input.certificateType as CertificateType);
    const [branding, students] = await Promise.all([
      loadSchoolBrandingBundleInTx(tx, scope.schoolId, true),
      loadAuthorizedStudentsInTx(tx, scope, {
        studentIds: input.studentIds,
        academicSessionId: input.academicSessionId ?? null,
      }),
    ]);

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const resolvedDesign = resolveCertificateDesign(
      { templateKey: catalogEntry.recommendedTemplateKey, ...input.design },
      {
        primaryColorHex: branding.primaryColorHex,
        secondaryColorHex: branding.secondaryColorHex,
        accentColorHex: branding.accentColorHex,
      },
    );

    const today = new Date().toISOString().slice(0, 10);
    const year = new Date().getUTCFullYear();
    const root = getStorageRoot();
    const origin = getBaseVerifyOrigin();

    const succeeded: Array<{
      certificateId: string;
      studentId: string;
      studentName: string;
      admissionNumber: string;
      certificateNumber: string;
      status: string;
      pdfAssetId: string | null;
      snapshot: StudentCertificateSnapshot;
      pdfBytes?: Buffer;
    }> = [];
    const failed: Array<{ studentId: string; studentName?: string; reason: string }> = [];

    for (let i = 0; i < input.studentIds.length; i += BULK_CHUNK_SIZE) {
      const chunk = input.studentIds.slice(i, i + BULK_CHUNK_SIZE);
      for (const stuId of chunk) {
        const stu = studentMap.get(stuId);
        if (!stu) {
          failed.push({ studentId: stuId, reason: "Student not found or unauthorized for branch." });
          continue;
        }
        const rollbackFiles = fileCheckpoint(tx);
        await tx.$executeRawUnsafe("SAVEPOINT sp_stu_certificate");
        try {
          if (catalogEntry.requiresActiveEnrollment && !stu.hasActiveEnrollment && input.actionMode === "ISSUE_IMMEDIATELY") {
            failed.push({
              studentId: stu.id,
              studentName: stu.fullName,
              reason: `${catalogEntry.label} requires an active enrollment record in this session.`,
            });
            continue;
          }

          const certId = randomUUID();
          const draftRef = `CERT-DRAFT-${certId.slice(0, 8).toUpperCase()}`;
          const finalNumber =
            input.actionMode === "ISSUE_IMMEDIATELY"
              ? await allocateUniqueDocumentNumber(
                  tx,
                  { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
                  "CERTIFICATE",
                  year,
                )
              : draftRef;

          const varCtx = buildCertificateVariableContext(stu, branding, {
            certificateNumber: finalNumber,
            issueDate: today,
            purpose: input.purpose,
            achievement: input.achievement,
            eventName: input.eventName,
            eventDate: input.eventDate,
            remarks: input.remarks,
            signatoryName: input.signatoryName ?? branding.signatoryName,
            signatoryTitle: input.signatoryTitle || branding.signatoryTitle,
          });

          const bodyInterp = interpolateCertificateText(input.bodyTemplate, varCtx);
          if (bodyInterp.unknownKeys.length > 0) {
            failed.push({
              studentId: stu.id,
              studentName: stu.fullName,
              reason: `Unknown template variable(s): ${bodyInterp.unknownKeys.join(", ")}`,
            });
            continue;
          }
          if (input.actionMode === "ISSUE_IMMEDIATELY" && bodyInterp.missingKeys.length > 0) {
            failed.push({
              studentId: stu.id,
              studentName: stu.fullName,
              reason: `Missing required field(s): ${bodyInterp.missingKeys.join(", ")}`,
            });
            continue;
          }

          const introText = input.introText ? interpolateCertificateText(input.introText, varCtx).renderedText : null;
          const closingText = input.closingText ? interpolateCertificateText(input.closingText, varCtx).renderedText : null;

          const qrReferenceCode =
            input.actionMode === "ISSUE_IMMEDIATELY"
              ? `CRT_${randomBytes(6).toString("hex").toUpperCase()}`
              : null;
          const secretToken = qrReferenceCode ? randomBytes(24).toString("hex") : null;
          const qrTokenHash = secretToken ? createHash("sha256").update(secretToken).digest("hex") : null;
          const qrVerifyUrl =
            qrReferenceCode && secretToken
              ? `${origin}/verify/certificate?ref=${encodeURIComponent(qrReferenceCode)}&t=${encodeURIComponent(secretToken)}`
              : null;

          const snapshot: StudentCertificateSnapshot = {
            certificateNumber: finalNumber,
            certificateType: catalogEntry.type,
            schoolName: branding.schoolName,
            schoolLegalName: branding.legalName,
            schoolCode: branding.schoolCode,
            schoolAddress: branding.address,
            schoolPhone: branding.phone,
            schoolEmail: branding.email,
            educationBoard: branding.educationBoard,
            affiliationNumber: branding.affiliationNumber,
            branchName: stu.branchName,
            studentName: stu.fullName,
            admissionNumber: stu.admissionNumber,
            rollNumber: stu.rollNumber,
            dateOfBirth: stu.dateOfBirth,
            academicSessionName: stu.academicSessionName,
            className: stu.className,
            sectionName: stu.sectionName,
            guardianPrimaryName: stu.guardianPrimaryName,
            admissionDate: stu.admissionDate ?? today,
            issuedAt: today,
            signatoryTitle: input.signatoryTitle || branding.signatoryTitle,
            signatoryName: input.signatoryName ?? branding.signatoryName,
            remarks: input.remarks ? sanitizeCertificatePlainText(input.remarks) : null,
            title: sanitizeCertificatePlainText(input.title || catalogEntry.defaultTitle),
            introText,
            bodyText: bodyInterp.renderedText,
            closingText,
            achievement: input.achievement ? sanitizeCertificatePlainText(input.achievement) : null,
            eventName: input.eventName ? sanitizeCertificatePlainText(input.eventName) : null,
            eventDate: input.eventDate ? sanitizeCertificatePlainText(input.eventDate) : null,
            purpose: input.purpose ? sanitizeCertificatePlainText(input.purpose) : null,
            qrVerifyUrl,
            qrShortCode: qrReferenceCode,
            templateKey: resolvedDesign.templateKey,
            templateVersion: input.templateVersion,
            design: resolvedDesign,
            isDraftWatermark: input.actionMode !== "ISSUE_IMMEDIATELY",
          };

          let pdfAssetId: string | null = null;
          let pngAssetId: string | null = null;
          let pdfBytes: Buffer | undefined;

          if (input.actionMode === "ISSUE_IMMEDIATELY") {
            const assets = {
              schoolLogoSrc: branding.logoDataUri,
              signatureImageSrc: branding.signatureDataUri,
              sealImageSrc: branding.sealDataUri,
            };
            const certScene = buildCertificateScene(snapshot, assets);
            const [renderedPdf, renderedPng] = await Promise.all([
              generateStudentCertificatePdf(snapshot, assets),
              renderDocumentSceneToPng(certScene, 200),
            ]);
            pdfBytes = renderedPdf;

            const pdfSlot = createStudentPrivateStorageKey(scope.schoolId, stu.id, "certificates");
            const pngSlot = createStudentPrivateStorageKey(scope.schoolId, stu.id, "certificates");
            const pdfPath = resolveStudentPrivateStoragePath(root, scope.schoolId, stu.id, "certificates", pdfSlot.fileId);
            const pngPath = resolveStudentPrivateStoragePath(root, scope.schoolId, stu.id, "certificates", pngSlot.fileId);
            await ensureStorageDirectory(path.dirname(pdfPath), root);
            await writeSchoolFiles(tx, scope.schoolId, [
              { path: pdfPath, bytes: renderedPdf },
              { path: pngPath, bytes: renderedPng },
            ], StudentServiceError);

            const pdfSha = createHash("sha256").update(renderedPdf).digest("hex");
            const pngSha = createHash("sha256").update(renderedPng).digest("hex");

            await tx.$executeRaw`
              INSERT INTO "file_assets" (
                "id", "school_id", "branch_id", "original_filename", "storage_key",
                "mime_type", "size_bytes", "checksum_sha256", "visibility", "category", "lifecycle_status", "updated_at"
              ) VALUES (
                ${pdfSlot.fileId}::uuid, ${scope.schoolId}::uuid, ${stu.branchId}::uuid,
                ${sanitizeFilename(`${finalNumber}.pdf`)}, ${pdfSlot.storageKey},
                'application/pdf', ${renderedPdf.byteLength}, ${pdfSha},
                'PRIVATE'::"FileVisibility", 'CERTIFICATES'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
              ), (
                ${pngSlot.fileId}::uuid, ${scope.schoolId}::uuid, ${stu.branchId}::uuid,
                ${sanitizeFilename(`${finalNumber}-200dpi.png`)}, ${pngSlot.storageKey},
                'image/png', ${renderedPng.byteLength}, ${pngSha},
                'PRIVATE'::"FileVisibility", 'CERTIFICATES'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
              )
            `;
            pdfAssetId = pdfSlot.fileId;
            pngAssetId = pngSlot.fileId;
          }

          await tx.$executeRaw`
            INSERT INTO "student_certificates" (
              "id", "school_id", "student_id", "template_id", "template_version",
              "certificate_type", "certificate_number", "qr_reference_code", "qr_token_hash",
              "status", "issued_date", "issued_snapshot", "signatory_name", "signatory_title",
              "pdf_file_asset_id", "png_file_asset_id",
              "approved_by_user_id", "issued_by_user_id", "updated_at"
            ) VALUES (
              ${certId}::uuid, ${scope.schoolId}::uuid, ${stu.id}::uuid,
              ${input.templateId ?? null}::uuid, ${input.templateVersion},
              ${catalogEntry.type}::"StudentCertificateType", ${finalNumber},
              ${qrReferenceCode}, ${qrTokenHash},
              ${input.actionMode === "ISSUE_IMMEDIATELY" ? "ISSUED" : "DRAFT"}::"StudentCertificateStatus",
              ${input.actionMode === "ISSUE_IMMEDIATELY" ? today : null}::date,
              ${JSON.stringify(snapshot)}::jsonb,
              ${snapshot.signatoryName ?? ""}, ${snapshot.signatoryTitle},
              ${pdfAssetId}::uuid, ${pngAssetId}::uuid,
              ${input.actionMode === "ISSUE_IMMEDIATELY" ? scope.actorId : null}::uuid,
              ${input.actionMode === "ISSUE_IMMEDIATELY" ? scope.actorId : null}::uuid,
              CURRENT_TIMESTAMP
            )
          `;

          await writeAuditEvent(
            tx,
            {
              schoolId: scope.schoolId,
              branchId: stu.branchId,
              actorId: scope.actorId,
              actorMembershipId: scope.actorMembershipId,
            },
            {
              action:
                input.actionMode === "ISSUE_IMMEDIATELY"
                  ? "students.certificate.issued"
                  : "students.certificate.drafted",
              entityType: "StudentCertificate",
              entityId: certId,
              metadata: { certificateType: catalogEntry.type, certificateNumber: finalNumber, targetRecordId: stu.id },
            },
          );

          succeeded.push({
            certificateId: certId,
            studentId: stu.id,
            studentName: stu.fullName,
            admissionNumber: stu.admissionNumber,
            certificateNumber: finalNumber,
            status: input.actionMode === "ISSUE_IMMEDIATELY" ? "ISSUED" : "DRAFT",
            pdfAssetId,
            snapshot,
            pdfBytes,
          });
        } catch (err) {
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT sp_stu_certificate");
          await rollbackFiles();
          failed.push({
            studentId: stu.id,
            studentName: stu.fullName,
            reason: err instanceof Error ? err.message : "Failed to process certificate",
          });
        } finally {
          await tx.$executeRawUnsafe("RELEASE SAVEPOINT sp_stu_certificate");
        }
      }
    }

    return { succeeded, failed, branding };
  });

  let exportArtifact: { buffer: Buffer; mimeType: string; fileName: string } | null = null;
  if (result.succeeded.length > 0 && input.exportFormat !== "NONE") {
    const assets = {
      schoolLogoSrc: result.branding.logoDataUri,
      signatureImageSrc: result.branding.signatureDataUri,
      sealImageSrc: result.branding.sealDataUri,
    };
    if (input.exportFormat === "PDF_COMBINED") {
      exportArtifact = {
        buffer: await generateBulkCertificatesPdf(
          result.succeeded.map((s) => ({ snapshot: s.snapshot, assets })),
        ),
        mimeType: "application/pdf",
        fileName: `certificates-bulk-${result.succeeded.length}.pdf`,
      };
    } else if (input.exportFormat === "ZIP_INDIVIDUAL") {
      const zipEntries = await Promise.all(
        result.succeeded.map(async (s) => ({
          name: `${s.certificateNumber}-${sanitizeFilename(s.admissionNumber)}.pdf`,
          data: s.pdfBytes ?? (await generateStudentCertificatePdf(s.snapshot, assets)),
        })),
      );
      exportArtifact = {
        buffer: buildStudentDocumentsZip(zipEntries),
        mimeType: "application/zip",
        fileName: `certificates-bundle-${result.succeeded.length}.zip`,
      };
    }
  }

  return {
    succeeded: result.succeeded.map((s) => ({
      certificateId: s.certificateId,
      studentId: s.studentId,
      studentName: s.studentName,
      admissionNumber: s.admissionNumber,
      certificateNumber: s.certificateNumber,
      status: s.status,
      pdfAssetId: s.pdfAssetId,
    })),
    failed: result.failed,
    exportArtifact,
  };
}

export async function exportIssuedCertificateArtifact(
  certificateId: string,
  format: "pdf" | "png",
) {
  const prep = await runStudentTransaction("students.view", async (tx, scope) => {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        student_id: string;
        current_branch_id: string;
        certificate_number: string;
        status: string;
        issued_snapshot: Record<string, unknown>;
        pdf_file_asset_id: string | null;
        png_file_asset_id: string | null;
      }>
    >`
      SELECT
        sc."id"::text,
        sc."student_id"::text,
        s."current_branch_id"::text,
        sc."certificate_number",
        sc."status"::text,
        sc."issued_snapshot",
        sc."pdf_file_asset_id"::text,
        sc."png_file_asset_id"::text
      FROM "student_certificates" sc
      INNER JOIN "students" s ON s."id" = sc."student_id" AND s."school_id" = sc."school_id"
      WHERE sc."id" = ${certificateId}::uuid AND sc."school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) {
      throw new StudentServiceError("Certificate record not found.", 404, "CERTIFICATE_NOT_FOUND");
    }
    assertBranchAuthorized(scope, row.current_branch_id);

    const branding = await loadSchoolBrandingBundleInTx(tx, scope.schoolId, row.status === "ISSUED");

    const targetAssetId = format === "png" ? row.png_file_asset_id : row.pdf_file_asset_id;
    if (targetAssetId && row.status === "ISSUED") {
      const assets = await tx.$queryRaw<Array<{ storage_key: string; mime_type: string; original_filename: string }>>`
        SELECT "storage_key", "mime_type", "original_filename"
        FROM "file_assets"
        WHERE "id" = ${targetAssetId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "lifecycle_status" = 'ACTIVE'
        LIMIT 1
      `;
      if (assets[0]) {
        const storedBytes = await readStorageKeyAsBuffer(assets[0].storage_key);
        if (storedBytes) {
          return {
            direct: {
              buffer: storedBytes,
              mimeType: assets[0].mime_type,
              fileName: assets[0].original_filename,
            },
          };
        }
      }
    }

    const snap = row.issued_snapshot as unknown as StudentCertificateSnapshot;
    const enrichedSnapshot: StudentCertificateSnapshot = {
      ...snap,
      certificateNumber: row.certificate_number,
      isDraftWatermark: row.status !== "ISSUED",
    };

    return {
      direct: null,
      snapshot: enrichedSnapshot,
      assets: {
        schoolLogoSrc: branding.logoDataUri,
        signatureImageSrc: row.status === "ISSUED" ? branding.signatureDataUri : null,
        sealImageSrc: row.status === "ISSUED" ? branding.sealDataUri : null,
      },
    };
  });

  if (prep.direct) return prep.direct;
  if (!prep.snapshot) {
    throw new StudentServiceError("Unable to render certificate.", 500, "RENDER_FAILED");
  }
  if (format === "png") {
    const buf = await renderDocumentSceneToPng(buildCertificateScene(prep.snapshot, prep.assets), 200);
    return {
      buffer: buf,
      mimeType: "image/png",
      fileName: `${prep.snapshot.certificateNumber}.png`,
    };
  }
  const buf = await generateStudentCertificatePdf(prep.snapshot, prep.assets);
  return {
    buffer: buf,
    mimeType: "application/pdf",
    fileName: `${prep.snapshot.certificateNumber}.pdf`,
  };
}

export async function exportBulkCertificatesBundle(
  certificateIds: string[],
  format: "PDF_COMBINED" | "ZIP_INDIVIDUAL",
) {
  const prep = await runStudentTransaction("students.issue_certificate", async (tx, scope) => {
    const branding = await loadSchoolBrandingBundleInTx(tx, scope.schoolId, true);
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        current_branch_id: string;
        certificate_number: string;
        status: string;
        issued_snapshot: Record<string, unknown>;
      }>
    >`
      SELECT sc."id"::text, s."current_branch_id"::text, sc."certificate_number", sc."status"::text, sc."issued_snapshot"
      FROM "student_certificates" sc
      INNER JOIN "students" s ON s."id" = sc."student_id" AND s."school_id" = sc."school_id"
      WHERE sc."school_id" = ${scope.schoolId}::uuid
    `;
    const map = new Map(rows.map((r) => [r.id, r]));
    const selected = certificateIds.slice(0, 100).map((id) => {
      const r = map.get(id);
      if (!r) throw new StudentServiceError("Certificate record not found.", 404, "CERTIFICATE_NOT_FOUND");
      assertBranchAuthorized(scope, r.current_branch_id);
      return r;
    });
    return { selected, branding };
  });

  const assets = {
    schoolLogoSrc: prep.branding.logoDataUri,
    signatureImageSrc: prep.branding.signatureDataUri,
    sealImageSrc: prep.branding.sealDataUri,
  };
  const entries = prep.selected.map((row) => ({
    number: row.certificate_number,
    snapshot: {
      ...(row.issued_snapshot as unknown as StudentCertificateSnapshot),
      certificateNumber: row.certificate_number,
      isDraftWatermark: row.status !== "ISSUED",
    },
  }));

  if (format === "ZIP_INDIVIDUAL") {
    const files = await Promise.all(
      entries.map(async (e) => ({
        name: `${sanitizeFilename(e.number)}.pdf`,
        data: await generateStudentCertificatePdf(e.snapshot, assets),
      })),
    );
    return {
      buffer: buildStudentDocumentsZip(files),
      mimeType: "application/zip",
      fileName: `certificates-bundle-${entries.length}.zip`,
    };
  }
  const combined = await generateBulkCertificatesPdf(entries.map((e) => ({ snapshot: e.snapshot, assets })));
  return {
    buffer: combined,
    mimeType: "application/pdf",
    fileName: `certificates-combined-${entries.length}.pdf`,
  };
}

export async function transitionStudioCertificateWorkflow(
  certificateId: string,
  rawInput: unknown,
) {
  const parsed = z
    .object({
      action: z.enum(["APPROVE", "ISSUE", "CANCEL", "REISSUE"]),
      reason: z.string().trim().max(500).optional(),
    })
    .strict()
    .safeParse(rawInput);

  if (!parsed.success) {
    throw new StudentServiceError("Invalid certificate workflow action.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  if ((input.action === "CANCEL" || input.action === "REISSUE") && (!input.reason || input.reason.trim().length < 5)) {
    throw new StudentServiceError(
      "A correction or cancellation reason (minimum 5 characters) is required.",
      400,
      "REASON_REQUIRED",
    );
  }

  const requiredPerm =
    input.action === "APPROVE" || input.action === "CANCEL"
      ? "students.approve_certificate"
      : "students.issue_certificate";

  return runStudentTransaction(requiredPerm, async (tx, scope) => {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        student_id: string;
        current_branch_id: string;
        template_id: string | null;
        template_version: number;
        certificate_type: string;
        certificate_number: string;
        status: string;
        issued_snapshot: Record<string, unknown>;
        signatory_name: string | null;
        signatory_title: string;
        remarks: string | null;
      }>
    >`
      SELECT
        sc."id"::text, sc."student_id"::text, s."current_branch_id"::text,
        sc."template_id"::text, sc."template_version",
        sc."certificate_type"::text, sc."certificate_number", sc."status"::text,
        sc."issued_snapshot", sc."signatory_name", sc."signatory_title",
        (sc."issued_snapshot"->>'remarks')::text AS "remarks"
      FROM "student_certificates" sc
      INNER JOIN "students" s ON s."id" = sc."student_id" AND s."school_id" = sc."school_id"
      WHERE sc."id" = ${certificateId}::uuid AND sc."school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const cert = rows[0];
    if (!cert) {
      throw new StudentServiceError("Certificate not found.", 404, "CERTIFICATE_NOT_FOUND");
    }
    assertBranchAuthorized(scope, cert.current_branch_id);

    const catalogEntry = getCertificateCatalogEntry(cert.certificate_type as CertificateType);
    if (catalogEntry.requiresActiveEnrollment && (input.action === "APPROVE" || input.action === "ISSUE")) {
      const enrRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "student_enrollments"
        WHERE "student_id" = ${cert.student_id}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "status"::text = 'ACTIVE'
        LIMIT 1
      `;
      if (enrRows.length === 0) {
        throw new StudentServiceError(
          `${catalogEntry.label} cannot be approved or issued because the student does not have an active enrollment.`,
          409,
          "ENROLLMENT_REQUIRED",
        );
      }
    }

    if (input.action === "APPROVE") {
      if (cert.status !== "DRAFT") {
        throw new StudentServiceError("Only DRAFT certificates can be approved.", 409, "INVALID_TRANSITION");
      }
      await tx.$executeRaw`
        UPDATE "student_certificates"
        SET "status" = 'APPROVED'::"StudentCertificateStatus",
            "approved_by_user_id" = ${scope.actorId}::uuid,
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          branchId: cert.current_branch_id,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        {
          action: "students.certificate.approved",
          entityType: "StudentCertificate",
          entityId: certificateId,
          metadata: { certificateType: cert.certificate_type },
        },
      );
      return { certificateId, status: "APPROVED" };
    }

    if (input.action === "CANCEL") {
      if (cert.status === "CANCELLED" || cert.status === "SUPERSEDED") {
        throw new StudentServiceError("Certificate is already closed.", 409, "INVALID_TRANSITION");
      }
      await tx.$executeRaw`
        UPDATE "student_certificates"
        SET "status" = 'CANCELLED'::"StudentCertificateStatus",
            "cancellation_reason" = ${input.reason ?? ""},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          branchId: cert.current_branch_id,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        {
          action: "students.certificate.cancelled",
          entityType: "StudentCertificate",
          entityId: certificateId,
          metadata: { reason: input.reason ?? "" },
        },
      );
      return { certificateId, status: "CANCELLED" };
    }

    if (input.action === "REISSUE") {
      if (cert.status !== "ISSUED" && cert.status !== "CANCELLED") {
        throw new StudentServiceError("Only ISSUED or CANCELLED certificates can be reissued.", 409, "INVALID_TRANSITION");
      }
      await tx.$executeRaw`
        UPDATE "student_certificates"
        SET "status" = 'SUPERSEDED'::"StudentCertificateStatus",
            "cancellation_reason" = ${input.reason ?? "Superseded for correction"},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      const replacementId = randomUUID();
      const draftNum = `CERT-DRAFT-${replacementId.slice(0, 8).toUpperCase()}`;
      const prevSnap = cert.issued_snapshot as Record<string, unknown>;
      const nextSnap = {
        ...prevSnap,
        certificateNumber: draftNum,
        isDraftWatermark: true,
      };
      await tx.$executeRaw`
        INSERT INTO "student_certificates" (
          "id", "school_id", "student_id", "template_id", "template_version",
          "certificate_type", "certificate_number", "status", "issued_snapshot",
          "signatory_name", "signatory_title", "reissued_from_id",
          "approved_by_user_id", "updated_at"
        ) VALUES (
          ${replacementId}::uuid, ${scope.schoolId}::uuid, ${cert.student_id}::uuid,
          ${cert.template_id}::uuid, ${cert.template_version},
          ${cert.certificate_type}::"StudentCertificateType", ${draftNum},
          'APPROVED'::"StudentCertificateStatus", ${JSON.stringify(nextSnap)}::jsonb,
          ${cert.signatory_name}, ${cert.signatory_title},
          ${certificateId}::uuid, ${scope.actorId}::uuid, CURRENT_TIMESTAMP
        )
      `;
      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          branchId: cert.current_branch_id,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        {
          action: "students.certificate.reissued",
          entityType: "StudentCertificate",
          entityId: replacementId,
          metadata: { supersededId: certificateId, reason: input.reason ?? "" },
        },
      );
      return { certificateId: replacementId, supersededId: certificateId, status: "APPROVED" };
    }

    // ISSUE
    if (cert.status !== "APPROVED") {
      throw new StudentServiceError("Certificate must be APPROVED before official issuance.", 409, "APPROVAL_REQUIRED");
    }

    const branding = await loadSchoolBrandingBundleInTx(tx, scope.schoolId, true);
    const today = new Date().toISOString().slice(0, 10);
    const year = new Date().getUTCFullYear();
    const officialNumber = await allocateUniqueDocumentNumber(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
      "CERTIFICATE",
      year,
    );

    const qrReferenceCode = `CRT_${randomBytes(6).toString("hex").toUpperCase()}`;
    const secretToken = randomBytes(24).toString("hex");
    const qrTokenHash = createHash("sha256").update(secretToken).digest("hex");
    const qrVerifyUrl = `${getBaseVerifyOrigin()}/verify/certificate?ref=${encodeURIComponent(qrReferenceCode)}&t=${encodeURIComponent(secretToken)}`;

    const snapshot: StudentCertificateSnapshot = {
      ...(cert.issued_snapshot as unknown as StudentCertificateSnapshot),
      certificateNumber: officialNumber,
      issuedAt: today,
      qrVerifyUrl,
      qrShortCode: qrReferenceCode,
      isDraftWatermark: false,
    };

    const assets = {
      schoolLogoSrc: branding.logoDataUri,
      signatureImageSrc: branding.signatureDataUri,
      sealImageSrc: branding.sealDataUri,
    };
    const [pdfBytes, pngBytes] = await Promise.all([
      generateStudentCertificatePdf(snapshot, assets),
      renderDocumentSceneToPng(buildCertificateScene(snapshot, assets), 200),
    ]);

    const root = getStorageRoot();
    const pdfSlot = createStudentPrivateStorageKey(scope.schoolId, cert.student_id, "certificates");
    const pngSlot = createStudentPrivateStorageKey(scope.schoolId, cert.student_id, "certificates");
    const pdfPath = resolveStudentPrivateStoragePath(root, scope.schoolId, cert.student_id, "certificates", pdfSlot.fileId);
    const pngPath = resolveStudentPrivateStoragePath(root, scope.schoolId, cert.student_id, "certificates", pngSlot.fileId);
    await ensureStorageDirectory(path.dirname(pdfPath), root);
    await writeSchoolFiles(tx, scope.schoolId, [
      { path: pdfPath, bytes: pdfBytes },
      { path: pngPath, bytes: pngBytes },
    ], StudentServiceError);

    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "branch_id", "original_filename", "storage_key",
        "mime_type", "size_bytes", "checksum_sha256", "visibility", "category", "lifecycle_status", "updated_at"
      ) VALUES (
        ${pdfSlot.fileId}::uuid, ${scope.schoolId}::uuid, ${cert.current_branch_id}::uuid,
        ${sanitizeFilename(`${officialNumber}.pdf`)}, ${pdfSlot.storageKey},
        'application/pdf', ${pdfBytes.byteLength}, ${createHash("sha256").update(pdfBytes).digest("hex")},
        'PRIVATE'::"FileVisibility", 'CERTIFICATES'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
      ), (
        ${pngSlot.fileId}::uuid, ${scope.schoolId}::uuid, ${cert.current_branch_id}::uuid,
        ${sanitizeFilename(`${officialNumber}-200dpi.png`)}, ${pngSlot.storageKey},
        'image/png', ${pngBytes.byteLength}, ${createHash("sha256").update(pngBytes).digest("hex")},
        'PRIVATE'::"FileVisibility", 'CERTIFICATES'::"FileCategory", 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
      )
    `;

    await tx.$executeRaw`
      UPDATE "student_certificates"
      SET "status" = 'ISSUED'::"StudentCertificateStatus",
          "certificate_number" = ${officialNumber},
          "qr_reference_code" = ${qrReferenceCode},
          "qr_token_hash" = ${qrTokenHash},
          "issued_date" = ${today}::date,
          "issued_snapshot" = ${JSON.stringify(snapshot)}::jsonb,
          "pdf_file_asset_id" = ${pdfSlot.fileId}::uuid,
          "png_file_asset_id" = ${pngSlot.fileId}::uuid,
          "issued_by_user_id" = ${scope.actorId}::uuid,
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        branchId: cert.current_branch_id,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "students.certificate.issued",
        entityType: "StudentCertificate",
        entityId: certificateId,
        metadata: { certificateNumber: officialNumber, certificateType: cert.certificate_type },
      },
    );

    return {
      certificateId,
      certificateNumber: officialNumber,
      qrReferenceCode,
      status: "ISSUED",
      pdfAssetId: pdfSlot.fileId,
      pngAssetId: pngSlot.fileId,
    };
  });
}

export async function draftStudioSingleCertificate(rawInput: unknown) {
  const schema = z
    .object({
      studentId: z.uuid(),
      certificateType: z.string().min(2).max(48),
      title: z.string().trim().max(200).optional(),
      introText: z.string().trim().max(500).optional().nullable(),
      bodyText: z.string().trim().min(5).max(4000),
      closingText: z.string().trim().max(500).optional().nullable(),
      achievement: z.string().trim().max(300).optional().nullable(),
      eventName: z.string().trim().max(200).optional().nullable(),
      eventDate: z.string().trim().max(64).optional().nullable(),
      purpose: z.string().trim().max(240).optional().nullable(),
      remarks: z.string().trim().max(500).optional().nullable(),
      signatoryName: z.string().trim().max(120).optional().nullable(),
      signatoryTitle: z.string().trim().max(120).default("Principal"),
      academicSessionId: z.uuid().optional().nullable(),
      templateId: z.uuid().optional().nullable(),
      templateVersion: z.number().int().min(1).max(999).default(1),
      design: certificateDesignConfigSchema.partial().optional(),
    })
    .strict();

  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Invalid certificate draft request.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const out = await bulkGenerateStudioCertificates({
    studentIds: [input.studentId],
    certificateType: input.certificateType,
    title: input.title,
    introText: input.introText,
    bodyTemplate: input.bodyText,
    closingText: input.closingText,
    achievement: input.achievement,
    eventName: input.eventName,
    eventDate: input.eventDate,
    purpose: input.purpose,
    remarks: input.remarks,
    signatoryName: input.signatoryName,
    signatoryTitle: input.signatoryTitle,
    academicSessionId: input.academicSessionId,
    templateId: input.templateId,
    templateVersion: input.templateVersion,
    design: input.design,
    actionMode: "DRAFT_ONLY",
    exportFormat: "NONE",
  });
  if (out.succeeded.length === 0) {
    throw new StudentServiceError(out.failed[0]?.reason ?? "Failed to draft certificate.", 400, "DRAFT_FAILED");
  }
  return out.succeeded[0]!;
}
