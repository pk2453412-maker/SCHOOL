import { z } from "zod";

export const AUTOMATION_QUEUE_NAME = "arclivo-automation" as const;

export const AUTOMATION_JOB_NAMES = [
  "automation.process-outbox",
  "automation.dispatch-trigger",
  "automation.schedule-execution",
  "automation.start-execution",
  "automation.execute-node",
  "automation.resume-execution",
  "automation.resume-delayed-node",
  "automation.handle-approval",
  "automation.retry-node",
  "automation.recover-interrupted-execution",
  "automation.recover-missed-schedule",
  "automation.reconcile-external-action",
  "automation.check-execution-timeout",
  "automation.aggregate-usage",
  "automation.apply-retention",
] as const;

export type AutomationJobName = (typeof AUTOMATION_JOB_NAMES)[number];

const FORBIDDEN_SECRET_KEYS = new Set([
  "password",
  "accesstoken",
  "appsecret",
  "smtppassword",
  "apikey",
  "vapidprivatekey",
  "secret",
  "rawtoken",
]);

function assertJobPayloadContainsNoSecrets(val: unknown, path = "payload"): void {
  if (!val || typeof val !== "object") return;
  if (Array.isArray(val)) {
    val.forEach((v, idx) => assertJobPayloadContainsNoSecrets(v, `${path}[${idx}]`));
    return;
  }
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (FORBIDDEN_SECRET_KEYS.has(k.toLowerCase())) {
      throw new Error(`SECURITY_VIOLATION: Forbidden credential "${path}.${k}" inside automation job payload.`);
    }
    assertJobPayloadContainsNoSecrets(v, `${path}.${k}`);
  }
}

export const automationJobPayloadSchema = z.object({
  schoolId: z.uuid(),
  idempotencyKey: z.string().trim().min(4).max(160),
  executionId: z.uuid().optional(),
  workflowId: z.uuid().optional(),
  scheduleId: z.uuid().optional(),
  nodeKey: z.string().trim().max(80).optional(),
  correlationId: z.string().trim().max(160).optional(),
  attemptNumber: z.number().int().min(1).max(20).optional(),
});

export type AutomationJobPayload = z.infer<typeof automationJobPayloadSchema>;

export interface AutomationJobExecutionResult {
  jobName: AutomationJobName;
  schoolId: string;
  handled: true;
  processedAtIso: string;
  mode: "POSTGRES_BACKED" | "VALIDATED_NOOP";
  summary: string;
}

export type AutomationJobHandler = (
  payload: AutomationJobPayload,
) => Promise<AutomationJobExecutionResult>;

const runtimeHandlers = new Map<AutomationJobName, AutomationJobHandler>();

export function registerAutomationJobHandler(
  jobName: AutomationJobName,
  handler: AutomationJobHandler,
): void {
  runtimeHandlers.set(jobName, handler);
}

export async function executeAutomationBackgroundJob(
  jobName: string,
  rawData: unknown,
): Promise<AutomationJobExecutionResult> {
  if (!AUTOMATION_JOB_NAMES.includes(jobName as AutomationJobName)) {
    throw new Error(`Unsupported automation background job: "${jobName}"`);
  }
  assertJobPayloadContainsNoSecrets(rawData);
  const parsed = automationJobPayloadSchema.parse(rawData);
  const typedName = jobName as AutomationJobName;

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
    summary: `Validated bounded automation job ${typedName} for tenant ${parsed.schoolId}.`,
  };
}
