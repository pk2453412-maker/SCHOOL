import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  assertUploadSize,
  createStudentPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveSafeStoragePath,
  resolveStudentPrivateStoragePath,
  sanitizeFilename,
  type StudentPrivateBucket,
} from "@arclivo/storage";
import {
  bulkIdCardGenerateSchema,
  certificateActionSchema,
  certificateDraftSchema,
  certificateTemplateSchema,
  generateStudentCertificatePdf,
  generateStudentIdCardsPdf,
  idCardTemplateSchema,
  studentDocumentCategories,
  studentDocumentVerifySchema,
  type StudentCertificateSnapshot,
  type StudentDocumentCategory,
  type StudentIdCardPdfItem,
  type StudentIdCardTemplateConfig,
} from "@arclivo/students";
import {
  invalidateStudentWorkspaceCaches,
  runStudentTransaction,
  StudentServiceError,
} from "./student-auth";
import { loadAuthorizedStudentRowInTx } from "./student-core.service";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

const ALLOWED_STUDENT_DOC_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_STUDENT_DOC_MB = 10;
const MAX_PHOTO_MB = 5;

interface OwnStudentIdentityScope {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  studentId: string;
}

interface GuardianAccountIdentityScope {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  guardianId: string;
}

async function withOwnStudentIdentity<T>(
  callback: (tx: Prisma.TransactionClient, scope: OwnStudentIdentityScope) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new StudentServiceError(
      "A verified school membership is required.",
      401,
      "UNAUTHENTICATED",
    );
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new StudentServiceError(workspace.message, 403, workspace.status);
  }

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!link) {
        throw new StudentServiceError(
          "No active student identity is linked to this membership.",
          403,
          "STUDENT_LINK_REQUIRED",
        );
      }
      return callback(tx, {
        schoolId: actor.schoolId!,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        studentId: link.studentId,
      });
    },
  );
}

export async function listOwnStudentPortalDocuments() {
  return withOwnStudentIdentity(async (tx, scope) => {
    const [studentDocuments, identityCards, certificates] = await Promise.all([
      tx.$queryRaw<
        Array<{
          id: string;
          title: string;
          category: string;
          status: string;
          created_at: string;
          file_asset_id: string;
          original_filename: string;
        }>
      >`
        SELECT d."id"::text, d."title", d."category"::text, d."verification_status"::text AS "status",
               d."created_at"::text, f."id"::text AS "file_asset_id", f."original_filename"
        FROM "student_documents" d
        INNER JOIN "file_assets" f ON f."id" = d."file_asset_id" AND f."school_id" = d."school_id"
        WHERE d."school_id" = ${scope.schoolId}::uuid AND d."student_id" = ${scope.studentId}::uuid
          AND d."is_archived" = false AND f."visibility" = 'PRIVATE'::"FileVisibility"
          AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
        ORDER BY d."created_at" DESC
        LIMIT 100
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          title: string;
          category: string;
          status: string;
          created_at: string;
          file_asset_id: string;
          original_filename: string;
        }>
      >`
        SELECT c."id"::text, 'Student identity card' AS "title", 'IDENTITY_CARD' AS "category",
               c."status", c."issued_at"::text AS "created_at", f."id"::text AS "file_asset_id",
               f."original_filename"
        FROM "student_identity_cards" c
        INNER JOIN "file_assets" f ON f."id" = c."pdf_file_asset_id" AND f."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid AND c."student_id" = ${scope.studentId}::uuid
          AND c."status" = 'ACTIVE' AND c."revoked_at" IS NULL
          AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
        ORDER BY c."issued_at" DESC
        LIMIT 25
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          title: string;
          category: string;
          status: string;
          created_at: string;
          file_asset_id: string;
          original_filename: string;
        }>
      >`
        SELECT c."id"::text, ('Certificate: ' || c."certificate_type"::text) AS "title",
               c."certificate_type"::text AS "category", c."status"::text AS "status",
               COALESCE(c."issued_date"::text, c."created_at"::text) AS "created_at",
               f."id"::text AS "file_asset_id", f."original_filename"
        FROM "student_certificates" c
        INNER JOIN "file_assets" f ON f."id" = c."pdf_file_asset_id" AND f."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid AND c."student_id" = ${scope.studentId}::uuid
          AND c."status" = 'ISSUED'::"StudentCertificateStatus"
          AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
        ORDER BY c."issued_date" DESC NULLS LAST, c."created_at" DESC
        LIMIT 50
      `,
    ]);

    return {
      documents: [...studentDocuments, ...identityCards, ...certificates]
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .map((document) => ({
          id: document.id,
          title: document.title,
          category: document.category,
          status: document.status,
          createdAt: document.created_at.slice(0, 10),
          fileAssetId: document.file_asset_id,
          fileName: document.original_filename,
        })),
    };
  });
}

export async function readOwnStudentPortalDocument(fileAssetId: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileAssetId)
  ) {
    throw new StudentServiceError("Invalid document identifier.", 400, "INVALID_DOCUMENT_ID");
  }

  return withOwnStudentIdentity(async (tx, scope) => {
    const rows = await tx.$queryRaw<
      Array<{ storage_key: string; original_filename: string; mime_type: string }>
    >`
      SELECT f."storage_key", f."original_filename", f."mime_type"
      FROM "file_assets" f
      WHERE f."id" = ${fileAssetId}::uuid AND f."school_id" = ${scope.schoolId}::uuid
        AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
        AND (
          EXISTS (
            SELECT 1 FROM "student_documents" d
            WHERE d."file_asset_id" = f."id" AND d."student_id" = ${scope.studentId}::uuid
              AND d."school_id" = ${scope.schoolId}::uuid AND d."is_archived" = false
          )
          OR EXISTS (
            SELECT 1 FROM "student_identity_cards" c
            WHERE c."pdf_file_asset_id" = f."id" AND c."student_id" = ${scope.studentId}::uuid
              AND c."school_id" = ${scope.schoolId}::uuid AND c."status" = 'ACTIVE' AND c."revoked_at" IS NULL
          )
          OR EXISTS (
            SELECT 1 FROM "student_certificates" c
            WHERE c."pdf_file_asset_id" = f."id" AND c."student_id" = ${scope.studentId}::uuid
              AND c."school_id" = ${scope.schoolId}::uuid
              AND c."status" = 'ISSUED'::"StudentCertificateStatus"
          )
        )
      LIMIT 1
    `;
    const file = rows[0];
    if (!file) {
      throw new StudentServiceError(
        "Authorized private student document was not found.",
        404,
        "FILE_NOT_FOUND",
      );
    }

    if (!ALLOWED_STUDENT_DOC_MIMES.has(file.mime_type)) {
      throw new StudentServiceError(
        "This student document type cannot be previewed from the portal.",
        415,
        "UNSUPPORTED_DOCUMENT_TYPE",
      );
    }
    const storageSegments = file.storage_key.split("/");
    const expectedPrefix = ["private", "schools", scope.schoolId, "students", scope.studentId];
    if (
      storageSegments.length !== 7 ||
      storageSegments
        .slice(0, expectedPrefix.length)
        .some((segment, index) => segment !== expectedPrefix[index])
    ) {
      throw new StudentServiceError(
        "The private document storage reference is invalid.",
        404,
        "FILE_NOT_FOUND",
      );
    }
    const path = resolveStudentPrivateStoragePath(
      getStorageRoot(),
      scope.schoolId,
      scope.studentId,
      storageSegments[5] as StudentPrivateBucket,
      storageSegments[6]!,
    );
    const buffer = await readFile(path).catch(() => null);
    if (!buffer) {
      throw new StudentServiceError(
        "Private student document is missing from storage.",
        404,
        "FILE_MISSING",
      );
    }
    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      { action: "STUDENT_DOCUMENT_DOWNLOADED", entityType: "FileAsset", entityId: fileAssetId },
    );
    return { buffer, mimeType: file.mime_type, fileName: file.original_filename };
  });
}

