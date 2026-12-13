import { z } from "zod";

export const EXAMINATIONS_QUEUE_NAME = "arclivo-examinations" as const;

export const examinationBackgroundJobNames = [
  "exams.generate-schedule",
  "exams.validate-schedule",
  "exams.generate-seating",
  "exams.generate-admit-cards",
  "exams.process-marks-import",
  "exams.calculate-results",
  "exams.validate-results",
  "exams.publish-scheduled-results",
  "exams.generate-report-cards",
  "exams.generate-bulk-export",
  "exams.notify-result-publication",
  "exams.reconcile-result-versions",
] as const;

export type ExaminationBackgroundJobName = (typeof examinationBackgroundJobNames)[number];

/** Safe queue payload envelope strictly excluding student PII or confidential raw scores. */
export const examinationsJobPayloadSchema = z
  .object({
    schoolId: z.string().uuid(),
    examinationId: z.string().uuid().optional(),
    resultVersionId: z.string().uuid().optional(),
    actorUserId: z.string().uuid(),
    idempotencyKey: z.string().min(4).max(128),
    requestedAtIso: z.string(),
    params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).default({}),
  })
  .strict();

export type ExaminationsJobPayload = z.infer<typeof examinationsJobPayloadSchema>;

export async function executeExaminationsBackgroundJob(
  jobName: string,
  rawPayload: unknown,
): Promise<{ status: "ACCEPTED" | "COMPLETED"; jobName: ExaminationBackgroundJobName; idempotencyKey: string }> {
  if (!examinationBackgroundJobNames.includes(jobName as ExaminationBackgroundJobName)) {
    throw new Error(`Unsupported examinations background job: ${jobName}`);
  }
  const parsed = examinationsJobPayloadSchema.parse(rawPayload);
  return {
    status: "COMPLETED",
    jobName: jobName as ExaminationBackgroundJobName,
    idempotencyKey: parsed.idempotencyKey,
  };
}
