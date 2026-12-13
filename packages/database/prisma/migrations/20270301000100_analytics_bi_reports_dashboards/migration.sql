-- =========================================================================
-- PHASE 27: ENTERPRISE ANALYTICS, BI, CUSTOM REPORT BUILDER & DASHBOARDS
-- Migration: 20270301000100_analytics_bi_reports_dashboards
-- Architecture: Centralized multi-tenant analytics, immutable report versions,
--   private VPS exports, scheduled reports, dashboards, KPI targets & RLS
-- =========================================================================

ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'REPORTS';

-- 1. Enums
CREATE TYPE "AnalyticsFreshnessMode" AS ENUM (
  'LIVE_QUERY', 'RECENT_CACHE', 'SCHEDULED_SNAPSHOT',
  'HISTORICAL_SNAPSHOT', 'PROVISIONAL', 'UNAVAILABLE'
);

CREATE TYPE "ReportVisualizationType" AS ENUM (
  'KPI_NUMBER', 'KPI_COMPARISON', 'KPI_SPARKLINE',
  'BAR_VERTICAL', 'BAR_HORIZONTAL', 'BAR_GROUPED', 'BAR_STACKED', 'BAR_PERCENT_STACKED',
  'LINE_SINGLE', 'LINE_MULTI', 'AREA_SINGLE', 'AREA_STACKED',
  'PIE', 'DONUT', 'SCATTER', 'BUBBLE', 'RADAR', 'FUNNEL',
  'HEATMAP', 'HISTOGRAM', 'WATERFALL', 'TREEMAP', 'GAUGE',
  'TARGET_PROGRESS', 'DATA_TABLE'
);

CREATE TYPE "ReportExportFormat" AS ENUM ('XLSX', 'CSV', 'PDF');

CREATE TYPE "ReportExportStatus" AS ENUM (
  'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED'
);

CREATE TYPE "ReportExecutionStatus" AS ENUM (
  'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED', 'TIMED_OUT'
);

CREATE TYPE "DashboardShareScope" AS ENUM (
  'PRIVATE', 'USER', 'ROLE', 'DEPARTMENT', 'BRANCH', 'SCHOOL'
);

CREATE TYPE "AnalyticsInsightStatus" AS ENUM (
  'NEW', 'REVIEWED', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED', 'EXPIRED'
);

-- 2. Tables (25 normalized bi_* tenant-isolated models)
CREATE TABLE "bi_dataset_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "dataset_key" VARCHAR(80) NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "description" VARCHAR(500),
  "allowed_fields_json" JSONB NOT NULL DEFAULT '[]',
  "is_enabled" BOOLEAN NOT NULL DEFAULT true,
  "max_row_limit" INTEGER NOT NULL DEFAULT 5000,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_dataset_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_dataset_definitions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_dataset_definitions_school_dataset_key" UNIQUE ("school_id", "dataset_key"),
  CONSTRAINT "bi_dataset_definitions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_metric_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "metric_key" VARCHAR(100) NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "dataset_key" VARCHAR(80) NOT NULL,
  "definition_version" INTEGER NOT NULL DEFAULT 1,
  "unit" VARCHAR(24) NOT NULL DEFAULT 'COUNT',
  "formula_notes" VARCHAR(500),
  "is_enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_metric_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_metric_definitions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_metric_definitions_school_metric_ver_key" UNIQUE ("school_id", "metric_key", "definition_version"),
  CONSTRAINT "bi_metric_definitions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_metric_snapshots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID,
  "metric_key" VARCHAR(100) NOT NULL,
  "period_key" VARCHAR(48) NOT NULL,
  "definition_version" INTEGER NOT NULL DEFAULT 1,
  "numerator_decimal" DECIMAL(20,4),
  "denominator_decimal" DECIMAL(20,4),
  "value_decimal" DECIMAL(20,4),
  "unit" VARCHAR(24) NOT NULL DEFAULT 'COUNT',
  "freshness_mode" "AnalyticsFreshnessMode" NOT NULL DEFAULT 'SCHEDULED_SNAPSHOT',
  "is_missing_data" BOOLEAN NOT NULL DEFAULT false,
  "metadata_json" JSONB NOT NULL DEFAULT '{}',
  "computed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_metric_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_metric_snapshots_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_metric_snapshots_scope_key" UNIQUE ("school_id", "metric_key", "period_key", "branch_id", "academic_session_id"),
  CONSTRAINT "bi_metric_snapshots_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_metric_snapshots_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_metric_snapshots_idx" ON "bi_metric_snapshots"("school_id", "metric_key", "computed_at");

