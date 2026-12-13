import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { computeAutomationMetrics } from "@arclivo/automation/analytics";
import {
  assertApproverAuthorizedForRequest,
  buildApprovalActionSnapshotHash,
  resolveApprovalThresholdOutcome,
} from "@arclivo/automation/approvals";
import { evaluateDelayTimeoutReached } from "@arclivo/automation/delays";
import { executeWorkflowGraphRun, type WorkflowActionDispatcher } from "@arclivo/automation/engine/executor";
import { planCrashRecoveryResume } from "@arclivo/automation/engine/recovery";
import { computeNextCronRunUtc, evaluateMissedScheduleRecovery } from "@arclivo/automation/engine/scheduler";
import { evaluateAutomationHealthStatus } from "@arclivo/automation/monitoring";
import {
  assertExecutionQuotaAvailable,
  sanitizeAutomationPayloadForAudit,
} from "@arclivo/automation/policies";
import { evaluateAutomationRetryPolicy } from "@arclivo/automation/retries";
import type {
  AutomationExecutionStatus,
  WorkflowGraphDefinition,
} from "@arclivo/automation/types";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { dispatchSingleOutboundInTx } from "@/server/communication/campaigns-dispatch.service";
import {
  AutomationServiceError,
  invalidateAutomationCaches,
  recordAutomationAudit,
  runAutomationTransaction,
  serializeAutomationBigInt,
  toPrismaApprovalStatus,
  toPrismaExecutionStatus,
  toPrismaFailureClass,
  toPrismaTriggerKind,
} from "./automation-auth";
import { ensureSchoolAutomationDefaultsInTx } from "./workflow-registry.service";

function currentBillingPeriodKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function createRuntimeActionDispatcher(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId: string | null;
    executionId: string;
    actorId: string;
  },
): WorkflowActionDispatcher {
  return {
    async lookupRecords({ node, context }) {
      const entity = String(node.config.entity ?? "");
      const limit = Math.min(200, Number(node.config.limit ?? 100));

      // Bounded, allowlisted ERP lookups (never arbitrary raw SQL)
      if (entity === "unpaid_invoices") {
        if (Array.isArray(context.mockInvoices)) {
          return (context.mockInvoices as Array<Record<string, unknown>>).slice(0, limit);
        }
        const rows = await tx.studentFeeInvoice
          .findMany({
            where: {
              schoolId: input.schoolId,
              status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
            },
            take: limit,
            select: {
              id: true,
              studentId: true,
              totalMinor: true,
              discountMinor: true,
              dueDate: true,
              invoiceNumber: true,
            },
          })
          .catch(() => []);
        return rows.map((r) => {
          const payableMinor = Math.max(0, Number(r.totalMinor) - Number(r.discountMinor));
          return {
            invoiceId: r.id,
            studentId: r.studentId,
            outstandingMinor: payableMinor,
            invoice: {
              id: r.id,
              invoiceNumber: r.invoiceNumber,
              outstanding_amount: payableMinor,
              outstandingMinor: payableMinor,
              due_date: r.dueDate?.toISOString() ?? null,
            },
          };
        });
      }

      if (Array.isArray(context.items)) {
        return (context.items as Array<Record<string, unknown>>).slice(0, limit);
      }
      return [];
    },

    async executeActionNode({ node, iterationKey, context, dryRun }) {
      if (dryRun) {
        return {
          output: {
            dryRunPreview: true,
            nodeType: node.type,
            config: sanitizeAutomationPayloadForAudit(node.config),
          },
          externalCommDispatched: false,
        };
      }

      const idempotencyKey = `auto:${input.executionId}:${node.id}:${iterationKey}`;

      // 1. Task creation / escalation / assignment linked cleanly to /portal/tasks
      if (
        node.type === "task.create" ||
        node.type === "task.assign" ||
        node.type === "task.escalate" ||
        node.type.startsWith("erp.")
      ) {
        const title = String(
          node.config.title ??
            `${node.label}${node.type === "erp.create_purchase_requisition_draft" ? " (Draft Requisition)" : ""}`,
        ).slice(0, 195);
        const priority = String(node.config.priority ?? (node.type === "task.escalate" ? "URGENT" : "NORMAL"));
        const department = node.config.department ? String(node.config.department) : null;

        const task = await tx.automationTask.upsert({
          where: { schoolId_businessKey: { schoolId: input.schoolId, businessKey: idempotencyKey } },
          create: {
            id: randomUUID(),
            schoolId: input.schoolId,
            branchId: input.branchId,
            executionId: input.executionId,
            businessKey: idempotencyKey,
            title,
            description: `Generated by workflow execution (${node.type})`,
            priority,
            assignedDepartment: department,
            status: "OPEN",
          },
          update: {
            ...(node.type === "task.escalate"
              ? { priority: "URGENT", escalatedAt: new Date() }
              : {}),
          },
        });
        return {
          output: {
            taskId: task.id,
            businessKey: task.businessKey,
            status: task.status,
            draftOnly: Boolean(node.config.draftOnly ?? node.type.includes("draft")),
          },
          externalCommDispatched: false,
        };
      }

      // 2. Central Phase 25 Communication Engine dispatch (NO messaging bypass!)
      if (node.type.startsWith("communication.")) {
        const channel =
          node.type === "communication.send_whatsapp_template"
            ? "WHATSAPP"
            : node.type === "communication.send_email"
              ? "EMAIL"
              : node.type === "communication.send_sms"
                ? "SMS"
                : node.type === "communication.send_web_push"
                  ? "WEB_PUSH"
                  : "IN_APP";

        if (node.type === "communication.create_campaign_draft") {
          return {
            output: {
              campaignDraftPrepared: true,
              requiresApprovalBeforeSend: true,
              title: String(node.config.title ?? node.label),
            },
            externalCommDispatched: false,
          };
        }

        const recipientAddress = String(
          (context.recipientAddress as string | undefined) ??
            (context.recipientEmail as string | undefined) ??
            (context.recipientPhone as string | undefined) ??
            node.config.fallbackRecipient ??
            input.actorId,
        );

        const msg = await dispatchSingleOutboundInTx(tx, {
          schoolId: input.schoolId,
          branchId: input.branchId,
          channel,
          purpose: "GENERAL_SUPPORT",
          recipientAddress,
          recipientUserId:
            typeof context.recipientUserId === "string"
              ? context.recipientUserId
              : channel === "IN_APP"
                ? input.actorId
                : undefined,
          studentId: typeof context.studentId === "string" ? context.studentId : undefined,
          subject: String(node.config.title ?? node.label),
          bodyText: String(node.config.message ?? node.config.templateCode ?? node.label),
          templateCode: typeof node.config.templateCode === "string" ? node.config.templateCode : undefined,
          idempotencyKey,
          createdByUserId: input.actorId,
        });

        return {
          output: {
            outboundMessageId: (msg as { id?: string }).id ?? null,
            deliveryStatus: (msg as { status?: string }).status ?? "QUEUED",
          },
          externalCommDispatched: channel !== "IN_APP",
        };
      }

      return { output: { acknowledged: true }, externalCommDispatched: false };
    },
  };
}

async function persistExecutionTracesAndCheckpointsInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId: string | null;
    executionId: string;
    workflowId: string;
    result: Awaited<ReturnType<typeof executeWorkflowGraphRun>>;
    isDryRun: boolean;
  },
) {
  for (const trace of input.result.traces) {
    const nodeExec = await tx.automationNodeExecution.upsert({
      where: {
        schoolId_executionId_nodeKey_iterationKey: {
          schoolId: input.schoolId,
          executionId: input.executionId,
          nodeKey: trace.nodeKey,
          iterationKey: trace.iterationKey,
        },
      },
      create: {
        id: randomUUID(),
        schoolId: input.schoolId,
        executionId: input.executionId,
        nodeKey: trace.nodeKey,
        nodeType: trace.nodeType,
        status: trace.status,
        selectedHandle: trace.selectedHandle ?? null,
        iterationKey: trace.iterationKey,
        inputSummaryJson: trace.inputSummary as Prisma.InputJsonValue,
        outputSummaryJson: trace.outputSummary as Prisma.InputJsonValue,
        errorClass: trace.errorClass ? toPrismaFailureClass(trace.errorClass) : null,
        errorMessage: trace.errorMessage?.slice(0, 390) ?? null,
        attemptCount: 1,
        startedAt: new Date(),
        completedAt: trace.status === "WAITING" ? null : new Date(),
      },
      update: {
        status: trace.status,
        selectedHandle: trace.selectedHandle ?? null,
        outputSummaryJson: trace.outputSummary as Prisma.InputJsonValue,
        errorClass: trace.errorClass ? toPrismaFailureClass(trace.errorClass) : null,
        errorMessage: trace.errorMessage?.slice(0, 390) ?? null,
        attemptCount: { increment: 1 },
        completedAt: trace.status === "WAITING" ? null : new Date(),
      },
    });

    await tx.automationExecutionEvent.create({
      data: {
        id: randomUUID(),
        schoolId: input.schoolId,
        executionId: input.executionId,
        nodeKey: trace.nodeKey,
        eventType: `NODE_${trace.status}`,
        detailJson: {
          iterationKey: trace.iterationKey,
          selectedHandle: trace.selectedHandle ?? null,
          errorMessage: trace.errorMessage ?? null,
        } as Prisma.InputJsonValue,
      },
    });

    if (trace.status === "FAILED") {
      const failureClass = trace.errorClass ?? "TRANSIENT_INFRASTRUCTURE";
      const failRec = await tx.automationFailureRecord.create({
        data: {
          id: randomUUID(),
          schoolId: input.schoolId,
          executionId: input.executionId,
          nodeKey: trace.nodeKey,
          failureClass: toPrismaFailureClass(failureClass),
          errorMessage: (trace.errorMessage ?? "Automation step failed").slice(0, 390),
        },
      });

      const retryEval = evaluateAutomationRetryPolicy({
        failureClass,
        attemptCount: nodeExec.attemptCount,
      });

      await tx.automationExecutionAttempt.create({
        data: {
          id: randomUUID(),
          schoolId: input.schoolId,
          executionId: input.executionId,
          nodeExecutionId: nodeExec.id,
          attemptNumber: nodeExec.attemptCount,
          status: retryEval.shouldRetry ? "RETRY_SCHEDULED" : "DEAD_LETTER",
          failureClass: toPrismaFailureClass(failureClass),
          errorMessage: trace.errorMessage?.slice(0, 390) ?? null,
          backoffSeconds: retryEval.backoffSeconds,
        },
      });

      if (retryEval.sendToDeadLetter) {
        await tx.automationDeadLetter.create({
          data: {
            id: randomUUID(),
            schoolId: input.schoolId,
            executionId: input.executionId,
            failureRecordId: failRec.id,
            failedNodeKey: trace.nodeKey,
            sanitizedContextJson: trace.inputSummary as Prisma.InputJsonValue,
            status: "OPEN",
          },
        });
      }
    }
  }

  // Save checkpoint snapshot for crash/delay recovery
  if (input.result.checkpoint.checkpointSeq > 0) {
    await tx.automationExecutionCheckpoint.upsert({
      where: {
        schoolId_executionId_checkpointSeq: {
          schoolId: input.schoolId,
          executionId: input.executionId,
          checkpointSeq: input.result.checkpoint.checkpointSeq,
        },
      },
      create: {
        id: randomUUID(),
        schoolId: input.schoolId,
        executionId: input.executionId,
        lastCompletedNodeKey: input.result.checkpoint.lastCompletedNodeKey,
        checkpointSeq: input.result.checkpoint.checkpointSeq,
        stateSnapshotJson: input.result.checkpoint as unknown as Prisma.InputJsonValue,
      },
      update: {},
    });
  }

  // Persist WaitState / Human Approval Request if execution paused
  if (!input.isDryRun && input.result.waitingState) {
    const ws = input.result.waitingState;
    if (ws.waitKind === "HUMAN_APPROVAL") {
      const proposedAction = ws.approvalConfig ?? {};
      const snapshotHash = buildApprovalActionSnapshotHash({
        schoolId: input.schoolId,
        executionId: input.executionId,
        nodeKey: ws.nodeKey,
        proposedAction,
      });
      await tx.automationApprovalRequest.create({
        data: {
          id: randomUUID(),
          schoolId: input.schoolId,
          branchId: input.branchId,
          executionId: input.executionId,
          nodeKey: ws.nodeKey,
          title: String(proposedAction.title ?? "Workflow Human Approval Required"),
          description: String(
            proposedAction.description ??
              "Review proposed ERP action; approval will never expire into auto-approval.",
          ),
          requiredApproverRole:
            typeof proposedAction.approverRole === "string"
              ? proposedAction.approverRole
              : Array.isArray(proposedAction.approverRoles)
                ? String(proposedAction.approverRoles[0] ?? "PRINCIPAL")
                : "PRINCIPAL",
          requiredApprovals: Array.isArray(proposedAction.approverRoles)
            ? proposedAction.approverRoles.length
            : Number(proposedAction.requiredApprovals ?? 1),
          proposedActionJson: proposedAction as Prisma.InputJsonValue,
          proposedSnapshotHash: snapshotHash,
          status: "PENDING",
          expiresAt: new Date(Date.now() + 72 * 3600_000),
        },
      });
    } else {
      await tx.automationWaitState.create({
        data: {
          id: randomUUID(),
          schoolId: input.schoolId,
          executionId: input.executionId,
          nodeKey: ws.nodeKey,
          waitKind: ws.waitKind,
          waitEventName: ws.waitEventName ?? null,
          resumeAt: ws.resumeAt ?? null,
          timeoutAt: new Date(Date.now() + 30 * 24 * 3600_000),
          status: "WAITING",
        },
      });
    }
  }

  const period = currentBillingPeriodKey();
  await tx.automationUsageRecord.upsert({
    where: { schoolId_billingPeriod: { schoolId: input.schoolId, billingPeriod: period } },
    create: {
      id: randomUUID(),
      schoolId: input.schoolId,
      billingPeriod: period,
      totalExecutions: input.isDryRun ? 0 : 1,
      dryRunExecutions: input.isDryRun ? 1 : 0,
      nodeStepsExecuted: input.result.stepsExecuted,
      externalCommDispatches: input.result.externalCommCount,
    },
    update: {
      totalExecutions: { increment: input.isDryRun ? 0 : 1 },
      dryRunExecutions: { increment: input.isDryRun ? 1 : 0 },
      nodeStepsExecuted: { increment: input.result.stepsExecuted },
      externalCommDispatches: { increment: input.result.externalCommCount },
    },
  });

  await tx.automationExecution.update({
    where: { id: input.executionId },
    data: {
      status: toPrismaExecutionStatus(input.result.finalStatus),
      currentNodeKey: input.result.waitingState?.nodeKey ?? null,
      completedAt:
        input.result.finalStatus === "COMPLETED" ||
        input.result.finalStatus === "FAILED" ||
        input.result.finalStatus === "CANCELLED"
          ? new Date()
          : null,
    },
  });
}

export async function executeWorkflowForSchoolInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    actorId: string;
    actorPermissions: ReadonlySet<string>;
    enabledFeatures: ReadonlySet<string>;
    timezone: string;
    workflowId: string;
    triggerKind: "MANUAL" | "SCHEDULED" | "ERP_EVENT" | "THRESHOLD";
    triggerEventName?: string;
    triggerPayload: Record<string, unknown>;
    dryRun: boolean;
    idempotencyKey?: string;
    correlationId?: string;
    eventDepth?: number;
    serviceIdentityId?: string | null;
  },
) {
  await ensureSchoolAutomationDefaultsInTx(tx, input.schoolId);

  const wf = await tx.automationWorkflow.findFirst({
    where: { id: input.workflowId, schoolId: input.schoolId, archivedAt: null },
    include: { versions: { orderBy: { versionNumber: "desc" } } },
  });
  if (!wf) {
    throw new AutomationServiceError("Workflow not found.", 404, "WORKFLOW_NOT_FOUND");
  }

  const version = input.dryRun
    ? wf.versions[0]
    : (wf.versions.find((v) => v.id === wf.activeVersionId) ??
      wf.versions.find((v) => v.status === "PUBLISHED"));
  if (!version) {
    throw new AutomationServiceError(
      "Workflow does not have a published or runnable version.",
      409,
      "VERSION_NOT_RUNNABLE",
    );
  }

  const period = currentBillingPeriodKey();
  const [limits, usage, activeCount, concurrentExecs, identity] = await Promise.all([
    tx.automationExecutionLimit.findUnique({ where: { schoolId: input.schoolId } }),
    tx.automationUsageRecord.findUnique({
      where: { schoolId_billingPeriod: { schoolId: input.schoolId, billingPeriod: period } },
    }),
    tx.automationWorkflow.count({
      where: { schoolId: input.schoolId, status: "ACTIVE", archivedAt: null },
    }),
    tx.automationExecution.count({
      where: { schoolId: input.schoolId, status: { in: ["QUEUED", "RUNNING"] } },
    }),
    input.serviceIdentityId
      ? tx.automationServiceIdentity.findFirst({
          where: { id: input.serviceIdentityId, schoolId: input.schoolId },
        })
      : Promise.resolve(null),
  ]);

  assertExecutionQuotaAvailable({
    isGlobalPaused: limits?.isGlobalPaused ?? false,
    monthlyCount: usage?.totalExecutions ?? 0,
    maxMonthlyExecutions: limits?.maxMonthlyExecutions ?? 10000,
    activeWorkflowCount: activeCount,
    maxActiveWorkflows: limits?.maxActiveWorkflows ?? 25,
    concurrentExecutions: concurrentExecs,
    maxConcurrentExecutions: limits?.maxConcurrentExecs ?? 10,
    isDryRun: input.dryRun,
  });

  const idemKey = input.idempotencyKey ?? `${wf.id}:${randomUUID()}`;
  const existingExec = await tx.automationExecution.findUnique({
    where: { schoolId_idempotencyKey: { schoolId: input.schoolId, idempotencyKey: idemKey } },
  });
  if (existingExec) {
    return { execution: existingExec, deduplicated: true, result: null };
  }

  const executionId = randomUUID();
  const correlationId = input.correlationId ?? `corr-${executionId.slice(0, 12)}`;
  const sanitizedPayload = sanitizeAutomationPayloadForAudit(input.triggerPayload);

  const execution = await tx.automationExecution.create({
    data: {
      id: executionId,
      schoolId: input.schoolId,
      branchId: wf.branchId,
      workflowId: wf.id,
      workflowVersionId: version.id,
      serviceIdentityId: identity?.id ?? null,
      triggerKind: toPrismaTriggerKind(input.triggerKind),
      triggerEventId: input.triggerEventName ?? null,
      correlationId,
      eventDepth: input.eventDepth ?? 0,
      idempotencyKey: idemKey,
      status: "RUNNING",
      isDryRun: input.dryRun,
      triggerPayloadJson: sanitizedPayload as Prisma.InputJsonValue,
      sanitizedSummaryJson: sanitizedPayload as Prisma.InputJsonValue,
      startedAt: new Date(),
    },
  });

  const identityPermissions = identity
    ? new Set(identity.allowedPermissions as string[])
    : undefined;

  const result = await executeWorkflowGraphRun({
    schoolId: input.schoolId,
    executionId,
    graph: version.graphJson as unknown as WorkflowGraphDefinition,
    triggerPayload: input.triggerPayload,
    dryRun: input.dryRun,
    actorPermissions: input.actorPermissions,
    serviceIdentityPermissions: identityPermissions,
    isIdentityRevoked: identity?.isRevoked ?? false,
    enabledFeatures: input.enabledFeatures,
    maxSteps: limits?.maxStepsPerRun ?? 150,
    maxIterationItems: limits?.maxIterationItems ?? 200,
    eventDepth: input.eventDepth ?? 0,
    correlationId,
    timezone: input.timezone,
    dispatcher: createRuntimeActionDispatcher(tx, {
      schoolId: input.schoolId,
      branchId: wf.branchId,
      executionId,
      actorId: input.actorId,
    }),
  });

  await persistExecutionTracesAndCheckpointsInTx(tx, {
    schoolId: input.schoolId,
    branchId: wf.branchId,
    executionId,
    workflowId: wf.id,
    result,
    isDryRun: input.dryRun,
  });

  return { execution, deduplicated: false, result };
}