async function withGuardianAccountIdentity<T>(
  callback: (tx: Prisma.TransactionClient, scope: GuardianAccountIdentityScope) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new StudentServiceError(
      "A verified school membership is required.",
      401,
      "UNAUTHENTICATED",
    );
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new StudentServiceError(workspace.message, 403, workspace.status);
  }

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const guardianLinks = await tx.$queryRaw<Array<{ guardian_id: string }>>`
        SELECT "guardian_id"::text
        FROM "guardian_account_links"
        WHERE "school_id" = ${actor.schoolId}::uuid
          AND "user_id" = ${actor.userId}::uuid
          AND "membership_id" = ${actor.membershipId}::uuid
          AND "status" = 'ACTIVE'
        LIMIT 1
        FOR SHARE
      `;
      const guardianLink = guardianLinks[0];
      if (!guardianLink) {
        throw new StudentServiceError(
          "No active guardian identity is linked to this membership.",
          403,
          "GUARDIAN_LINK_REQUIRED",
        );
      }

      return callback(tx, {
        schoolId: actor.schoolId!,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        guardianId: guardianLink.guardian_id,
      });
    },
  );
}

async function withGuardianDocumentIdentity<T>(
  studentId: string,
  callback: (
    tx: Prisma.TransactionClient,
    scope: OwnStudentIdentityScope & { canAccessAcademics: boolean },
  ) => Promise<T>,
): Promise<T> {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)
  ) {
    throw new StudentServiceError("Invalid student identifier.", 400, "INVALID_STUDENT_ID");
  }

  return withGuardianAccountIdentity(async (tx, guardianScope) => {
    const relationships = await tx.$queryRaw<Array<{ id: string; can_access_academics: boolean }>>`
        SELECT "id"::text, "can_access_academics"
        FROM "student_guardian_relationships"
        WHERE "school_id" = ${guardianScope.schoolId}::uuid
          AND "guardian_id" = ${guardianScope.guardianId}::uuid
          AND "student_id" = ${studentId}::uuid
          AND "status" = 'ACTIVE'::"GuardianRelationshipStatus"
          AND "verified_at" IS NOT NULL
          AND "revoked_at" IS NULL AND "can_access_documents" = TRUE
        LIMIT 1
        FOR SHARE
      `;
    if (!relationships[0]) {
      throw new StudentServiceError(
        "This child is not available through an active guardian document-access relationship.",
        404,
        "GUARDIAN_DOCUMENT_ACCESS_NOT_FOUND",
      );
    }

    return callback(tx, {
      schoolId: guardianScope.schoolId,
      actorId: guardianScope.actorId,
      actorMembershipId: guardianScope.actorMembershipId,
      canAccessAcademics: relationships[0].can_access_academics,
      studentId,
    });
  });
}

export async function listGuardianStudentPortalDocuments(studentId: string) {
  return withGuardianDocumentIdentity(studentId, async (tx, scope) => {
    const [studentDocuments, certificates] = await Promise.all([
      tx.$queryRaw<
        Array<{
          id: string;
          title: string;
          category: string;
          created_at: string;
          file_asset_id: string;
          mime_type: string | null;
        }>
      >`
        SELECT d."id"::text, d."title", d."category"::text, d."created_at"::text,
               f."id"::text AS "file_asset_id", f."mime_type"
        FROM "student_documents" d
        INNER JOIN "file_assets" f ON f."id" = d."file_asset_id" AND f."school_id" = d."school_id"
        WHERE d."school_id" = ${scope.schoolId}::uuid AND d."student_id" = ${scope.studentId}::uuid
          AND d."is_archived" = false AND d."verification_status"::text = 'VERIFIED'
          AND d."category"::text IN ('REPORT_CARD', 'TRANSFER_CERTIFICATE', 'CERTIFICATE')
          AND (d."category"::text <> 'REPORT_CARD' OR ${scope.canAccessAcademics})
          AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
        ORDER BY d."created_at" DESC
        LIMIT 50
      `,
      tx.$queryRaw<
        Array<{
          id: string;
          title: string;
          category: string;
          created_at: string;
          file_asset_id: string;
          mime_type: string | null;
        }>
      >`
        SELECT c."id"::text, ('Certificate: ' || c."certificate_type"::text) AS "title",
               c."certificate_type"::text AS "category",
               COALESCE(c."issued_date"::text, c."created_at"::text) AS "created_at",
               f."id"::text AS "file_asset_id", f."mime_type"
        FROM "student_certificates" c
        INNER JOIN "file_assets" f ON f."id" = c."pdf_file_asset_id" AND f."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid AND c."student_id" = ${scope.studentId}::uuid
          AND c."status" = 'ISSUED'::"StudentCertificateStatus"
          AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
        ORDER BY c."issued_date" DESC NULLS LAST, c."created_at" DESC
        LIMIT 25
      `,
    ]);

    return {
      documents: [...studentDocuments, ...certificates]
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .map((document) => ({
          id: document.id,
          title: document.title,
          category: document.category,
          createdAt: document.created_at.slice(0, 10),
          fileAssetId: document.file_asset_id,
          mimeType: document.mime_type ?? "application/pdf",
        })),
    };
  });
}