CREATE TABLE "bi_aggregation_jobs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "job_key" VARCHAR(120) NOT NULL,
  "dataset_key" VARCHAR(80) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
  "rows_scanned" INTEGER NOT NULL DEFAULT 0,
  "duration_ms" INTEGER NOT NULL DEFAULT 0,
  "error_summary" VARCHAR(400),
  "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_aggregation_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_aggregation_jobs_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_aggregation_jobs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_aggregation_jobs_idx" ON "bi_aggregation_jobs"("school_id", "status", "created_at");

CREATE TABLE "bi_saved_reports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "description" VARCHAR(500),
  "dataset_key" VARCHAR(80) NOT NULL,
  "category" VARCHAR(48) NOT NULL DEFAULT 'CUSTOM',
  "published_version_id" UUID,
  "latest_version_number" INTEGER NOT NULL DEFAULT 1,
  "is_favorite" BOOLEAN NOT NULL DEFAULT false,
  "owner_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),
  CONSTRAINT "bi_saved_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_saved_reports_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_saved_reports_school_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "bi_saved_reports_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_saved_reports_idx" ON "bi_saved_reports"("school_id", "dataset_key", "archived_at");

CREATE TABLE "bi_saved_report_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "report_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "query_spec_json" JSONB NOT NULL DEFAULT '{}',
  "calculated_json" JSONB NOT NULL DEFAULT '[]',
  "pivot_config_json" JSONB,
  "chart_type" "ReportVisualizationType" NOT NULL DEFAULT 'DATA_TABLE',
  "chart_config_json" JSONB NOT NULL DEFAULT '{}',
  "formatting_json" JSONB NOT NULL DEFAULT '{}',
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "definition_sha256" CHAR(64),
  "created_by_user_id" UUID NOT NULL,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_saved_report_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_saved_report_versions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_saved_report_versions_ver_key" UNIQUE ("school_id", "report_id", "version_number"),
  CONSTRAINT "bi_saved_report_versions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_saved_report_versions_report_fkey" FOREIGN KEY ("report_id", "school_id") REFERENCES "bi_saved_reports"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_report_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "domain_category" VARCHAR(48) NOT NULL,
  "dataset_key" VARCHAR(80) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "required_permissions" JSONB NOT NULL DEFAULT '[]',
  "is_built_in" BOOLEAN NOT NULL DEFAULT true,
  "active_version_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_templates_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_templates_school_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "bi_report_templates_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_report_template_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "template_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "query_spec_json" JSONB NOT NULL DEFAULT '{}',
  "chart_type" "ReportVisualizationType" NOT NULL DEFAULT 'DATA_TABLE',
  "chart_config" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_template_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_template_versions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_template_versions_ver_key" UNIQUE ("school_id", "template_id", "version_number"),
  CONSTRAINT "bi_report_template_versions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_template_versions_tpl_fkey" FOREIGN KEY ("template_id", "school_id") REFERENCES "bi_report_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_report_filter_presets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "dataset_key" VARCHAR(80) NOT NULL,
  "name" VARCHAR(140) NOT NULL,
  "filters_json" JSONB NOT NULL DEFAULT '[]',
  "date_preset" VARCHAR(32),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_filter_presets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_filter_presets_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_filter_presets_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_filter_presets_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_report_executions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "report_id" UUID NOT NULL,
  "report_version_id" UUID,
  "actor_user_id" UUID NOT NULL,
  "status" "ReportExecutionStatus" NOT NULL DEFAULT 'QUEUED',
  "parameters_json" JSONB NOT NULL DEFAULT '{}',
  "freshness_mode" "AnalyticsFreshnessMode" NOT NULL DEFAULT 'LIVE_QUERY',
  "row_count" INTEGER NOT NULL DEFAULT 0,
  "duration_ms" INTEGER NOT NULL DEFAULT 0,
  "error_message" VARCHAR(400),
  "executed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_executions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_executions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_executions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_executions_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_executions_report_fkey" FOREIGN KEY ("report_id", "school_id") REFERENCES "bi_saved_reports"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_executions_ver_fkey" FOREIGN KEY ("report_version_id", "school_id") REFERENCES "bi_saved_report_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_report_executions_idx" ON "bi_report_executions"("school_id", "report_id", "executed_at");

