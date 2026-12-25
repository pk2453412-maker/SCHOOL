ALTER TABLE "admission_configurations"
  DROP CONSTRAINT "admission_configurations_unique";

CREATE UNIQUE INDEX "admission_configurations_school_session_global_unique"
  ON "admission_configurations" ("school_id", "academic_session")
  WHERE "branch_id" IS NULL;

CREATE UNIQUE INDEX "admission_configurations_school_session_branch_unique"
  ON "admission_configurations" ("school_id", "academic_session", "branch_id")
  WHERE "branch_id" IS NOT NULL;

CREATE INDEX "admission_configurations_school_id_academic_session_branch_id_idx"
  ON "admission_configurations" ("school_id", "academic_session", "branch_id");
