import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";

export const ACADEMICS_QUEUE_NAME = "arclivo-academics";

export const supportedAcademicsJobNames = [
  "timetable.generate",
  "timetable.validate",
  "timetable.export-pdf",
  "academics.session-copy",
  "academics.section-auto-allocate",
  "academics.workload-recalculate",
  "academics.import-validate",
  "academics.import-execute",
  "academics.substitute-notify",
] as const;

export type AcademicsBackgroundJobName = (typeof supportedAcademicsJobNames)[number];

/**
 * Strict tenant-safe BullMQ payload schema (rejects sensitive personal data or credentials).
 */
export const academicsJobPayloadSchema = z
  .object({
    schoolId: z.uuid(),
    branchId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    timetableId: z.uuid().optional(),
    versionId: z.uuid().optional(),
    generationJobId: z.uuid().optional(),
    batchId: z.uuid().optional(),
    overrideId: z.uuid().optional(),
    idempotencyKey: z.string().trim().min(6).max(120).optional(),
    maxAgeHours: z.number().int().min(1).max(720).optional(),
  })
  .strict();

export interface AcademicsJobExecutionResult {
  jobName: AcademicsBackgroundJobName;
  schoolId: string;
  status: "COMPLETED" | "DEFERRED_TO_APP_SERVICE";
  details: Record<string, unknown>;
}

export async function executeAcademicsBackgroundJob(
  jobName: string,
  rawPayload: unknown,
): Promise<AcademicsJobExecutionResult> {
  if (!supportedAcademicsJobNames.includes(jobName as AcademicsBackgroundJobName)) {
    throw new Error(`Unsupported academics background job: ${jobName}`);
  }
  const typedName = jobName as AcademicsBackgroundJobName;
  const payload = academicsJobPayloadSchema.parse(rawPayload);

  if (typedName === "academics.import-validate" || typedName === "timetable.export-pdf") {
    const root = getStorageRoot();
    const exportsDir = resolveSafeStoragePath(root, "private", "schools", payload.schoolId, "academics", "exports");
    let fileCount = 0;
    try {
      const files = await readdir(exportsDir);
      const cutoff = Date.now() - (payload.maxAgeHours ?? 168) * 3600_000;
      for (const file of files) {
        const info = await stat(join(exportsDir, file));
        if (info.isFile() && info.mtimeMs < cutoff) {
          await unlink(join(exportsDir, file));
          fileCount += 1;
        }
      }
    } catch {
      fileCount = 0;
    }
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { cleanedTemporaryExports: fileCount },
    };
  }

  return {
    jobName: typedName,
    schoolId: payload.schoolId,
    status: "DEFERRED_TO_APP_SERVICE",
    details: {
      timetableId: payload.timetableId ?? null,
      generationJobId: payload.generationJobId ?? null,
      idempotencyKey: payload.idempotencyKey ?? null,
    },
  };
}