CREATE TABLE "bi_report_exports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "report_id" UUID NOT NULL,
  "report_version_id" UUID,
  "execution_id" UUID,
  "format" "ReportExportFormat" NOT NULL,
  "status" "ReportExportStatus" NOT NULL DEFAULT 'QUEUED',
  "storage_key" VARCHAR(260),
  "file_name" VARCHAR(180) NOT NULL,
  "mime_type" VARCHAR(120) NOT NULL,
  "byte_size" INTEGER NOT NULL DEFAULT 0,
  "row_count" INTEGER NOT NULL DEFAULT 0,
  "requested_by_user_id" UUID NOT NULL,
  "expires_at" TIMESTAMPTZ(3),
  "error_message" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "bi_report_exports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_exports_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_exports_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_exports_report_fkey" FOREIGN KEY ("report_id", "school_id") REFERENCES "bi_saved_reports"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_exports_ver_fkey" FOREIGN KEY ("report_version_id", "school_id") REFERENCES "bi_saved_report_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_exports_exec_fkey" FOREIGN KEY ("execution_id", "school_id") REFERENCES "bi_report_executions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_report_exports_idx" ON "bi_report_exports"("school_id", "status", "created_at");

CREATE TABLE "bi_report_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "report_id" UUID NOT NULL,
  "report_version_id" UUID,
  "frequency" VARCHAR(24) NOT NULL,
  "cron_expression" VARCHAR(64) NOT NULL,
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "period_rule" VARCHAR(32) NOT NULL DEFAULT 'PREVIOUS_PERIOD',
  "format" "ReportExportFormat" NOT NULL DEFAULT 'PDF',
  "delivery_channel" VARCHAR(32) NOT NULL DEFAULT 'IN_APP_PORTAL_LINK',
  "recipient_user_ids" JSONB NOT NULL DEFAULT '[]',
  "next_run_at" TIMESTAMPTZ(3),
  "last_run_at" TIMESTAMPTZ(3),
  "last_slot_key" VARCHAR(64),
  "is_paused" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_schedules_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_schedules_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_schedules_report_fkey" FOREIGN KEY ("report_id", "school_id") REFERENCES "bi_saved_reports"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_schedules_ver_fkey" FOREIGN KEY ("report_version_id", "school_id") REFERENCES "bi_saved_report_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_report_schedules_idx" ON "bi_report_schedules"("school_id", "is_active", "is_paused", "next_run_at");

CREATE TABLE "bi_report_subscriptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "report_schedule_id" UUID NOT NULL,
  "subscriber_user_id" UUID NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_subscriptions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_subscriptions_uniq" UNIQUE ("school_id", "report_schedule_id", "subscriber_user_id"),
  CONSTRAINT "bi_report_subscriptions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_subscriptions_sched_fkey" FOREIGN KEY ("report_schedule_id", "school_id") REFERENCES "bi_report_schedules"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_report_shares" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "report_id" UUID NOT NULL,
  "share_scope" "DashboardShareScope" NOT NULL,
  "target_id" VARCHAR(80),
  "can_export" BOOLEAN NOT NULL DEFAULT false,
  "shared_by_id" UUID NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_report_shares_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_report_shares_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_report_shares_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_report_shares_report_fkey" FOREIGN KEY ("report_id", "school_id") REFERENCES "bi_saved_reports"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_report_shares_idx" ON "bi_report_shares"("school_id", "report_id", "revoked_at");

CREATE TABLE "bi_custom_dashboards" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "description" VARCHAR(500),
  "preset_role_key" VARCHAR(64),
  "published_version_id" UUID,
  "latest_version_number" INTEGER NOT NULL DEFAULT 1,
  "is_default_for_school" BOOLEAN NOT NULL DEFAULT false,
  "owner_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),
  CONSTRAINT "bi_custom_dashboards_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_custom_dashboards_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_custom_dashboards_school_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "bi_custom_dashboards_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_custom_dashboards_idx" ON "bi_custom_dashboards"("school_id", "archived_at");

