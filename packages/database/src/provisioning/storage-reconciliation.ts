import "server-only";
import { z } from "zod";
import { ensureSchoolStorageDirectories, getStorageRoot } from "@arclivo/storage";
import type { PrismaClient } from "../../generated/client/client";

export async function reconcileSchoolStorage(
  platformAdminPrisma: PrismaClient,
  schoolId: string,
  root = getStorageRoot(),
): Promise<{ schoolId: string; storageStatus: "READY"; attempts: number }> {
  const validatedSchoolId = z.uuid().parse(schoolId);
  const request = await platformAdminPrisma.provisioningRequest.findUnique({
    where: { schoolId: validatedSchoolId },
    select: { id: true, storageAttempts: true },
  });
  if (!request) {
    throw new Error("No provisioning request exists for this school");
  }

  const updatedRequest = await platformAdminPrisma.provisioningRequest.update({
    where: { id: request.id },
    data: {
      storageStatus: "PENDING",
      storageAttempts: { increment: 1 },
      storageLastAttemptAt: new Date(),
      storageErrorCode: null,
    },
    select: { storageAttempts: true },
  });

  try {
    await ensureSchoolStorageDirectories(root, validatedSchoolId);
  } catch (error) {
    await platformAdminPrisma.provisioningRequest.update({
      where: { id: request.id },
      data: {
        storageStatus: "FAILED",
        storageErrorCode: "STORAGE_INITIALIZATION_FAILED",
      },
    });
    throw error;
  }

  await platformAdminPrisma.provisioningRequest.update({
    where: { id: request.id },
    data: {
      storageStatus: "READY",
      storageErrorCode: null,
    },
  });
  return {
    schoolId: validatedSchoolId,
    storageStatus: "READY",
    attempts: updatedRequest.storageAttempts,
  };
}
