CREATE TABLE "qa_test_runs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "run_key" VARCHAR(48) NOT NULL,
  "idempotency_key" VARCHAR(128),
  "execution_lock_key" VARCHAR(80),
  "profile_id" VARCHAR(80) NOT NULL,
  "profile_name" VARCHAR(160) NOT NULL,
  "execution_type" VARCHAR(48) NOT NULL,
  "status" VARCHAR(40) NOT NULL,
  "triggered_by_user_id" UUID NOT NULL,
  "triggered_by_platform_membership_id" UUID NOT NULL,
  "environment_id" VARCHAR(80) NOT NULL,
  "source_revision" VARCHAR(80),
  "build_identifier" VARCHAR(120),
  "parent_run_id" UUID,
  "retry_count" INTEGER NOT NULL DEFAULT 0,
  "selected_roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "selected_modules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "browser_profiles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "expected_tests" INTEGER,
  "completed_tests" INTEGER NOT NULL DEFAULT 0,
  "passed_tests" INTEGER NOT NULL DEFAULT 0,
  "failed_tests" INTEGER NOT NULL DEFAULT 0,
  "skipped_tests" INTEGER NOT NULL DEFAULT 0,
  "blocked_tests" INTEGER NOT NULL DEFAULT 0,
  "flaky_tests" INTEGER NOT NULL DEFAULT 0,
  "pending_tests" INTEGER NOT NULL DEFAULT 0,
  "current_suite" VARCHAR(180),
  "current_test" VARCHAR(500),
  "current_module" VARCHAR(120),
  "current_role" VARCHAR(80),
  "stage" VARCHAR(48) NOT NULL DEFAULT 'QUEUED',
  "worker_heartbeat_at" TIMESTAMPTZ(3),
  "cancel_requested_at" TIMESTAMPTZ(3),
  "started_at" TIMESTAMPTZ(3),
  "finished_at" TIMESTAMPTZ(3),
  "duration_ms" INTEGER,
  "resource_profile" VARCHAR(40) NOT NULL DEFAULT 'standard',
  "metadata" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "last_event_sequence" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_test_runs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_test_runs_status_check" CHECK ("status" IN ('QUEUED','PREPARING','VALIDATING','EXECUTING','COLLECTING','GENERATING','COMPLETED','COMPLETED_WITH_FAILURES','CANCEL_REQUESTED','CANCELLED','BLOCKED','INTERRUPTED','FAILED')),
  CONSTRAINT "qa_test_runs_counts_check" CHECK ("completed_tests" >= 0 AND "passed_tests" >= 0 AND "failed_tests" >= 0 AND "skipped_tests" >= 0 AND "blocked_tests" >= 0 AND "flaky_tests" >= 0 AND "pending_tests" >= 0),
  CONSTRAINT "qa_test_runs_retry_count_check" CHECK ("retry_count" BETWEEN 0 AND 2),
  CONSTRAINT "qa_test_runs_parent_fkey" FOREIGN KEY ("parent_run_id") REFERENCES "qa_test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "qa_test_runs_run_key_key" ON "qa_test_runs"("run_key");
CREATE UNIQUE INDEX "qa_test_runs_idempotency_key_key" ON "qa_test_runs"("idempotency_key");
CREATE UNIQUE INDEX "qa_test_runs_execution_lock_key_key" ON "qa_test_runs"("execution_lock_key");
CREATE INDEX "qa_test_runs_status_created_at_idx" ON "qa_test_runs"("status","created_at" DESC);
CREATE INDEX "qa_test_runs_profile_id_created_at_idx" ON "qa_test_runs"("profile_id","created_at" DESC);
CREATE INDEX "qa_test_runs_source_revision_created_at_idx" ON "qa_test_runs"("source_revision","created_at" DESC);
CREATE INDEX "qa_test_runs_parent_run_id_created_at_idx" ON "qa_test_runs"("parent_run_id","created_at" DESC);

CREATE TABLE "qa_test_results" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "run_id" UUID NOT NULL,
  "test_key" VARCHAR(180) NOT NULL,
  "test_name" VARCHAR(500) NOT NULL,
  "test_type" VARCHAR(48) NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "role_key" VARCHAR(80),
  "module_key" VARCHAR(120),
  "feature_key" VARCHAR(120),
  "route" VARCHAR(500),
  "browser" VARCHAR(48),
  "device_profile" VARCHAR(80),
  "duration_ms" INTEGER NOT NULL DEFAULT 0,
  "attempt" INTEGER NOT NULL DEFAULT 1,
  "flaky" BOOLEAN NOT NULL DEFAULT FALSE,
  "failure_type" VARCHAR(40),
  "expected" VARCHAR(2000),
  "actual" VARCHAR(2000),
  "failure_message" VARCHAR(2000),
  "assertion" VARCHAR(1000),
  "sanitized_stack" VARCHAR(8000),
  "source_file" VARCHAR(500),
  "source_line" INTEGER,
  "started_at" TIMESTAMPTZ(3),
  "finished_at" TIMESTAMPTZ(3),
  "metadata" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_test_results_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_test_results_status_check" CHECK ("status" IN ('PASSED','FAILED','SKIPPED','BLOCKED','PENDING')),
  CONSTRAINT "qa_test_results_attempt_check" CHECK ("attempt" > 0),
  CONSTRAINT "qa_test_results_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "qa_test_results_run_id_test_key_attempt_key" ON "qa_test_results"("run_id","test_key","attempt");