export async function readGuardianStudentPortalDocument(fileAssetId: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileAssetId)
  ) {
    throw new StudentServiceError("Invalid document identifier.", 400, "INVALID_DOCUMENT_ID");
  }

  return withGuardianAccountIdentity(async (tx, guardianScope) => {
    const [documentRows, certificateRows] = await Promise.all([
      tx.$queryRaw<Array<{ student_id: string }>>`
        SELECT d."student_id"::text
        FROM "student_documents" d
        INNER JOIN "student_guardian_relationships" r
          ON r."student_id" = d."student_id" AND r."school_id" = d."school_id"
        WHERE d."school_id" = ${guardianScope.schoolId}::uuid
          AND d."file_asset_id" = ${fileAssetId}::uuid
          AND d."is_archived" = false
          AND d."verification_status"::text = 'VERIFIED'
          AND d."category"::text IN ('REPORT_CARD', 'TRANSFER_CERTIFICATE', 'CERTIFICATE')
          AND (d."category"::text <> 'REPORT_CARD' OR r."can_access_academics" = TRUE)
          AND r."guardian_id" = ${guardianScope.guardianId}::uuid
          AND r."status" = 'ACTIVE'::"GuardianRelationshipStatus"
          AND r."verified_at" IS NOT NULL AND r."revoked_at" IS NULL AND r."can_access_documents" = TRUE
        LIMIT 1
        FOR SHARE OF d, r
      `,
      tx.$queryRaw<Array<{ student_id: string }>>`
        SELECT c."student_id"::text
        FROM "student_certificates" c
        INNER JOIN "student_guardian_relationships" r
          ON r."student_id" = c."student_id" AND r."school_id" = c."school_id"
        WHERE c."school_id" = ${guardianScope.schoolId}::uuid
          AND c."pdf_file_asset_id" = ${fileAssetId}::uuid
          AND c."status" = 'ISSUED'::"StudentCertificateStatus"
          AND r."guardian_id" = ${guardianScope.guardianId}::uuid
          AND r."status" = 'ACTIVE'::"GuardianRelationshipStatus"
          AND r."verified_at" IS NOT NULL AND r."revoked_at" IS NULL AND r."can_access_documents" = TRUE
        LIMIT 1
        FOR SHARE OF c, r
      `,
    ]);
    const relationship = documentRows[0] ?? certificateRows[0];
    if (!relationship) {
      throw new StudentServiceError(
        "This document is not available through an active guardian document-access relationship.",
        404,
        "GUARDIAN_DOCUMENT_ACCESS_NOT_FOUND",
      );
    }

    const scope = { ...guardianScope, studentId: relationship.student_id };
    const rows = await tx.$queryRaw<
      Array<{ storage_key: string; original_filename: string; mime_type: string }>
    >`
      SELECT f."storage_key", f."original_filename", f."mime_type"
      FROM "file_assets" f
      WHERE f."id" = ${fileAssetId}::uuid AND f."school_id" = ${scope.schoolId}::uuid
        AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
      LIMIT 1
      FOR SHARE
    `;
    const file = rows[0];
    if (!file) {
      throw new StudentServiceError(
        "Authorized parent-shareable document was not found.",
        404,
        "FILE_NOT_FOUND",
      );
    }

    if (!ALLOWED_STUDENT_DOC_MIMES.has(file.mime_type)) {
      throw new StudentServiceError(
        "This student document type cannot be downloaded from the parent portal.",
        415,
        "UNSUPPORTED_DOCUMENT_TYPE",
      );
    }
    const storageSegments = file.storage_key.split("/");
    const expectedPrefix = ["private", "schools", scope.schoolId, "students", scope.studentId];
    if (
      storageSegments.length !== 7 ||
      storageSegments
        .slice(0, expectedPrefix.length)
        .some((segment, index) => segment !== expectedPrefix[index])
    ) {
      throw new StudentServiceError(
        "The private document storage reference is invalid.",
        404,
        "FILE_NOT_FOUND",
      );
    }
    const path = resolveStudentPrivateStoragePath(
      getStorageRoot(),
      scope.schoolId,
      scope.studentId,
      storageSegments[5] as StudentPrivateBucket,
      storageSegments[6]!,
    );
    const buffer = await readFile(path).catch(() => null);
    if (!buffer) {
      throw new StudentServiceError(
        "Private student document is missing from storage.",
        404,
        "FILE_MISSING",
      );
    }
    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "GUARDIAN_STUDENT_DOCUMENT_DOWNLOADED",
        entityType: "FileAsset",
        entityId: fileAssetId,
      },
    );
    return { buffer, mimeType: file.mime_type, fileName: file.original_filename };
  });
}

// Bounded in-process QR verification rate limiter (fallback when Redis isn't queried)
const qrRateLimiter = new Map<string, { count: number; resetAt: number }>();

function mapDocCategoryToBucket(category: StudentDocumentCategory): StudentPrivateBucket {
  switch (category) {
    case "PROFILE_PHOTO":
      return "profile";
    case "BIRTH_CERTIFICATE":
    case "REPORT_CARD":
    case "TRANSFER_CERTIFICATE":
      return "admission";
    case "IDENTITY":
      return "identity";
    case "PREVIOUS_EDUCATION":
      return "previous-education";
    case "CERTIFICATE":
      return "certificates";
    case "OTHER":
      return "other-documents";
  }
}

