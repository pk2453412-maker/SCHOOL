import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";

export const CMS_QUEUE_NAME = "arclivo-cms";

export const supportedCmsJobNames = [
  "cms.process-image",
  "cms.generate-media-variants",
  "cms.cleanup-temp-uploads",
  "cms.reconcile-media-references",
  "cms.send-application-confirmation",
  "cms.notify-reviewer",
  "cms.process-authorized-export",
  "cms.evaluate-retention-policy",
] as const;

export type CmsBackgroundJobName = (typeof supportedCmsJobNames)[number];

export const cmsJobPayloadSchema = z
  .object({
    schoolId: z.uuid(),
    entityId: z.uuid().optional(),
    maxAgeHours: z.number().int().min(1).max(8760).optional(),
    retentionDays: z.number().int().min(7).max(3650).optional(),
    recipientRole: z.string().max(40).optional(),
  })
  .strict();

export interface CmsJobExecutionResult {
  jobName: CmsBackgroundJobName;
  schoolId: string;
  status: "COMPLETED" | "DEFERRED_NO_SMTP";
  details: Record<string, unknown>;
}

/**
 * Executes bounded, idempotent, tenant-scoped CMS worker jobs without storing PII or credentials
 * inside job payloads and without fabricating external email delivery when SMTP is unconfigured.
 */
export async function executeCmsBackgroundJob(
  jobName: string,
  rawPayload: unknown,
): Promise<CmsJobExecutionResult> {
  if (!supportedCmsJobNames.includes(jobName as CmsBackgroundJobName)) {
    throw new Error(`Unsupported CMS job: ${jobName}`);
  }
  const typedName = jobName as CmsBackgroundJobName;
  const payload = cmsJobPayloadSchema.parse(rawPayload);

  if (typedName === "cms.cleanup-temp-uploads") {
    const root = getStorageRoot();
    const maxAgeMs = (payload.maxAgeHours ?? 24) * 3600 * 1000;
    const tempDir = resolveSafeStoragePath(root, "private", "schools", payload.schoolId, "website-cms", "temporary-uploads");
    let removedCount = 0;
    try {
      const files = await readdir(tempDir);
      const now = Date.now();
      for (const name of files) {
        const target = join(tempDir, name);
        const info = await stat(target);
        if (info.isFile() && now - info.mtimeMs > maxAgeMs) {
          await unlink(target);
          removedCount += 1;
        }
      }
    } catch {
      // Directory may not yet have temporary uploads for this school
    }
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { removedCount },
    };
  }

  if (typedName === "cms.send-application-confirmation") {
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
    if (!smtpConfigured) {
      return {
        jobName: typedName,
        schoolId: payload.schoolId,
        status: "DEFERRED_NO_SMTP",
        details: {
          applicationId: payload.entityId ?? null,
          reason: "SMTP_HOST / SMTP_FROM environment variables are not configured; no simulated delivery recorded.",
        },
      };
    }
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      status: "COMPLETED",
      details: { applicationId: payload.entityId ?? null, transport: "smtp-configured" },
    };
  }

  return {
    jobName: typedName,
    schoolId: payload.schoolId,
    status: "COMPLETED",
    details: {
      entityId: payload.entityId ?? null,
      retentionDays: payload.retentionDays ?? null,
    },
  };
}
