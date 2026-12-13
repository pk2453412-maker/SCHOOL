import type {
  AutomationExecutionStatus,
  AutomationWorkflowStatus,
  WorkflowGraphDefinition,
} from "../types/index.js";

export interface StoredWorkflowSummary {
  id: string;
  schoolId: string;
  branchId: string | null;
  code: string;
  name: string;
  description: string | null;
  category: string;
  status: AutomationWorkflowStatus;
  activeVersionId: string | null;
  isLiveActionsEnabled: boolean;
  updatedAtIso: string;
}

export interface StoredExecutionSummary {
  id: string;
  schoolId: string;
  workflowId: string;
  workflowVersionId: string;
  status: AutomationExecutionStatus;
  triggerKind: string;
  triggerEventName: string | null;
  isDryRun: boolean;
  correlationId: string;
  startedAtIso: string | null;
  completedAtIso: string | null;
}

export interface WorkflowRepositoryContract {
  findWorkflowById(schoolId: string, workflowId: string): Promise<StoredWorkflowSummary | null>;
  saveDraftGraph(input: {
    schoolId: string;
    workflowId: string;
    graph: WorkflowGraphDefinition;
    graphSha256: string;
    actorId: string;
  }): Promise<StoredWorkflowSummary>;
}

export function buildDeterministicExecutionIdempotencyKey(input: {
  schoolId: string;
  workflowId: string;
  eventName: string;
  businessEntityId: string;
}): string {
  return `${input.schoolId}:${input.workflowId}:${input.eventName}:${input.businessEntityId}`;
}