CREATE INDEX "qa_test_results_run_id_status_idx" ON "qa_test_results"("run_id","status");
CREATE INDEX "qa_test_results_test_type_module_key_role_key_idx" ON "qa_test_results"("test_type","module_key","role_key");
CREATE INDEX "qa_test_results_test_key_created_at_idx" ON "qa_test_results"("test_key","created_at" DESC);

CREATE TABLE "qa_execution_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "run_id" UUID NOT NULL,
  "sequence" INTEGER NOT NULL,
  "stage" VARCHAR(48) NOT NULL,
  "event_type" VARCHAR(48) NOT NULL,
  "message" VARCHAR(500) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_execution_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_execution_events_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "qa_execution_events_run_id_sequence_key" ON "qa_execution_events"("run_id","sequence");
CREATE INDEX "qa_execution_events_run_id_created_at_idx" ON "qa_execution_events"("run_id","created_at");

CREATE TABLE "qa_artifacts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "run_id" UUID NOT NULL,
  "artifact_key" VARCHAR(180) NOT NULL,
  "artifact_type" VARCHAR(40) NOT NULL,
  "content_type" VARCHAR(120) NOT NULL,
  "storage_key" VARCHAR(500) NOT NULL,
  "size_bytes" BIGINT NOT NULL,
  "sha256" CHAR(64) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_artifacts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_artifacts_size_check" CHECK ("size_bytes" >= 0),
  CONSTRAINT "qa_artifacts_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "qa_artifacts_run_id_artifact_key_key" ON "qa_artifacts"("run_id","artifact_key");
CREATE INDEX "qa_artifacts_run_id_artifact_type_created_at_idx" ON "qa_artifacts"("run_id","artifact_type","created_at");

CREATE TABLE "qa_coverage_snapshots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "run_id" UUID,
  "category" VARCHAR(40) NOT NULL,
  "source_revision" VARCHAR(80),
  "total_count" INTEGER NOT NULL,
  "covered_count" INTEGER NOT NULL,
  "passed_count" INTEGER NOT NULL,
  "failed_count" INTEGER NOT NULL,
  "blocked_count" INTEGER NOT NULL,
  "untested_count" INTEGER NOT NULL,
  "coverage_ratio" DOUBLE PRECISION NOT NULL,
  "inventory" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_coverage_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_coverage_snapshots_counts_check" CHECK ("total_count" >= 0 AND "covered_count" >= 0 AND "passed_count" >= 0 AND "failed_count" >= 0 AND "blocked_count" >= 0 AND "untested_count" >= 0),
  CONSTRAINT "qa_coverage_snapshots_ratio_check" CHECK ("coverage_ratio" >= 0 AND "coverage_ratio" <= 1),
  CONSTRAINT "qa_coverage_snapshots_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "qa_coverage_snapshots_category_created_at_idx" ON "qa_coverage_snapshots"("category","created_at" DESC);
CREATE INDEX "qa_coverage_snapshots_run_id_category_idx" ON "qa_coverage_snapshots"("run_id","category");

CREATE TABLE "qa_bugs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bug_key" VARCHAR(100) NOT NULL,
  "title" VARCHAR(240) NOT NULL,
  "description" VARCHAR(8000) NOT NULL,
  "severity" VARCHAR(4) NOT NULL,
  "priority" VARCHAR(4) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'NEW',
  "classification" VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
  "module_key" VARCHAR(120),
  "role_key" VARCHAR(80),
  "feature_key" VARCHAR(120),
  "expected" VARCHAR(2000),
  "actual" VARCHAR(2000),
  "proposed_repair_scope" VARCHAR(2000),
  "resolution_notes" VARCHAR(2000),
  "related_test_keys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "occurrence_count" INTEGER NOT NULL DEFAULT 1,
  "first_detected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_detected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by_user_id" UUID NOT NULL,
  "updated_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_bugs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_bugs_severity_check" CHECK ("severity" IN ('P0','P1','P2','P3','P4')),
  CONSTRAINT "qa_bugs_priority_check" CHECK ("priority" IN ('P0','P1','P2','P3','P4')),
  CONSTRAINT "qa_bugs_status_check" CHECK ("status" IN ('NEW','UNDER_REVIEW','CONFIRMED','REPAIR_PROPOSED','IN_PROGRESS','AWAITING_VERIFICATION','RESOLVED','REOPENED','DEFERRED')),
  CONSTRAINT "qa_bugs_occurrence_count_check" CHECK ("occurrence_count" > 0)
);
CREATE UNIQUE INDEX "qa_bugs_bug_key_key" ON "qa_bugs"("bug_key");
CREATE INDEX "qa_bugs_status_severity_updated_at_idx" ON "qa_bugs"("status","severity","updated_at" DESC);
CREATE INDEX "qa_bugs_module_key_status_idx" ON "qa_bugs"("module_key","status");
CREATE INDEX "qa_bugs_role_key_status_idx" ON "qa_bugs"("role_key","status");