CREATE TABLE "bi_dashboard_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "dashboard_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "global_filters_json" JSONB NOT NULL DEFAULT '{}',
  "refresh_interval_seconds" INTEGER NOT NULL DEFAULT 300,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "concurrency_token" INTEGER NOT NULL DEFAULT 1,
  "created_by_user_id" UUID NOT NULL,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_dashboard_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_dashboard_versions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_dashboard_versions_ver_key" UNIQUE ("school_id", "dashboard_id", "version_number"),
  CONSTRAINT "bi_dashboard_versions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_dashboard_versions_dash_fkey" FOREIGN KEY ("dashboard_id", "school_id") REFERENCES "bi_custom_dashboards"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_dashboard_widgets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "dashboard_version_id" UUID NOT NULL,
  "widget_key" VARCHAR(80) NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "widget_kind" VARCHAR(32) NOT NULL,
  "dataset_key" VARCHAR(80),
  "metric_key" VARCHAR(100),
  "saved_report_id" UUID,
  "visualization_type" "ReportVisualizationType" NOT NULL DEFAULT 'KPI_NUMBER',
  "config_json" JSONB NOT NULL DEFAULT '{}',
  "required_permission" VARCHAR(120),
  CONSTRAINT "bi_dashboard_widgets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_dashboard_widgets_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_dashboard_widgets_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_dashboard_widgets_ver_fkey" FOREIGN KEY ("dashboard_version_id", "school_id") REFERENCES "bi_dashboard_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_dashboard_widgets_idx" ON "bi_dashboard_widgets"("school_id", "dashboard_version_id");

CREATE TABLE "bi_dashboard_widget_layouts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "widget_id" UUID NOT NULL,
  "breakpoint" VARCHAR(16) NOT NULL DEFAULT 'DESKTOP',
  "col_x" INTEGER NOT NULL DEFAULT 0,
  "row_y" INTEGER NOT NULL DEFAULT 0,
  "col_span" INTEGER NOT NULL DEFAULT 3,
  "row_span" INTEGER NOT NULL DEFAULT 2,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "bi_dashboard_widget_layouts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_dashboard_widget_layouts_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_dashboard_widget_layouts_uniq" UNIQUE ("school_id", "widget_id", "breakpoint"),
  CONSTRAINT "bi_dashboard_widget_layouts_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_dashboard_widget_layouts_widget_fkey" FOREIGN KEY ("widget_id", "school_id") REFERENCES "bi_dashboard_widgets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_dashboard_shares" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "dashboard_id" UUID NOT NULL,
  "share_scope" "DashboardShareScope" NOT NULL,
  "target_id" VARCHAR(80),
  "can_edit" BOOLEAN NOT NULL DEFAULT false,
  "shared_by_id" UUID NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_dashboard_shares_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_dashboard_shares_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_dashboard_shares_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_dashboard_shares_dash_fkey" FOREIGN KEY ("dashboard_id", "school_id") REFERENCES "bi_custom_dashboards"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_dashboard_shares_idx" ON "bi_dashboard_shares"("school_id", "dashboard_id", "revoked_at");

CREATE TABLE "bi_kpi_targets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "metric_key" VARCHAR(100) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "target_decimal" DECIMAL(20,4) NOT NULL,
  "measurement_period" VARCHAR(32) NOT NULL DEFAULT 'MONTHLY',
  "responsible_role" VARCHAR(64),
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_kpi_targets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_kpi_targets_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_kpi_targets_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_kpi_targets_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_kpi_targets_idx" ON "bi_kpi_targets"("school_id", "metric_key", "is_active");

CREATE TABLE "bi_kpi_thresholds" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "kpi_target_id" UUID NOT NULL,
  "severity" VARCHAR(24) NOT NULL,
  "comparison_op" VARCHAR(16) NOT NULL,
  "threshold_decimal" DECIMAL(20,4) NOT NULL,
  CONSTRAINT "bi_kpi_thresholds_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_kpi_thresholds_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_kpi_thresholds_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_kpi_thresholds_target_fkey" FOREIGN KEY ("kpi_target_id", "school_id") REFERENCES "bi_kpi_targets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_insights" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "dedupe_key" VARCHAR(160) NOT NULL,
  "source_metric_key" VARCHAR(100) NOT NULL,
  "reporting_period" VARCHAR(48) NOT NULL,
  "measured_value_text" VARCHAR(64) NOT NULL,
  "threshold_text" VARCHAR(64) NOT NULL,
  "severity" VARCHAR(24) NOT NULL DEFAULT 'WARNING',
  "title" VARCHAR(200) NOT NULL,
  "explanation" VARCHAR(600) NOT NULL,
  "suggested_action" VARCHAR(300) NOT NULL,
  "freshness_mode" "AnalyticsFreshnessMode" NOT NULL DEFAULT 'LIVE_QUERY',
  "status" "AnalyticsInsightStatus" NOT NULL DEFAULT 'NEW',
  "workflow_execution_id" UUID,
  "detected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" TIMESTAMPTZ(3),
  CONSTRAINT "bi_insights_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_insights_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_insights_dedupe_key" UNIQUE ("school_id", "dedupe_key"),
  CONSTRAINT "bi_insights_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_insights_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_insights_idx" ON "bi_insights"("school_id", "status", "detected_at");