export async function uploadStudentDocumentOrPhoto(input: {
  studentId: string;
  category: string;
  title: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  replaceDocumentId?: string | null;
}) {
  if (!studentDocumentCategories.includes(input.category as StudentDocumentCategory)) {
    throw new StudentServiceError(
      "Unsupported student document category.",
      400,
      "INVALID_CATEGORY",
    );
  }
  const category = input.category as StudentDocumentCategory;
  const isPhoto = category === "PROFILE_PHOTO";

  if (isPhoto && !ALLOWED_PHOTO_MIMES.has(input.mimeType)) {
    throw new StudentServiceError(
      "Student photograph must be JPEG, PNG, or WEBP.",
      400,
      "UNSUPPORTED_MEDIA_TYPE",
    );
  }
  if (!ALLOWED_STUDENT_DOC_MIMES.has(input.mimeType)) {
    throw new StudentServiceError(
      "Only PDF, JPEG, PNG, and WEBP student documents are permitted.",
      400,
      "UNSUPPORTED_MEDIA_TYPE",
    );
  }

  try {
    assertUploadSize(input.bytes.byteLength, isPhoto ? MAX_PHOTO_MB : MAX_STUDENT_DOC_MB);
  } catch (err) {
    throw new StudentServiceError(
      err instanceof Error ? err.message : "Upload size is invalid.",
      400,
      "INVALID_FILE_SIZE",
    );
  }
  const sig = inspectUploadedFileSignature(input.mimeType, input.bytes);
  if (!sig.valid) {
    throw new StudentServiceError(
      sig.reason ?? "Uploaded file failed signature verification.",
      400,
      "INVALID_FILE_SIGNATURE",
    );
  }

  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const safeName = sanitizeFilename(input.fileName);

  const res = await runStudentTransaction("students.manage_documents", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, input.studentId);

    // Check school storage quota against current PRIVATE/PUBLIC file_assets bytes if subscription limit exists
    const [usageRows, subRows] = await Promise.all([
      tx.$queryRaw<Array<{ total_bytes: string | number }>>`
        SELECT COALESCE(SUM("size_bytes"), 0)::bigint AS "total_bytes"
        FROM "file_assets"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
      `.catch(() => [{ total_bytes: 0 }]),
      tx.$queryRaw<Array<{ configuration: unknown }>>`
        SELECT pv."configuration"
        FROM "school_subscriptions" ss
        INNER JOIN "plan_versions" pv ON pv."id" = ss."plan_version_id"
        WHERE ss."school_id" = ${scope.schoolId}::uuid
          AND ss."status"::text IN ('TRIALING', 'PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD')
        ORDER BY ss."created_at" DESC LIMIT 1
      `.catch(() => []),
    ]);

    const currentBytes = Number(usageRows[0]?.total_bytes ?? 0);
    const limitRaw = (
      subRows[0]?.configuration as { limits?: Record<string, string | number | null> } | undefined
    )?.limits?.storageBytes;
    const limitBytes =
      typeof limitRaw === "number"
        ? limitRaw
        : typeof limitRaw === "string" && /^\d+$/.test(limitRaw)
          ? Number(limitRaw)
          : null;
    if (limitBytes !== null && currentBytes + input.bytes.byteLength > limitBytes) {
      throw new StudentServiceError(
        "School storage quota exceeded.",
        409,
        "STORAGE_QUOTA_EXCEEDED",
      );
    }

    const bucket = mapDocCategoryToBucket(category);
    const { storageKey, fileId } = createStudentPrivateStorageKey(
      scope.schoolId,
      input.studentId,
      bucket,
    );
    const diskPath = resolveStudentPrivateStoragePath(
      getStorageRoot(),
      scope.schoolId,
      input.studentId,
      bucket,
      fileId,
    );
    await ensureStorageDirectory(diskPath.replace(/[/\\][^/\\]+$/, ""), getStorageRoot());
    await writeFile(diskPath, input.bytes);

    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "category", "visibility", "original_filename",
        "mime_type", "size_bytes", "checksum_sha256", "storage_key", "lifecycle_status", "updated_at"
      ) VALUES (
        ${fileId}::uuid, ${scope.schoolId}::uuid,
        ${isPhoto ? "STUDENTS" : "DOCUMENTS"}::"FileCategory",
        'PRIVATE'::"FileVisibility",
        ${safeName}, ${input.mimeType}, ${input.bytes.byteLength}, ${sha256},
        ${storageKey}, 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
      )
    `;

    const documentId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "student_documents" (
        "id", "school_id", "student_id", "category", "title", "file_asset_id",
        "verification_status", "uploaded_by_user_id"
      ) VALUES (
        ${documentId}::uuid, ${scope.schoolId}::uuid, ${input.studentId}::uuid,
        ${category}::"StudentDocumentCategory", ${input.title.trim().slice(0, 160)}, ${fileId}::uuid,
        'PENDING'::"StudentDocumentVerificationStatus", ${scope.actorId}::uuid
      )
    `;

    if (input.replaceDocumentId) {
      await tx.$executeRaw`
        UPDATE "student_documents"
        SET "replaced_by_document_id" = ${documentId}::uuid, "is_archived" = true, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${input.replaceDocumentId}::uuid AND "student_id" = ${input.studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }

    if (isPhoto) {
      await tx.$executeRaw`
        UPDATE "students"
        SET "photo_asset_id" = ${fileId}::uuid, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${input.studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: isPhoto ? "STUDENT_PHOTO_UPLOADED" : "STUDENT_DOCUMENT_UPLOADED",
        entityType: "Student",
        entityId: input.studentId,
        metadata: { documentId, category, byteSize: input.bytes.byteLength },
      },
    );

    return {
      documentId,
      fileAssetId: fileId,
      category,
      mimeType: input.mimeType,
      schoolId: scope.schoolId,
    };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function verifyStudentDocument(
  studentId: string,
  documentId: string,
  rawInput: unknown,
) {
  const parsed = studentDocumentVerifySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Document verification payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const res = await runStudentTransaction("students.verify_documents", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const updated = await tx.$executeRaw`
      UPDATE "student_documents"
      SET
        "verification_status" = ${input.verificationStatus}::"StudentDocumentVerificationStatus",
        "verified_by_user_id" = ${scope.actorId}::uuid,
        "verified_at" = CURRENT_TIMESTAMP,
        "verification_notes" = ${input.verificationNotes ?? null},
        "rejection_reason" = ${input.rejectionReason ?? null},
        "expires_at" = ${input.expiresAt ?? null}::date,
        "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${documentId}::uuid AND "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;
    if (updated === 0) {
      throw new StudentServiceError("Student document not found.", 404, "DOCUMENT_NOT_FOUND");
    }

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "STUDENT_DOCUMENT_VERIFIED",
        entityType: "Student",
        entityId: studentId,
        metadata: { documentId, verificationStatus: input.verificationStatus },
      },
    );

    return { documentId, verificationStatus: input.verificationStatus, schoolId: scope.schoolId };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function readPrivateStudentFileAsset(studentId: string, fileAssetId: string) {
  return runStudentTransaction("students.view", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, studentId);

    const rows = await tx.$queryRaw<
      Array<{
        storage_key: string;
        original_filename: string;
        mime_type: string;
        visibility: string;
      }>
    >`
      SELECT fa."storage_key", fa."original_filename", fa."mime_type", fa."visibility"::text
      FROM "file_assets" fa
      WHERE fa."id" = ${fileAssetId}::uuid
        AND fa."school_id" = ${scope.schoolId}::uuid
        AND (
          EXISTS (
            SELECT 1 FROM "student_documents" sd
            WHERE sd."file_asset_id" = fa."id" AND sd."student_id" = ${studentId}::uuid AND sd."school_id" = ${scope.schoolId}::uuid
          )
          OR EXISTS (
            SELECT 1 FROM "students" s
            WHERE s."photo_asset_id" = fa."id" AND s."id" = ${studentId}::uuid AND s."school_id" = ${scope.schoolId}::uuid
          )
          OR EXISTS (
            SELECT 1 FROM "student_identity_cards" ic
            WHERE ic."pdf_file_asset_id" = fa."id" AND ic."student_id" = ${studentId}::uuid AND ic."school_id" = ${scope.schoolId}::uuid
          )
          OR EXISTS (
            SELECT 1 FROM "student_certificates" sc
            WHERE sc."pdf_file_asset_id" = fa."id" AND sc."student_id" = ${studentId}::uuid AND sc."school_id" = ${scope.schoolId}::uuid
          )
        )
      LIMIT 1
    `;
    const file = rows[0];
    if (!file) {
      throw new StudentServiceError(
        "Authorized private student file was not found.",
        404,
        "FILE_NOT_FOUND",
      );
    }

    const diskPath = resolveSafeStoragePath(getStorageRoot(), ...file.storage_key.split("/"));
    const buffer = await readFile(diskPath);
    return {
      buffer,
      mimeType: file.mime_type,
      fileName: file.original_filename,
    };
  });
}

// ==========================================
// ID Card Templates, Generation & Revocation
// ==========================================

export async function listIdCardTemplates() {
  return runStudentTransaction("students.view", async (tx, scope) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "id"::text, "name", "orientation", "config", "is_default", "updated_at"
      FROM "identity_card_templates"
      WHERE "school_id" = ${scope.schoolId}::uuid
      ORDER BY "is_default" DESC, "updated_at" DESC
    `;
  });
}

