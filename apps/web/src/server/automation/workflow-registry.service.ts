import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  BUILTIN_AUTOMATION_TEMPLATES,
  getBuiltinAutomationTemplate,
} from "@arclivo/automation/templates";
import { getNodeDefinition } from "@arclivo/automation/registry";
import { AUTOMATION_VARIABLE_REGISTRY, assertNoSensitiveVariableKey } from "@arclivo/automation/variables";
import { createWorkflowInputSchema, scheduleConfigSchema } from "@arclivo/automation/schemas";
import { assertCanTransitionWorkflowLifecycle, prepareWorkflowFromBuiltinTemplate } from "@arclivo/automation/services";
import { computeNextCronRunUtc } from "@arclivo/automation/engine/scheduler";
import { buildVersionChangelogSummary, computeWorkflowGraphChecksum } from "@arclivo/automation/versions";
import { validateWorkflowGraph } from "@arclivo/automation/workflows";
import type {
  AutomationTriggerKind,
  AutomationWorkflowStatus,
  WorkflowGraphDefinition,
} from "@arclivo/automation/types";
import type { Prisma } from "@arclivo/database/client";
import {
  AutomationServiceError,
  invalidateAutomationCaches,
  recordAutomationAudit,
  runAutomationTransaction,
  serializeAutomationBigInt,
  toPrismaMissedPolicy,
  toPrismaNodeCategory,
  toPrismaTriggerKind,
  toPrismaWorkflowStatus,
} from "./automation-auth";

function inferTriggerKindFromNode(nodeType: string): AutomationTriggerKind {
  if (nodeType.startsWith("schedule.")) return "SCHEDULED";
  if (nodeType === "trigger.erp_event") return "ERP_EVENT";
  if (nodeType === "trigger.threshold") return "THRESHOLD";
  if (nodeType === "trigger.approval_completed") return "APPROVAL_COMPLETED";
  if (nodeType === "trigger.record_event") return "RECORD_CREATED";
  return "MANUAL";
}

