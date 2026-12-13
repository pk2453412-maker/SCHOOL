-- =========================================================================
-- PHASE 26: ENTERPRISE NO-CODE AUTOMATION ENGINE & VISUAL WORKFLOW BUILDER
-- Migration: 20270201000100_automation_engine_workflows
-- Architecture: Centralized multi-tenant workflow graphs, durable schedules,
--   checkpoints, wait states, approvals, tasks, limits, dead-letters & RLS
-- =========================================================================

-- 1. Enums
CREATE TYPE "AutomationWorkflowStatus" AS ENUM (
  'DRAFT', 'VALIDATION_FAILED', 'PENDING_APPROVAL', 'APPROVED',
  'PUBLISHED', 'ACTIVE', 'PAUSED', 'ARCHIVED'
);

CREATE TYPE "AutomationNodeCategory" AS ENUM (
  'TRIGGER', 'CONDITION', 'ACTION', 'APPROVAL',
  'DELAY', 'WAIT_EVENT', 'LOOP', 'TRANSFORM', 'DATA_LOOKUP'
);

CREATE TYPE "AutomationTriggerKind" AS ENUM (
  'MANUAL', 'SCHEDULED', 'ERP_EVENT', 'THRESHOLD',
  'APPROVAL_COMPLETED', 'RECORD_CREATED', 'RECORD_UPDATED'
);

CREATE TYPE "AutomationScheduleMissedPolicy" AS ENUM (
  'SKIP_MISSED', 'RUN_ONCE_AFTER_RECOVERY', 'CATCH_UP_BOUNDED', 'MANUAL_REVIEW'
);

CREATE TYPE "AutomationExecutionStatus" AS ENUM (
  'QUEUED', 'RUNNING', 'WAITING', 'WAITING_FOR_APPROVAL', 'RETRY_SCHEDULED',
  'COMPLETED', 'PARTIALLY_COMPLETED', 'FAILED', 'CANCELLED', 'TIMED_OUT'
);

CREATE TYPE "AutomationNodeExecutionStatus" AS ENUM (
  'PENDING', 'RUNNING', 'WAITING', 'SKIPPED', 'COMPLETED', 'FAILED', 'RETRY_SCHEDULED'
);

CREATE TYPE "AutomationFailureClass" AS ENUM (
  'TRANSIENT_INFRASTRUCTURE', 'RATE_LIMIT', 'INVALID_CONFIG', 'UNAUTHORIZED',
  'RESOURCE_UNAVAILABLE', 'VALIDATION_ERROR', 'PERMANENT_PROVIDER', 'UNKNOWN_OUTCOME'
);

CREATE TYPE "AutomationApprovalStatus" AS ENUM (
  'PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'ESCALATED', 'EXPIRED', 'CANCELLED'
);

-- 2. Tables (24 Tenant-Isolated Automation Tables)
CREATE TABLE "auto_workflows" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "code" VARCHAR(64) NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "description" VARCHAR(600),
  "category" VARCHAR(64) NOT NULL DEFAULT 'GENERAL',
  "status" "AutomationWorkflowStatus" NOT NULL DEFAULT 'DRAFT',
  "active_version_id" UUID,
  "latest_version_number" INTEGER NOT NULL DEFAULT 1,
  "is_paused" BOOLEAN NOT NULL DEFAULT false,
  "paused_reason" VARCHAR(300),
  "correlation_group" VARCHAR(80),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),
  CONSTRAINT "auto_workflows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_workflows_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_workflows_school_id_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "auto_workflows_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_workflows_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_workflows_school_status_idx" ON "auto_workflows" ("school_id", "status", "is_paused");

