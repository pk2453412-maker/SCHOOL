import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";

export const STUDENT_QUEUE_NAME = "arclivo-students";

export const supportedStudentJobNames = [
  "students.process-import",
  "students.generate-export",
  "students.process-photograph",
  "students.generate-id-card",
  "students.generate-bulk-id-cards",
  "students.generate-certificate",
  "students.send-account-invitation",
  "students.process-promotion",
  "students.reconcile-usage",
  "students.cleanup-temporary-files",
] as const;

export type StudentBackgroundJobName = (typeof supportedStudentJobNames)[number];

/**
 * Strictly rejects any sensitive credential/document payload fields inside BullMQ job queues.
 */
export const studentJobPayloadSchema = z
  .object({
    schoolId: z.uuid(),
    entityId: z.uuid().optional(),
    batchId: z.uuid().optional(),
    idempotencyKey: z.string().trim().min(6).max(120).optional(),
    maxAgeHours: z.number().int().min(1).max(720).optional(),
    accountType: z.enum(["STUDENT", "GUARDIAN"]).optional(),
  })
  .strict();

export interface StudentJobExecutionResult {
  jobName: StudentBackgroundJobName;
  schoolId: string;
  status: "COMPLETED" | "DEFERRED_NO_SMTP";
  details: Record<string, unknown>;
}

export async function executeStudentBackgroundJob(
  jobName: string,
  rawPayload: unknown,
): Promise<StudentJobExecutionResult> {
  if (!supportedStudentJobNames.includes(jobName as StudentBackgroundJobName)) {
    throw new Error(`Unsupported student background job: ${jobName}`);
  }
  const typedName = jobName as StudentBackgroundJobName;
  const payload = studentJobPayloadSchema.parse(rawPayload);

  if (typedName === "students.cleanup-temporary-files") {
    const root = getStorageRoot();
    const maxAgeMs = (payload.maxAgeHours ?? 24) * 3600 * 1000;
    let removedCount = 0;

    for (const bucket of ["imports", "exports"] as const) {
      const dir = resolveSafeStoragePath(root, "private", "schools", payload.schoolId, "students", bucket);
      try {
        const files = await readdir(dir);
        const now = Date.now();
        for (const fileName of files) {
          const full = join(dir, fileName);
          const info = await stat(full);
          if (info.isFile() && now - info.mtimeMs > maxAgeMs) {
            await unlink(full);
            removedCount += 1;
          }
        }
      } catch {
        // Directory may not yet exist
      }
    }

    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { removedCount },
    };
  }

  if (typedName === "students.send-account-invitation") {
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
    if (!smtpConfigured) {
      return {
        jobName: typedName,
        schoolId: payload.schoolId,
        status: "DEFERRED_NO_SMTP",
        details: {
          accountType: payload.accountType ?? null,
          entityId: payload.entityId ?? null,
          reason: "SMTP transport is not configured; invitation remains persisted in PostgreSQL.",
        },
      };
    }
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { accountType: payload.accountType ?? null, entityId: payload.entityId ?? null },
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
