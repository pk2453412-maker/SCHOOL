import { getBuiltinAutomationTemplate } from "../templates/index.js";
import { validateWorkflowGraph, type WorkflowValidationResult } from "../workflows/index.js";
import type { AutomationTemplateDefinition, AutomationWorkflowStatus, WorkflowGraphDefinition } from "../types/index.js";

export interface PrepareTemplateInstallResult {
  template: AutomationTemplateDefinition;
  initialStatus: AutomationWorkflowStatus;
  validation: WorkflowValidationResult;
  graph: WorkflowGraphDefinition;
}

/**
 * Installs any built-in workflow template as an INACTIVE DRAFT so school administrators
 * inspect permissions, variables, and test runs before publishing or activating it.
 */
export function prepareWorkflowFromBuiltinTemplate(input: {
  templateCode: string;
  customName?: string;
  actorPermissions?: ReadonlySet<string>;
  enabledFeatures?: ReadonlySet<string>;
}): PrepareTemplateInstallResult {
  const template = getBuiltinAutomationTemplate(input.templateCode);
  if (!template) {
    throw new Error(`Unknown built-in automation template code: "${input.templateCode}".`);
  }

  const graph: WorkflowGraphDefinition = {
    ...structuredClone(template.graph),
    name: input.customName?.trim() ? input.customName.trim() : template.name,
  };

  const validation = validateWorkflowGraph(graph, {
    actorPermissions: input.actorPermissions,
    enabledFeatures: input.enabledFeatures,
  });

  return {
    template,
    initialStatus: "DRAFT",
    validation,
    graph,
  };
}

export function assertCanTransitionWorkflowLifecycle(
  current: AutomationWorkflowStatus,
  next: AutomationWorkflowStatus,
): void {
  const allowed: Record<AutomationWorkflowStatus, readonly AutomationWorkflowStatus[]> = {
    DRAFT: ["VALIDATION_FAILED", "PENDING_APPROVAL", "APPROVED", "PUBLISHED", "ARCHIVED"],
    VALIDATION_FAILED: ["DRAFT", "PUBLISHED", "ARCHIVED"],
    PENDING_APPROVAL: ["APPROVED", "DRAFT", "ARCHIVED"],
    APPROVED: ["PUBLISHED", "DRAFT", "ARCHIVED"],
    PUBLISHED: ["ACTIVE", "PAUSED", "DRAFT", "ARCHIVED"],
    ACTIVE: ["PAUSED", "PUBLISHED", "ARCHIVED"],
    PAUSED: ["ACTIVE", "PUBLISHED", "DRAFT", "ARCHIVED"],
    ARCHIVED: [],
  };

  if (!allowed[current]?.includes(next)) {
    throw new Error(`Invalid workflow status transition from ${current} to ${next}.`);
  }
}
