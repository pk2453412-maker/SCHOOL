import "server-only";
import { readFile } from "node:fs/promises";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  getStorageRoot,
  resolveEmployeePrivateStoragePath,
  type EmployeePrivateBucket,
} from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { HrmsServiceError, recordHrmsAudit } from "./hrms-auth";

const ALLOWED_EMPLOYEE_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

interface OwnEmployeeScope {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  employeeId: string;
}

async function withOwnEmployeeIdentity<T>(
  callback: (tx: Prisma.TransactionClient, scope: OwnEmployeeScope) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new HrmsServiceError("A verified school membership is required.", 401, "UNAUTHENTICATED");
  }
  const workspace = await getSchoolWorkspaceContext();
  if (!workspace || workspace.schoolId !== actor.schoolId) {
    throw new HrmsServiceError(
      "An active school workspace is required.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const link = await tx.employeeAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { employeeId: true },
      });
      if (!link) {
        throw new HrmsServiceError(
          "No active employee identity is linked to this membership.",
          403,
          "EMPLOYEE_LINK_REQUIRED",
        );
      }
      return callback(tx, {
        schoolId: actor.schoolId!,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        employeeId: link.employeeId,
      });
    },
  );
}

export async function listOwnEmployeePortalDocuments() {
  return withOwnEmployeeIdentity(async (tx, scope) => {
    const documents = await tx.$queryRaw<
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
      SELECT d."id"::text, d."title", d."category"::text,
             d."verification_status"::text AS "status", d."created_at"::text,
             f."id"::text AS "file_asset_id", f."original_filename"
      FROM "employee_documents" d
      INNER JOIN "file_assets" f ON f."id" = d."file_asset_id" AND f."school_id" = d."school_id"
      WHERE d."school_id" = ${scope.schoolId}::uuid AND d."employee_id" = ${scope.employeeId}::uuid
        AND d."is_archived" = false AND f."visibility" = 'PRIVATE'::"FileVisibility"
        AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
      ORDER BY d."created_at" DESC
      LIMIT 100
    `;
    return {
      documents: documents.map((document) => ({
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

export async function readOwnEmployeePortalDocument(documentId: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(documentId)
  ) {
    throw new HrmsServiceError("Invalid document identifier.", 400, "INVALID_DOCUMENT_ID");
  }
  return withOwnEmployeeIdentity(async (tx, scope) => {
    const rows = await tx.$queryRaw<
      Array<{ id: string; storage_key: string; original_filename: string; mime_type: string }>
    >`
      SELECT f."id"::text, f."storage_key", f."original_filename", f."mime_type"
      FROM "employee_documents" d
      INNER JOIN "file_assets" f ON f."id" = d."file_asset_id" AND f."school_id" = d."school_id"
      WHERE d."id" = ${documentId}::uuid AND d."school_id" = ${scope.schoolId}::uuid
        AND d."employee_id" = ${scope.employeeId}::uuid AND d."is_archived" = false
        AND f."visibility" = 'PRIVATE'::"FileVisibility" AND f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"
      LIMIT 1
    `;
    const file = rows[0];
    if (!file) {
      throw new HrmsServiceError(
        "Authorized private employee document was not found.",
        404,
        "DOCUMENT_NOT_FOUND",
      );
    }
    if (!ALLOWED_EMPLOYEE_DOCUMENT_MIMES.has(file.mime_type)) {
      throw new HrmsServiceError(
        "This employee document type cannot be downloaded from the portal.",
        415,
        "UNSUPPORTED_DOCUMENT_TYPE",
      );
    }

    const segments = file.storage_key.split("/");
    const expected = ["private", "schools", scope.schoolId, "employees", scope.employeeId];
    if (
      segments.length !== 7 ||
      segments.slice(0, expected.length).some((segment, index) => segment !== expected[index])
    ) {
      throw new HrmsServiceError(
        "The private document storage reference is invalid.",
        404,
        "FILE_NOT_FOUND",
      );
    }
    const buffer = await readFile(
      resolveEmployeePrivateStoragePath(
        getStorageRoot(),
        scope.schoolId,
        scope.employeeId,
        segments[5] as EmployeePrivateBucket,
        segments[6]!,
      ),
    ).catch(() => null);
    if (!buffer) {
      throw new HrmsServiceError(
        "Private employee document is missing from storage.",
        404,
        "FILE_MISSING",
      );
    }
    await recordHrmsAudit(tx, scope, {
      action: "EMPLOYEE_DOCUMENT_DOWNLOADED",
      entityType: "FileAsset",
      entityId: file.id,
    });
    return { buffer, mimeType: file.mime_type, fileName: file.original_filename };
  });
}
