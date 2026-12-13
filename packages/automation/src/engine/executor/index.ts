import { assertAutomationActionAuthorized } from "../../actions/index.js";
import { evaluateConditionGroup } from "../../conditions/index.js";
import { computeDelayResumeAt, type DelayMode } from "../../delays/index.js";
import { applySafeTransformOperation } from "../../expressions/index.js";
import { sanitizeAutomationPayloadForAudit } from "../../policies/index.js";
import { getNodeDefinition } from "../../registry/index.js";
import { validateWorkflowGraph } from "../../workflows/index.js";
import type {
  AutomationConditionGroup,
  AutomationExecutionStatus,
  AutomationFailureClass,
  WorkflowGraphDefinition,
  WorkflowGraphNode,
} from "../../types/index.js";
import { buildExecutionCheckpoint, shouldSkipNodeFromCheckpoint, type ExecutionCheckpointData } from "../checkpoint/index.js";
import { assertEventDepthWithinLimit } from "../state-machine/index.js";

export interface NodeExecutionTraceEntry {
  nodeKey: string;
  nodeType: string;
  status: "COMPLETED" | "SKIPPED" | "WAITING" | "FAILED";
  selectedHandle?: string;
  iterationKey: string;
  inputSummary: Record<string, unknown>;
  outputSummary: Record<string, unknown>;
  errorClass?: AutomationFailureClass;
  errorMessage?: string;
}

export interface WorkflowActionDispatcher {
  executeActionNode(input: {
    node: WorkflowGraphNode;
    iterationKey: string;
    context: Record<string, unknown>;
    dryRun: boolean;
  }): Promise<{
    output: Record<string, unknown>;
    externalCommDispatched?: boolean;
  }>;
  lookupRecords?(input: {
    node: WorkflowGraphNode;
    context: Record<string, unknown>;
    dryRun: boolean;
  }): Promise<Array<Record<string, unknown>>>;
}

export interface ExecuteWorkflowInput {
  schoolId: string;
  executionId: string;
  graph: WorkflowGraphDefinition;
  triggerPayload: Record<string, unknown>;
  dryRun: boolean;
  actorPermissions: ReadonlySet<string>;
  serviceIdentityPermissions?: ReadonlySet<string>;
  isIdentityRevoked?: boolean;
  enabledFeatures?: ReadonlySet<string>;
  checkpoint?: ExecutionCheckpointData | null;
  resumeFromNodeKey?: string | null;
  resumeHandle?: string | null;
  maxSteps?: number;
  maxIterationItems?: number;
  eventDepth?: number;
  correlationId: string;
  timezone?: string;
  dispatcher?: WorkflowActionDispatcher;
}

export interface ExecuteWorkflowResult {
  finalStatus: AutomationExecutionStatus;
  waitingState?: {
    nodeKey: string;
    waitKind: "DELAY" | "WAIT_EVENT" | "HUMAN_APPROVAL";
    resumeAt?: Date;
    waitEventName?: string;
    approvalConfig?: Record<string, unknown>;
  };
  traces: NodeExecutionTraceEntry[];
  checkpoint: ExecutionCheckpointData;
  externalCommCount: number;
  stepsExecuted: number;
  errorSummary?: string;
}

