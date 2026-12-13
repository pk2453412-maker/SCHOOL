import crypto from "node:crypto";
import { getNodeDefinition, FORBIDDEN_HIGH_RISK_ACTION_KEYWORDS } from "../registry/index.js";
import { assertNoUnsafeExpressionCode, workflowGraphSchema } from "../schemas/index.js";
import { assertNoSensitiveVariableKey } from "../variables/index.js";
import type { ValidationIssue, WorkflowGraphDefinition } from "../types/index.js";

export interface WorkflowValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  reachableNodeIds: string[];
  topologicalOrder: string[];
  graphSha256: string;
}

export function validateWorkflowGraph(
  rawGraph: unknown,
  options?: {
    maxNodes?: number;
    actorPermissions?: ReadonlySet<string>;
    enabledFeatures?: ReadonlySet<string>;
  },
): WorkflowValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const parsed = workflowGraphSchema.safeParse(rawGraph);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((iss) => ({
        code: "SCHEMA_INVALID",
        severity: "ERROR",
        message: `${iss.path.join(".")}: ${iss.message}`,
      })),
      warnings: [],
      reachableNodeIds: [],
      topologicalOrder: [],
      graphSha256: "",
    };
  }

  const graph: WorkflowGraphDefinition = parsed.data;
  const maxNodes = options?.maxNodes ?? 50;
  if (graph.nodes.length > maxNodes) {
    errors.push({
      code: "MAX_NODES_EXCEEDED",
      severity: "ERROR",
      message: `Workflow node count (${graph.nodes.length}) exceeds limit (${maxNodes}).`,
    });
  }

  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  if (nodeById.size !== graph.nodes.length) {
    errors.push({
      code: "DUPLICATE_NODE_ID",
      severity: "ERROR",
      message: "Workflow contains duplicate node IDs.",
    });
  }

  const triggerNodes = graph.nodes.filter((n) => {
    const def = getNodeDefinition(n.type);
    return def?.category === "TRIGGER";
  });

  if (triggerNodes.length === 0) {
    errors.push({
      code: "MISSING_TRIGGER",
      severity: "ERROR",
      message: "Workflow must define at least one registered trigger node.",
    });
  } else if (triggerNodes.length > 1) {
    warnings.push({
      code: "MULTIPLE_TRIGGERS",
      severity: "WARNING",
      message: "Multiple trigger nodes found; ensure event triggers do not cause overlapping runs.",
    });
  }

  for (const node of graph.nodes) {
    const lowerType = node.type.toLowerCase();
    if (FORBIDDEN_HIGH_RISK_ACTION_KEYWORDS.some((kw) => lowerType.includes(kw))) {
      errors.push({
        code: "HIGH_RISK_NODE_FORBIDDEN",
        severity: "ERROR",
        nodeId: node.id,
        message: `Node type "${node.type}" is permanently blocked for automation safety.`,
      });
      continue;
    }

    const def = getNodeDefinition(node.type);
    if (!def) {
      errors.push({
        code: "UNKNOWN_NODE_TYPE",
        severity: "ERROR",
        nodeId: node.id,
        message: `Unregistered automation node type "${node.type}".`,
      });
      continue;
    }

    // Deep check config strings against script injection & sensitive variable paths
    try {
      const serializedConfig = JSON.stringify(node.config);
      assertNoUnsafeExpressionCode(serializedConfig);
      if (typeof node.config.field === "string") {
        assertNoSensitiveVariableKey(node.config.field);
      }
    } catch (error) {
      errors.push({
        code: "UNSAFE_NODE_CONFIG",
        severity: "ERROR",
        nodeId: node.id,
        message: error instanceof Error ? error.message : "Unsafe configuration detected.",
      });
    }

    if (options?.enabledFeatures && def.featureKey && !options.enabledFeatures.has(def.featureKey)) {
      errors.push({
        code: "FEATURE_NOT_ENTITLED",
        severity: "ERROR",
        nodeId: node.id,
        message: `Node "${def.displayName}" requires subscription feature "${def.featureKey}".`,
      });
    }

    if (options?.actorPermissions) {
      for (const perm of def.requiredPermissions) {
        if (!options.actorPermissions.has(perm)) {
          errors.push({
            code: "MISSING_NODE_PERMISSION",
            severity: "ERROR",
            nodeId: node.id,
            message: `Missing required permission "${perm}" for node "${def.displayName}".`,
          });
        }
      }
    }
  }

  // Validate edges & handles, construct DAG adjacency
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const n of graph.nodes) {
    adjacency.set(n.id, []);
    inDegree.set(n.id, 0);
  }

  for (const edge of graph.edges) {
    const src = nodeById.get(edge.source);
    const tgt = nodeById.get(edge.target);
    if (!src || !tgt) {
      errors.push({
        code: "DANGLING_EDGE",
        severity: "ERROR",
        message: `Edge "${edge.id}" references missing node (${edge.source} -> ${edge.target}).`,
      });
      continue;
    }
    if (edge.source === edge.target) {
      errors.push({
        code: "SELF_LOOP",
        severity: "ERROR",
        nodeId: src.id,
        message: `Self-referential edge detected on node "${src.id}".`,
      });
      continue;
    }
    const srcDef = getNodeDefinition(src.type);
    if (
      srcDef &&
      edge.sourceHandle &&
      srcDef.outputHandles.length > 0 &&
      !srcDef.outputHandles.includes(edge.sourceHandle)
    ) {
      errors.push({
        code: "INVALID_SOURCE_HANDLE",
        severity: "ERROR",
        nodeId: src.id,
        message: `Invalid handle "${edge.sourceHandle}" on node "${src.id}" (allowed: ${srcDef.outputHandles.join(", ")}).`,
      });
    }
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  // Topological sort (Kahn's algorithm) for cycle detection
  const queue = graph.nodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);
  const topologicalOrder: string[] = [];
  const remainingDeg = new Map(inDegree);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    topologicalOrder.push(curr);
    for (const next of adjacency.get(curr) ?? []) {
      const nextDeg = (remainingDeg.get(next) ?? 0) - 1;
      remainingDeg.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  if (topologicalOrder.length !== graph.nodes.length) {
    errors.push({
      code: "GRAPH_CYCLE_DETECTED",
      severity: "ERROR",
      message: "Workflow graph contains an unsupported cycle. Use a controlled Loop node for bounded iteration.",
    });
  }

  // Reachability BFS from trigger nodes
  const visited = new Set<string>();
  const bfsQueue = triggerNodes.map((t) => t.id);
  while (bfsQueue.length > 0) {
    const curr = bfsQueue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adjacency.get(curr) ?? []) {
      bfsQueue.push(next);
    }
  }

  for (const node of graph.nodes) {
    if (!visited.has(node.id)) {
      warnings.push({
        code: "UNREACHABLE_NODE",
        severity: "WARNING",
        nodeId: node.id,
        message: `Node "${node.label}" (${node.id}) is not reachable from any trigger node.`,
      });
    }
  }

  const graphSha256 = crypto.createHash("sha256").update(JSON.stringify(graph)).digest("hex");

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    reachableNodeIds: [...visited],
    topologicalOrder,
    graphSha256,
  };
}