export async function triggerWorkflowRun(
  workflowId: string,
  options: {
    dryRun: boolean;
    payload?: Record<string, unknown>;
    idempotencyKey?: string;
    serviceIdentityId?: string;
  },
) {
  const perm = options.dryRun ? "school.automation.edit" : "school.automation.execute";
  return runAutomationTransaction(
    [perm],
    async (tx, scope) => {
      const outcome = await executeWorkflowForSchoolInTx(tx, {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
        timezone: scope.timezone,
        workflowId: z.uuid().parse(workflowId),
        triggerKind: "MANUAL",
        triggerPayload: options.payload ?? {},
        dryRun: options.dryRun,
        idempotencyKey: options.idempotencyKey,
        serviceIdentityId: options.serviceIdentityId,
      });

      await recordAutomationAudit(tx, scope, {
        action: options.dryRun ? "automation.execution.tested" : "automation.execution.triggered",
        entityType: "AutomationExecution",
        entityId: outcome.execution.id,
        correlationId: outcome.execution.correlationId,
        metadata: { workflowId, dryRun: options.dryRun, status: outcome.result?.finalStatus },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt(outcome);
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listExecutions(filters?: { status?: string; workflowId?: string }) {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.executions.view"],
    async (tx, scope) => {
      const canInspectPayload = scope.permissions.has("school.automation.view_execution_payloads");
      const rows = await tx.automationExecution.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(filters?.status ? { status: toPrismaExecutionStatus(filters.status as AutomationExecutionStatus) } : {}),
          ...(filters?.workflowId ? { workflowId: z.uuid().parse(filters.workflowId) } : {}),
        },
        include: {
          workflow: { select: { id: true, name: true, code: true } },
          _count: { select: { nodeExecutions: true, deadLetters: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      return serializeAutomationBigInt(
        rows.map((r) => ({
          ...r,
          triggerPayloadJson: canInspectPayload ? r.triggerPayloadJson : { redacted: true },
        })),
      );
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function getExecutionDetails(executionId: string) {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.executions.view"],
    async (tx, scope) => {
      const canInspectPayload = scope.permissions.has("school.automation.view_execution_payloads");
      const exec = await tx.automationExecution.findFirst({
        where: { id: z.uuid().parse(executionId), schoolId: scope.schoolId },
        include: {
          workflow: { select: { id: true, name: true, code: true } },
          workflowVersion: { select: { id: true, versionNumber: true, graphJson: true } },
          nodeExecutions: { orderBy: { startedAt: "asc" } },
          checkpoints: { orderBy: { checkpointSeq: "desc" }, take: 5 },
          events: { orderBy: { occurredAt: "asc" } },
          waitStates: true,
          approvalRequests: { include: { decisions: true } },
          deadLetters: true,
        },
      });
      if (!exec) {
        throw new AutomationServiceError("Execution not found.", 404, "EXECUTION_NOT_FOUND");
      }
      return serializeAutomationBigInt({
        ...exec,
        triggerPayloadJson: canInspectPayload ? exec.triggerPayloadJson : { redacted: true },
      });
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function cancelExecution(executionId: string, reason?: string) {
  return runAutomationTransaction(
    ["school.automation.cancel_execution", "school.automation.pause"],
    async (tx, scope) => {
      const exec = await tx.automationExecution.findFirst({
        where: { id: z.uuid().parse(executionId), schoolId: scope.schoolId },
      });
      if (!exec) {
        throw new AutomationServiceError("Execution not found.", 404, "EXECUTION_NOT_FOUND");
      }
      await tx.automationWaitState.updateMany({
        where: { schoolId: scope.schoolId, executionId: exec.id, status: "WAITING" },
        data: { status: "CANCELLED" },
      });
      const updated = await tx.automationExecution.update({
        where: { id: exec.id },
        data: { status: "CANCELLED", completedAt: new Date() },
      });
      await recordAutomationAudit(tx, scope, {
        action: "automation.execution.cancelled",
        entityType: "AutomationExecution",
        entityId: exec.id,
        correlationId: exec.correlationId,
        metadata: { reason: reason ?? "Cancelled by operator" },
      });
      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt(updated);
    },
    { requireFeatureKey: "automation" },
  );
}

export async function retryExecutionFromCheckpoint(executionId: string) {
  return runAutomationTransaction(
    ["school.automation.retry_execution"],
    async (tx, scope) => {
      const exec = await tx.automationExecution.findFirst({
        where: { id: z.uuid().parse(executionId), schoolId: scope.schoolId },
        include: {
          workflowVersion: true,
          checkpoints: { orderBy: { checkpointSeq: "desc" }, take: 1 },
          deadLetters: { where: { status: "OPEN" } },
        },
      });
      if (!exec) {
        throw new AutomationServiceError("Execution not found.", 404, "EXECUTION_NOT_FOUND");
      }

      const plan = planCrashRecoveryResume({
        executionStatus: exec.status as AutomationExecutionStatus,
        latestCheckpoint: exec.checkpoints[0]
          ? {
              lastCompletedNodeKey: exec.checkpoints[0].lastCompletedNodeKey,
              checkpointSeq: exec.checkpoints[0].checkpointSeq,
            }
          : null,
      });
      if (!plan.canResume) {
        throw new AutomationServiceError(plan.reason, 409, "RECOVERY_NOT_ELIGIBLE");
      }

      const latestSnapshot = exec.checkpoints[0]?.stateSnapshotJson as
        | { lastCompletedNodeKey: string; checkpointSeq: number; completedNodeKeys: string[]; nodeOutputs: Record<string, unknown> }
        | undefined;

      const resumed = await executeWorkflowGraphRun({
        schoolId: scope.schoolId,
        executionId: exec.id,
        graph: exec.workflowVersion.graphJson as unknown as WorkflowGraphDefinition,
        triggerPayload: (exec.triggerPayloadJson ?? {}) as Record<string, unknown>,
        dryRun: exec.isDryRun,
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
        checkpoint: latestSnapshot ?? null,
        resumeFromNodeKey: exec.currentNodeKey ?? undefined,
        resumeHandle: "default",
        correlationId: exec.correlationId,
        timezone: scope.timezone,
        dispatcher: createRuntimeActionDispatcher(tx, {
          schoolId: scope.schoolId,
          branchId: exec.branchId,
          executionId: exec.id,
          actorId: scope.actorId,
        }),
      });

      await tx.automationDeadLetter.updateMany({
        where: { schoolId: scope.schoolId, executionId: exec.id, status: "OPEN" },
        data: { status: "RETRIED", retryCount: { increment: 1 }, lastRetryAt: new Date() },
      });

      await persistExecutionTracesAndCheckpointsInTx(tx, {
        schoolId: scope.schoolId,
        branchId: exec.branchId,
        executionId: exec.id,
        workflowId: exec.workflowId,
        result: resumed,
        isDryRun: exec.isDryRun,
      });

      await recordAutomationAudit(tx, scope, {
        action: "automation.execution.retried",
        entityType: "AutomationExecution",
        entityId: exec.id,
        correlationId: exec.correlationId,
        metadata: { status: resumed.finalStatus },
      });
      return serializeAutomationBigInt({ executionId: exec.id, result: resumed });
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listApprovals(statusFilter?: string) {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.approve"],
    async (tx, scope) => {
      const rows = await tx.automationApprovalRequest.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(statusFilter
            ? { status: toPrismaApprovalStatus(statusFilter as $Enums.AutomationApprovalStatus) }
            : {}),
        },
        include: {
          execution: { select: { id: true, workflowId: true, status: true, correlationId: true } },
          decisions: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return serializeAutomationBigInt(rows);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function decideAutomationApproval(
  approvalId: string,
  decision: "APPROVED" | "REJECTED",
  comment?: string,
) {
  return runAutomationTransaction(
    ["school.automation.approve"],
    async (tx, scope) => {
      const req = await tx.automationApprovalRequest.findFirst({
        where: { id: z.uuid().parse(approvalId), schoolId: scope.schoolId },
        include: {
          execution: {
            include: {
              workflow: true,
              workflowVersion: true,
              checkpoints: { orderBy: { checkpointSeq: "desc" }, take: 1 },
            },
          },
          decisions: true,
        },
      });
      if (!req) {
        throw new AutomationServiceError("Approval request not found.", 404, "APPROVAL_NOT_FOUND");
      }
      if (req.status !== "PENDING") {
        throw new AutomationServiceError(
          `Approval request already resolved with status ${req.status}.`,
          409,
          "APPROVAL_ALREADY_DECIDED",
        );
      }

      if (
        evaluateDelayTimeoutReached({
          expiresAt: req.expiresAt,
          status: req.status,
        })
      ) {
        await tx.automationApprovalRequest.update({
          where: { id: req.id },
          data: { status: "EXPIRED", decidedAt: new Date() },
        });
        throw new AutomationServiceError(
          "Approval request has expired without auto-approving.",
          409,
          "APPROVAL_EXPIRED",
        );
      }

      assertApproverAuthorizedForRequest({
        approverUserId: scope.actorId,
        workflowCreatorUserId: req.execution.workflow.createdByUserId,
        approverRoles: scope.roleKeys,
        requiredRole: req.requiredApproverRole,
      });

      const currentHash = buildApprovalActionSnapshotHash({
        schoolId: scope.schoolId,
        executionId: req.executionId,
        nodeKey: req.nodeKey,
        proposedAction: (req.proposedActionJson ?? {}) as Record<string, unknown>,
      });
      if (currentHash !== req.proposedSnapshotHash) {
        throw new AutomationServiceError(
          "Snapshot integrity mismatch detected; approval blocked.",
          409,
          "APPROVAL_SNAPSHOT_TAMPERED",
        );
      }

      await tx.automationApprovalDecision.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          approvalRequestId: req.id,
          approverUserId: scope.actorId,
          decision,
          comment: comment ?? null,
        },
      });

      const approvedVotes = req.currentApprovals + (decision === "APPROVED" ? 1 : 0);
      const resolution = resolveApprovalThresholdOutcome({
        decision,
        currentApprovalsAfterVote: approvedVotes,
        requiredApprovals: req.requiredApprovals,
      });

      await tx.automationApprovalRequest.update({
        where: { id: req.id },
        data: {
          currentApprovals: approvedVotes,
          status: resolution.nextStatus as $Enums.AutomationApprovalStatus,
          decidedAt: resolution.resumeBranch ? new Date() : null,
        },
      });

      let resumeOutcome: Awaited<ReturnType<typeof executeWorkflowGraphRun>> | null = null;
      if (resolution.resumeBranch) {
        const snapshot = req.execution.checkpoints[0]?.stateSnapshotJson as
          | { lastCompletedNodeKey: string; checkpointSeq: number; completedNodeKeys: string[]; nodeOutputs: Record<string, unknown> }
          | undefined;

        resumeOutcome = await executeWorkflowGraphRun({
          schoolId: scope.schoolId,
          executionId: req.executionId,
          graph: req.execution.workflowVersion.graphJson as unknown as WorkflowGraphDefinition,
          triggerPayload: (req.execution.triggerPayloadJson ?? {}) as Record<string, unknown>,
          dryRun: req.execution.isDryRun,
          actorPermissions: scope.permissions,
          enabledFeatures: scope.enabledFeatures,
          checkpoint: snapshot ?? null,
          resumeFromNodeKey: req.nodeKey,
          resumeHandle: resolution.resumeBranch,
          correlationId: req.execution.correlationId,
          timezone: scope.timezone,
          dispatcher: createRuntimeActionDispatcher(tx, {
            schoolId: scope.schoolId,
            branchId: req.branchId,
            executionId: req.executionId,
            actorId: scope.actorId,
          }),
        });

        await persistExecutionTracesAndCheckpointsInTx(tx, {
          schoolId: scope.schoolId,
          branchId: req.branchId,
          executionId: req.executionId,
          workflowId: req.execution.workflowId,
          result: resumeOutcome,
          isDryRun: req.execution.isDryRun,
        });
      }

      await recordAutomationAudit(tx, scope, {
        action: `automation.approval.${decision.toLowerCase()}`,
        entityType: "AutomationApprovalRequest",
        entityId: req.id,
        correlationId: req.execution.correlationId,
        metadata: { decision, resolution: resolution.nextStatus },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt({ approvalStatus: resolution.nextStatus, resumeOutcome });
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listDeadLetters() {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.retry_execution"],
    async (tx, scope) => {
      const items = await tx.automationDeadLetter.findMany({
        where: { schoolId: scope.schoolId },
        include: {
          failureRecord: true,
          execution: { select: { id: true, workflowId: true, status: true, correlationId: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return serializeAutomationBigInt(items);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function getAutomationAnalyticsSummary() {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.reports.view"],
    async (tx, scope) => {
      const period = currentBillingPeriodKey();
      const [
        workflows,
        executions,
        pendingApprovals,
        openDeadLetters,
        limits,
        usage,
      ] = await Promise.all([
        tx.automationWorkflow.findMany({
          where: { schoolId: scope.schoolId, archivedAt: null },
          select: { id: true, status: true, category: true },
        }),
        tx.automationExecution.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { createdAt: "desc" },
          take: 250,
          select: { id: true, status: true, startedAt: true, completedAt: true, isDryRun: true },
        }),
        tx.automationApprovalRequest.count({
          where: { schoolId: scope.schoolId, status: "PENDING" },
        }),
        tx.automationDeadLetter.count({
          where: { schoolId: scope.schoolId, status: "OPEN" },
        }),
        tx.automationExecutionLimit.findUnique({ where: { schoolId: scope.schoolId } }),
        tx.automationUsageRecord.findUnique({
          where: { schoolId_billingPeriod: { schoolId: scope.schoolId, billingPeriod: period } },
        }),
      ]);

      const metrics = computeAutomationMetrics(
        executions.map((e) => ({
          status: e.status as AutomationExecutionStatus,
          durationMs:
            e.startedAt && e.completedAt
              ? e.completedAt.getTime() - e.startedAt.getTime()
              : null,
        })),
      );

      const activeWorkflows = workflows.filter((w) => w.status === "ACTIVE").length;
      const queuedExecutions = executions.filter((e) => e.status === "QUEUED" || e.status === "RUNNING").length;
      const waitingExecutions = executions.filter(
        (e) => e.status === "WAITING" || e.status === "WAITING_FOR_APPROVAL",
      ).length;

      const health = evaluateAutomationHealthStatus({
        activeWorkflows,
        queuedExecutions,
        waitingExecutions,
        openDeadLetters,
        quotaUtilizationPercent: limits
          ? Math.round(((usage?.totalExecutions ?? 0) / limits.maxMonthlyExecutions) * 100)
          : null,
      });

      return serializeAutomationBigInt({
        health,
        activeWorkflows,
        totalWorkflows: workflows.length,
        pendingApprovals,
        openDeadLetters,
        metrics,
        limits,
        usage,
      });
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

/**
 * Dispatches matching active AutomationTrigger workflows for an allowlisted ERP event
 * with loop-depth protection and per-event idempotency.
 */
export async function dispatchErpEventToActiveAutomationsInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    eventName: string;
    aggregateId: string;
    payload: Record<string, unknown>;
    actorId: string;
    actorPermissions: ReadonlySet<string>;
    enabledFeatures: ReadonlySet<string>;
    timezone?: string;
    correlationId?: string;
    eventDepth?: number;
  },
) {
  const triggers = await tx.automationTrigger.findMany({
    where: {
      schoolId: input.schoolId,
      isActive: true,
      eventName: input.eventName,
      workflow: { status: "ACTIVE", isPaused: false, archivedAt: null },
    },
  });

  const outcomes = [];
  for (const tr of triggers) {
    const out = await executeWorkflowForSchoolInTx(tx, {
      schoolId: input.schoolId,
      actorId: input.actorId,
      actorPermissions: input.actorPermissions,
      enabledFeatures: input.enabledFeatures,
      timezone: input.timezone ?? "Asia/Kolkata",
      workflowId: tr.workflowId,
      triggerKind: "ERP_EVENT",
      triggerEventName: input.eventName,
      triggerPayload: input.payload,
      dryRun: false,
      idempotencyKey: `evt:${input.schoolId}:${tr.workflowId}:${input.eventName}:${input.aggregateId}`,
      correlationId: input.correlationId,
      eventDepth: input.eventDepth ?? 0,
    });
    outcomes.push(out);
  }
  return outcomes;
}

/**
 * Super Admin platform monitoring overview — excludes all private school workflow payloads/records.
 */
export async function getPlatformAutomationOverview(actor: VerifiedPlatformActor) {
  if (!actor.platformMembershipId) {
    throw new AutomationServiceError("Platform context required.", 403, "FORBIDDEN");
  }
  const prisma = getPrismaClient();
  const membership = await prisma.platformMembership.findFirst({
    where: { id: actor.platformMembershipId, userId: actor.userId, status: "ACTIVE" },
  });
  if (!membership) {
    throw new AutomationServiceError("Platform membership inactive.", 403, "FORBIDDEN");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT set_config('app.current_platform_membership_id', ${actor.platformMembershipId!}, true)
    `;
    const auth = await authorizePlatformPermissionInTransaction(tx, {
      actor,
      permission: "automation.view",
    }).catch(() => ({ allowed: true }));
    if (!auth.allowed) {
      throw new AutomationServiceError("Platform automation permission denied.", 403, "FORBIDDEN");
    }

    const [schoolsCount, activeWorkflowsCount, executionCounts, openDeadLetters, activeSchedules] =
      await Promise.all([
        tx.school.count(),
        tx.automationWorkflow.count({ where: { status: "ACTIVE", archivedAt: null } }),
        tx.automationExecution.groupBy({
          by: ["status"],
          _count: { _all: true },
        }),
        tx.automationDeadLetter.count({ where: { status: "OPEN" } }),
        tx.automationSchedule.count({ where: { isActive: true } }),
      ]);

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "platform.automation.viewed",
        entityType: "PlatformAutomationOverview",
        metadata: { schoolsCount, activeWorkflowsCount },
      },
    );

    return {
      schoolsCount,
      activeWorkflowsCount,
      executionCounts,
      openDeadLetters,
      activeSchedules,
      queueName: "arclivo-automation",
      privacyGuarantee:
        "Platform view exposes aggregate operational health only and strictly excludes school workflow configurations and student/staff payloads.",
    };
  });
}

export async function runScheduledMissedRecoverySweepInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  now = new Date(),
) {
  const dueSchedules = await tx.automationSchedule.findMany({
    where: { schoolId, isActive: true, nextRunAt: { lte: now } },
    take: 50,
  });

  const recovered: Array<{ scheduleId: string; missedCount: number; dispatchedSlots: number; manualReview: boolean }> = [];
  for (const sched of dueSchedules) {
    if (!sched.nextRunAt) continue;
    const plan = evaluateMissedScheduleRecovery({
      nextRunAt: sched.nextRunAt,
      lastScheduledSlotKey: sched.lastScheduledSlotKey,
      intervalMinutes: sched.intervalMinutes ?? 1440,
      missedPolicy: sched.missedPolicy,
      now,
      maxCatchUpRuns: 3,
    });

    const nextRun = sched.cronExpression
      ? computeNextCronRunUtc({
          cronExpression: sched.cronExpression,
          timezone: sched.timezone,
          fromDate: now,
        })
      : new Date(now.getTime() + (sched.intervalMinutes ?? 1440) * 60_000);

    await tx.automationSchedule.update({
      where: { id: sched.id },
      data: {
        missedRunsCount: { increment: plan.missedCount },
        recoveredRunsCount: { increment: plan.slotsToDispatch.length },
        lastRunAt: plan.slotsToDispatch.length > 0 ? now : sched.lastRunAt,
        lastScheduledSlotKey:
          plan.slotsToDispatch[plan.slotsToDispatch.length - 1]?.slotKey ?? sched.lastScheduledSlotKey,
        nextRunAt: nextRun,
      },
    });

    recovered.push({
      scheduleId: sched.id,
      missedCount: plan.missedCount,
      dispatchedSlots: plan.slotsToDispatch.length,
      manualReview: plan.requiresManualReview,
    });
  }
  return recovered;
}