CREATE TABLE "auto_workflow_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "workflow_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "graph_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "layout_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "graph_sha256" CHAR(64),
  "validation_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "validation_errors_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "max_nodes" INTEGER NOT NULL DEFAULT 50,
  "max_steps_per_run" INTEGER NOT NULL DEFAULT 150,
  "max_recursion_depth" INTEGER NOT NULL DEFAULT 3,
  "status" "AutomationWorkflowStatus" NOT NULL DEFAULT 'DRAFT',
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "published_at" TIMESTAMPTZ(3),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_workflow_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_workflow_versions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_workflow_versions_ver_key" UNIQUE ("school_id", "workflow_id", "version_number"),
  CONSTRAINT "auto_workflow_versions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_workflow_versions_wf_fkey" FOREIGN KEY ("workflow_id", "school_id") REFERENCES "auto_workflows"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_nodes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "workflow_version_id" UUID NOT NULL,
  "node_key" VARCHAR(80) NOT NULL,
  "node_type" VARCHAR(80) NOT NULL,
  "category" "AutomationNodeCategory" NOT NULL,
  "label" VARCHAR(160) NOT NULL,
  "config_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "position_x" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "position_y" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "retry_policy_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "required_permission" VARCHAR(120),
  "feature_key" VARCHAR(80),
  CONSTRAINT "auto_nodes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_nodes_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_nodes_ver_node_key" UNIQUE ("school_id", "workflow_version_id", "node_key"),
  CONSTRAINT "auto_nodes_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_nodes_ver_fkey" FOREIGN KEY ("workflow_version_id", "school_id") REFERENCES "auto_workflow_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_edges" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "workflow_version_id" UUID NOT NULL,
  "edge_key" VARCHAR(80) NOT NULL,
  "source_node_key" VARCHAR(80) NOT NULL,
  "source_handle" VARCHAR(48) NOT NULL DEFAULT 'default',
  "target_node_key" VARCHAR(80) NOT NULL,
  "target_handle" VARCHAR(48) NOT NULL DEFAULT 'default',
  "condition_label" VARCHAR(80),
  CONSTRAINT "auto_edges_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_edges_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_edges_ver_edge_key" UNIQUE ("school_id", "workflow_version_id", "edge_key"),
  CONSTRAINT "auto_edges_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_edges_ver_fkey" FOREIGN KEY ("workflow_version_id", "school_id") REFERENCES "auto_workflow_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_triggers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "workflow_id" UUID NOT NULL,
  "workflow_version_id" UUID NOT NULL,
  "trigger_kind" "AutomationTriggerKind" NOT NULL,
  "event_name" VARCHAR(120),
  "threshold_rule_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "filter_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_triggers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_triggers_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_triggers_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_triggers_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_triggers_wf_fkey" FOREIGN KEY ("workflow_id", "school_id") REFERENCES "auto_workflows"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_triggers_ver_fkey" FOREIGN KEY ("workflow_version_id", "school_id") REFERENCES "auto_workflow_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_triggers_lookup_idx" ON "auto_triggers" ("school_id", "trigger_kind", "event_name", "is_active");

CREATE TABLE "auto_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "workflow_id" UUID NOT NULL,
  "workflow_version_id" UUID NOT NULL,
  "schedule_kind" VARCHAR(32) NOT NULL,
  "cron_expression" VARCHAR(64),
  "interval_minutes" INTEGER,
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "next_run_at" TIMESTAMPTZ(3),
  "last_run_at" TIMESTAMPTZ(3),
  "last_scheduled_slot_key" VARCHAR(64),
  "missed_policy" "AutomationScheduleMissedPolicy" NOT NULL DEFAULT 'SKIP_MISSED',
  "missed_runs_count" INTEGER NOT NULL DEFAULT 0,
  "recovered_runs_count" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_schedules_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_schedules_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_schedules_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_schedules_wf_fkey" FOREIGN KEY ("workflow_id", "school_id") REFERENCES "auto_workflows"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_schedules_ver_fkey" FOREIGN KEY ("workflow_version_id", "school_id") REFERENCES "auto_workflow_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_schedules_due_idx" ON "auto_schedules" ("school_id", "is_active", "next_run_at");

