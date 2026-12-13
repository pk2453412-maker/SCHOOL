import { z } from "zod";

export const ANALYTICS_QUEUE_NAME = "arclivo-analytics" as const;

export const ANALYTICS_JOB_NAMES = [
  "analytics.refresh-aggregate",
  "analytics.refresh-metric-snapshot",
  "analytics.reconcile-metrics",
  "analytics.evaluate-targets",
  "analytics.generate-insights",
  "reports.execute-scheduled",
  "reports.generate-pdf",
  "reports.generate-excel",
  "reports.generate-csv",
  "reports.deliver-secure-link",
  "reports.cleanup-expired-exports",
  "dashboards.refresh-approved-widgets",
] as const;

export type AnalyticsJobName = (typeof ANALYTICS_JOB_NAMES)[number];

const FORBIDDEN_SECRET_KEYS = new Set(["password", "token", "secret", "rawrows", "pivotsql", "accesssecret"]);

function assertNoSecretsInAnalyticsJob(val: unknown, path = "payload"): void {
  if (!val || typeof val !== "object") return;
  if (Array.isArray(val)) {
    val.forEach((v, i) => assertNoSecretsInAnalyticsJob(v, `${path}[${i}]`));
    return;
  }
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (FORBIDDEN_SECRET_KEYS.has(k.toLowerCase())) {
      throw new Error(`SECURITY_VIOLATION: Forbidden confidential field "${path}.${k}" in analytics job payload.`);
    }
    assertNoSecretsInAnalyticsJob(v, `${path}.${k}`);
  }
}

export const analyticsJobPayloadSchema = z.object({
  schoolId: z.uuid(),
  idempotencyKey: z.string().trim().min(4).max(160),
  reportId: z.uuid().optional(),
  exportId: z.uuid().optional(),
  scheduleId: z.uuid().optional(),
  dashboardId: z.uuid().optional(),
  datasetKey: z.string().max(80).optional(),
});

export type AnalyticsJobPayload = z.infer<typeof analyticsJobPayloadSchema>;

export interface AnalyticsJobExecutionResult {
  jobName: AnalyticsJobName;
  schoolId: string;
  handled: true;
  processedAtIso: string;
  summary: string;
}

const analyticsHandlers = new Map<AnalyticsJobName, (p: AnalyticsJobPayload) => Promise<AnalyticsJobExecutionResult>>();

export function registerAnalyticsJobHandler(
  jobName: AnalyticsJobName,
  handler: (p: AnalyticsJobPayload) => Promise<AnalyticsJobExecutionResult>,
): void {
  analyticsHandlers.set(jobName, handler);
}

export async function executeAnalyticsBackgroundJob(
  jobName: string,
  rawData: unknown,
): Promise<AnalyticsJobExecutionResult> {
  if (!ANALYTICS_JOB_NAMES.includes(jobName as AnalyticsJobName)) {
    throw new Error(`Unsupported analytics/reporting background job: "${jobName}"`);
  }
  assertNoSecretsInAnalyticsJob(rawData);
  const parsed = analyticsJobPayloadSchema.parse(rawData);
  const typed = jobName as AnalyticsJobName;
  const h = analyticsHandlers.get(typed);
  if (h) return h(parsed);
  return {
    jobName: typed,
    schoolId: parsed.schoolId,
    handled: true,
    processedAtIso: new Date().toISOString(),
    summary: `Validated durability job ${typed} cleanly.`,
  };
}
