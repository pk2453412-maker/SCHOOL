import crypto from "node:crypto";
import type { AutomationWorkflowStatus, WorkflowGraphDefinition } from "../types/index.js";

const VALID_WORKFLOW_TRANSITIONS: Record<
  AutomationWorkflowStatus,
  readonly AutomationWorkflowStatus[]
> = {
  DRAFT: ["VALIDATION_FAILED", "PENDING_APPROVAL", "PUBLISHED", "ARCHIVED"],
  VALIDATION_FAILED: ["DRAFT", "ARCHIVED"],
  PENDING_APPROVAL: ["APPROVED", "DRAFT", "ARCHIVED"],
  APPROVED: ["PUBLISHED", "DRAFT", "ARCHIVED"],
  PUBLISHED: ["ACTIVE", "PAUSED", "ARCHIVED"],
  ACTIVE: ["PAUSED", "ARCHIVED"],
  PAUSED: ["ACTIVE", "PUBLISHED", "ARCHIVED"],
  ARCHIVED: [],
};

export function assertValidWorkflowTransition(
  from: AutomationWorkflowStatus,
  to: AutomationWorkflowStatus,
): void {
  if (!VALID_WORKFLOW_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid workflow lifecycle transition from ${from} to ${to}.`);
  }
}

export function computeWorkflowVersionHash(graph: WorkflowGraphDefinition): string {
  return crypto.createHash("sha256").update(JSON.stringify(graph)).digest("hex");
}

export function diffWorkflowGraphVersions(
  v1: WorkflowGraphDefinition,
  v2: WorkflowGraphDefinition,
): {
  addedNodes: string[];
  removedNodes: string[];
  modifiedNodes: string[];
  addedEdges: number;
  removedEdges: number;
} {
  const n1 = new Map(v1.nodes.map((n) => [n.id, n]));
  const n2 = new Map(v2.nodes.map((n) => [n.id, n]));
  const addedNodes = [...n2.keys()].filter((id) => !n1.has(id));
  const removedNodes = [...n1.keys()].filter((id) => !n2.has(id));
  const modifiedNodes = [...n2.keys()].filter((id) => {
    const prev = n1.get(id);
    return prev && JSON.stringify(prev.config) !== JSON.stringify(n2.get(id)?.config);
  });

  const e1 = new Set(v1.edges.map((e) => `${e.source}:${e.sourceHandle ?? "default"}->${e.target}`));
  const e2 = new Set(v2.edges.map((e) => `${e.source}:${e.sourceHandle ?? "default"}->${e.target}`));

  return {
    addedNodes,
    removedNodes,
    modifiedNodes,
    addedEdges: [...e2].filter((x) => !e1.has(x)).length,
    removedEdges: [...e1].filter((x) => !e2.has(x)).length,
  };
}

export function computeWorkflowGraphChecksum(graph: WorkflowGraphDefinition): string {
  return computeWorkflowVersionHash(graph);
}

export function buildVersionChangelogSummary(
  prev: WorkflowGraphDefinition,
  next: WorkflowGraphDefinition,
): string {
  const diff = diffWorkflowGraphVersions(prev, next);
  return `+${diff.addedNodes.length} nodes, -${diff.removedNodes.length} nodes, ${diff.modifiedNodes.length} updated`;
}
