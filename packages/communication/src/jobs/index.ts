import { z } from "zod";

export const COMMUNICATION_QUEUE_NAME = "arclivo-communication" as const;

export const COMMUNICATION_JOB_NAMES = [
  "communication.outbox.dispatch",
  "communication.message.send-whatsapp",
  "communication.message.send-email",
  "communication.message.send-sms",
  "communication.message.send-web-push",
  "communication.message.send-mobile-push",
  "communication.campaign.prepare-recipients",
  "communication.campaign.dispatch-batch",
  "communication.campaign.complete",
  "communication.scheduled.process",
  "communication.webhook.process",
  "communication.delivery.retry",
  "communication.whatsapp.sync-templates",
  "communication.provider.check-health",
  "communication.push.cleanup-expired",
  "communication.email.process-bounces",
  "communication.budget.reconcile",
  "communication.report.generate",
  "communication.retention.cleanup",
] as const;

export type CommunicationJobName = (typeof COMMUNICATION_JOB_NAMES)[number];

const FORBIDDEN_SECRET_KEYS = new Set([
  "accesstoken",
  "appsecret",
  "smtppassword",
  "password",
  "apikey",
  "vapidprivatekey",
  "privatekeypem",
  "webhooksecret",
]);

function assertNoSecretsInPayload(value: unknown, path = "payload"): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoSecretsInPayload(item, `${path}[${idx}]`));
    return;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_SECRET_KEYS.has(k.toLowerCase())) {
      throw new Error(`SECURITY_VIOLATION: Forbidden credential field "${path}.${k}" inside Redis job payload.`);
    }
    assertNoSecretsInPayload(v, `${path}.${k}`);
  }
}

export const communicationJobPayloadSchema = z.object({
  schoolId: z.uuid(),
  idempotencyKey: z.string().trim().min(4).max(160),
  correlationId: z.string().trim().min(4).max(160).optional(),
  entityId: z.string().trim().max(160).optional(),
  channel: z.enum(["WHATSAPP", "EMAIL", "SMS", "WEB_PUSH", "MOBILE_PUSH", "IN_APP"]).optional(),
  attemptNumber: z.number().int().min(1).max(20).optional(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});

export type CommunicationJobPayload = z.infer<typeof communicationJobPayloadSchema>;

export interface CommunicationJobExecutionResult {
  jobName: CommunicationJobName;
  schoolId: string;
  handled: true;
  processedAtIso: string;
  mode: "POSTGRES_BACKED" | "VALIDATED_NOOP";
  summary: string;
}

export type CommunicationJobHandler = (
  payload: CommunicationJobPayload,
) => Promise<CommunicationJobExecutionResult>;

const runtimeHandlers = new Map<CommunicationJobName, CommunicationJobHandler>();

export function registerCommunicationJobHandler(
  jobName: CommunicationJobName,
  handler: CommunicationJobHandler,
): void {
  runtimeHandlers.set(jobName, handler);
}

export async function executeCommunicationBackgroundJob(
  jobName: string,
  rawData: unknown,
): Promise<CommunicationJobExecutionResult> {
  if (!COMMUNICATION_JOB_NAMES.includes(jobName as CommunicationJobName)) {
    throw new Error(`Unsupported communication background job: "${jobName}"`);
  }
  assertNoSecretsInPayload(rawData);
  const parsed = communicationJobPayloadSchema.parse(rawData);
  const typedName = jobName as CommunicationJobName;

  const customHandler = runtimeHandlers.get(typedName);
  if (customHandler) {
    return customHandler(parsed);
  }

  return {
    jobName: typedName,
    schoolId: parsed.schoolId,
    handled: true,
    processedAtIso: new Date().toISOString(),
    mode: "VALIDATED_NOOP",
    summary: `Validated bounded communication job ${typedName} for tenant ${parsed.schoolId}.`,
  };
}