CREATE TABLE "qa_bug_occurrences" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bug_id" UUID NOT NULL,
  "run_id" UUID,
  "result_id" UUID,
  "evidence" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "detected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_bug_occurrences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_bug_occurrences_bug_fkey" FOREIGN KEY ("bug_id") REFERENCES "qa_bugs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "qa_bug_occurrences_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "qa_bug_occurrences_result_fkey" FOREIGN KEY ("result_id") REFERENCES "qa_test_results"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "qa_bug_occurrences_bug_id_detected_at_idx" ON "qa_bug_occurrences"("bug_id","detected_at" DESC);
CREATE INDEX "qa_bug_occurrences_run_id_detected_at_idx" ON "qa_bug_occurrences"("run_id","detected_at" DESC);

CREATE TABLE "qa_bug_verifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bug_id" UUID NOT NULL,
  "run_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "evidence" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "verified_by_user_id" UUID NOT NULL,
  "verified_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_bug_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_bug_verifications_status_check" CHECK ("status" IN ('PASSED','FAILED','INCONCLUSIVE')),
  CONSTRAINT "qa_bug_verifications_bug_fkey" FOREIGN KEY ("bug_id") REFERENCES "qa_bugs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "qa_bug_verifications_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "qa_bug_verifications_bug_id_verified_at_idx" ON "qa_bug_verifications"("bug_id","verified_at" DESC);

CREATE TABLE "qa_release_reports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "run_id" UUID,
  "source_revision" VARCHAR(80),
  "build_identifier" VARCHAR(120),
  "readiness_status" VARCHAR(24) NOT NULL,
  "gate_results" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "summary" VARCHAR(2000) NOT NULL,
  "environment_id" VARCHAR(80) NOT NULL,
  "generated_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_release_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_release_reports_readiness_status_check" CHECK ("readiness_status" IN ('READY_FOR_REVIEW','APPROVED_FOR_RELEASE','NOT_READY','BLOCKED','NOT_VERIFIED')),
  CONSTRAINT "qa_release_reports_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "qa_release_reports_readiness_status_created_at_idx" ON "qa_release_reports"("readiness_status","created_at" DESC);
CREATE INDEX "qa_release_reports_source_revision_created_at_idx" ON "qa_release_reports"("source_revision","created_at" DESC);

