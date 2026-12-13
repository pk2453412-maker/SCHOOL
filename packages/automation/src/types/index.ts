export const AUTOMATION_WORKFLOW_STATUSES = [
  "DRAFT",
  "VALIDATION_FAILED",
  "PENDING_APPROVAL",
  "APPROVED",
  "PUBLISHED",
  "ACTIVE",
  "PAUSED",
  "ARCHIVED",
] as const;
export type AutomationWorkflowStatus = (typeof AUTOMATION_WORKFLOW_STATUSES)[number];

export const AUTOMATION_NODE_CATEGORIES = [
  "TRIGGER",
  "CONDITION",
  "ACTION",
  "APPROVAL",
  "DELAY",
  "WAIT_EVENT",
  "LOOP",
  "TRANSFORM",
  "DATA_LOOKUP",
] as const;
export type AutomationNodeCategory = (typeof AUTOMATION_NODE_CATEGORIES)[number];

export const AUTOMATION_TRIGGER_KINDS = [
  "MANUAL",
  "SCHEDULED",
  "ERP_EVENT",
  "THRESHOLD",
  "APPROVAL_COMPLETED",
  "RECORD_CREATED",
  "RECORD_UPDATED",
] as const;
export type AutomationTriggerKind = (typeof AUTOMATION_TRIGGER_KINDS)[number];

export const AUTOMATION_MISSED_POLICIES = [
  "SKIP_MISSED",
  "RUN_ONCE_AFTER_RECOVERY",
  "CATCH_UP_BOUNDED",
  "MANUAL_REVIEW",
] as const;
export type AutomationScheduleMissedPolicy = (typeof AUTOMATION_MISSED_POLICIES)[number];

export const AUTOMATION_EXECUTION_STATUSES = [
  "QUEUED",
  "RUNNING",
  "WAITING",
  "WAITING_FOR_APPROVAL",
  "RETRY_SCHEDULED",
  "COMPLETED",
  "PARTIALLY_COMPLETED",
  "FAILED",
  "CANCELLED",
  "TIMED_OUT",
] as const;
export type AutomationExecutionStatus = (typeof AUTOMATION_EXECUTION_STATUSES)[number];

export const AUTOMATION_NODE_EXECUTION_STATUSES = [
  "PENDING",
  "RUNNING",
  "WAITING",
  "SKIPPED",
  "COMPLETED",
  "FAILED",
  "RETRY_SCHEDULED",
] as const;
export type AutomationNodeExecutionStatus = (typeof AUTOMATION_NODE_EXECUTION_STATUSES)[number];

export const AUTOMATION_FAILURE_CLASSES = [
  "TRANSIENT_INFRASTRUCTURE",
  "RATE_LIMIT",
  "INVALID_CONFIG",
  "UNAUTHORIZED",
  "RESOURCE_UNAVAILABLE",
  "VALIDATION_ERROR",
  "PERMANENT_PROVIDER",
  "UNKNOWN_OUTCOME",
] as const;
export type AutomationFailureClass = (typeof AUTOMATION_FAILURE_CLASSES)[number];

export const AUTOMATION_APPROVAL_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CHANGES_REQUESTED",
  "ESCALATED",
  "EXPIRED",
  "CANCELLED",
] as const;
export type AutomationApprovalStatus = (typeof AUTOMATION_APPROVAL_STATUSES)[number];

export type AutomationSideEffectClass = "READ_ONLY" | "LOW" | "EXTERNAL_MESSAGE" | "APPROVAL_GATED";

export const AUTOMATION_CONDITION_OPERATORS = [
  "EQUALS",
  "NOT_EQUALS",
  "GREATER_THAN",
  "LESS_THAN",
  "GREATER_OR_EQUAL",
  "LESS_OR_EQUAL",
  "CONTAINS",
  "NOT_CONTAINS",
  "IS_EMPTY",
  "IS_NOT_EMPTY",
  "DATE_BEFORE",
  "DATE_AFTER",
  "IN_LIST",
] as const;
export type AutomationConditionOperator = (typeof AUTOMATION_CONDITION_OPERATORS)[number];

export interface AutomationConditionRule {
  field: string;
  operator: AutomationConditionOperator;
  value?: string | number | boolean | Array<string | number>;
}

export interface AutomationConditionGroup {
  combinator: "AND" | "OR";
  rules: Array<AutomationConditionRule | AutomationConditionGroup>;
}

export interface WorkflowGraphNode {
  id: string;
  type: string;
  label: string;
  config: Record<string, unknown>;
  position?: { x: number; y: number };
  retryPolicy?: { maxAttempts?: number; backoffSeconds?: number };
}

export interface WorkflowGraphEdge {
  id: string;
  source: string;
  sourceHandle?: string;
  target: string;
  targetHandle?: string;
  conditionLabel?: string;
}

export interface WorkflowGraphDefinition {
  name: string;
  version: number;
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}

export interface ValidationIssue {
  code: string;
  severity: "ERROR" | "WARNING";
  nodeId?: string;
  message: string;
}

export interface NodeRegistryDefinition {
  nodeType: string;
  displayName: string;
  description: string;
  category: AutomationNodeCategory;
  icon: string;
  supportedVersion: number;
  requiredPermissions: readonly string[];
  featureKey?: string;
  sideEffectClass: AutomationSideEffectClass;
  defaultRetryMaxAttempts: number;
  isHighRiskRestricted?: boolean;
  outputHandles: readonly string[];
}

export interface AutomationTemplateDefinition {
  code: string;
  name: string;
  domainCategory:
    | "STUDENT_ADMISSION"
    | "ATTENDANCE"
    | "FEES_FINANCE"
    | "HR_PAYROLL"
    | "EXAMINATIONS"
    | "LMS"
    | "TRANSPORT"
    | "LIBRARY"
    | "HOSTEL"
    | "INVENTORY_PROCUREMENT"
    | "ADMINISTRATION";
  description: string;
  requiredPermissions: readonly string[];
  requiredIntegrations: readonly string[];
  graph: WorkflowGraphDefinition;
}
