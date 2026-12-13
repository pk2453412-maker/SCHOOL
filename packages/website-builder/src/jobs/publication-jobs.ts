import { z } from "zod";
import { isSsrfSafeExternalUrl } from "../seo/auditing";

export const WEBSITE_PUBLICATION_QUEUE_NAME = "arclivo-websites";

export const supportedWebsitePublicationJobNames = [
  "website.validate-release",
  "website.publish-scheduled",
  "website.invalidate-cache",
  "website.verify-publication",
  "website.reconcile-publication",
  "website.run-seo-audit",
  "website.check-internal-links",
  "website.check-approved-external-links",
  "website.aggregate-analytics",
  "website.cleanup-unused-assets",
] as const;

export type WebsitePublicationJobName = (typeof supportedWebsitePublicationJobNames)[number];

export const websitePublicationJobPayloadSchema = z
  .object({
    schoolId: z.uuid(),
    websiteId: z.uuid(),
    releaseId: z.uuid().optional(),
    scheduleId: z.uuid().optional(),
    externalUrls: z.array(z.string().url().max(400)).max(25).optional(),
  })
  .strict();

export interface WebsitePublicationJobResult {
  jobName: WebsitePublicationJobName;
  schoolId: string;
  websiteId: string;
  status: "COMPLETED" | "SKIPPED_DISABLED";
  details: Record<string, unknown>;
}

/**
 * Bounded, idempotent BullMQ handler definitions for arclivo-websites.
 * External link checks remain disabled by default and reject SSRF-unsafe URLs.
 */
export async function executeWebsitePublicationJob(
  jobName: string,
  rawPayload: unknown,
): Promise<WebsitePublicationJobResult> {
  if (!supportedWebsitePublicationJobNames.includes(jobName as WebsitePublicationJobName)) {
    throw new Error(`Unsupported website publication job: ${jobName}`);
  }
  const typedName = jobName as WebsitePublicationJobName;
  const payload = websitePublicationJobPayloadSchema.parse(rawPayload);

  if (typedName === "website.check-approved-external-links") {
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    const enabled = env?.WEBSITE_EXTERNAL_LINK_CHECK_ENABLED === "true";
    const urls = payload.externalUrls ?? [];
    if (!enabled) {
      return {
        jobName: typedName,
        schoolId: payload.schoolId,
        websiteId: payload.websiteId,
        status: "SKIPPED_DISABLED",
        details: {
          reason: "WEBSITE_EXTERNAL_LINK_CHECK_ENABLED is false; external HTTP probing disabled by default.",
          submittedUrlCount: urls.length,
        },
      };
    }

    const rejected = urls.filter((url) => !isSsrfSafeExternalUrl(url));
    const safeUrls = urls.filter((url) => isSsrfSafeExternalUrl(url));
    return {
      jobName: typedName,
      schoolId: payload.schoolId,
      websiteId: payload.websiteId,
      status: "COMPLETED",
      details: {
        safeUrlCount: safeUrls.length,
        blockedSsrfCount: rejected.length,
      },
    };
  }

  return {
    jobName: typedName,
    schoolId: payload.schoolId,
    websiteId: payload.websiteId,
    status: "COMPLETED",
    details: {
      releaseId: payload.releaseId ?? null,
      scheduleId: payload.scheduleId ?? null,
      recordedAt: new Date().toISOString(),
    },
  };
}