export async function saveIdCardTemplate(rawInput: unknown) {
  const parsed = idCardTemplateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "ID card template configuration is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  return runStudentTransaction("settings.update", async (tx, scope) => {
    if (input.isDefault) {
      await tx.$executeRaw`
        UPDATE "identity_card_templates" SET "is_default" = false WHERE "school_id" = ${scope.schoolId}::uuid
      `;
    }
    const existingRows = await tx.$queryRaw<Array<{ id: string; version: number }>>`
      SELECT "id"::text, "version" FROM "identity_card_templates"
      WHERE "school_id" = ${scope.schoolId}::uuid AND lower("name") = lower(${input.name})
      LIMIT 1
    `;
    const existing = existingRows[0];
    const id = existing?.id ?? randomUUID();
    const version = existing ? Number(existing.version ?? 1) + 1 : 1;
    const configPayload = {
      primaryColorHex: input.primaryColorHex,
      accentColorHex: input.accentColorHex,
      headerText: input.headerText,
      footerText: input.footerText,
      visibleFields: input.visibleFields,
      includeQrCode: input.includeQrCode,
      widthMm: input.design?.widthMm ?? (input.orientation === "LANDSCAPE" ? 85.6 : 53.98),
      heightMm: input.design?.heightMm ?? (input.orientation === "LANDSCAPE" ? 53.98 : 85.6),
      design: input.design ?? null,
    };
    if (existing) {
      await tx.$executeRaw`
        UPDATE "identity_card_templates"
        SET "orientation" = ${input.orientation},
            "config" = ${JSON.stringify(configPayload)}::jsonb,
            "version" = ${version},
            "is_default" = ${input.isDefault},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${id}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    } else {
      await tx.$executeRaw`
        INSERT INTO "identity_card_templates" ("id", "school_id", "name", "orientation", "config", "version", "is_default")
        VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${input.name}, ${input.orientation}, ${JSON.stringify(configPayload)}::jsonb, 1, ${input.isDefault})
      `;
    }
    return { id, name: input.name, orientation: input.orientation, version };
  });
}

function buildDefaultCardTemplateConfig(
  schoolName: string,
  row?: { id: string; name: string; orientation: string; config: Record<string, unknown> },
): StudentIdCardTemplateConfig {
  const cfg = row?.config ?? {};
  return {
    id: row?.id ?? "default",
    name: row?.name ?? "Standard School ID",
    orientation: row?.orientation === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
    widthMm: row?.orientation === "LANDSCAPE" ? 85.6 : 54,
    heightMm: row?.orientation === "LANDSCAPE" ? 54 : 85.6,
    primaryColorHex: typeof cfg.primaryColorHex === "string" ? cfg.primaryColorHex : "#4F46E5",
    accentColorHex: typeof cfg.accentColorHex === "string" ? cfg.accentColorHex : "#101828",
    headerText: typeof cfg.headerText === "string" ? cfg.headerText : `${schoolName} Identity Card`,
    footerText:
      typeof cfg.footerText === "string"
        ? cfg.footerText
        : "If found, please return to the school office.",
    visibleFields: Array.isArray(cfg.visibleFields)
      ? cfg.visibleFields.map((x) => String(x))
      : ["photo", "admissionNumber", "classSection", "academicSession"],
    includeQrCode: cfg.includeQrCode !== false,
  };
}

export async function generateIdCardsForStudents(rawInput: unknown) {
  const parsed = bulkIdCardGenerateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "ID card generation request is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const result = await runStudentTransaction("students.generate_id_card", async (tx, scope) => {
    const schoolRows = await tx.$queryRaw<Array<{ name: string; school_code: string }>>`
      SELECT "name", "school_code" FROM "schools" WHERE "id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const schoolName = schoolRows[0]?.name ?? "School";
    const schoolCode = schoolRows[0]?.school_code ?? "SCH";

    let tplRow:
      | { id: string; name: string; orientation: string; config: Record<string, unknown> }
      | undefined;
    if (input.templateId) {
      const tRows = await tx.$queryRaw<
        Array<{ id: string; name: string; orientation: string; config: Record<string, unknown> }>
      >`
        SELECT "id"::text, "name", "orientation", "config"
        FROM "identity_card_templates"
        WHERE "id" = ${input.templateId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      tplRow = tRows[0];
    } else {
      const defRows = await tx.$queryRaw<
        Array<{ id: string; name: string; orientation: string; config: Record<string, unknown> }>
      >`
        SELECT "id"::text, "name", "orientation", "config"
        FROM "identity_card_templates"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_default" DESC, "updated_at" DESC LIMIT 1
      `;
      tplRow = defRows[0];
    }

    const templateConfig = buildDefaultCardTemplateConfig(schoolName, tplRow);
    templateConfig.orientation = input.orientation ?? templateConfig.orientation;

    const year = new Date().getUTCFullYear();
    const pdfItems: StudentIdCardPdfItem[] = [];
    const createdCards: Array<{
      cardId: string;
      studentId: string;
      cardNumber: string;
      qrReferenceCode: string;
      pdfFileAssetId: string;
    }> = [];

    for (const studentId of input.studentIds) {
      const stu = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
      const enrRows = await tx.$queryRaw<
        Array<{
          class_name: string;
          section_name: string | null;
          session_name: string | null;
          emergency_phone: string | null;
        }>
      >`
        SELECT
          e."class_name", e."section_name", ses."name" AS "session_name",
          (
            SELECT ec."phone" FROM "student_emergency_contacts" ec
            WHERE ec."student_id" = s."id" AND ec."school_id" = s."school_id"
            ORDER BY ec."priority" ASC LIMIT 1
          ) AS "emergency_phone"
        FROM "students" s
        LEFT JOIN "student_enrollments" e ON e."student_id" = s."id" AND e."school_id" = s."school_id"
          AND (${input.academicSessionId ?? null}::uuid IS NULL OR e."academic_session_id" = ${input.academicSessionId ?? null}::uuid)
        LEFT JOIN "academic_sessions" ses ON ses."id" = e."academic_session_id" AND ses."school_id" = e."school_id"
        WHERE s."id" = ${studentId}::uuid AND s."school_id" = ${scope.schoolId}::uuid
        ORDER BY (CASE WHEN e."status"::text = 'ACTIVE' THEN 0 ELSE 1 END), e."created_at" DESC
        LIMIT 1
      `;
      const enr = enrRows[0];

      const numRes = await nextTenantNumber(
        tx,
        {
          schoolId: scope.schoolId,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        { seriesKey: `STU_IDC_${year}`, prefix: `IDC-${year}-`, padding: 4 },
      );

      const rawQrSecret = randomBytes(18).toString("base64url");
      const qrReferenceCode = `VRF-${numRes}`;
      const qrTokenHash = createHash("sha256").update(rawQrSecret).digest("hex");
      const cardId = randomUUID();
      const issuedAt = new Date().toISOString().slice(0, 10);
      const expiresAt = `${year + 1}-03-31`;

      const pdfItem: StudentIdCardPdfItem = {
        cardNumber: numRes,
        studentName: stu.preferred_display_name,
        admissionNumber: stu.admission_number,
        classSection: enr
          ? `${enr.class_name}${enr.section_name ? ` - ${enr.section_name}` : ""}`
          : null,
        academicSessionName: enr?.session_name ?? null,
        branchName: stu.branch_name,
        schoolName,
        schoolCode,
        emergencyPhone: enr?.emergency_phone ?? null,
        qrVerifyUrl: `/api/v1/public/id-cards/verify?ref=${encodeURIComponent(qrReferenceCode)}&t=${encodeURIComponent(rawQrSecret)}`,
        qrShortCode: qrReferenceCode,
        issuedAt,
        expiresAt,
      };
      pdfItems.push(pdfItem);

      const singlePdf = await generateStudentIdCardsPdf([pdfItem], templateConfig);
      const { storageKey, fileId } = createStudentPrivateStorageKey(
        scope.schoolId,
        studentId,
        "id-cards",
      );
      const diskPath = resolveStudentPrivateStoragePath(
        getStorageRoot(),
        scope.schoolId,
        studentId,
        "id-cards",
        fileId,
      );
      await ensureStorageDirectory(diskPath.replace(/[/\\][^/\\]+$/, ""), getStorageRoot());
      await writeFile(diskPath, singlePdf);

      await tx.$executeRaw`
        INSERT INTO "file_assets" (
          "id", "school_id", "category", "visibility", "original_filename",
          "mime_type", "size_bytes", "checksum_sha256", "storage_key", "lifecycle_status", "updated_at"
        ) VALUES (
          ${fileId}::uuid, ${scope.schoolId}::uuid, 'STUDENTS'::"FileCategory", 'PRIVATE'::"FileVisibility",
          ${`${numRes}.pdf`}, 'application/pdf', ${singlePdf.byteLength},
          ${createHash("sha256").update(singlePdf).digest("hex")}, ${storageKey}, 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_identity_cards" (
          "id", "school_id", "student_id", "template_id", "card_number", "qr_reference_code",
          "qr_token_hash", "status", "pdf_file_asset_id", "expires_at", "issued_by_user_id"
        ) VALUES (
          ${cardId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${tplRow?.id ?? null}::uuid,
          ${numRes}, ${qrReferenceCode}, ${qrTokenHash}, 'ACTIVE', ${fileId}::uuid,
          ${expiresAt}::date, ${scope.actorId}::uuid
        )
      `;

      createdCards.push({
        cardId,
        studentId,
        cardNumber: numRes,
        qrReferenceCode,
        pdfFileAssetId: fileId,
      });

      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        {
          action: "STUDENT_ID_CARD_ISSUED",
          entityType: "Student",
          entityId: studentId,
          metadata: { cardNumber: numRes },
        },
      );
    }

    const combinedPdfBuffer = await generateStudentIdCardsPdf(pdfItems, templateConfig);

    return {
      cards: createdCards,
      combinedPdfBase64: combinedPdfBuffer.toString("base64"),
      fileName:
        createdCards.length === 1
          ? `student-id-card-${createdCards[0]!.cardNumber}.pdf`
          : `student-id-cards-print-sheet-${year}.pdf`,
    };
  });

  return result;
}

export async function revokeStudentIdCard(cardId: string, reason: string) {
  return runStudentTransaction("students.generate_id_card", async (tx, scope) => {
    const updated = await tx.$executeRaw`
      UPDATE "student_identity_cards"
      SET "status" = 'REVOKED', "revoked_at" = CURRENT_TIMESTAMP,
          "revoked_by_user_id" = ${scope.actorId}::uuid, "revocation_reason" = ${reason.slice(0, 400)}
      WHERE "id" = ${cardId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;
    if (updated === 0)
      throw new StudentServiceError("Identity card not found.", 404, "ID_CARD_NOT_FOUND");
    return { cardId, status: "REVOKED" };
  });
}

/**
 * Public, rate-limited QR ID card verification endpoint returning minimum approved fields ONLY
 * (never DOB, residential address, phone numbers, or documents).
 */
function formatIsoDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? s.slice(0, 10) : parsed.toISOString().slice(0, 10);
}