CREATE TABLE "auto_service_identities" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "name" VARCHAR(140) NOT NULL,
  "allowed_action_types" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "allowed_permissions" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "max_branch_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_revoked" BOOLEAN NOT NULL DEFAULT false,
  "revoked_at" TIMESTAMPTZ(3),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_service_identities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_service_identities_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_service_identities_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_service_identities_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_executions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "workflow_id" UUID NOT NULL,
  "workflow_version_id" UUID NOT NULL,
  "service_identity_id" UUID,
  "trigger_kind" "AutomationTriggerKind" NOT NULL,
  "trigger_event_id" VARCHAR(128),
  "correlation_id" VARCHAR(128) NOT NULL,
  "causation_id" VARCHAR(128),
  "event_depth" INTEGER NOT NULL DEFAULT 0,
  "idempotency_key" VARCHAR(160) NOT NULL,
  "status" "AutomationExecutionStatus" NOT NULL DEFAULT 'QUEUED',
  "is_dry_run" BOOLEAN NOT NULL DEFAULT false,
  "trigger_payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "sanitized_summary_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "current_node_key" VARCHAR(80),
  "worker_lease_owner" VARCHAR(120),
  "worker_lease_until" TIMESTAMPTZ(3),
  "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_executions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_executions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_executions_idem_key" UNIQUE ("school_id", "idempotency_key"),
  CONSTRAINT "auto_executions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_executions_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_executions_wf_fkey" FOREIGN KEY ("workflow_id", "school_id") REFERENCES "auto_workflows"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_executions_ver_fkey" FOREIGN KEY ("workflow_version_id", "school_id") REFERENCES "auto_workflow_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_executions_sid_fkey" FOREIGN KEY ("service_identity_id", "school_id") REFERENCES "auto_service_identities"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_executions_status_idx" ON "auto_executions" ("school_id", "status", "created_at");
CREATE INDEX "auto_executions_corr_idx" ON "auto_executions" ("school_id", "correlation_id");

CREATE TABLE "auto_node_executions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "node_key" VARCHAR(80) NOT NULL,
  "node_type" VARCHAR(80) NOT NULL,
  "status" "AutomationNodeExecutionStatus" NOT NULL DEFAULT 'PENDING',
  "selected_handle" VARCHAR(48),
  "iteration_key" VARCHAR(80) NOT NULL DEFAULT 'root',
  "input_summary_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "output_summary_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "error_class" "AutomationFailureClass",
  "error_message" VARCHAR(400),
  "duration_ms" INTEGER NOT NULL DEFAULT 0,
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "auto_node_executions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_node_executions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_node_executions_unique_step" UNIQUE ("school_id", "execution_id", "node_key", "iteration_key"),
  CONSTRAINT "auto_node_executions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_node_executions_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_execution_checkpoints" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "last_completed_node_key" VARCHAR(80) NOT NULL,
  "checkpoint_seq" INTEGER NOT NULL,
  "state_snapshot_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_execution_checkpoints_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_execution_checkpoints_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_execution_checkpoints_seq_key" UNIQUE ("school_id", "execution_id", "checkpoint_seq"),
  CONSTRAINT "auto_execution_checkpoints_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_execution_checkpoints_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_execution_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "node_key" VARCHAR(80),
  "event_type" VARCHAR(64) NOT NULL,
  "detail_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_execution_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_execution_events_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_execution_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_execution_events_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_execution_events_exec_idx" ON "auto_execution_events" ("school_id", "execution_id", "occurred_at");

CREATE TABLE "auto_wait_states" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "node_key" VARCHAR(80) NOT NULL,
  "wait_kind" VARCHAR(24) NOT NULL,
  "target_resource_type" VARCHAR(64),
  "target_resource_id" VARCHAR(128),
  "wait_event_name" VARCHAR(120),
  "resume_at" TIMESTAMPTZ(3),
  "timeout_at" TIMESTAMPTZ(3),
  "status" VARCHAR(24) NOT NULL DEFAULT 'WAITING',
  "resumed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_wait_states_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_wait_states_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_wait_states_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_wait_states_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_wait_states_lookup_idx" ON "auto_wait_states" ("school_id", "status", "wait_kind", "target_resource_id");

