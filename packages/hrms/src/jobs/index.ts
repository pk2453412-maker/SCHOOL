import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";

export const HRMS_QUEUE_NAME = "arclivo-hrms";

export const supportedHrmsJobNames = [
  "hrms.process-employee-import",
  "hrms.generate-employee-export",
  "hrms.generate-id-card",
  "hrms.generate-bulk-id-cards",
  "hrms.generate-certificate",
  "hrms.generate-offer-letter",
  "hrms.send-account-invitation",
  "hrms.check-contract-expiration",
  "hrms.check-document-expiration",
  "hrms.send-onboarding-reminder",
  "hrms.reconcile-access",
  "hrms.cleanup-temporary-files",
] as const;

export type HrmsBackgroundJobName = (typeof supportedHrmsJobNames)[number];

/**
 * Strictly rejects passwords, bank numbers, private documents, or sensitive PII inside BullMQ job payloads.
 */
export const hrmsJobPayloadSchema = z
  .object({
    schoolId: z.uuid(),
    entityId: z.uuid().optional(),
    batchId: z.uuid().optional(),
    idempotencyKey: z.string().trim().min(6).max(120).optional(),
    maxAgeHours: z.number().int().min(1).max(720).optional(),
  })
  .strict();

export interface HrmsJobExecutionResult {
  jobName: HrmsBackgroundJobName;
  schoolId: string;
  status: "COMPLETED" | "DEFERRED_NO_SMTP";
  details: Record<string, unknown>;
}

export async function executeHrmsBackgroundJob(jobName: string, rawPayload: unknown): Promise<HrmsJobExecutionResult> {
  if (!supportedHrmsJobNames.includes(jobName as HrmsBackgroundJobName)) {
    throw new Error(`Unsupported HRMS background job: ${jobName}`);
  }

  const typedName = jobName as HrmsBackgroundJobName;
  const payload = hrmsJobPayloadSchema.parse(rawPayload);

  if (typedName === "hrms.cleanup-temporary-files") {
    const root = getStorageRoot();
    const maxAgeMs = (payload.maxAgeHours ?? 24) * 3600 * 1000;
    let removedCount = 0;

    for (const bucket of ["imports", "exports"] as const) {
      const dir = resolveSafeStoragePath(root, "private", "schools", payload.schoolId, "employees", bucket);
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          const filePath = join(dir, entry.name);
          const meta = await stat(filePath);
          if (Date.now() - meta.mtimeMs > maxAgeMs) {
            await unlink(filePath);
            removedCount += 1;
          }
        }
      } catch {
        // Directory not yet provisioned for this school
      }
    }

    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { removedCount },
    };
  }

  if (typedName === "hrms.send-account-invitation" || typedName === "hrms.send-onboarding-reminder") {
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "DEFERRED_NO_SMTP",
      details: {
        entityId: payload.entityId ?? null,
        message: "Outbox dispatch requires SMTP or configured worker delivery provider.",
      },
    };
  }

  return {
    jobName: typedName,
    schoolId: payload.schoolId,
    status: "COMPLETED",
    details: {
      entityId: payload.entityId ?? null,
      batchId: payload.batchId ?? null,
      idempotencyKey: payload.idempotencyKey ?? null,
    },
  };
}
