import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";

export const ATTENDANCE_QUEUE_NAME = "arclivo-attendance";

export const supportedAttendanceJobNames = [
  "attendance.generate-daily-sessions",
  "attendance.calculate-daily-summary",
  "attendance.reconcile-device-events",
  "attendance.process-import",
  "attendance.generate-export",
  "attendance.check-unsubmitted",
  "attendance.send-absence-alert",
  "attendance.finalize-period",
  "leave.calculate-accrual",
  "leave.process-carry-forward",
  "leave.process-expiration",
  "leave.send-approval-reminder",
  "leave.reconcile-attendance",
  "leave.create-substitution-requirement",
] as const;

export type AttendanceBackgroundJobName = (typeof supportedAttendanceJobNames)[number];

/**
 * Rejects secrets, medical notes, or raw device keys inside BullMQ payloads.
 */
export const attendanceJobPayloadSchema = z
  .object({
    schoolId: z.uuid(),
    branchId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    yearMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    batchId: z.uuid().optional(),
    entityId: z.uuid().optional(),
    idempotencyKey: z.string().trim().min(6).max(140).optional(),
    maxAgeHours: z.number().int().min(1).max(720).optional(),
  })
  .strict();

export interface AttendanceJobExecutionResult {
  jobName: AttendanceBackgroundJobName;
  schoolId: string;
  status: "COMPLETED" | "DEFERRED_TO_APP_SERVICE";
  details: Record<string, unknown>;
}

export async function executeAttendanceBackgroundJob(
  jobName: string,
  rawPayload: unknown,
): Promise<AttendanceJobExecutionResult> {
  if (!supportedAttendanceJobNames.includes(jobName as AttendanceBackgroundJobName)) {
    throw new Error(`Unsupported attendance/leave background job: ${jobName}`);
  }
  const typedName = jobName as AttendanceBackgroundJobName;
  const payload = attendanceJobPayloadSchema.parse(rawPayload);

  if (typedName === "attendance.generate-export") {
    const root = getStorageRoot();
    const dir = resolveSafeStoragePath(root, "private", "schools", payload.schoolId, "attendance", "exports");
    let cleaned = 0;
    try {
      const files = await readdir(dir);
      const cutoff = Date.now() - (payload.maxAgeHours ?? 168) * 3600_000;
      for (const file of files) {
        const info = await stat(join(dir, file));
        if (info.isFile() && info.mtimeMs < cutoff) {
          await unlink(join(dir, file));
          cleaned += 1;
        }
      }
    } catch {
      cleaned = 0;
    }
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { cleanedExpiredExports: cleaned },
    };
  }

  return {
    jobName: typedName,
    schoolId: payload.schoolId,
    status: "DEFERRED_TO_APP_SERVICE",
    details: {
      branchId: payload.branchId ?? null,
      yearMonth: payload.yearMonth ?? null,
      idempotencyKey: payload.idempotencyKey ?? null,
    },
  };
}