function normalizeCode(raw: string | undefined, fallbackName: string): string {
  const base = (raw || fallbackName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "workflow"}-${randomUUID().slice(0, 6)}`;
}

async function syncNodesAndEdgesInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    workflowVersionId: string;
    graph: WorkflowGraphDefinition;
  },
) {
  await tx.automationEdge.deleteMany({
    where: { schoolId: input.schoolId, workflowVersionId: input.workflowVersionId },
  });
  await tx.automationNode.deleteMany({
    where: { schoolId: input.schoolId, workflowVersionId: input.workflowVersionId },
  });

  if (input.graph.nodes.length > 0) {
    await tx.automationNode.createMany({
      data: input.graph.nodes.map((node) => {
        const def = getNodeDefinition(node.type);
        return {
          id: randomUUID(),
          schoolId: input.schoolId,
          workflowVersionId: input.workflowVersionId,
          nodeKey: node.id,
          nodeType: node.type,
          category: toPrismaNodeCategory(def?.category ?? "ACTION"),
          label: node.label,
          configJson: node.config as Prisma.InputJsonValue,
          positionX: node.position?.x ?? 100,
          positionY: node.position?.y ?? 100,
          retryPolicyJson: (node.retryPolicy ?? {}) as Prisma.InputJsonValue,
          requiredPermission: def?.requiredPermissions[0] ?? null,
          featureKey: def?.featureKey ?? null,
        };
      }),
    });
  }

  if (input.graph.edges.length > 0) {
    await tx.automationEdge.createMany({
      data: input.graph.edges.map((edge) => ({
        id: randomUUID(),
        schoolId: input.schoolId,
        workflowVersionId: input.workflowVersionId,
        edgeKey: edge.id,
        sourceNodeKey: edge.source,
        sourceHandle: edge.sourceHandle ?? "default",
        targetNodeKey: edge.target,
        targetHandle: edge.targetHandle ?? "default",
        conditionLabel: edge.conditionLabel ?? null,
      })),
    });
  }
}

async function syncTriggersAndSchedulesInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId: string | null;
    workflowId: string;
    workflowVersionId: string;
    graph: WorkflowGraphDefinition;
    timezone: string;
    activate: boolean;
  },
) {
  await tx.automationTrigger.updateMany({
    where: { schoolId: input.schoolId, workflowId: input.workflowId },
    data: { isActive: false },
  });
  await tx.automationSchedule.updateMany({
    where: { schoolId: input.schoolId, workflowId: input.workflowId },
    data: { isActive: false },
  });

  if (!input.activate) return;

  for (const node of input.graph.nodes) {
    const def = getNodeDefinition(node.type);
    if (def?.category !== "TRIGGER") continue;

    const triggerKind = inferTriggerKindFromNode(node.type);
    await tx.automationTrigger.create({
      data: {
        id: randomUUID(),
        schoolId: input.schoolId,
        branchId: input.branchId,
        workflowId: input.workflowId,
        workflowVersionId: input.workflowVersionId,
        triggerKind: toPrismaTriggerKind(triggerKind),
        eventName:
          typeof node.config.eventName === "string"
            ? node.config.eventName
            : typeof node.config.entityType === "string"
              ? node.config.entityType
              : null,
        thresholdRuleJson: (node.config ?? {}) as Prisma.InputJsonValue,
        filterJson: {} as Prisma.InputJsonValue,
        isActive: true,
      },
    });

    if (triggerKind === "SCHEDULED") {
      const hm =
        typeof node.config.dailyTimeHm === "string" ? node.config.dailyTimeHm : "09:00";
      const [hStr, mStr] = hm.split(":");
      const cronExpr =
        typeof node.config.cronExpression === "string"
          ? node.config.cronExpression
          : `${Number(mStr ?? 0)} ${Number(hStr ?? 9)} * * *`;

      const nextRunAt = computeNextCronRunUtc({
        cronExpression: cronExpr,
        timezone: input.timezone,
      });

      await tx.automationSchedule.create({
        data: {
          id: randomUUID(),
          schoolId: input.schoolId,
          branchId: input.branchId,
          workflowId: input.workflowId,
          workflowVersionId: input.workflowVersionId,
          scheduleKind: node.type === "schedule.cron" ? "CRON" : "DAILY",
          cronExpression: cronExpr,
          intervalMinutes: node.type === "schedule.daily" ? 1440 : 60,
          timezone: input.timezone,
          nextRunAt,
          missedPolicy: toPrismaMissedPolicy(
            (node.config.missedPolicy as "SKIP_MISSED" | "RUN_ONCE_AFTER_RECOVERY" | "CATCH_UP_BOUNDED" | "MANUAL_REVIEW") ??
              "SKIP_MISSED",
          ),
          isActive: true,
        },
      });
    }
  }
}

export async function ensureSchoolAutomationDefaultsInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
) {
  await tx.automationExecutionLimit.upsert({
    where: { schoolId },
    create: {
      id: randomUUID(),
      schoolId,
      maxActiveWorkflows: Number(process.env.AUTOMATION_MAX_ACTIVE_WORKFLOWS || 25),
      maxMonthlyExecutions: 10000,
      maxNodesPerWorkflow: 50,
      maxStepsPerRun: Number(process.env.AUTOMATION_MAX_STEPS_PER_RUN || 150),
      maxWaitHours: 720,
      maxIterationItems: 200,
      maxConcurrentExecs: 10,
      maxRetryAttempts: 4,
      maxLoopDepth: Number(process.env.AUTOMATION_MAX_LOOP_DEPTH || 3),
      isGlobalPaused: false,
    },
    update: {},
  });

  // Seed safe catalog variables
  for (const v of AUTOMATION_VARIABLE_REGISTRY.slice(0, 12)) {
    await tx.automationVariable.upsert({
      where: { schoolId_variableKey: { schoolId, variableKey: v.key } },
      create: {
        id: randomUUID(),
        schoolId,
        variableKey: v.key,
        valueType: v.valueType,
        scope: "WORKFLOW",
        description: v.description,
        isSensitive: false,
      },
      update: {},
    });
  }
}

export async function seedBuiltinAutomationTemplatesInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
) {
  const count = await tx.automationTemplate.count({
    where: { schoolId, isBuiltIn: true },
  });
  if (count >= BUILTIN_AUTOMATION_TEMPLATES.length) return;

  for (const tpl of BUILTIN_AUTOMATION_TEMPLATES) {
    const existing = await tx.automationTemplate.findUnique({
      where: { schoolId_code: { schoolId, code: tpl.code } },
      select: { id: true },
    });
    if (existing) continue;

    const templateId = randomUUID();
    const versionId = randomUUID();
    await tx.automationTemplate.create({
      data: {
        id: templateId,
        schoolId,
        code: tpl.code,
        name: tpl.name,
        domainCategory: tpl.domainCategory,
        description: tpl.description,
        requiredPermissionsJson: [...tpl.requiredPermissions] as Prisma.InputJsonValue,
        requiredIntegrationsJson: [...tpl.requiredIntegrations] as Prisma.InputJsonValue,
        activeVersionId: versionId,
        isBuiltIn: true,
      },
    });

    await tx.automationTemplateVersion.create({
      data: {
        id: versionId,
        schoolId,
        templateId,
        versionNumber: 1,
        graphJson: tpl.graph as unknown as Prisma.InputJsonValue,
        layoutJson: {
          nodes: tpl.graph.nodes.map((n) => ({ id: n.id, position: n.position })),
        } as Prisma.InputJsonValue,
        changelog: "Initial built-in Phase 26 school automation template",
      },
    });
  }
}

export async function listWorkflows(filters?: { status?: string; category?: string }) {
  return runAutomationTransaction(
    ["school.automation.view", "automation.view"],
    async (tx, scope) => {
      await ensureSchoolAutomationDefaultsInTx(tx, scope.schoolId);
      const workflows = await tx.automationWorkflow.findMany({
        where: {
          schoolId: scope.schoolId,
          archivedAt: null,
          ...(filters?.status ? { status: toPrismaWorkflowStatus(filters.status as AutomationWorkflowStatus) } : {}),
          ...(filters?.category ? { category: filters.category } : {}),
        },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          triggers: { where: { isActive: true }, take: 3 },
          schedules: { where: { isActive: true }, take: 3 },
          _count: { select: { executions: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      });
      return serializeAutomationBigInt(workflows);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function getWorkflowDetails(workflowId: string) {
  return runAutomationTransaction(
    ["school.automation.view", "automation.view"],
    async (tx, scope) => {
      const wf = await tx.automationWorkflow.findFirst({
        where: { id: z.uuid().parse(workflowId), schoolId: scope.schoolId, archivedAt: null },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            include: { nodes: true, edges: true },
          },
          triggers: true,
          schedules: true,
        },
      });
      if (!wf) {
        throw new AutomationServiceError("Workflow not found.", 404, "WORKFLOW_NOT_FOUND");
      }
      return serializeAutomationBigInt(wf);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createWorkflow(rawInput: unknown) {
  const input = createWorkflowInputSchema.parse(rawInput);
  return runAutomationTransaction(
    ["school.automation.create"],
    async (tx, scope) => {
      await ensureSchoolAutomationDefaultsInTx(tx, scope.schoolId);
      const validation = validateWorkflowGraph(input.graph, {
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
      });

      const workflowId = randomUUID();
      const versionId = randomUUID();
      const code = normalizeCode(input.code, input.name);

      const wf = await tx.automationWorkflow.create({
        data: {
          id: workflowId,
          schoolId: scope.schoolId,
          branchId: input.branchId ?? scope.activeBranchId ?? null,
          code,
          name: input.name,
          description: input.description ?? null,
          category: input.category,
          status: validation.valid ? "DRAFT" : "VALIDATION_FAILED",
          activeVersionId: null,
          latestVersionNumber: 1,
          createdByUserId: scope.actorId,
        },
      });

      await tx.automationWorkflowVersion.create({
        data: {
          id: versionId,
          schoolId: scope.schoolId,
          workflowId,
          versionNumber: 1,
          graphJson: input.graph as unknown as Prisma.InputJsonValue,
          layoutJson: {
            nodes: input.graph.nodes.map((n) => ({ id: n.id, position: n.position })),
          } as Prisma.InputJsonValue,
          graphSha256: validation.graphSha256 || computeWorkflowGraphChecksum(input.graph),
          validationStatus: validation.valid ? "VALID" : "INVALID",
          validationErrorsJson: validation.errors as unknown as Prisma.InputJsonValue,
          status: "DRAFT",
          createdByUserId: scope.actorId,
        },
      });

      await syncNodesAndEdgesInTx(tx, {
        schoolId: scope.schoolId,
        workflowVersionId: versionId,
        graph: input.graph,
      });

      await recordAutomationAudit(tx, scope, {
        action: "automation.workflow.created",
        entityType: "AutomationWorkflow",
        entityId: workflowId,
        metadata: { code, valid: validation.valid, errorCount: validation.errors.length },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt({ workflow: wf, versionId, validation });
    },
    { requireFeatureKey: "automation" },
  );
}

export async function updateWorkflowDraftGraph(
  workflowId: string,
  rawPayload: {
    name?: string;
    description?: string | null;
    graph: WorkflowGraphDefinition;
    createNewVersion?: boolean;
  },
) {
  return runAutomationTransaction(
    ["school.automation.edit"],
    async (tx, scope) => {
      const wf = await tx.automationWorkflow.findFirst({
        where: { id: z.uuid().parse(workflowId), schoolId: scope.schoolId, archivedAt: null },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });
      if (!wf) {
        throw new AutomationServiceError("Workflow not found.", 404, "WORKFLOW_NOT_FOUND");
      }

      const validation = validateWorkflowGraph(rawPayload.graph, {
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
      });

      const latest = wf.versions[0];
      const shouldForkVersion =
        rawPayload.createNewVersion ||
        !latest ||
        latest.status === "PUBLISHED" ||
        latest.status === "ACTIVE";

      let targetVersionId: string;
      let nextVersionNumber = wf.latestVersionNumber;

      if (shouldForkVersion) {
        nextVersionNumber = wf.latestVersionNumber + 1;
        targetVersionId = randomUUID();
        const changelog = latest
          ? buildVersionChangelogSummary(
              latest.graphJson as unknown as WorkflowGraphDefinition,
              rawPayload.graph,
            )
          : "Initial draft";
        await tx.automationWorkflowVersion.create({
          data: {
            id: targetVersionId,
            schoolId: scope.schoolId,
            workflowId: wf.id,
            versionNumber: nextVersionNumber,
            graphJson: rawPayload.graph as unknown as Prisma.InputJsonValue,
            layoutJson: {
              nodes: rawPayload.graph.nodes.map((n) => ({ id: n.id, position: n.position })),
              changelog,
            } as Prisma.InputJsonValue,
            graphSha256: validation.graphSha256 || computeWorkflowGraphChecksum(rawPayload.graph),
            validationStatus: validation.valid ? "VALID" : "INVALID",
            validationErrorsJson: validation.errors as unknown as Prisma.InputJsonValue,
            status: "DRAFT",
            createdByUserId: scope.actorId,
          },
        });
      } else {
        targetVersionId = latest.id;
        await tx.automationWorkflowVersion.update({
          where: { id: latest.id },
          data: {
            graphJson: rawPayload.graph as unknown as Prisma.InputJsonValue,
            layoutJson: {
              nodes: rawPayload.graph.nodes.map((n) => ({ id: n.id, position: n.position })),
            } as Prisma.InputJsonValue,
            graphSha256: validation.graphSha256 || computeWorkflowGraphChecksum(rawPayload.graph),
            validationStatus: validation.valid ? "VALID" : "INVALID",
            validationErrorsJson: validation.errors as unknown as Prisma.InputJsonValue,
          },
        });
      }

      await syncNodesAndEdgesInTx(tx, {
        schoolId: scope.schoolId,
        workflowVersionId: targetVersionId,
        graph: rawPayload.graph,
      });

      const updated = await tx.automationWorkflow.update({
        where: { id: wf.id },
        data: {
          name: rawPayload.name ?? wf.name,
          description: rawPayload.description !== undefined ? rawPayload.description : wf.description,
          latestVersionNumber: nextVersionNumber,
          status:
            wf.status === "ACTIVE" || wf.status === "PAUSED"
              ? wf.status
              : validation.valid
                ? "DRAFT"
                : "VALIDATION_FAILED",
        },
      });

      await recordAutomationAudit(tx, scope, {
        action: "automation.workflow.updated",
        entityType: "AutomationWorkflow",
        entityId: wf.id,
        metadata: { versionId: targetVersionId, versionNumber: nextVersionNumber, valid: validation.valid },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt({ workflow: updated, versionId: targetVersionId, validation });
    },
    { requireFeatureKey: "automation" },
  );
}

export async function validateStoredWorkflow(workflowId: string) {
  return runAutomationTransaction(
    ["school.automation.edit", "school.automation.publish"],
    async (tx, scope) => {
      const wf = await tx.automationWorkflow.findFirst({
        where: { id: z.uuid().parse(workflowId), schoolId: scope.schoolId, archivedAt: null },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });
      if (!wf || !wf.versions[0]) {
        throw new AutomationServiceError("Workflow version not found.", 404, "WORKFLOW_NOT_FOUND");
      }
      const ver = wf.versions[0];
      const validation = validateWorkflowGraph(ver.graphJson, {
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
      });
      await tx.automationWorkflowVersion.update({
        where: { id: ver.id },
        data: {
          validationStatus: validation.valid ? "VALID" : "INVALID",
          validationErrorsJson: validation.errors as unknown as Prisma.InputJsonValue,
        },
      });
      if (wf.status === "DRAFT" || wf.status === "VALIDATION_FAILED") {
        await tx.automationWorkflow.update({
          where: { id: wf.id },
          data: { status: validation.valid ? "DRAFT" : "VALIDATION_FAILED" },
        });
      }
      return validation;
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function publishWorkflowVersion(workflowId: string, versionId?: string) {
  return runAutomationTransaction(
    ["school.automation.publish"],
    async (tx, scope) => {
      const wf = await tx.automationWorkflow.findFirst({
        where: { id: z.uuid().parse(workflowId), schoolId: scope.schoolId, archivedAt: null },
        include: { versions: { orderBy: { versionNumber: "desc" } } },
      });
      if (!wf) {
        throw new AutomationServiceError("Workflow not found.", 404, "WORKFLOW_NOT_FOUND");
      }
      const targetVer = versionId
        ? wf.versions.find((v) => v.id === versionId)
        : wf.versions[0];
      if (!targetVer) {
        throw new AutomationServiceError("Target workflow version not found.", 404, "VERSION_NOT_FOUND");
      }

      const validation = validateWorkflowGraph(targetVer.graphJson, {
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
      });
      if (!validation.valid) {
        throw new AutomationServiceError(
          "Workflow validation failed and cannot be published.",
          422,
          "WORKFLOW_VALIDATION_FAILED",
          validation.errors,
        );
      }

      const published = await tx.automationWorkflowVersion.update({
        where: { id: targetVer.id },
        data: {
          status: "PUBLISHED",
          validationStatus: "VALID",
          graphSha256: validation.graphSha256,
          publishedAt: new Date(),
          approvedByUserId: scope.actorId,
          approvedAt: new Date(),
        },
      });

      const updatedWf = await tx.automationWorkflow.update({
        where: { id: wf.id },
        data: {
          activeVersionId: targetVer.id,
          status: wf.status === "ACTIVE" ? "ACTIVE" : "PUBLISHED",
        },
      });

      await recordAutomationAudit(tx, scope, {
        action: "automation.workflow.published",
        entityType: "AutomationWorkflowVersion",
        entityId: targetVer.id,
        metadata: { workflowId: wf.id, versionNumber: targetVer.versionNumber, sha256: validation.graphSha256 },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt({ workflow: updatedWf, publishedVersion: published });
    },
    { requireFeatureKey: "automation" },
  );
}

export async function setWorkflowActivationState(
  workflowId: string,
  action: "ACTIVATE" | "PAUSE" | "ARCHIVE",
  reason?: string,
) {
  const perm = action === "PAUSE" ? "school.automation.pause" : "school.automation.activate";
  return runAutomationTransaction(
    [perm],
    async (tx, scope) => {
      const wf = await tx.automationWorkflow.findFirst({
        where: { id: z.uuid().parse(workflowId), schoolId: scope.schoolId, archivedAt: null },
        include: { versions: { orderBy: { versionNumber: "desc" } } },
      });
      if (!wf) {
        throw new AutomationServiceError("Workflow not found.", 404, "WORKFLOW_NOT_FOUND");
      }

      const nextStatus: AutomationWorkflowStatus =
        action === "ACTIVATE" ? "ACTIVE" : action === "PAUSE" ? "PAUSED" : "ARCHIVED";
      assertCanTransitionWorkflowLifecycle(wf.status as AutomationWorkflowStatus, nextStatus);

      const activeVersion = wf.activeVersionId
        ? wf.versions.find((v) => v.id === wf.activeVersionId)
        : wf.versions.find((v) => v.status === "PUBLISHED");

      if (action === "ACTIVATE") {
        if (!activeVersion) {
          throw new AutomationServiceError(
            "Workflow must be published before it can be activated.",
            409,
            "NOT_PUBLISHED",
          );
        }
        const limit = await tx.automationExecutionLimit.findUnique({ where: { schoolId: scope.schoolId } });
        const activeCount = await tx.automationWorkflow.count({
          where: { schoolId: scope.schoolId, status: "ACTIVE", archivedAt: null, id: { not: wf.id } },
        });
        if (limit && activeCount >= limit.maxActiveWorkflows) {
          throw new AutomationServiceError(
            `Active workflow quota (${limit.maxActiveWorkflows}) reached.`,
            429,
            "WORKFLOW_LIMIT_REACHED",
          );
        }

        await syncTriggersAndSchedulesInTx(tx, {
          schoolId: scope.schoolId,
          branchId: wf.branchId,
          workflowId: wf.id,
          workflowVersionId: activeVersion.id,
          graph: activeVersion.graphJson as unknown as WorkflowGraphDefinition,
          timezone: scope.timezone,
          activate: true,
        });
      } else {
        await tx.automationTrigger.updateMany({
          where: { schoolId: scope.schoolId, workflowId: wf.id },
          data: { isActive: false },
        });
        await tx.automationSchedule.updateMany({
          where: { schoolId: scope.schoolId, workflowId: wf.id },
          data: { isActive: false },
        });
      }

      const updated = await tx.automationWorkflow.update({
        where: { id: wf.id },
        data: {
          status: toPrismaWorkflowStatus(nextStatus),
          activeVersionId: activeVersion?.id ?? wf.activeVersionId,
          isPaused: action === "PAUSE",
          pausedReason: action === "PAUSE" ? (reason ?? "Paused by administrator") : null,
          archivedAt: action === "ARCHIVE" ? new Date() : null,
        },
      });

      await recordAutomationAudit(tx, scope, {
        action: `automation.workflow.${action.toLowerCase()}`,
        entityType: "AutomationWorkflow",
        entityId: wf.id,
        metadata: { nextStatus, reason },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt(updated);
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listTemplates(domainCategory?: string) {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.templates.use", "automation.view"],
    async (tx, scope) => {
      await seedBuiltinAutomationTemplatesInTx(tx, scope.schoolId);
      const templates = await tx.automationTemplate.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(domainCategory ? { domainCategory } : {}),
        },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
        orderBy: [{ domainCategory: "asc" }, { name: "asc" }],
      });
      return serializeAutomationBigInt(templates);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function installTemplateWorkflow(templateIdOrCode: string, customName?: string) {
  return runAutomationTransaction(
    ["school.automation.templates.use", "school.automation.create"],
    async (tx, scope) => {
      await seedBuiltinAutomationTemplatesInTx(tx, scope.schoolId);
      await ensureSchoolAutomationDefaultsInTx(tx, scope.schoolId);

      const tplRecord = await tx.automationTemplate.findFirst({
        where: {
          schoolId: scope.schoolId,
          OR: [
            ...(z.uuid().safeParse(templateIdOrCode).success ? [{ id: templateIdOrCode }] : []),
            { code: templateIdOrCode },
          ],
        },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });

      let graph: WorkflowGraphDefinition;
      let name: string;
      let description: string;
      let domainCategory: string;

      if (tplRecord?.versions[0]) {
        graph = tplRecord.versions[0].graphJson as unknown as WorkflowGraphDefinition;
        name = customName?.trim() || tplRecord.name;
        description = tplRecord.description;
        domainCategory = tplRecord.domainCategory;
      } else {
        const prepared = prepareWorkflowFromBuiltinTemplate({
          templateCode: templateIdOrCode,
          customName,
          actorPermissions: scope.permissions,
          enabledFeatures: scope.enabledFeatures,
        });
        graph = prepared.graph;
        name = customName?.trim() || prepared.template.name;
        description = prepared.template.description;
        domainCategory = prepared.template.domainCategory;
      }

      const validation = validateWorkflowGraph(graph, {
        actorPermissions: scope.permissions,
        enabledFeatures: scope.enabledFeatures,
      });

      const workflowId = randomUUID();
      const versionId = randomUUID();
      const code = normalizeCode(undefined, name);

      // Installed templates ALWAYS begin INACTIVE (DRAFT) until verified & published/activated
      const workflow = await tx.automationWorkflow.create({
        data: {
          id: workflowId,
          schoolId: scope.schoolId,
          branchId: scope.activeBranchId ?? null,
          code,
          name,
          description,
          category: domainCategory,
          status: "DRAFT",
          activeVersionId: null,
          latestVersionNumber: 1,
          createdByUserId: scope.actorId,
        },
      });

      await tx.automationWorkflowVersion.create({
        data: {
          id: versionId,
          schoolId: scope.schoolId,
          workflowId,
          versionNumber: 1,
          graphJson: { ...graph, name } as unknown as Prisma.InputJsonValue,
          layoutJson: {
            nodes: graph.nodes.map((n) => ({ id: n.id, position: n.position })),
          } as Prisma.InputJsonValue,
          graphSha256: validation.graphSha256 || computeWorkflowGraphChecksum(graph),
          validationStatus: validation.valid ? "VALID" : "INVALID",
          validationErrorsJson: validation.errors as unknown as Prisma.InputJsonValue,
          status: "DRAFT",
          createdByUserId: scope.actorId,
        },
      });

      await syncNodesAndEdgesInTx(tx, { schoolId: scope.schoolId, workflowVersionId: versionId, graph });

      await recordAutomationAudit(tx, scope, {
        action: "automation.template.installed",
        entityType: "AutomationWorkflow",
        entityId: workflowId,
        metadata: { templateIdOrCode, initialStatus: "DRAFT" },
      });

      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt({ workflow, versionId, validation });
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listSchoolVariables() {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.manage_variables"],
    async (tx, scope) => {
      await ensureSchoolAutomationDefaultsInTx(tx, scope.schoolId);
      const rows = await tx.automationVariable.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: { variableKey: "asc" },
      });
      return {
        allowlistedRegistry: AUTOMATION_VARIABLE_REGISTRY,
        schoolVariables: serializeAutomationBigInt(rows),
      };
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function upsertSchoolVariable(input: {
  variableKey: string;
  valueType: "string" | "number" | "boolean" | "datetime" | "uuid";
  description?: string;
  defaultValue?: unknown;
}) {
  assertNoSensitiveVariableKey(input.variableKey);
  return runAutomationTransaction(
    ["school.automation.manage_variables"],
    async (tx, scope) => {
      const row = await tx.automationVariable.upsert({
        where: {
          schoolId_variableKey: { schoolId: scope.schoolId, variableKey: input.variableKey },
        },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          variableKey: input.variableKey,
          valueType: input.valueType,
          description: input.description ?? null,
          defaultValueJson: (input.defaultValue ?? null) as Prisma.InputJsonValue,
          isSensitive: false,
        },
        update: {
          valueType: input.valueType,
          description: input.description ?? null,
          defaultValueJson: (input.defaultValue ?? null) as Prisma.InputJsonValue,
        },
      });
      return serializeAutomationBigInt(row);
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listSchedules() {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.manage_schedules"],
    async (tx, scope) => {
      const schedules = await tx.automationSchedule.findMany({
        where: { schoolId: scope.schoolId },
        include: { workflow: { select: { id: true, name: true, code: true, status: true } } },
        orderBy: { nextRunAt: "asc" },
      });
      return serializeAutomationBigInt(schedules);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function updateSchedulePolicy(scheduleId: string, rawInput: unknown) {
  const parsed = scheduleConfigSchema.parse(rawInput);
  return runAutomationTransaction(
    ["school.automation.manage_schedules"],
    async (tx, scope) => {
      const sched = await tx.automationSchedule.findFirst({
        where: { id: z.uuid().parse(scheduleId), schoolId: scope.schoolId },
      });
      if (!sched) {
        throw new AutomationServiceError("Schedule not found.", 404, "SCHEDULE_NOT_FOUND");
      }
      const nextRunAt = parsed.cronExpression
        ? computeNextCronRunUtc({
            cronExpression: parsed.cronExpression,
            timezone: parsed.timezone,
          })
        : sched.nextRunAt;
      const updated = await tx.automationSchedule.update({
        where: { id: sched.id },
        data: {
          scheduleKind: parsed.scheduleKind,
          cronExpression: parsed.cronExpression ?? sched.cronExpression,
          intervalMinutes: parsed.intervalMinutes ?? sched.intervalMinutes,
          timezone: parsed.timezone,
          missedPolicy: toPrismaMissedPolicy(parsed.missedPolicy),
          nextRunAt,
        },
      });
      return serializeAutomationBigInt(updated);
    },
    { requireFeatureKey: "automation" },
  );
}

export async function listServiceIdentities() {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.manage_limits"],
    async (tx, scope) => {
      const rows = await tx.automationServiceIdentity.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: { createdAt: "desc" },
      });
      return serializeAutomationBigInt(rows);
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createOrRevokeServiceIdentity(input: {
  action: "CREATE" | "REVOKE";
  identityId?: string;
  name?: string;
  allowedPermissions?: string[];
  allowedActionTypes?: string[];
}) {
  return runAutomationTransaction(
    ["school.automation.manage_limits", "school.automation.activate"],
    async (tx, scope) => {
      if (input.action === "REVOKE" && input.identityId) {
        const existing = await tx.automationServiceIdentity.findFirst({
          where: { id: z.uuid().parse(input.identityId), schoolId: scope.schoolId },
        });
        if (!existing) {
          throw new AutomationServiceError("Service identity not found.", 404, "IDENTITY_NOT_FOUND");
        }
        const revoked = await tx.automationServiceIdentity.update({
          where: { id: existing.id },
          data: { isRevoked: true, revokedAt: new Date() },
        });
        await recordAutomationAudit(tx, scope, {
          action: "automation.identity.revoked",
          entityType: "AutomationServiceIdentity",
          entityId: existing.id,
        });
        return serializeAutomationBigInt(revoked);
      }

      // Enforce least-privilege: scoped identity NEVER receives super-admin or permissions actor lacks
      const requestedPerms = (input.allowedPermissions ?? ["school.automation.execute"]).filter((p) =>
        scope.permissions.has(p) || p.startsWith("school.automation."),
      );
      const created = await tx.automationServiceIdentity.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: scope.activeBranchId ?? null,
          name: input.name?.trim() || "Scoped ERP Automation Runner",
          allowedActionTypes: (input.allowedActionTypes ?? []) as Prisma.InputJsonValue,
          allowedPermissions: requestedPerms as Prisma.InputJsonValue,
          createdByUserId: scope.actorId,
        },
      });
      await recordAutomationAudit(tx, scope, {
        action: "automation.identity.created",
        entityType: "AutomationServiceIdentity",
        entityId: created.id,
      });
      return serializeAutomationBigInt(created);
    },
    { requireFeatureKey: "automation" },
  );
}

export async function getAutomationLimitsAndUsage() {
  return runAutomationTransaction(
    ["school.automation.view", "school.automation.reports.view"],
    async (tx, scope) => {
      await ensureSchoolAutomationDefaultsInTx(tx, scope.schoolId);
      const period = `${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, "0")}`;
      const [limits, usageRows, activeWorkflowCount] = await Promise.all([
        tx.automationExecutionLimit.findUnique({ where: { schoolId: scope.schoolId } }),
        tx.automationUsageRecord.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { billingPeriod: "desc" },
          take: 6,
        }),
        tx.automationWorkflow.count({
          where: { schoolId: scope.schoolId, status: "ACTIVE", archivedAt: null },
        }),
      ]);
      const currentUsage = usageRows.find((u) => u.billingPeriod === period) ?? null;
      return serializeAutomationBigInt({
        limits,
        currentPeriod: period,
        currentUsage,
        usageHistory: usageRows,
        activeWorkflowCount,
      });
    },
    { requireFeatureKey: "automation", allowSuspendedSchoolReadOnly: true },
  );
}

export async function updateAutomationLimits(input: {
  maxActiveWorkflows?: number;
  maxMonthlyExecutions?: number;
  maxStepsPerRun?: number;
  maxConcurrentExecs?: number;
  isGlobalPaused?: boolean;
}) {
  return runAutomationTransaction(
    ["school.automation.manage_limits", "school.automation.pause"],
    async (tx, scope) => {
      await ensureSchoolAutomationDefaultsInTx(tx, scope.schoolId);
      const updated = await tx.automationExecutionLimit.update({
        where: { schoolId: scope.schoolId },
        data: {
          ...(input.maxActiveWorkflows !== undefined
            ? { maxActiveWorkflows: Math.max(1, Math.min(200, input.maxActiveWorkflows)) }
            : {}),
          ...(input.maxMonthlyExecutions !== undefined
            ? { maxMonthlyExecutions: Math.max(100, Math.min(1000000, input.maxMonthlyExecutions)) }
            : {}),
          ...(input.maxStepsPerRun !== undefined
            ? { maxStepsPerRun: Math.max(10, Math.min(500, input.maxStepsPerRun)) }
            : {}),
          ...(input.maxConcurrentExecs !== undefined
            ? { maxConcurrentExecs: Math.max(1, Math.min(50, input.maxConcurrentExecs)) }
            : {}),
          ...(input.isGlobalPaused !== undefined ? { isGlobalPaused: input.isGlobalPaused } : {}),
        },
      });
      await recordAutomationAudit(tx, scope, {
        action: "automation.limits.updated",
        entityType: "AutomationExecutionLimit",
        entityId: updated.id,
        metadata: input,
      });
      await invalidateAutomationCaches(scope.schoolId);
      return serializeAutomationBigInt(updated);
    },
    { requireFeatureKey: "automation" },
  );
}