CREATE TABLE "bi_insight_acks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "insight_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "next_state" "AnalyticsInsightStatus" NOT NULL,
  "note" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_insight_acks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_insight_acks_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_insight_acks_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "bi_insight_acks_insight_fkey" FOREIGN KEY ("insight_id", "school_id") REFERENCES "bi_insights"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_usage_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "billing_period" VARCHAR(16) NOT NULL,
  "queries_executed" INTEGER NOT NULL DEFAULT 0,
  "reports_exported" INTEGER NOT NULL DEFAULT 0,
  "scheduled_runs" INTEGER NOT NULL DEFAULT 0,
  "active_dashboards" INTEGER NOT NULL DEFAULT 0,
  "export_bytes_total" BIGINT NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_usage_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_usage_records_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_usage_records_period_key" UNIQUE ("school_id", "billing_period"),
  CONSTRAINT "bi_usage_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bi_audit_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "actor_user_id" UUID,
  "action" VARCHAR(100) NOT NULL,
  "entity_type" VARCHAR(64) NOT NULL,
  "entity_id" VARCHAR(128),
  "request_id" VARCHAR(128),
  "report_version" INTEGER,
  "metadata_json" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bi_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bi_audit_events_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "bi_audit_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "bi_audit_events_idx" ON "bi_audit_events"("school_id", "created_at");

-- 3. Immutable Audit & Published Version Protections
CREATE OR REPLACE FUNCTION bi_prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Analytics audit events and immutable history cannot be modified or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_bi_audit_events_immutable"
BEFORE UPDATE OR DELETE ON "bi_audit_events"
FOR EACH ROW EXECUTE FUNCTION bi_prevent_ledger_mutation();

-- 4. Enable & Force PostgreSQL Row-Level Security
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'bi_dataset_definitions', 'bi_metric_definitions', 'bi_metric_snapshots',
    'bi_aggregation_jobs', 'bi_saved_reports', 'bi_saved_report_versions',
    'bi_report_templates', 'bi_report_template_versions', 'bi_report_filter_presets',
    'bi_report_executions', 'bi_report_exports', 'bi_report_schedules',
    'bi_report_subscriptions', 'bi_report_shares', 'bi_custom_dashboards',
    'bi_dashboard_versions', 'bi_dashboard_widgets', 'bi_dashboard_widget_layouts',
    'bi_dashboard_shares', 'bi_kpi_targets', 'bi_kpi_thresholds', 'bi_insights',
    'bi_insight_acks', 'bi_usage_records', 'bi_audit_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', t, t);
  END LOOP;
END $$;

-- 5. Runtime Database Role Privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "bi_dataset_definitions", "bi_metric_definitions", "bi_metric_snapshots",
  "bi_aggregation_jobs", "bi_saved_reports", "bi_saved_report_versions",
  "bi_report_templates", "bi_report_template_versions", "bi_report_filter_presets",
  "bi_report_executions", "bi_report_exports", "bi_report_schedules",
  "bi_report_subscriptions", "bi_report_shares", "bi_custom_dashboards",
  "bi_dashboard_versions", "bi_dashboard_widgets", "bi_dashboard_widget_layouts",
  "bi_dashboard_shares", "bi_kpi_targets", "bi_kpi_thresholds", "bi_insights",
  "bi_insight_acks", "bi_usage_records", "bi_audit_events"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "bi_dataset_definitions", "bi_metric_definitions", "bi_metric_snapshots",
  "bi_aggregation_jobs", "bi_saved_reports", "bi_saved_report_versions",
  "bi_report_templates", "bi_report_template_versions", "bi_report_filter_presets",
  "bi_report_executions", "bi_report_exports", "bi_report_schedules",
  "bi_report_subscriptions", "bi_report_shares", "bi_custom_dashboards",
  "bi_dashboard_versions", "bi_dashboard_widgets", "bi_dashboard_widget_layouts",
  "bi_dashboard_shares", "bi_kpi_targets", "bi_kpi_thresholds", "bi_insights",
  "bi_insight_acks", "bi_usage_records", "bi_audit_events"
