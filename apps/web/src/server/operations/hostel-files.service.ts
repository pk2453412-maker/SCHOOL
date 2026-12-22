import "server-only";
import { randomUUID } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { authorizeSchoolPermissionInTransaction } from "@arclivo/permissions/server";
import {
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveSafeStoragePath,
  sanitizeFilename,
} from "@arclivo/storage";
import { hostelRecordPermissions, type HostelRecordKind } from "@arclivo/operations/hostel";
import { assertHostelAccess } from "./hostel-access";
import {
  OperationsServiceError,
  runOperationsTransaction,
  type OperationsTransactionScope,
} from "./operations-auth";

const mimeType = z.enum(["image/jpeg", "image/png", "application/pdf"]);
const id = z.string().uuid();
const maxBytes = 3 * 1024 * 1024;

async function authorizeAttachment(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  recordId: string,
) {
  const record = await tx.hostelWorkspaceRecord.findFirst({
    where: { id: recordId, schoolId: scope.schoolId },
  });
  if (!record)
    throw new OperationsServiceError("Hostel record not found.", 404, "RECORD_NOT_FOUND");
  const permission = hostelRecordPermissions[record.kind as HostelRecordKind];
  if (!permission)
    throw new OperationsServiceError(
      "Attachments are unavailable for this record.",
      400,
      "ATTACHMENT_UNSUPPORTED",
    );
  const access = await assertHostelAccess(
    tx,
    scope,
    permission,
    record.hostelId,
    record.roomId,
    !record.roomId,
  );
  const branchId = access.hostels.find((hostel) => hostel.id === record.hostelId)!.branchId;
  const decision = await authorizeSchoolPermissionInTransaction(tx, {
    actor: scope.actor,
    permission,
    branchId: branchId ?? undefined,
  });
  if (!decision.allowed || (record.independentReview && access.restricted))
    throw new OperationsServiceError("This attachment is restricted.", 403, "ATTACHMENT_FORBIDDEN");
  return { record, branchId };
}

function storagePrefix(schoolId: string, recordId: string) {
  return ["private", "schools", schoolId, "hostel", recordId];
}

export async function uploadHostelAttachment(raw: unknown) {
  const input = z
    .object({
      recordId: id,
      fileName: z.string().min(1).max(200),
      mimeType,
      base64Data: z.string().min(4).max(4_194_304),
    })
    .strict()
    .parse(raw);
  const bytes = Buffer.from(input.base64Data, "base64");
  if (bytes.length > maxBytes || !inspectUploadedFileSignature(input.mimeType, bytes).valid) {
    throw new OperationsServiceError(
      "Upload a valid JPG, PNG or PDF under 3 MB.",
      400,
      "INVALID_ATTACHMENT",
    );
  }
  let createdPath: string | undefined;
  try {
    return await runOperationsTransaction("hostel.view", async (tx, scope) => {
      const { branchId } = await authorizeAttachment(tx, scope, input.recordId);
      const assetId = randomUUID();
      const storageParts = [...storagePrefix(scope.schoolId, input.recordId), assetId];
      const storageRoot = getStorageRoot();
      const path = resolveSafeStoragePath(storageRoot, ...storageParts);
      await ensureStorageDirectory(dirname(path), storageRoot);
      await writeFile(path, bytes, { flag: "wx" });
      createdPath = path;
      const asset = await tx.fileAsset.create({
        data: {
          id: assetId,
          schoolId: scope.schoolId,
          branchId,
          originalFilename: sanitizeFilename(input.fileName),
          storageKey: storageParts.join("/"),
          mimeType: input.mimeType,
          sizeBytes: BigInt(bytes.length),
          visibility: "PRIVATE",
          category: "DOCUMENTS",
          lifecycleStatus: "ACTIVE",
        },
        select: { id: true, originalFilename: true, mimeType: true },
      });
      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          actorId: scope.actor.userId,
          actorMembershipId: scope.actor.membershipId!,
        },
        {
          action: "HOSTEL_ATTACHMENT_UPLOADED",
          entityType: "FileAsset",
          entityId: asset.id,
          metadata: { recordId: input.recordId },
        },
      );
      return asset;
    });
  } catch (error) {
    if (createdPath) await unlink(createdPath).catch(() => {});
    throw error;
  }
}

export async function readHostelAttachments(raw: unknown) {
  const input = z.object({ recordId: id, fileId: id.optional() }).parse(raw);
  return runOperationsTransaction("hostel.view", async (tx, scope) => {
    await authorizeAttachment(tx, scope, input.recordId);
    const prefix = storagePrefix(scope.schoolId, input.recordId);
    const where = {
      schoolId: scope.schoolId,
      storageKey: { startsWith: prefix.join("/") + "/" },
      lifecycleStatus: "ACTIVE" as const,
    };
    const select = { id: true, originalFilename: true, mimeType: true } as const;
    if (!input.fileId)
      return {
        files: await tx.fileAsset.findMany({
          where,
          select,
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      };
    const file = await tx.fileAsset.findFirst({ where: { ...where, id: input.fileId }, select });
    if (!file) throw new OperationsServiceError("Attachment not found.", 404, "FILE_NOT_FOUND");
    const bytes = await readFile(resolveSafeStoragePath(getStorageRoot(), ...prefix, file.id));
    return { file, base64Data: bytes.toString("base64") };
  });
}
