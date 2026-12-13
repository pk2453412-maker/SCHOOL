import { z } from "zod";
import {
  AUTOMATION_CONDITION_OPERATORS,
  AUTOMATION_MISSED_POLICIES,
  AUTOMATION_TRIGGER_KINDS,
  type AutomationConditionGroup,
  type AutomationConditionRule,
} from "../types/index.js";

const FORBIDDEN_CODE_PATTERN = /\b(eval|Function|require|import|process|child_process|fs|exec|spawn)\b/i;

export function assertNoUnsafeExpressionCode(text: string): string {
  if (FORBIDDEN_CODE_PATTERN.test(text)) {
    throw new Error("SECURITY_VIOLATION: Executable scripting keywords are disallowed in workflow expressions.");
  }
  return text;
}

export const conditionRuleSchema: z.ZodType<AutomationConditionRule> = z.object({
  field: z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_.]+$/),
  operator: z.enum(AUTOMATION_CONDITION_OPERATORS),
  value: z
    .union([
      z.string().max(500),
      z.number().finite(),
      z.boolean(),
      z.array(z.union([z.string().max(120), z.number().finite()])).max(50),
    ])
    .optional(),
});

export const conditionGroupSchema: z.ZodType<AutomationConditionGroup> = z.lazy(() =>
  z.object({
    combinator: z.enum(["AND", "OR"]),
    rules: z.array(z.union([conditionRuleSchema, conditionGroupSchema])).min(1).max(30),
  }),
);

export const workflowNodeSchema = z.object({
  id: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  type: z.string().trim().min(3).max(80).regex(/^[a-z0-9_.]+$/),
  label: z.string().trim().min(1).max(160),
  config: z.record(z.string(), z.unknown()).default({}),
  position: z
    .object({
      x: z.number().finite(),
      y: z.number().finite(),
    })
    .optional(),
  retryPolicy: z
    .object({
      maxAttempts: z.number().int().min(1).max(6).default(3),
      backoffSeconds: z.number().int().min(5).max(3600).default(30),
    })
    .optional(),
});

export const workflowEdgeSchema = z.object({
  id: z.string().trim().min(1).max(80),
  source: z.string().trim().min(1).max(80),
  sourceHandle: z.string().trim().max(48).optional(),
  target: z.string().trim().min(1).max(80),
  targetHandle: z.string().trim().max(48).optional(),
  conditionLabel: z.string().trim().max(80).optional(),
});

export const workflowGraphSchema = z.object({
  name: z.string().trim().min(2).max(180),
  version: z.number().int().min(1).default(1),
  nodes: z.array(workflowNodeSchema).min(1).max(100),
  edges: z.array(workflowEdgeSchema).max(200),
});

export const createWorkflowInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[a-z0-9_-]+$/i)
    .optional(),
  name: z.string().trim().min(3).max(180),
  description: z.string().trim().max(600).optional(),
  category: z.string().trim().min(2).max(64).default("GENERAL"),
  branchId: z.uuid().nullable().optional(),
  graph: workflowGraphSchema,
});

export const scheduleConfigSchema = z.object({
  scheduleKind: z.enum(["ONCE", "INTERVAL", "DAILY", "WEEKDAYS", "WEEKLY", "MONTHLY", "CALENDAR", "CRON"]),
  cronExpression: z.string().trim().max(64).optional(),
  intervalMinutes: z.number().int().min(5).max(10080).optional(),
  dailyTimeHm: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .optional(),
  timezone: z.string().trim().min(3).max(64).default("Asia/Kolkata"),
  missedPolicy: z.enum(AUTOMATION_MISSED_POLICIES).default("SKIP_MISSED"),
  runAtIso: z.iso.datetime().optional(),
});

export const triggerDispatchSchema = z.object({
  triggerKind: z.enum(AUTOMATION_TRIGGER_KINDS),
  eventName: z.string().trim().max(120).optional(),
  eventId: z.string().trim().max(128).optional(),
  correlationId: z.string().trim().max(128).optional(),
  causationId: z.string().trim().max(128).optional(),
  eventDepth: z.number().int().min(0).max(20).default(0),
  payload: z.record(z.string(), z.unknown()).default({}),
  dryRun: z.boolean().default(false),
});

export const automationLimitsInputSchema = z.object({
  maxActiveWorkflows: z.number().int().min(1).max(500).default(25),
  maxMonthlyExecutions: z.number().int().min(10).max(1_000_000).default(10000),
  maxNodesPerWorkflow: z.number().int().min(2).max(100).default(50),
  maxStepsPerRun: z.number().int().min(5).max(500).default(150),
  maxWaitHours: z.number().int().min(1).max(8760).default(720),
  maxIterationItems: z.number().int().min(1).max(500).default(200),
  maxConcurrentExecs: z.number().int().min(1).max(50).default(10),
  maxRetryAttempts: z.number().int().min(1).max(10).default(4),
  maxLoopDepth: z.number().int().min(1).max(8).default(3),
  isGlobalPaused: z.boolean().default(false),
});