export async function executeWorkflowGraphRun(
  input: ExecuteWorkflowInput,
): Promise<ExecuteWorkflowResult> {
  assertEventDepthWithinLimit({
    eventDepth: input.eventDepth ?? 0,
    maxDepth: 3,
    correlationId: input.correlationId,
  });

  const validation = validateWorkflowGraph(input.graph, {
    actorPermissions: input.actorPermissions,
    enabledFeatures: input.enabledFeatures,
  });
  if (!validation.valid) {
    return {
      finalStatus: "FAILED",
      traces: [],
      checkpoint: input.checkpoint ?? {
        lastCompletedNodeKey: "",
        checkpointSeq: 0,
        completedNodeKeys: [],
        nodeOutputs: {},
      },
      externalCommCount: 0,
      stepsExecuted: 0,
      errorSummary: validation.errors.map((e) => e.message).join("; "),
    };
  }

  const nodeMap = new Map(input.graph.nodes.map((n) => [n.id, n]));
  const outgoingMap = new Map<string, typeof input.graph.edges>();
  for (const n of input.graph.nodes) outgoingMap.set(n.id, []);
  for (const e of input.graph.edges) outgoingMap.get(e.source)?.push(e);

  const context: Record<string, unknown> = {
    ...sanitizeAutomationPayloadForAudit(input.triggerPayload),
    workflow: {
      execution_id: input.executionId,
      dry_run: input.dryRun,
      correlation_id: input.correlationId,
    },
    ...(input.checkpoint?.nodeOutputs ?? {}),
  };

  const traces: NodeExecutionTraceEntry[] = [];
  const completedKeys = new Set<string>(input.checkpoint?.completedNodeKeys ?? []);
  const nodeOutputs: Record<string, unknown> = { ...(input.checkpoint?.nodeOutputs ?? {}) };
  let checkpointSeq = input.checkpoint?.checkpointSeq ?? 0;
  let lastCompletedKey = input.checkpoint?.lastCompletedNodeKey ?? "";
  let externalCommCount = 0;
  let stepsExecuted = 0;
  const maxSteps = input.maxSteps ?? 150;
  const maxItems = input.maxIterationItems ?? 200;

  const triggerNode = input.graph.nodes.find(
    (n) => getNodeDefinition(n.type)?.category === "TRIGGER",
  );
  if (!triggerNode) {
    throw new Error("Workflow graph has no trigger entry node.");
  }

  type QueueItem = { nodeKey: string; iterationKey: string; forcedResume?: boolean };
  const workQueue: QueueItem[] = [];

  if (input.resumeFromNodeKey) {
    const edges = outgoingMap.get(input.resumeFromNodeKey) ?? [];
    const matchingEdges = input.resumeHandle
      ? edges.filter((e) => !e.sourceHandle || e.sourceHandle === input.resumeHandle)
      : edges;
    for (const edge of matchingEdges) {
      workQueue.push({ nodeKey: edge.target, iterationKey: "root" });
    }
  } else {
    workQueue.push({ nodeKey: triggerNode.id, iterationKey: "root" });
  }

  while (workQueue.length > 0) {
    const current = workQueue.shift()!;
    const node = nodeMap.get(current.nodeKey);
    if (!node) continue;

    stepsExecuted += 1;
    if (stepsExecuted > maxSteps) {
      return {
        finalStatus: "FAILED",
        traces,
        checkpoint: buildExecutionCheckpoint({
          lastCompletedNodeKey: lastCompletedKey,
          prevSeq: checkpointSeq,
          completedNodeKeys: [...completedKeys],
          nodeOutputs,
        }),
        externalCommCount,
        stepsExecuted,
        errorSummary: `MAX_STEPS_EXCEEDED: Execution exceeded ${maxSteps} step safety bound.`,
      };
    }

    const def = getNodeDefinition(node.type)!;
    const stepKey = current.iterationKey === "root" ? node.id : `${node.id}:${current.iterationKey}`;

    if (shouldSkipNodeFromCheckpoint(input.checkpoint, stepKey)) {
      traces.push({
        nodeKey: node.id,
        nodeType: node.type,
        status: "SKIPPED",
        iterationKey: current.iterationKey,
        inputSummary: {},
        outputSummary: { skippedByCheckpoint: true },
      });
      for (const edge of outgoingMap.get(node.id) ?? []) {
        workQueue.push({ nodeKey: edge.target, iterationKey: current.iterationKey });
      }
      continue;
    }

    try {
      assertAutomationActionAuthorized({
        nodeType: node.type,
        config: node.config,
        actorPermissions: input.actorPermissions,
        serviceIdentityPermissions: input.serviceIdentityPermissions,
        isIdentityRevoked: input.isIdentityRevoked,
      });

      let selectedHandle = "default";
      let output: Record<string, unknown> = {};

      if (def.category === "TRIGGER") {
        output = { triggered: true, dryRun: input.dryRun };
      } else if (node.type === "flow.stop") {
        output = { stopped: true };
        traces.push({
          nodeKey: node.id,
          nodeType: node.type,
          status: "COMPLETED",
          iterationKey: current.iterationKey,
          inputSummary: {},
          outputSummary: output,
        });
        completedKeys.add(stepKey);
        lastCompletedKey = stepKey;
        continue;
      } else if (node.type === "condition.if_else" || node.type === "condition.fee_outstanding") {
        if (node.type === "condition.fee_outstanding") {
          const inv = context.invoice as
            | { outstanding_amount?: number; outstandingMinor?: number }
            | undefined;
          const outstanding = Number(
            inv?.outstanding_amount ?? inv?.outstandingMinor ?? context.outstandingMinor ?? 0,
          );
          const matched = Number.isFinite(outstanding) && outstanding > 0;
          selectedHandle = matched ? "true" : "false";
          output = { matched, outstanding };
        } else {
          const group = (node.config.conditionGroup ??
            (Array.isArray(node.config.rules)
              ? { combinator: node.config.combinator ?? "AND", rules: node.config.rules }
              : undefined)) as AutomationConditionGroup | undefined;
          const evalRes = group
            ? evaluateConditionGroup(group, context)
            : { matched: true, selectedHandle: "true" as const };
          selectedHandle = evalRes.selectedHandle;
          output = { matched: evalRes.matched, selectedHandle };
        }
      } else if (node.type === "condition.switch") {
        const val = String(context[String(node.config.field ?? "")] ?? "");
        const cases = (node.config.cases ?? {}) as Record<string, string>;
        selectedHandle = cases[val] ?? "default";
        output = { matchedHandle: selectedHandle };
      } else if (node.type === "delay.wait") {
        if (!input.dryRun) {
          const calc = computeDelayResumeAt({
            mode: (node.config.mode as DelayMode) ?? "HOURS",
            amount: Number(node.config.amount ?? 1),
            untilIso: node.config.untilIso as string | undefined,
            timezone: input.timezone ?? "Asia/Kolkata",
          });
          traces.push({
            nodeKey: node.id,
            nodeType: node.type,
            status: "WAITING",
            iterationKey: current.iterationKey,
            inputSummary: sanitizeAutomationPayloadForAudit(node.config),
            outputSummary: { resumeAtIso: calc.resumeAt.toISOString(), durableWait: true },
          });
          return {
            finalStatus: "WAITING",
            waitingState: {
              nodeKey: node.id,
              waitKind: "DELAY",
              resumeAt: calc.resumeAt,
            },
            traces,
            checkpoint: buildExecutionCheckpoint({
              lastCompletedNodeKey: lastCompletedKey,
              prevSeq: checkpointSeq,
              completedNodeKeys: [...completedKeys],
              nodeOutputs,
            }),
            externalCommCount,
            stepsExecuted,
          };
        }
        output = { dryRunDelaySimulated: true, mode: node.config.mode ?? "HOURS" };
      } else if (node.type === "wait.for_event") {
        if (!input.dryRun) {
          traces.push({
            nodeKey: node.id,
            nodeType: node.type,
            status: "WAITING",
            iterationKey: current.iterationKey,
            inputSummary: sanitizeAutomationPayloadForAudit(node.config),
            outputSummary: { waitEventName: node.config.eventName ?? "unknown" },
          });
          return {
            finalStatus: "WAITING",
            waitingState: {
              nodeKey: node.id,
              waitKind: "WAIT_EVENT",
              waitEventName: String(node.config.eventName ?? ""),
            },
            traces,
            checkpoint: buildExecutionCheckpoint({
              lastCompletedNodeKey: lastCompletedKey,
              prevSeq: checkpointSeq,
              completedNodeKeys: [...completedKeys],
              nodeOutputs,
            }),
            externalCommCount,
            stepsExecuted,
          };
        }
        selectedHandle = "resumed";
        output = { dryRunWaitSimulated: true };
      } else if (node.type === "approval.human_review") {
        if (!input.dryRun) {
          traces.push({
            nodeKey: node.id,
            nodeType: node.type,
            status: "WAITING",
            iterationKey: current.iterationKey,
            inputSummary: sanitizeAutomationPayloadForAudit(node.config),
            outputSummary: { pendingHumanApproval: true },
          });
          return {
            finalStatus: "WAITING_FOR_APPROVAL",
            waitingState: {
              nodeKey: node.id,
              waitKind: "HUMAN_APPROVAL",
              approvalConfig: node.config,
            },
            traces,
            checkpoint: buildExecutionCheckpoint({
              lastCompletedNodeKey: lastCompletedKey,
              prevSeq: checkpointSeq,
              completedNodeKeys: [...completedKeys],
              nodeOutputs,
            }),
            externalCommCount,
            stepsExecuted,
          };
        }
        selectedHandle = "approved";
        output = { dryRunApprovalSimulated: "APPROVED" };
      } else if (node.type === "lookup.erp_records") {
        const rows = input.dispatcher?.lookupRecords
          ? await input.dispatcher.lookupRecords({ node, context, dryRun: input.dryRun })
          : Array.isArray(node.config.mockRecords)
            ? (node.config.mockRecords as Array<Record<string, unknown>>)
            : [];
        const bounded = rows.slice(0, maxItems);
        output = { records: bounded, count: bounded.length, truncated: rows.length > maxItems };
        context.lookupRecords = bounded;
      } else if (node.type === "transform.data") {
        const res = applySafeTransformOperation(
          (node.config.operation as never) ?? "COMBINE_TEXT",
          node.config,
          context,
        );
        output = { transformed: res };
        context.transformed = res;
      } else if (node.type === "loop.for_each") {
        const listSource =
          (node.config.itemsField && Array.isArray(context[String(node.config.itemsField)])
            ? (context[String(node.config.itemsField)] as Array<Record<string, unknown>>)
            : Array.isArray(context.lookupRecords)
              ? (context.lookupRecords as Array<Record<string, unknown>>)
              : []) ?? [];

        const boundedItems = listSource.slice(0, maxItems);
        const itemEdges = (outgoingMap.get(node.id) ?? []).filter(
          (e) => e.sourceHandle === "item" || !e.sourceHandle,
        );
        const doneEdges = (outgoingMap.get(node.id) ?? []).filter((e) => e.sourceHandle === "done");

        for (let idx = 0; idx < boundedItems.length; idx += 1) {
          const item = boundedItems[idx]!;
          const iterKey = String(item.id ?? `item_${idx}`);
          context.currentItem = item;
          for (const edge of itemEdges) {
            workQueue.push({ nodeKey: edge.target, iterationKey: iterKey });
          }
        }
        for (const edge of doneEdges) {
          workQueue.push({ nodeKey: edge.target, iterationKey: "root" });
        }

        output = { iteratedCount: boundedItems.length, cappedAt: maxItems };
        traces.push({
          nodeKey: node.id,
          nodeType: node.type,
          status: "COMPLETED",
          selectedHandle: "item",
          iterationKey: current.iterationKey,
          inputSummary: { itemCount: boundedItems.length },
          outputSummary: output,
        });
        completedKeys.add(stepKey);
        nodeOutputs[stepKey] = output;
        lastCompletedKey = stepKey;
        checkpointSeq += 1;
        continue;
      } else if (input.dryRun || !input.dispatcher) {
        output = {
          dryRunPreview: true,
          wouldExecuteNode: node.type,
          sideEffectClass: def.sideEffectClass,
          estimatedExternalComm: def.sideEffectClass === "EXTERNAL_MESSAGE" ? 1 : 0,
        };
      } else {
        const execOut = await input.dispatcher.executeActionNode({
          node,
          iterationKey: current.iterationKey,
          context,
          dryRun: false,
        });
        output = execOut.output;
        if (execOut.externalCommDispatched) externalCommCount += 1;
      }

      completedKeys.add(stepKey);
      nodeOutputs[stepKey] = output;
      lastCompletedKey = stepKey;
      checkpointSeq += 1;

      traces.push({
        nodeKey: node.id,
        nodeType: node.type,
        status: "COMPLETED",
        selectedHandle,
        iterationKey: current.iterationKey,
        inputSummary: sanitizeAutomationPayloadForAudit(node.config),
        outputSummary: sanitizeAutomationPayloadForAudit(output),
      });

      const edges = outgoingMap.get(node.id) ?? [];
      for (const edge of edges) {
        if (!edge.sourceHandle || edge.sourceHandle === selectedHandle || edge.sourceHandle === "default") {
          if (def.category === "CONDITION" && edge.sourceHandle && edge.sourceHandle !== selectedHandle) {
            continue;
          }
          workQueue.push({ nodeKey: edge.target, iterationKey: current.iterationKey });
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Automation node failure";
      const failureClass: AutomationFailureClass = msg.includes("PERMISSION_DENIED") || msg.includes("IDENTITY_SCOPE")
        ? "UNAUTHORIZED"
        : msg.includes("SECURITY_VIOLATION")
          ? "VALIDATION_ERROR"
          : "TRANSIENT_INFRASTRUCTURE";

      traces.push({
        nodeKey: node.id,
        nodeType: node.type,
        status: "FAILED",
        iterationKey: current.iterationKey,
        inputSummary: sanitizeAutomationPayloadForAudit(node.config),
        outputSummary: {},
        errorClass: failureClass,
        errorMessage: msg.slice(0, 390),
      });

      return {
        finalStatus: "FAILED",
        traces,
        checkpoint: buildExecutionCheckpoint({
          lastCompletedNodeKey: lastCompletedKey,
          prevSeq: checkpointSeq,
          completedNodeKeys: [...completedKeys],
          nodeOutputs,
        }),
        externalCommCount,
        stepsExecuted,
        errorSummary: msg,
      };
    }
  }

  return {
    finalStatus: "COMPLETED",
    traces,
    checkpoint: buildExecutionCheckpoint({
      lastCompletedNodeKey: lastCompletedKey,
      prevSeq: checkpointSeq,
      completedNodeKeys: [...completedKeys],
      nodeOutputs,
    }),
    externalCommCount,
    stepsExecuted,
  };
}
