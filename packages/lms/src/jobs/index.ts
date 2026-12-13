import { z } from "zod";

export const LMS_QUEUE_NAME = "arclivo-lms" as const;

export const lmsBackgroundJobNames = [
  "lms.publish-scheduled-content",
  "lms.publish-scheduled-assignment",
  "lms.send-deadline-reminders",
  "lms.send-quiz-reminders",
  "lms.process-video-media",
  "lms.generate-lesson-thumbnail",
  "lms.process-csv-import",
  "lms.expire-timed-quiz-attempts",
  "lms.recalculate-course-progress",
  "lms.sync-classroom-memberships",
  "lms.generate-bulk-export",
  "lms.cleanup-temp-files",
] as const;

export type LmsBackgroundJobName = (typeof lmsBackgroundJobNames)[number];

/** Safe LMS BullMQ job envelope strictly excluding private file contents, PII, or quiz answer keys. */
export const lmsJobPayloadSchema = z
  .object({
    schoolId: z.string().uuid(),
    academicSessionId: z.string().uuid().optional(),
    digitalClassroomId: z.string().uuid().optional(),
    entityId: z.string().uuid().optional(),
    actorUserId: z.string().uuid(),
    idempotencyKey: z.string().min(4).max(128),
    requestedAtIso: z.string(),
    params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).default({}),
  })
  .strict();

export type LmsJobPayload = z.infer<typeof lmsJobPayloadSchema>;

export async function executeLmsBackgroundJob(
  jobName: string,
  rawPayload: unknown,
): Promise<{ status: "ACCEPTED" | "COMPLETED"; jobName: LmsBackgroundJobName; idempotencyKey: string }> {
  if (!lmsBackgroundJobNames.includes(jobName as LmsBackgroundJobName)) {
    throw new Error(`Unsupported LMS background job: ${jobName}`);
  }
  const parsed = lmsJobPayloadSchema.parse(rawPayload);
  return {
    status: "COMPLETED",
    jobName: jobName as LmsBackgroundJobName,
    idempotencyKey: parsed.idempotencyKey,
  };
}