CREATE TABLE "auto_approval_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "execution_id" UUID NOT NULL,
  "node_key" VARCHAR(80) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" VARCHAR(600),
  "required_approver_role" VARCHAR(64),
  "required_employee_id" UUID,
  "required_approvals" INTEGER NOT NULL DEFAULT 1,
  "current_approvals" INTEGER NOT NULL DEFAULT 0,
  "proposed_action_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "proposed_snapshot_hash" CHAR(64) NOT NULL,
  "status" "AutomationApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ(3),
  "escalation_target_user_id" UUID,
  "decided_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_approval_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_approval_requests_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_approval_requests_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_approval_requests_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_approval_requests_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_approval_requests_status_idx" ON "auto_approval_requests" ("school_id", "status", "created_at");

CREATE TABLE "auto_approval_decisions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "approval_request_id" UUID NOT NULL,
  "approver_user_id" UUID NOT NULL,
  "decision" VARCHAR(24) NOT NULL,
  "comment" VARCHAR(400),
  "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_approval_decisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_approval_decisions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_approval_decisions_unique_voter" UNIQUE ("school_id", "approval_request_id", "approver_user_id"),
  CONSTRAINT "auto_approval_decisions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_approval_decisions_req_fkey" FOREIGN KEY ("approval_request_id", "school_id") REFERENCES "auto_approval_requests"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_execution_attempts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "node_execution_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "failure_class" "AutomationFailureClass",
  "error_message" VARCHAR(400),
  "backoff_seconds" INTEGER NOT NULL DEFAULT 0,
  "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_execution_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_execution_attempts_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_execution_attempts_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_execution_attempts_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_execution_attempts_ne_fkey" FOREIGN KEY ("node_execution_id", "school_id") REFERENCES "auto_node_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "domain_category" VARCHAR(48) NOT NULL,
  "description" VARCHAR(600) NOT NULL,
  "required_permissions_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "required_integrations_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "active_version_id" UUID,
  "is_built_in" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_templates_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_templates_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "auto_templates_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_template_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "template_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "graph_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "layout_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "changelog" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_template_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_template_versions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_template_versions_ver_key" UNIQUE ("school_id", "template_id", "version_number"),
  CONSTRAINT "auto_template_versions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_template_versions_tpl_fkey" FOREIGN KEY ("template_id", "school_id") REFERENCES "auto_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_variables" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "variable_key" VARCHAR(80) NOT NULL,
  "value_type" VARCHAR(24) NOT NULL,
  "scope" VARCHAR(24) NOT NULL DEFAULT 'WORKFLOW',
  "default_value_json" JSONB,
  "description" VARCHAR(300),
  "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "auto_variables_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_variables_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_variables_key" UNIQUE ("school_id", "variable_key"),
  CONSTRAINT "auto_variables_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_execution_limits" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "max_active_workflows" INTEGER NOT NULL DEFAULT 25,
  "max_monthly_executions" INTEGER NOT NULL DEFAULT 10000,
  "max_nodes_per_workflow" INTEGER NOT NULL DEFAULT 50,
  "max_steps_per_run" INTEGER NOT NULL DEFAULT 150,
  "max_wait_hours" INTEGER NOT NULL DEFAULT 720,
  "max_iteration_items" INTEGER NOT NULL DEFAULT 200,
  "max_concurrent_execs" INTEGER NOT NULL DEFAULT 10,
  "max_retry_attempts" INTEGER NOT NULL DEFAULT 4,
  "max_loop_depth" INTEGER NOT NULL DEFAULT 3,
  "is_global_paused" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_execution_limits_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_execution_limits_school_key" UNIQUE ("school_id"),
  CONSTRAINT "auto_execution_limits_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_execution_limits_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_usage_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "billing_period" VARCHAR(16) NOT NULL,
  "total_executions" INTEGER NOT NULL DEFAULT 0,
  "dry_run_executions" INTEGER NOT NULL DEFAULT 0,
  "node_steps_executed" INTEGER NOT NULL DEFAULT 0,
  "external_comm_dispatches" INTEGER NOT NULL DEFAULT 0,
  "blocked_by_quota_count" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_usage_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_usage_records_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_usage_records_period_key" UNIQUE ("school_id", "billing_period"),
  CONSTRAINT "auto_usage_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_failure_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "node_key" VARCHAR(80) NOT NULL,
  "failure_class" "AutomationFailureClass" NOT NULL,
  "error_message" VARCHAR(400) NOT NULL,
  "stack_summary" VARCHAR(500),
  "resolved" BOOLEAN NOT NULL DEFAULT false,
  "resolved_by_user_id" UUID,
  "resolved_at" TIMESTAMPTZ(3),
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_failure_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_failure_records_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_failure_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_failure_records_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "auto_dead_letters" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "execution_id" UUID NOT NULL,
  "failure_record_id" UUID NOT NULL,
  "failed_node_key" VARCHAR(80) NOT NULL,
  "sanitized_context_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "retry_count" INTEGER NOT NULL DEFAULT 0,
  "last_retry_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_dead_letters_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_dead_letters_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_dead_letters_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_dead_letters_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_dead_letters_fr_fkey" FOREIGN KEY ("failure_record_id", "school_id") REFERENCES "auto_failure_records"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_dead_letters_status_idx" ON "auto_dead_letters" ("school_id", "status", "created_at");