TO arclivo_backup;

-- 6. Seed Phase 27 Analytics, Reports & Dashboards RBAC Permissions
INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at") VALUES
  (gen_random_uuid(), 'school.analytics.view', 'View Analytics Hub', 'Allows opening school business intelligence hub and datasets.', 'school.analytics', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.students.view', 'View Student Analytics', 'Allows viewing student enrollment and admission funnel analytics.', 'school.analytics', 'students.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.attendance.view', 'View Attendance Analytics', 'Allows viewing weighted attendance trends and submission coverage.', 'school.analytics', 'attendance.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.academics.view', 'View Academic & LMS Analytics', 'Allows viewing published exam performance and LMS progress.', 'school.analytics', 'academics.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.finance.view', 'View Financial & Fee Analytics', 'Allows viewing fee collections, arrears, and recognized accounts.', 'school.analytics', 'finance.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.payroll.view', 'View Payroll Compensation Analytics', 'Allows viewing aggregate payroll costs and HR workforce analytics.', 'school.analytics', 'payroll.view', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.operations.view', 'View Operations Analytics', 'Allows viewing library, transport, hostel, inventory & procurement analytics.', 'school.analytics', 'operations.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.targets.manage', 'Manage KPI Targets', 'Allows configuring school KPI targets and threshold alerts.', 'school.analytics', 'targets.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.analytics.insights.manage', 'Acknowledge Analytics Insights', 'Allows reviewing, acknowledging, resolving, and linking tasks to insights.', 'school.analytics', 'insights.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.view', 'View Report Library', 'Allows viewing saved custom reports and built-in report templates.', 'school.reports', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.create', 'Create Custom Reports', 'Allows creating draft custom reports and pivot tables.', 'school.reports', 'create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.edit', 'Edit Report Definitions', 'Allows editing draft custom reports, filters, and calculated fields.', 'school.reports', 'edit', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.execute', 'Execute Analytics Reports', 'Allows running allowlisted dataset queries with bounded limits.', 'school.reports', 'execute', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.share', 'Share Custom Reports', 'Allows sharing saved reports cleanly under viewer RBAC.', 'school.reports', 'share', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.schedule', 'Schedule Recurring Reports', 'Allows scheduling recurring PDF/Excel/CSV portal deliveries.', 'school.reports', 'schedule', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.reports.export', 'Export Report Files', 'Allows generating and downloading private XLSX, CSV, and PDF exports.', 'school.reports', 'export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.dashboards.view', 'View Custom BI Dashboards', 'Allows viewing published custom dashboards within current role scope.', 'school.dashboards', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.dashboards.create', 'Create Custom BI Dashboards', 'Allows creating custom drag-and-drop executive or role dashboards.', 'school.dashboards', 'create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.dashboards.edit', 'Edit Custom BI Dashboards', 'Allows configuring layouts, widgets, and preset filters on drafts.', 'school.dashboards', 'edit', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.dashboards.publish', 'Publish Custom BI Dashboards', 'Allows publishing dashboard versions and assigning default layouts.', 'school.dashboards', 'publish', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.dashboards.share', 'Share Custom BI Dashboards', 'Allows sharing dashboards with roles or branches safely.', 'school.dashboards', 'share', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.analytics.view', 'Platform SaaS Analytics View', 'Allows viewing Super Admin SaaS subscriber and platform usage metrics.', 'platform.analytics', 'view', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'LOW'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.analytics.subscriptions.view', 'Platform MRR & ARR Analytics View', 'Allows viewing ArclivoLabs MRR, ARR, churn, and plan cohorts.', 'platform.analytics', 'subscriptions.view', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.analytics.infrastructure.view', 'Platform Analytics Infrastructure View', 'Allows monitoring BI query volume and export storage consumption.', 'platform.analytics', 'infrastructure.view', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'LOW'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN')
  AND p."module" IN ('school.analytics', 'school.reports', 'school.dashboards')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['PLATFORM'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" = 'SUPER_ADMIN'
  AND p."module" = 'platform.analytics'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