export async function verifyPublicStudentIdCardQr(
  ref: string,
  secretToken: string,
  callerKey: string,
) {
  const now = Date.now();
  const bucket = qrRateLimiter.get(callerKey) ?? { count: 0, resetAt: now + 60_000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60_000;
  }
  bucket.count += 1;
  qrRateLimiter.set(callerKey, bucket);
  if (bucket.count > 30) {
    throw new StudentServiceError(
      "Too many QR verification attempts. Please wait a minute.",
      429,
      "RATE_LIMITED",
    );
  }

  const cleanRef = ref.trim();
  const cleanSecret = secretToken.trim();
  if (!cleanRef || cleanSecret.length < 10) {
    return { status: "INVALID" as const, verified: false };
  }

  const tokenHash = createHash("sha256").update(cleanSecret).digest("hex");
  const prisma = getPrismaClient();
  const rows = await Promise.resolve(
    prisma.$queryRaw<
      Array<{
        card_number: string;
        status: string;
        expires_at: Date | string | null;
        preferred_display_name: string;
        school_name: string;
        branch_name: string | null;
        class_name: string | null;
        section_name: string | null;
      }>
    >`
      SELECT * FROM public.verify_public_student_id_card(${cleanRef}, ${tokenHash}::char(64))
    `,
  ).catch(() => []);

  const row = rows[0];
  if (!row) {
    return { status: "INVALID" as const, verified: false };
  }

  const expiresDate =
    row.expires_at instanceof Date
      ? row.expires_at
      : row.expires_at
        ? new Date(String(row.expires_at))
        : null;
  const isExpired = expiresDate !== null && expiresDate.getTime() < Date.now();
  const effectiveStatus = row.status === "REVOKED" ? "REVOKED" : isExpired ? "EXPIRED" : row.status;

  if (effectiveStatus !== "ACTIVE") {
    return {
      status: effectiveStatus,
      verified: false,
      cardNumber: row.card_number,
      schoolName: row.school_name,
    };
  }

  return {
    status: "ACTIVE" as const,
    verified: true,
    cardNumber: row.card_number,
    studentName: row.preferred_display_name,
    schoolName: row.school_name,
    branchName: row.branch_name,
    classSection: row.class_name
      ? `${row.class_name}${row.section_name ? ` - ${row.section_name}` : ""}`
      : null,
    expiresAt: formatIsoDate(row.expires_at),
  };
}

export async function verifyPublicStudentCertificateQr(
  ref: string,
  secretToken: string,
  callerKey: string,
) {
  const now = Date.now();
  const bucket = qrRateLimiter.get(callerKey) ?? { count: 0, resetAt: now + 60_000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60_000;
  }
  bucket.count += 1;
  qrRateLimiter.set(callerKey, bucket);
  if (bucket.count > 60) {
    throw new StudentServiceError("Too many verification attempts. Please wait.", 429, "RATE_LIMITED");
  }

  const cleanRef = ref.trim();
  const cleanSecret = secretToken.trim();
  if (!cleanRef || !cleanSecret) {
    return { status: "NOT_FOUND" as const, verified: false };
  }

  const tokenHash = createHash("sha256").update(cleanSecret).digest("hex");
  const rows = await getPrismaClient()
    .$queryRaw<
      Array<{
        certificate_number: string;
        certificate_type: string;
        status: string;
        issued_date: Date | string | null;
        student_name: string | null;
        school_name: string;
        branch_name: string | null;
        document_title: string | null;
        academic_session_name: string | null;
        signatory_title: string;
      }>
    >`
      SELECT * FROM public.verify_public_student_certificate(${cleanRef}, ${tokenHash}::char(64))
    `
    .catch(() => []);

  const row = rows[0];
  if (!row) {
    return { status: "NOT_FOUND" as const, verified: false };
  }

  const normalizedStatus =
    row.status === "ISSUED"
      ? ("VALID" as const)
      : row.status === "CANCELLED"
        ? ("REVOKED" as const)
        : row.status === "SUPERSEDED"
          ? ("REPLACED" as const)
          : ("NOT_FOUND" as const);

  return {
    status: normalizedStatus,
    verified: normalizedStatus === "VALID",
    certificateNumber: row.certificate_number,
    certificateType: row.certificate_type,
    documentTitle: row.document_title,
    studentName: normalizedStatus === "VALID" ? row.student_name : null,
    schoolName: row.school_name,
    branchName: row.branch_name,
    academicSessionName: row.academic_session_name,
    issuedDate: formatIsoDate(row.issued_date),
    signatoryTitle: row.signatory_title,
  };
}