CREATE TABLE "auto_tasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "execution_id" UUID,
  "business_key" VARCHAR(160) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" VARCHAR(600),
  "priority" VARCHAR(24) NOT NULL DEFAULT 'NORMAL',
  "assigned_employee_id" UUID,
  "assigned_department" VARCHAR(80),
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "due_at" TIMESTAMPTZ(3),
  "escalated_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_tasks_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_tasks_bkey" UNIQUE ("school_id", "business_key"),
  CONSTRAINT "auto_tasks_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_tasks_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "auto_tasks_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "auto_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_tasks_status_idx" ON "auto_tasks" ("school_id", "status", "priority");

CREATE TABLE "auto_audit_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "actor_user_id" UUID,
  "service_identity_id" UUID,
  "action" VARCHAR(100) NOT NULL,
  "entity_type" VARCHAR(64) NOT NULL,
  "entity_id" VARCHAR(128),
  "correlation_id" VARCHAR(128),
  "metadata_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auto_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auto_audit_events_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "auto_audit_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "auto_audit_events_created_idx" ON "auto_audit_events" ("school_id", "created_at");

-- 3. Immutable Ledger & Audit Protection Triggers
CREATE OR REPLACE FUNCTION arclivo_prevent_automation_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Immutable Phase 26 automation history/audit ledger record cannot be updated or deleted (%).', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'auto_execution_events',
    'auto_execution_attempts',
    'auto_approval_decisions',
    'auto_execution_checkpoints',
    'auto_audit_events'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS "%s_immutable_guard" ON %I', t, t);
    EXECUTE format('CREATE TRIGGER "%s_immutable_guard" BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION arclivo_prevent_automation_ledger_mutation()', t, t);
  END LOOP;
END $$;

-- 4. Enable & Force PostgreSQL Row-Level Security (RLS) on All 24 Tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'auto_workflows', 'auto_workflow_versions', 'auto_nodes', 'auto_edges',
    'auto_triggers', 'auto_schedules', 'auto_service_identities', 'auto_executions',
    'auto_node_executions', 'auto_execution_checkpoints', 'auto_execution_events',
    'auto_wait_states', 'auto_approval_requests', 'auto_approval_decisions',
    'auto_execution_attempts', 'auto_templates', 'auto_template_versions',
    'auto_variables', 'auto_execution_limits', 'auto_usage_records',
    'auto_failure_records', 'auto_dead_letters', 'auto_tasks', 'auto_audit_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', t, t);
  END LOOP;