CREATE TABLE "qa_control_config" (
  "key" VARCHAR(100) NOT NULL,
  "value" JSONB NOT NULL DEFAULT '{}'::JSONB,
  "description" VARCHAR(500) NOT NULL,
  "updated_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_control_config_pkey" PRIMARY KEY ("key")
);

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'qa_test_runs','qa_test_results','qa_execution_events','qa_artifacts',
    'qa_coverage_snapshots','qa_bugs','qa_bug_occurrences','qa_bug_verifications',
    'qa_release_reports','qa_control_config'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO arclivo_app', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL) WITH CHECK (NULLIF(current_setting(''app.current_platform_membership_id'', true), '''') IS NOT NULL)',
      table_name || '_platform_access', table_name
    );
    EXECUTE format('GRANT ALL ON %I TO arclivo_migrator', table_name);
  END LOOP;
END $$;

INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
) VALUES
  (gen_random_uuid(),'platform.qa.view','Platform QA View','Allows viewing isolated QA operations, coverage, results, artifacts, and release evidence.','platform.qa','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.qa.manage','Platform QA Manage','Allows scheduling and managing reviewed QA executions and QA records in an isolated environment.','platform.qa','manage',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "module" = EXCLUDED."module",
  "action" = EXCLUDED."action",
  "allowed_scopes" = EXCLUDED."allowed_scopes",
  "contexts" = EXCLUDED."contexts",
  "risk" = EXCLUDED."risk",
  "delegable" = EXCLUDED."delegable",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" IN ('platform.qa.view','platform.qa.manage')
WHERE role."key" = 'SUPER_ADMIN' AND role."context" = 'PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

ALTER TABLE "qa_test_runs" ADD COLUMN "schedule_id" UUID;
CREATE INDEX "qa_test_runs_schedule_id_created_at_idx" ON "qa_test_runs"("schedule_id","created_at" DESC);

ALTER TABLE "qa_release_reports"
  ADD COLUMN "review_decision" VARCHAR(24),
  ADD COLUMN "review_notes" VARCHAR(2000),
  ADD COLUMN "reviewed_by_user_id" UUID,
  ADD COLUMN "reviewed_at" TIMESTAMPTZ(3),
  ADD CONSTRAINT "qa_release_reports_review_decision_check" CHECK ("review_decision" IS NULL OR "review_decision" IN ('APPROVE','REJECT'));

CREATE TABLE "qa_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(160) NOT NULL,
  "profile_id" VARCHAR(80) NOT NULL,
  "cron_expression" VARCHAR(100) NOT NULL,
  "timezone" VARCHAR(80) NOT NULL DEFAULT 'UTC',
  "enabled" BOOLEAN NOT NULL DEFAULT FALSE,
  "notify_on_failure" BOOLEAN NOT NULL DEFAULT TRUE,
  "owner_user_id" UUID NOT NULL,
  "owner_platform_membership_id" UUID NOT NULL,
  "last_triggered_at" TIMESTAMPTZ(3),
  "last_result" VARCHAR(32),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_schedules_profile_check" CHECK ("profile_id" IN ('visual-primitives','student-documents','website-builder','accessibility-source')),
  CONSTRAINT "qa_schedules_name_check" CHECK (length(trim("name")) > 0),
  CONSTRAINT "qa_schedules_last_result_check" CHECK ("last_result" IS NULL OR "last_result" IN ('QUEUED','COMPLETED','COMPLETED_WITH_FAILURES','BLOCKED','FAILED','INTERRUPTED','CANCELLED'))
);
CREATE INDEX "qa_schedules_enabled_updated_at_idx" ON "qa_schedules"("enabled","updated_at" DESC);
CREATE INDEX "qa_schedules_owner_user_id_created_at_idx" ON "qa_schedules"("owner_user_id","created_at" DESC);
ALTER TABLE "qa_test_runs" ADD CONSTRAINT "qa_test_runs_schedule_fkey"
  FOREIGN KEY ("schedule_id") REFERENCES "qa_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "qa_bugs"
  ADD COLUMN "failure_type" VARCHAR(40) NOT NULL DEFAULT 'UNCLASSIFIED',
  ADD COLUMN "stable_failure_key" CHAR(64),
  ADD COLUMN "first_detected_build" VARCHAR(120),
  ADD COLUMN "last_detected_build" VARCHAR(120),
  ADD CONSTRAINT "qa_bugs_failure_type_check" CHECK ("failure_type" IN ('APPLICATION_DEFECT','TEST_IMPLEMENTATION','TEST_FIXTURE','MISSING_CONFIGURATION','DEPENDENCY_FAILURE','ENVIRONMENT_FAILURE','RESOURCE_EXHAUSTION','FLAKY_TEST','UNCLASSIFIED'));
CREATE UNIQUE INDEX "qa_bugs_stable_failure_key_key" ON "qa_bugs"("stable_failure_key");

CREATE TABLE "qa_notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "event_key" VARCHAR(180) NOT NULL,
  "target_user_id" UUID NOT NULL,
  "run_id" UUID,
  "category" VARCHAR(40) NOT NULL,
  "severity" VARCHAR(16) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "message" VARCHAR(1000) NOT NULL,
  "read_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qa_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qa_notifications_event_key_key" UNIQUE ("event_key"),
  CONSTRAINT "qa_notifications_category_check" CHECK ("category" IN ('RUN_FAILED','REGRESSION','RELEASE_BLOCKER','REPAIR_VERIFIED','SCHEDULED_COMPLETE','SCHEDULE_FAILED')),
  CONSTRAINT "qa_notifications_severity_check" CHECK ("severity" IN ('INFO','WARNING','ERROR','CRITICAL')),
  CONSTRAINT "qa_notifications_run_fkey" FOREIGN KEY ("run_id") REFERENCES "qa_test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "qa_notifications_target_user_id_read_at_created_at_idx" ON "qa_notifications"("target_user_id","read_at","created_at" DESC);
CREATE INDEX "qa_notifications_category_created_at_idx" ON "qa_notifications"("category","created_at" DESC);
ALTER TABLE "qa_notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "qa_notifications" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "qa_notifications" TO arclivo_app;
GRANT ALL ON "qa_notifications" TO arclivo_migrator;
CREATE POLICY "qa_notifications_platform_access" ON "qa_notifications" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

ALTER TABLE "qa_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "qa_schedules" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "qa_schedules" TO arclivo_app;
GRANT ALL ON "qa_schedules" TO arclivo_migrator;
CREATE POLICY "qa_schedules_platform_access" ON "qa_schedules" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