// ==========================================
// Certificate Templates & Issuance Workflow
// ==========================================

export async function listCertificateTemplates() {
  return runStudentTransaction("students.view", async (tx, scope) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "id"::text, "certificate_type"::text, "name", "header_title", "body_template",
             "signatory_name", "signatory_title", "is_reviewed", "updated_at"
      FROM "certificate_templates"
      WHERE "school_id" = ${scope.schoolId}::uuid
      ORDER BY "certificate_type" ASC, "updated_at" DESC
    `;
  });
}

export async function saveCertificateTemplate(rawInput: unknown) {
  const parsed = certificateTemplateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Certificate template is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;
  return runStudentTransaction("settings.update", async (tx, scope) => {
    if (input.isDefault) {
      await tx.$executeRaw`
        UPDATE "certificate_templates"
        SET "is_default" = false
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "certificate_type" = ${input.certificateType}::"StudentCertificateType"
      `;
    }
    const id = randomUUID();
    const configPayload = {
      introText: input.introText ?? null,
      closingText: input.closingText ?? null,
      design: input.design ?? null,
    };
    const upserted = await tx.$queryRaw<Array<{ id: string; version: number }>>`
      INSERT INTO "certificate_templates" (
        "id", "school_id", "certificate_type", "name", "header_title", "body_template",
        "signatory_name", "signatory_title", "config", "version", "is_default", "is_reviewed"
      ) VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.certificateType}::"StudentCertificateType",
        ${input.name}, ${input.title}, ${input.bodyTemplate},
        ${input.defaultSignatoryName ?? ""}, ${input.defaultSignatoryTitle},
        ${JSON.stringify(configPayload)}::jsonb, 1, ${Boolean(input.isDefault)}, ${input.isReviewedBySchool}
      )
      ON CONFLICT ("school_id", "certificate_type", "name")
      DO UPDATE SET
        "header_title" = EXCLUDED."header_title",
        "body_template" = EXCLUDED."body_template",
        "signatory_name" = EXCLUDED."signatory_name",
        "signatory_title" = EXCLUDED."signatory_title",
        "config" = EXCLUDED."config",
        "version" = "certificate_templates"."version" + 1,
        "is_default" = EXCLUDED."is_default",
        "is_reviewed" = EXCLUDED."is_reviewed",
        "updated_at" = CURRENT_TIMESTAMP
      RETURNING "id"::text, "version"
    `;
    const row = upserted[0];
    return {
      id: row?.id ?? id,
      certificateType: input.certificateType,
      name: input.name,
      version: row?.version ?? 1,
    };
  });
}

export async function draftStudentCertificate(studentId: string, rawInput: unknown) {
  const parsed = certificateDraftSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Certificate draft payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  return runStudentTransaction("students.issue_certificate", async (tx, scope) => {
    const stu = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const [schRows, enrRows, guardianRows] = await Promise.all([
      tx.$queryRaw<Array<{ name: string; school_code: string }>>`
        SELECT "name", "school_code" FROM "schools" WHERE "id" = ${scope.schoolId}::uuid LIMIT 1
      `,
      tx.$queryRaw<
        Array<{ class_name: string; section_name: string | null; session_name: string | null }>
      >`
        SELECT e."class_name", e."section_name", ses."name" AS "session_name"
        FROM "student_enrollments" e
        LEFT JOIN "academic_sessions" ses ON ses."id" = e."academic_session_id" AND ses."school_id" = e."school_id"
        WHERE e."student_id" = ${studentId}::uuid AND e."school_id" = ${scope.schoolId}::uuid
        ORDER BY (CASE WHEN e."status"::text = 'ACTIVE' THEN 0 ELSE 1 END), e."created_at" DESC LIMIT 1
      `,
      tx.$queryRaw<Array<{ full_name: string }>>`
        SELECT sg."full_name"
        FROM "student_guardian_relationships" sgr
        INNER JOIN "student_guardians" sg ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
        WHERE sgr."student_id" = ${studentId}::uuid AND sgr."school_id" = ${scope.schoolId}::uuid
        ORDER BY sgr."is_primary_contact" DESC LIMIT 1
      `,
    ]);

    const school = schRows[0] ?? { name: "School", school_code: "SCH" };
    const enr = enrRows[0];
    const year = new Date().getUTCFullYear();
    const draftNum = `DRAFT-${year}-${randomUUID().slice(0, 6).toUpperCase()}`;

    const defaultBody =
      input.customBodyText?.trim() ||
      `This is to certify that ${stu.preferred_display_name} (Admission No: ${stu.admission_number}) is recorded as a student of ${school.name}${enr?.class_name ? ` in ${enr.class_name}` : ""}.`;

    const snapshot: StudentCertificateSnapshot = {
      certificateNumber: draftNum,
      certificateType: input.certificateType,
      schoolName: school.name,
      schoolCode: school.school_code,
      branchName: stu.branch_name,
      studentName: stu.preferred_display_name,
      admissionNumber: stu.admission_number,
      dateOfBirth:
        stu.date_of_birth instanceof Date
          ? stu.date_of_birth.toISOString().slice(0, 10)
          : stu.date_of_birth
            ? String(stu.date_of_birth).slice(0, 10)
            : null,
      academicSessionName: enr?.session_name ?? null,
      className: enr?.class_name ?? null,
      sectionName: enr?.section_name ?? null,
      guardianPrimaryName: guardianRows[0]?.full_name ?? null,
      admissionDate:
        stu.admission_date instanceof Date
          ? stu.admission_date.toISOString().slice(0, 10)
          : String(stu.admission_date).slice(0, 10),
      issuedAt: new Date().toISOString().slice(0, 10),
      signatoryTitle: input.signatoryTitle,
      signatoryName: input.signatoryName ?? null,
      remarks: input.remarks ?? null,
      bodyText: defaultBody,
    };

    const certId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "student_certificates" (
        "id", "school_id", "student_id", "certificate_type", "certificate_number",
        "status", "issued_snapshot", "signatory_name", "signatory_title"
      ) VALUES (
        ${certId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
        ${input.certificateType}::"StudentCertificateType", ${draftNum},
        'DRAFT'::"StudentCertificateStatus", ${JSON.stringify(snapshot)}::jsonb,
        ${input.signatoryName ?? ""}, ${input.signatoryTitle}
      )
    `;

    return { certificateId: certId, status: "DRAFT", snapshot };
  });
}