END $$;

-- 5. Runtime Role Privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "auto_workflows", "auto_workflow_versions", "auto_nodes", "auto_edges",
  "auto_triggers", "auto_schedules", "auto_service_identities", "auto_executions",
  "auto_node_executions", "auto_execution_checkpoints", "auto_execution_events",
  "auto_wait_states", "auto_approval_requests", "auto_approval_decisions",
  "auto_execution_attempts", "auto_templates", "auto_template_versions",
  "auto_variables", "auto_execution_limits", "auto_usage_records",
  "auto_failure_records", "auto_dead_letters", "auto_tasks", "auto_audit_events"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "auto_workflows", "auto_workflow_versions", "auto_nodes", "auto_edges",
  "auto_triggers", "auto_schedules", "auto_service_identities", "auto_executions",
  "auto_node_executions", "auto_execution_checkpoints", "auto_execution_events",
  "auto_wait_states", "auto_approval_requests", "auto_approval_decisions",
  "auto_execution_attempts", "auto_templates", "auto_template_versions",
  "auto_variables", "auto_execution_limits", "auto_usage_records",
  "auto_failure_records", "auto_dead_letters", "auto_tasks", "auto_audit_events"
TO arclivo_backup;

-- 6. Register & Activate Phase 26 Automation Permissions
UPDATE "permissions" SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "module" IN ('automation', 'school.automation');

INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at") VALUES
  (gen_random_uuid(), 'school.automation.view', 'View Automation Engine', 'Allows viewing workflows, triggers, schedules, and analytics.', 'school.automation', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.create', 'Create Automation Workflows', 'Allows creating draft automation workflows.', 'school.automation', 'create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.edit', 'Edit Automation Drafts', 'Allows editing workflow nodes, edges, conditions, and variables.', 'school.automation', 'edit', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.validate', 'Validate Workflow Graphs', 'Allows running schema, cycle, and permission graph checks.', 'school.automation', 'validate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.test', 'Run Dry-Run Simulations', 'Allows running non-mutating test simulations on drafts.', 'school.automation', 'test', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.publish', 'Publish Immutable Workflow Versions', 'Allows publishing validated immutable workflow versions.', 'school.automation', 'publish', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.activate', 'Activate Live Workflows', 'Allows enabling published workflows to trigger in production.', 'school.automation', 'activate', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.pause', 'Pause & Resume Workflows', 'Allows pausing, resuming, or emergency-stopping workflows.', 'school.automation', 'pause', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.execute', 'Trigger Manual Workflows', 'Allows manually launching published workflows.', 'school.automation', 'execute', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.cancel_execution', 'Cancel Workflow Executions', 'Allows cancelling queued, waiting, or running executions.', 'school.automation', 'cancel_execution', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.retry_execution', 'Retry Failed Workflow Nodes', 'Allows retrying eligible transient failures from dead letters.', 'school.automation', 'retry_execution', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.view_execution_payloads', 'Inspect Execution Payloads', 'Allows inspecting sanitized execution inputs and outputs.', 'school.automation', 'view_execution_payloads', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.manage_schedules', 'Manage Automation Schedules', 'Allows configuring timezone schedules and missed-run policies.', 'school.automation', 'manage_schedules', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.install_templates', 'Install Automation Templates', 'Allows installing built-in automation templates as inactive drafts.', 'school.automation', 'install_templates', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.manage_limits', 'Manage Automation Limits & Identities', 'Allows configuring quotas and revoking workflow service identities.', 'school.automation', 'manage_limits', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.reports.view', 'View Automation Analytics', 'Allows viewing workflow success rates, latency, and quota usage.', 'school.automation', 'reports.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.automation.reports.export', 'Export Automation Analytics', 'Allows exporting automation reports with formula protection.', 'school.automation', 'reports.export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN')
  AND p."module" IN ('automation', 'school.automation')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