export async function transitionStudentCertificate(certificateId: string, rawInput: unknown) {
  const parsed = certificateActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Certificate workflow action is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;
  const requiredPerm =
    input.action === "APPROVE" || input.action === "CANCEL"
      ? "students.approve_certificate"
      : "students.issue_certificate";

  return runStudentTransaction(requiredPerm, async (tx, scope) => {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        student_id: string;
        certificate_type: string;
        certificate_number: string;
        status: string;
        issued_snapshot: StudentCertificateSnapshot;
        signatory_name: string;
        signatory_title: string;
      }>
    >`
      SELECT "id"::text, "student_id"::text, "certificate_type"::text, "certificate_number",
             "status"::text, "issued_snapshot", "signatory_name", "signatory_title"
      FROM "student_certificates"
      WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      FOR UPDATE
    `;
    const cert = rows[0];
    if (!cert)
      throw new StudentServiceError("Certificate record not found.", 404, "CERTIFICATE_NOT_FOUND");
    await loadAuthorizedStudentRowInTx(tx, scope, cert.student_id);

    if (input.action === "APPROVE") {
      if (cert.status !== "DRAFT")
        throw new StudentServiceError("Only DRAFT certificates can be approved.", 409, "CONFLICT");
      await tx.$executeRaw`
        UPDATE "student_certificates"
        SET "status" = 'APPROVED'::"StudentCertificateStatus", "approved_by_user_id" = ${scope.actorId}::uuid, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      return { certificateId, status: "APPROVED" };
    }

    if (input.action === "CANCEL") {
      if (cert.status === "CANCELLED" || cert.status === "SUPERSEDED") {
        throw new StudentServiceError(
          "Certificate is already cancelled or superseded.",
          409,
          "CONFLICT",
        );
      }
      await tx.$executeRaw`
        UPDATE "student_certificates"
        SET "status" = 'CANCELLED'::"StudentCertificateStatus",
            "cancellation_reason" = ${input.reason ?? "Cancelled by authorized staff"},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      return { certificateId, status: "CANCELLED" };
    }

    if (input.action === "REISSUE") {
      if (cert.status !== "ISSUED" && cert.status !== "CANCELLED") {
        throw new StudentServiceError(
          "Only issued or cancelled certificates can be reissued.",
          409,
          "CONFLICT",
        );
      }
      await tx.$executeRaw`
        UPDATE "student_certificates"
        SET "status" = 'SUPERSEDED'::"StudentCertificateStatus",
            "cancellation_reason" = ${input.reason ?? "Superseded for reissuance"},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      const replacementId = randomUUID();
      const draftNum = `REISSUE-${new Date().getUTCFullYear()}-${randomUUID().slice(0, 6).toUpperCase()}`;
      await tx.$executeRaw`
        INSERT INTO "student_certificates" (
          "id", "school_id", "student_id", "certificate_type", "certificate_number",
          "status", "issued_snapshot", "signatory_name", "signatory_title", "reissued_from_id"
        ) VALUES (
          ${replacementId}::uuid, ${scope.schoolId}::uuid, ${cert.student_id}::uuid,
          ${cert.certificate_type}::"StudentCertificateType", ${draftNum},
          'APPROVED'::"StudentCertificateStatus", ${JSON.stringify(cert.issued_snapshot)}::jsonb,
          ${cert.signatory_name}, ${cert.signatory_title}, ${certificateId}::uuid
        )
      `;
      return { certificateId: replacementId, supersededId: certificateId, status: "APPROVED" };
    }

    // ISSUE action: allocate immutable number, render PDF, save privately
    if (cert.status !== "APPROVED") {
      throw new StudentServiceError(
        "Certificate must be APPROVED before official issuance.",
        409,
        "APPROVAL_REQUIRED",
      );
    }

    const year = new Date().getUTCFullYear();
    const numRes = await nextTenantNumber(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      { seriesKey: `STU_CERT_${year}`, prefix: `CERT-${year}-`, padding: 4 },
    );
    const issuedDate = new Date().toISOString().slice(0, 10);
    const immutableSnapshot: StudentCertificateSnapshot = {
      ...cert.issued_snapshot,
      certificateNumber: numRes,
      issuedAt: issuedDate,
    };

    const pdfBuffer = await generateStudentCertificatePdf(immutableSnapshot);
    const { storageKey, fileId } = createStudentPrivateStorageKey(
      scope.schoolId,
      cert.student_id,
      "certificates",
    );
    const diskPath = resolveStudentPrivateStoragePath(
      getStorageRoot(),
      scope.schoolId,
      cert.student_id,
      "certificates",
      fileId,
    );
    await ensureStorageDirectory(diskPath.replace(/[/\\][^/\\]+$/, ""), getStorageRoot());
    await writeFile(diskPath, pdfBuffer);

    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "category", "visibility", "original_filename",
        "mime_type", "size_bytes", "checksum_sha256", "storage_key", "lifecycle_status", "updated_at"
      ) VALUES (
        ${fileId}::uuid, ${scope.schoolId}::uuid, 'CERTIFICATES'::"FileCategory", 'PRIVATE'::"FileVisibility",
        ${`${numRes}.pdf`}, 'application/pdf', ${pdfBuffer.byteLength},
        ${createHash("sha256").update(pdfBuffer).digest("hex")}, ${storageKey}, 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
      )
    `;

    await tx.$executeRaw`
      UPDATE "student_certificates"
      SET "certificate_number" = ${numRes},
          "status" = 'ISSUED'::"StudentCertificateStatus",
          "issued_snapshot" = ${JSON.stringify(immutableSnapshot)}::jsonb,
          "pdf_file_asset_id" = ${fileId}::uuid,
          "issued_date" = ${issuedDate}::date,
          "issued_by_user_id" = ${scope.actorId}::uuid,
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${certificateId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "STUDENT_CERTIFICATE_ISSUED",
        entityType: "Student",
        entityId: cert.student_id,
        metadata: { certNumber: numRes, certType: cert.certificate_type },
      },
    );

    return {
      certificateId,
      certificateNumber: numRes,
      status: "ISSUED",
      pdfFileAssetId: fileId,
      pdfBase64: pdfBuffer.toString("base64"),
    };
  });
}

export async function listSchoolStudentIdCards(limit = 50) {
  return runStudentTransaction("students.view", async (tx, scope) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT ic."id"::text, ic."student_id"::text, s."preferred_display_name", s."admission_number",
             ic."card_number", ic."qr_reference_code", ic."status", ic."pdf_file_asset_id"::text, ic."issued_at", ic."expires_at"
      FROM "student_identity_cards" ic
      INNER JOIN "students" s ON s."id" = ic."student_id" AND s."school_id" = ic."school_id"
      WHERE ic."school_id" = ${scope.schoolId}::uuid
        AND (${scope.hasSchoolWideAccess} OR s."current_branch_id"::text = ANY(${scope.authorizedBranchIds}::text[]))
      ORDER BY ic."issued_at" DESC
      LIMIT ${Math.min(Math.max(limit, 1), 100)}
    `;
  });
}

export async function listSchoolStudentCertificates(limit = 50) {
  return runStudentTransaction("students.view", async (tx, scope) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT sc."id"::text, sc."student_id"::text, s."preferred_display_name", s."admission_number",
             sc."certificate_type"::text, sc."certificate_number", sc."status"::text,
             sc."signatory_name", sc."signatory_title", sc."pdf_file_asset_id"::text, sc."issued_date", sc."created_at"
      FROM "student_certificates" sc
      INNER JOIN "students" s ON s."id" = sc."student_id" AND s."school_id" = sc."school_id"
      WHERE sc."school_id" = ${scope.schoolId}::uuid
        AND (${scope.hasSchoolWideAccess} OR s."current_branch_id"::text = ANY(${scope.authorizedBranchIds}::text[]))
      ORDER BY sc."created_at" DESC
      LIMIT ${Math.min(Math.max(limit, 1), 100)}
    `;
  });
}
