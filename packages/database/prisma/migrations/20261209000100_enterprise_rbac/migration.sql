CREATE TYPE "RoleContext" AS ENUM ('PLATFORM', 'SCHOOL');
CREATE TYPE "AuthorizationScope" AS ENUM ('PLATFORM', 'SCHOOL', 'BRANCH', 'CLASS', 'SUBJECT', 'ASSIGNED', 'OWN', 'LINKED');
CREATE TYPE "PermissionRisk" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "PermissionStatus" AS ENUM ('IMPLEMENTED', 'PLANNED', 'DISABLED');
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');
CREATE TYPE "PermissionEffect" AS ENUM ('ALLOW', 'DENY');
CREATE TYPE "AccessReviewStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE "SupportGrantStatus" AS ENUM ('PENDING', 'APPROVED', 'ACTIVE', 'REVOKED', 'EXPIRED', 'REJECTED');

CREATE TABLE "permissions" (
  "id" UUID NOT NULL,
  "key" VARCHAR(120) NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "module" VARCHAR(80) NOT NULL,
  "action" VARCHAR(48) NOT NULL,
  "allowed_scopes" "AuthorizationScope"[] NOT NULL,
  "contexts" "RoleContext"[] NOT NULL,
  "risk" "PermissionRisk" NOT NULL DEFAULT 'LOW',
  "delegable" BOOLEAN NOT NULL DEFAULT false,
  "feature_key" VARCHAR(80),
  "status" "PermissionStatus" NOT NULL DEFAULT 'PLANNED',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "permissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "permissions_key_key" UNIQUE ("key"),
  CONSTRAINT "permissions_scope_check" CHECK (cardinality("allowed_scopes") > 0),
  CONSTRAINT "permissions_context_check" CHECK (cardinality("contexts") > 0)
);
CREATE INDEX "permissions_module_status_idx" ON "permissions" ("module", "status");
CREATE INDEX "permissions_status_idx" ON "permissions" ("status");

CREATE TABLE "roles" (
  "id" UUID NOT NULL,
  "key" VARCHAR(80) NOT NULL,
  "display_name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "context" "RoleContext" NOT NULL,
  "school_id" UUID,
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "is_custom" BOOLEAN NOT NULL DEFAULT false,
  "is_protected" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "requires_two_factor" BOOLEAN NOT NULL DEFAULT false,
  "template_version" INTEGER NOT NULL DEFAULT 1,
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "roles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "roles_id_context_key" UNIQUE ("id", "context"),
  CONSTRAINT "roles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "roles_template_state_check" CHECK (
    ("context" = 'PLATFORM' AND "school_id" IS NULL AND "is_system" AND NOT "is_custom") OR
    ("context" = 'SCHOOL' AND "school_id" IS NULL AND "is_system" AND NOT "is_custom") OR
    ("context" = 'SCHOOL' AND "school_id" IS NOT NULL AND "is_custom" AND NOT "is_system")
  ),
  CONSTRAINT "roles_template_version_check" CHECK ("template_version" > 0)
);
CREATE UNIQUE INDEX "roles_global_key_unique" ON "roles" ("context", "key") WHERE "school_id" IS NULL;
CREATE UNIQUE INDEX "roles_school_key_unique" ON "roles" ("school_id", "key") WHERE "school_id" IS NOT NULL;
CREATE INDEX "roles_context_school_active_idx" ON "roles" ("context", "school_id", "is_active");

CREATE TABLE "role_permissions" (
  "id" UUID NOT NULL,
  "role_id" UUID NOT NULL,
  "permission_id" UUID NOT NULL,
  "allowed_scopes" "AuthorizationScope"[] NOT NULL,
  "restrictions" JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "role_permissions_role_permission_key" UNIQUE ("role_id", "permission_id"),
  CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "role_permissions_scope_check" CHECK (cardinality("allowed_scopes") > 0),
  CONSTRAINT "role_permissions_restrictions_check" CHECK ("restrictions" IS NULL OR jsonb_typeof("restrictions") = 'object')
);
CREATE INDEX "role_permissions_permission_role_idx" ON "role_permissions" ("permission_id", "role_id");

CREATE TABLE "school_role_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "role_id" UUID NOT NULL,
  "branch_id" UUID,
  "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "assigned_by_membership_id" UUID NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "starts_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "revoked_by_membership_id" UUID,
  "revocation_reason" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_role_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_role_assignments_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "school_role_assignments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_role_assignments_membership_school_fkey" FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "school_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_role_assignments_assigned_by_school_fkey" FOREIGN KEY ("assigned_by_membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_role_assignments_revoked_by_school_fkey" FOREIGN KEY ("revoked_by_membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_role_assignments_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_role_assignments_dates_check" CHECK ("expires_at" IS NULL OR "expires_at" > "starts_at"),
  CONSTRAINT "school_role_assignments_status_check" CHECK (
    ("status" = 'ACTIVE' AND "revoked_at" IS NULL) OR
    ("status" = 'REVOKED' AND "revoked_at" IS NOT NULL) OR
    ("status" = 'EXPIRED')
  ),
  CONSTRAINT "school_role_assignments_reason_check" CHECK (length(btrim("reason")) > 0)
);
CREATE UNIQUE INDEX "school_role_assignments_active_unique" ON "school_role_assignments"
  ("school_id", "membership_id", "role_id", COALESCE("branch_id", '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE "status" = 'ACTIVE';
CREATE INDEX "school_role_assignments_membership_status_idx" ON "school_role_assignments" ("school_id", "membership_id", "status", "expires_at");
CREATE INDEX "school_role_assignments_role_status_idx" ON "school_role_assignments" ("school_id", "role_id", "status");

CREATE TABLE "platform_role_assignments" (
  "id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "role_id" UUID NOT NULL,
  "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "assigned_by_membership_id" UUID NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "starts_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "revoked_by_membership_id" UUID,
  "revocation_reason" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "platform_role_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_role_assignments_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "platform_memberships" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "platform_role_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by_membership_id") REFERENCES "platform_memberships" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "platform_role_assignments_revoked_by_fkey" FOREIGN KEY ("revoked_by_membership_id") REFERENCES "platform_memberships" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "platform_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "platform_role_assignments_dates_check" CHECK ("expires_at" IS NULL OR "expires_at" > "starts_at"),
  CONSTRAINT "platform_role_assignments_status_check" CHECK (
    ("status" = 'ACTIVE' AND "revoked_at" IS NULL) OR
    ("status" = 'REVOKED' AND "revoked_at" IS NOT NULL) OR
    ("status" = 'EXPIRED')
  ),
  CONSTRAINT "platform_role_assignments_reason_check" CHECK (length(btrim("reason")) > 0)
);
CREATE UNIQUE INDEX "platform_role_assignments_active_unique" ON "platform_role_assignments" ("membership_id", "role_id") WHERE "status" = 'ACTIVE';
CREATE INDEX "platform_role_assignments_membership_status_idx" ON "platform_role_assignments" ("membership_id", "status", "expires_at");

CREATE TABLE "role_assignment_scopes" (
  "id" UUID NOT NULL,
  "assignment_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "scope" "AuthorizationScope" NOT NULL,
  "branch_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "role_assignment_scopes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "role_assignment_scopes_assignment_scope_branch_key" UNIQUE ("assignment_id", "scope", "branch_id"),
  CONSTRAINT "role_assignment_scopes_assignment_school_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "school_role_assignments" ("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "role_assignment_scopes_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "role_assignment_scopes_supported_scope_check" CHECK (
    ("scope" = 'SCHOOL' AND "branch_id" IS NULL) OR
    ("scope" = 'BRANCH' AND "branch_id" IS NOT NULL)
  )
);
CREATE UNIQUE INDEX "role_assignment_scopes_school_unique" ON "role_assignment_scopes" ("assignment_id") WHERE "scope" = 'SCHOOL';
CREATE UNIQUE INDEX "role_assignment_scopes_branch_unique" ON "role_assignment_scopes" ("assignment_id", "branch_id") WHERE "scope" = 'BRANCH';
CREATE INDEX "role_assignment_scopes_school_scope_branch_idx" ON "role_assignment_scopes" ("school_id", "scope", "branch_id");

CREATE TABLE "permission_overrides" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "permission_id" UUID NOT NULL,
  "effect" "PermissionEffect" NOT NULL,
  "scope" "AuthorizationScope" NOT NULL,
  "branch_id" UUID,
  "reason" VARCHAR(500) NOT NULL,
  "approved_by_membership_id" UUID NOT NULL,
  "starts_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "permission_overrides_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "permission_overrides_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "permission_overrides_membership_school_fkey" FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "permission_overrides_approver_school_fkey" FOREIGN KEY ("approved_by_membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "permission_overrides_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "permission_overrides_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "permission_overrides_dates_check" CHECK ("expires_at" > "starts_at"),
  CONSTRAINT "permission_overrides_reason_check" CHECK (length(btrim("reason")) > 0),
  CONSTRAINT "permission_overrides_supported_scope_check" CHECK (
    ("scope" = 'SCHOOL' AND "branch_id" IS NULL) OR
    ("scope" = 'BRANCH' AND "branch_id" IS NOT NULL)
  )
);
CREATE INDEX "permission_overrides_membership_permission_expires_idx" ON "permission_overrides" ("school_id", "membership_id", "permission_id", "expires_at");

CREATE TABLE "role_assignment_history" (
  "id" UUID NOT NULL,
  "school_assignment_id" UUID,
  "platform_assignment_id" UUID,
  "school_id" UUID,
  "action" VARCHAR(32) NOT NULL,
  "actor_school_membership_id" UUID,
  "actor_platform_membership_id" UUID,
  "reason" VARCHAR(500) NOT NULL,
  "changes" JSONB NOT NULL DEFAULT '{}',
  "request_id" VARCHAR(128),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "role_assignment_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "role_assignment_history_school_assignment_fkey" FOREIGN KEY ("school_assignment_id", "school_id") REFERENCES "school_role_assignments" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "role_assignment_history_platform_assignment_fkey" FOREIGN KEY ("platform_assignment_id") REFERENCES "platform_role_assignments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "role_assignment_history_school_actor_fkey" FOREIGN KEY ("actor_school_membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "role_assignment_history_platform_actor_fkey" FOREIGN KEY ("actor_platform_membership_id") REFERENCES "platform_memberships" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "role_assignment_history_context_check" CHECK (
    ("school_assignment_id" IS NOT NULL AND "platform_assignment_id" IS NULL AND "school_id" IS NOT NULL AND "actor_school_membership_id" IS NOT NULL AND "actor_platform_membership_id" IS NULL) OR
    ("school_assignment_id" IS NULL AND "platform_assignment_id" IS NOT NULL AND "school_id" IS NULL AND "actor_school_membership_id" IS NULL AND "actor_platform_membership_id" IS NOT NULL)
  ),
  CONSTRAINT "role_assignment_history_changes_check" CHECK (jsonb_typeof("changes") = 'object'),
  CONSTRAINT "role_assignment_history_reason_check" CHECK (length(btrim("reason")) > 0)
);
CREATE INDEX "role_assignment_history_school_created_idx" ON "role_assignment_history" ("school_id", "created_at");
CREATE INDEX "role_assignment_history_school_actor_created_idx" ON "role_assignment_history" ("actor_school_membership_id", "created_at");
CREATE INDEX "role_assignment_history_platform_actor_created_idx" ON "role_assignment_history" ("actor_platform_membership_id", "created_at");

CREATE TABLE "authorization_versions" (
  "id" UUID NOT NULL,
  "context" "RoleContext" NOT NULL,
  "scope_key" VARCHAR(80) NOT NULL,
  "school_id" UUID,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "authorization_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "authorization_versions_scope_key_key" UNIQUE ("scope_key"),
  CONSTRAINT "authorization_versions_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "authorization_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "authorization_versions_context_check" CHECK (
    ("context" = 'PLATFORM' AND "school_id" IS NULL AND "scope_key" = 'PLATFORM') OR
    ("context" = 'SCHOOL' AND "school_id" IS NOT NULL AND "scope_key" = "school_id"::text)
  ),
  CONSTRAINT "authorization_versions_positive_check" CHECK ("version" > 0)
);

CREATE TABLE "support_access_grants" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "platform_membership_id" UUID NOT NULL,
  "approved_by_membership_id" UUID NOT NULL,
  "ticket_reference" VARCHAR(100) NOT NULL,
  "justification" VARCHAR(1000) NOT NULL,
  "status" "SupportGrantStatus" NOT NULL DEFAULT 'PENDING',
  "starts_at" TIMESTAMPTZ(3),
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "support_access_grants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_access_grants_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_access_grants_membership_id_fkey" FOREIGN KEY ("platform_membership_id") REFERENCES "platform_memberships" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_access_grants_approver_id_fkey" FOREIGN KEY ("approved_by_membership_id") REFERENCES "platform_memberships" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_access_grants_ticket_check" CHECK (length(btrim("ticket_reference")) > 0),
  CONSTRAINT "support_access_grants_justification_check" CHECK (length(btrim("justification")) > 0),
  CONSTRAINT "support_access_grants_dates_check" CHECK ("expires_at" > COALESCE("starts_at", CURRENT_TIMESTAMP))
);
CREATE INDEX "support_access_grants_school_status_expires_idx" ON "support_access_grants" ("school_id", "status", "expires_at");
CREATE INDEX "support_access_grants_membership_status_expires_idx" ON "support_access_grants" ("platform_membership_id", "status", "expires_at");

CREATE TABLE "support_grant_permissions" (
  "id" UUID NOT NULL,
  "grant_id" UUID NOT NULL,
  "permission_id" UUID NOT NULL,
  "scopes" "AuthorizationScope"[] NOT NULL,
  CONSTRAINT "support_grant_permissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_grant_permissions_grant_permission_key" UNIQUE ("grant_id", "permission_id"),
  CONSTRAINT "support_grant_permissions_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "support_access_grants" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "support_grant_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_grant_permissions_scopes_check" CHECK (cardinality("scopes") > 0 AND NOT ('PLATFORM' = ANY("scopes")))
);

CREATE TABLE "access_reviews" (
  "id" UUID NOT NULL,
  "school_id" UUID,
  "initiated_by_id" UUID NOT NULL,
  "status" "AccessReviewStatus" NOT NULL DEFAULT 'OPEN',
  "reason" VARCHAR(500) NOT NULL,
  "due_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "access_reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "access_reviews_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "access_reviews_initiated_by_id_fkey" FOREIGN KEY ("initiated_by_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "access_reviews_reason_check" CHECK (length(btrim("reason")) > 0)
);
CREATE INDEX "access_reviews_school_status_due_idx" ON "access_reviews" ("school_id", "status", "due_at");

CREATE FUNCTION "enforce_role_context"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_role "roles"%ROWTYPE;
  selected_membership_type "SchoolMembershipType";
BEGIN
  SELECT * INTO selected_role FROM "roles" WHERE "id" = NEW."role_id";
  IF NOT FOUND OR selected_role."context" <> 'SCHOOL' OR NOT (
    (selected_role."school_id" IS NULL AND selected_role."is_system") OR
    (selected_role."school_id" = NEW."school_id" AND selected_role."is_custom")
  ) THEN
    RAISE EXCEPTION 'Role is not assignable in this school context' USING ERRCODE = '23514';
  END IF;
  SELECT membership."membership_type" INTO selected_membership_type
  FROM "school_memberships" AS membership
  JOIN "users" AS account ON account."id" = membership."user_id"
  WHERE membership."id" = NEW."membership_id"
    AND membership."school_id" = NEW."school_id"
    AND membership."status" = 'ACTIVE'
    AND account."status" = 'ACTIVE';
  IF selected_membership_type IS NULL THEN
    RAISE EXCEPTION 'School roles require an active school membership and account' USING ERRCODE = '23514';
  END IF;
  IF selected_role."is_custom" AND selected_membership_type <> 'SCHOOL_EMPLOYEE' THEN
    RAISE EXCEPTION 'Custom school roles can only be assigned to employee memberships' USING ERRCODE = '23514';
  END IF;
  IF (selected_membership_type = 'STUDENT' AND selected_role."key" <> 'STUDENT') OR
     (selected_membership_type = 'PARENT' AND selected_role."key" <> 'PARENT') OR
     (selected_role."key" = 'STUDENT' AND selected_membership_type <> 'STUDENT') OR
     (selected_role."key" = 'PARENT' AND selected_membership_type <> 'PARENT') OR
     (selected_role."key" = 'SCHOOL_OWNER' AND selected_membership_type <> 'SCHOOL_OWNER') OR
     (selected_membership_type = 'SCHOOL_OWNER' AND selected_role."key" <> 'SCHOOL_OWNER') THEN
    RAISE EXCEPTION 'Role is not eligible for this school membership type' USING ERRCODE = '23514';
  END IF;
  IF selected_role."key" IN (
    'BRANCH_ADMIN', 'TEACHER', 'CLASS_TEACHER', 'ACADEMIC_COORDINATOR',
    'EXAMINATION_CONTROLLER', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST',
    'ADMISSION_MANAGER', 'LIBRARIAN', 'TRANSPORT_MANAGER', 'HOSTEL_WARDEN',
    'WEBSITE_MANAGER'
  ) AND selected_membership_type <> 'SCHOOL_EMPLOYEE' THEN
    RAISE EXCEPTION 'Employee roles require an employee membership' USING ERRCODE = '23514';
  END IF;
  IF NEW."branch_id" IS NOT NULL AND selected_membership_type <> 'SCHOOL_EMPLOYEE' THEN
    RAISE EXCEPTION 'Branch-scoped roles require an eligible school employee membership' USING ERRCODE = '23514';
  END IF;
  IF NEW."branch_id" IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM "branch_memberships" AS branch_membership
    WHERE branch_membership."membership_id" = NEW."membership_id"
      AND branch_membership."school_id" = NEW."school_id"
      AND branch_membership."branch_id" = NEW."branch_id"
      AND branch_membership."is_active"
  ) THEN
    RAISE EXCEPTION 'Branch-scoped roles require an active branch membership' USING ERRCODE = '23514';
  END IF;
  IF selected_role."key" = 'SCHOOL_OWNER' THEN
    IF NEW."expires_at" IS NOT NULL OR NOT EXISTS (
      SELECT 1
      FROM "school_memberships" AS membership
      JOIN "users" AS account ON account."id" = membership."user_id"
      WHERE membership."id" = NEW."membership_id"
        AND membership."school_id" = NEW."school_id"
        AND membership."membership_type" = 'SCHOOL_OWNER'
        AND membership."status" = 'ACTIVE'
        AND account."status" = 'ACTIVE'
    ) THEN
      RAISE EXCEPTION 'A permanent school owner role requires an active school owner membership' USING ERRCODE = '23514';
    END IF;
    PERFORM 1 FROM "schools" WHERE "id" = NEW."school_id" FOR UPDATE;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "school_role_assignment_context_guard"
  BEFORE INSERT OR UPDATE OF "school_id", "membership_id", "role_id", "branch_id", "expires_at" ON "school_role_assignments"
  FOR EACH ROW EXECUTE FUNCTION "enforce_role_context"();

CREATE FUNCTION "enforce_platform_role_context"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_role "roles"%ROWTYPE;
BEGIN
  SELECT * INTO selected_role FROM "roles" WHERE "id" = NEW."role_id";
  IF NOT FOUND OR selected_role."context" <> 'PLATFORM' OR selected_role."school_id" IS NOT NULL THEN
    RAISE EXCEPTION 'Role is not assignable in platform context' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM "platform_memberships" AS membership
    JOIN "users" AS account ON account."id" = membership."user_id"
    WHERE membership."id" = NEW."membership_id"
      AND membership."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Platform roles require an active platform membership and account' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "platform_role_assignment_context_guard"
  BEFORE INSERT OR UPDATE OF "membership_id", "role_id" ON "platform_role_assignments"
  FOR EACH ROW EXECUTE FUNCTION "enforce_platform_role_context"();

CREATE FUNCTION "enforce_role_permission_context"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_role "roles"%ROWTYPE;
  selected_permission "permissions"%ROWTYPE;
BEGIN
  SELECT * INTO selected_role FROM "roles" WHERE "id" = NEW."role_id";
  SELECT * INTO selected_permission FROM "permissions" WHERE "id" = NEW."permission_id";
  IF selected_role."id" IS NULL OR selected_permission."id" IS NULL OR
     NOT (selected_role."context" = ANY(selected_permission."contexts")) THEN
    RAISE EXCEPTION 'Permission context does not match the role context' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM unnest(NEW."allowed_scopes") AS granted(scope)
    WHERE NOT (granted.scope = ANY(selected_permission."allowed_scopes"))
  ) THEN
    RAISE EXCEPTION 'Role permission includes a scope not allowed by the permission' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "role_permission_context_guard"
  BEFORE INSERT OR UPDATE ON "role_permissions"
  FOR EACH ROW EXECUTE FUNCTION "enforce_role_permission_context"();

CREATE FUNCTION "protect_last_platform_owner"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  old_is_owner BOOLEAN := false;
  new_is_owner BOOLEAN := false;
  active_owners BIGINT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('arclivo:platform-owner', 0));
  IF TG_OP <> 'INSERT' THEN
    SELECT "key" = 'SUPER_ADMIN' INTO old_is_owner FROM "roles" WHERE "id" = OLD."role_id";
  END IF;
  IF TG_OP <> 'DELETE' THEN
    SELECT "key" = 'SUPER_ADMIN' INTO new_is_owner FROM "roles" WHERE "id" = NEW."role_id";
  END IF;
  IF old_is_owner AND (
    TG_OP = 'DELETE' OR
    (TG_OP = 'UPDATE' AND (NEW."status" <> 'ACTIVE' OR NOT new_is_owner OR NEW."expires_at" IS NOT NULL))
  ) THEN
    SELECT count(*) INTO active_owners
    FROM "platform_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    JOIN "platform_memberships" AS membership ON membership."id" = assignment."membership_id"
    WHERE assignment."status" = 'ACTIVE'
      AND (assignment."expires_at" IS NULL OR assignment."expires_at" > CURRENT_TIMESTAMP)
      AND assigned_role."key" = 'SUPER_ADMIN'
      AND membership."status" = 'ACTIVE'
      AND assignment."id" <> OLD."id";
    IF active_owners = 0 THEN
      RAISE EXCEPTION 'The final active platform owner cannot be removed' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "platform_role_assignment_last_owner_guard"
  BEFORE UPDATE OR DELETE ON "platform_role_assignments"
  FOR EACH ROW EXECUTE FUNCTION "protect_last_platform_owner"();

CREATE FUNCTION "enforce_platform_role_mfa"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  must_use_two_factor BOOLEAN;
  has_two_factor BOOLEAN;
  selected_role_key VARCHAR(80);
BEGIN
  SELECT "requires_two_factor" INTO must_use_two_factor
  FROM "roles" WHERE "id" = NEW."role_id";
  SELECT "key" INTO selected_role_key FROM "roles" WHERE "id" = NEW."role_id";
  IF selected_role_key = 'SUPER_ADMIN' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('arclivo:platform-owner', 0));
    IF NOT EXISTS (
      SELECT 1
      FROM "platform_memberships" AS membership
      JOIN "users" AS account ON account."id" = membership."user_id"
      WHERE membership."id" = NEW."membership_id"
        AND membership."status" = 'ACTIVE'
        AND account."status" = 'ACTIVE'
    ) THEN
      RAISE EXCEPTION 'Super Admin role requires an active platform membership and account' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF selected_role_key = 'SUPER_ADMIN' AND NEW."expires_at" IS NOT NULL THEN
    RAISE EXCEPTION 'The final platform owner role cannot expire automatically' USING ERRCODE = '23514';
  END IF;
  IF must_use_two_factor THEN
    SELECT EXISTS (
      SELECT 1
      FROM "platform_memberships" AS membership
      JOIN "two_factor_methods" AS method ON method."user_id" = membership."user_id"
      WHERE membership."id" = NEW."membership_id"
        AND membership."status" = 'ACTIVE'
        AND method."is_enabled"
    ) INTO has_two_factor;
    IF NOT has_two_factor THEN
      RAISE EXCEPTION 'Two-factor authentication is required for this platform role' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "platform_role_assignment_mfa_guard"
  BEFORE INSERT OR UPDATE OF "role_id", "membership_id", "expires_at" ON "platform_role_assignments"
  FOR EACH ROW EXECUTE FUNCTION "enforce_platform_role_mfa"();

CREATE FUNCTION "protect_active_platform_owner_membership"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_user_id UUID;
  remaining_owners BIGINT;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."status" = 'ACTIVE' THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('arclivo:platform-owner', 0));
  selected_user_id := OLD."user_id";
  IF EXISTS (
    SELECT 1
    FROM "platform_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    WHERE assignment."membership_id" = OLD."id"
      AND assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SUPER_ADMIN'
  ) THEN
    SELECT count(*) INTO remaining_owners
    FROM "platform_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    JOIN "platform_memberships" AS membership ON membership."id" = assignment."membership_id"
    JOIN "users" AS account ON account."id" = membership."user_id"
    WHERE assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SUPER_ADMIN'
      AND membership."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
      AND membership."id" <> OLD."id"
      AND (assignment."expires_at" IS NULL OR assignment."expires_at" > CURRENT_TIMESTAMP);
    IF remaining_owners = 0 THEN
      RAISE EXCEPTION 'The final active platform owner cannot be suspended or deleted' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "platform_membership_last_owner_guard"
  BEFORE UPDATE OF "status" OR DELETE ON "platform_memberships"
  FOR EACH ROW EXECUTE FUNCTION "protect_active_platform_owner_membership"();

CREATE FUNCTION "protect_platform_owner_account"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  platform_membership_ids UUID[];
  remaining_owners BIGINT;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."status" = 'ACTIVE' THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('arclivo:platform-owner', 0));
  SELECT array_agg("id") INTO platform_membership_ids
  FROM "platform_memberships" WHERE "user_id" = OLD."id" AND "status" = 'ACTIVE';
  IF platform_membership_ids IS NOT NULL AND EXISTS (
    SELECT 1 FROM "platform_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    WHERE assignment."membership_id" = ANY(platform_membership_ids)
      AND assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SUPER_ADMIN'
  ) THEN
    SELECT count(*) INTO remaining_owners
    FROM "platform_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    JOIN "platform_memberships" AS membership ON membership."id" = assignment."membership_id"
    JOIN "users" AS account ON account."id" = membership."user_id"
    WHERE assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SUPER_ADMIN'
      AND membership."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
      AND account."id" <> OLD."id"
      AND (assignment."expires_at" IS NULL OR assignment."expires_at" > CURRENT_TIMESTAMP);
    IF remaining_owners = 0 THEN
      RAISE EXCEPTION 'The final active platform owner account cannot be suspended or deleted' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "user_platform_owner_guard"
  BEFORE UPDATE OF "status" OR DELETE ON "users"
  FOR EACH ROW EXECUTE FUNCTION "protect_platform_owner_account"();

CREATE FUNCTION "protect_platform_owner_two_factor"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_user_id UUID := COALESCE(OLD."user_id", NEW."user_id");
  other_enabled_methods BIGINT;
  owner_assignment BOOLEAN;
BEGIN
  IF TG_OP = 'UPDATE' AND (NOT OLD."is_enabled" OR NEW."is_enabled") THEN
    RETURN NEW;
  END IF;
  SELECT EXISTS (
    SELECT 1
    FROM "platform_memberships" AS membership
    JOIN "platform_role_assignments" AS assignment ON assignment."membership_id" = membership."id"
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    WHERE membership."user_id" = selected_user_id
      AND membership."status" = 'ACTIVE'
      AND assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SUPER_ADMIN'
  ) INTO owner_assignment;
  IF owner_assignment THEN
    SELECT count(*) INTO other_enabled_methods
    FROM "two_factor_methods"
    WHERE "user_id" = selected_user_id
      AND "is_enabled"
      AND "id" <> OLD."id";
    IF other_enabled_methods = 0 THEN
      RAISE EXCEPTION 'The final platform owner must retain an enabled two-factor method' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "two_factor_platform_owner_guard"
  BEFORE UPDATE OF "is_enabled" OR DELETE ON "two_factor_methods"
  FOR EACH ROW EXECUTE FUNCTION "protect_platform_owner_two_factor"();

CREATE FUNCTION "protect_last_active_school_owner"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  old_is_owner BOOLEAN;
  new_is_owner BOOLEAN := false;
  active_owners BIGINT;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    SELECT "key" = 'SCHOOL_OWNER' INTO old_is_owner FROM "roles" WHERE "id" = OLD."role_id";
  END IF;
  IF TG_OP <> 'DELETE' THEN
    SELECT "key" = 'SCHOOL_OWNER' INTO new_is_owner FROM "roles" WHERE "id" = NEW."role_id";
  END IF;
  IF old_is_owner AND (
    TG_OP = 'DELETE' OR
    (TG_OP = 'UPDATE' AND (NEW."status" <> 'ACTIVE' OR NOT new_is_owner OR NEW."expires_at" IS NOT NULL))
  ) THEN
    PERFORM 1 FROM "schools" WHERE "id" = OLD."school_id" FOR UPDATE;
    SELECT count(*) INTO active_owners
    FROM "school_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    WHERE assignment."school_id" = OLD."school_id"
      AND assignment."status" = 'ACTIVE'
      AND (assignment."expires_at" IS NULL OR assignment."expires_at" > CURRENT_TIMESTAMP)
      AND assigned_role."key" = 'SCHOOL_OWNER'
      AND assignment."id" <> OLD."id";
    IF active_owners = 0 THEN
      RAISE EXCEPTION 'The final active school owner cannot be removed' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "school_role_assignment_last_owner_guard"
  BEFORE UPDATE OR DELETE ON "school_role_assignments"
  FOR EACH ROW EXECUTE FUNCTION "protect_last_active_school_owner"();

CREATE FUNCTION "protect_school_membership_last_owner"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  active_owners BIGINT;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."status" = 'ACTIVE' THEN
    RETURN NEW;
  END IF;
  PERFORM 1 FROM "schools" WHERE "id" = OLD."school_id" FOR UPDATE;
  IF EXISTS (
    SELECT 1
    FROM "school_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    WHERE assignment."membership_id" = OLD."id"
      AND assignment."school_id" = OLD."school_id"
      AND assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SCHOOL_OWNER'
  ) THEN
    SELECT count(*) INTO active_owners
    FROM "school_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    JOIN "school_memberships" AS membership ON membership."id" = assignment."membership_id"
    JOIN "users" AS account ON account."id" = membership."user_id"
    WHERE assignment."school_id" = OLD."school_id"
      AND assignment."status" = 'ACTIVE'
      AND (assignment."expires_at" IS NULL OR assignment."expires_at" > CURRENT_TIMESTAMP)
      AND assigned_role."key" = 'SCHOOL_OWNER'
      AND membership."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
      AND membership."id" <> OLD."id";
    IF active_owners = 0 THEN
      RAISE EXCEPTION 'The final active school owner membership cannot be suspended or deleted' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "school_membership_last_owner_guard"
  BEFORE UPDATE OF "status" OR DELETE ON "school_memberships"
  FOR EACH ROW EXECUTE FUNCTION "protect_school_membership_last_owner"();

CREATE FUNCTION "protect_school_owner_account"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_school_id UUID;
  active_owners BIGINT;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."status" = 'ACTIVE' THEN
    RETURN NEW;
  END IF;
  FOR selected_school_id IN
    SELECT DISTINCT assignment."school_id"
    FROM "school_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    JOIN "school_memberships" AS membership ON membership."id" = assignment."membership_id"
    WHERE membership."user_id" = OLD."id"
      AND assignment."status" = 'ACTIVE'
      AND assigned_role."key" = 'SCHOOL_OWNER'
    ORDER BY assignment."school_id"
  LOOP
    PERFORM 1 FROM "schools" WHERE "id" = selected_school_id FOR UPDATE;
    SELECT count(*) INTO active_owners
    FROM "school_role_assignments" AS assignment
    JOIN "roles" AS assigned_role ON assigned_role."id" = assignment."role_id"
    JOIN "school_memberships" AS membership ON membership."id" = assignment."membership_id"
    JOIN "users" AS account ON account."id" = membership."user_id"
    WHERE assignment."school_id" = selected_school_id
      AND assignment."status" = 'ACTIVE'
      AND (assignment."expires_at" IS NULL OR assignment."expires_at" > CURRENT_TIMESTAMP)
      AND assigned_role."key" = 'SCHOOL_OWNER'
      AND membership."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
      AND account."id" <> OLD."id";
    IF active_owners = 0 THEN
      RAISE EXCEPTION 'The final active school owner account cannot be suspended or deleted' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "user_school_owner_guard"
  BEFORE UPDATE OF "status" OR DELETE ON "users"
  FOR EACH ROW EXECUTE FUNCTION "protect_school_owner_account"();

CREATE FUNCTION "protect_system_role_templates"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."is_protected" AND NOT pg_has_role(current_user, 'arclivo_migrator', 'MEMBER') THEN
    RAISE EXCEPTION 'Protected role templates can only be changed by a versioned migration' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "roles_protected_template_guard"
  BEFORE UPDATE OR DELETE ON "roles"
  FOR EACH ROW EXECUTE FUNCTION "protect_system_role_templates"();

CREATE FUNCTION "protect_system_role_permissions"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_role_id UUID := COALESCE(NEW."role_id", OLD."role_id");
  protected_role BOOLEAN;
BEGIN
  SELECT "is_protected" INTO protected_role FROM "roles" WHERE "id" = selected_role_id;
  IF protected_role AND NOT pg_has_role(current_user, 'arclivo_migrator', 'MEMBER') THEN
    RAISE EXCEPTION 'Protected role permissions can only be changed by a versioned migration' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "role_permissions_protected_template_guard"
  BEFORE INSERT OR UPDATE OR DELETE ON "role_permissions"
  FOR EACH ROW EXECUTE FUNCTION "protect_system_role_permissions"();

CREATE FUNCTION "reject_role_history_mutation"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Role assignment history is append-only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER "role_assignment_history_append_only"
  BEFORE UPDATE OR DELETE ON "role_assignment_history"
  FOR EACH ROW EXECUTE FUNCTION "reject_role_history_mutation"();

ALTER TABLE "permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "permissions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "roles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "role_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_permissions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "school_role_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_role_assignments" FORCE ROW LEVEL SECURITY;
ALTER TABLE "platform_role_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_role_assignments" FORCE ROW LEVEL SECURITY;
ALTER TABLE "role_assignment_scopes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_assignment_scopes" FORCE ROW LEVEL SECURITY;
ALTER TABLE "permission_overrides" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "permission_overrides" FORCE ROW LEVEL SECURITY;
ALTER TABLE "role_assignment_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_assignment_history" FORCE ROW LEVEL SECURITY;
ALTER TABLE "authorization_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "authorization_versions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "support_access_grants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_access_grants" FORCE ROW LEVEL SECURITY;
ALTER TABLE "support_grant_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_grant_permissions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "access_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "access_reviews" FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'permissions', 'roles', 'role_permissions', 'school_role_assignments',
    'platform_role_assignments', 'role_assignment_scopes', 'permission_overrides',
    'role_assignment_history', 'authorization_versions', 'support_access_grants',
    'support_grant_permissions', 'access_reviews'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true)',
      table_name || '_migrator_access',
      table_name
    );
  END LOOP;
END;
$$;

GRANT SELECT ON "permissions" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "roles", "role_permissions" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON "school_role_assignments", "authorization_versions" TO arclivo_app;
GRANT SELECT ON "role_assignment_scopes", "role_assignment_history" TO arclivo_app;
GRANT INSERT ON "role_assignment_history" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "permissions", "roles", "role_permissions",
  "school_role_assignments", "platform_role_assignments", "role_assignment_scopes",
  "permission_overrides", "role_assignment_history", "authorization_versions",
  "support_access_grants", "support_grant_permissions", "access_reviews" TO arclivo_platform_admin;
GRANT SELECT ON "platform_role_assignments", "support_access_grants", "support_grant_permissions" TO arclivo_platform_admin;

CREATE POLICY "app_permission_catalog_read" ON "permissions" FOR SELECT TO arclivo_app USING (true);
CREATE POLICY "app_school_role_read" ON "roles" FOR SELECT TO arclivo_app
  USING (
    ("context" = 'SCHOOL' AND "is_system" AND "school_id" IS NULL) OR
    ("context" = 'SCHOOL' AND "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  );
CREATE POLICY "app_custom_school_role_create" ON "roles" FOR INSERT TO arclivo_app
  WITH CHECK (
    "context" = 'SCHOOL' AND "is_custom" AND NOT "is_system" AND NOT "is_protected" AND
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  );
CREATE POLICY "app_custom_school_role_update" ON "roles" FOR UPDATE TO arclivo_app
  USING (
    "context" = 'SCHOOL' AND "is_custom" AND NOT "is_protected" AND
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  )
  WITH CHECK (
    "context" = 'SCHOOL' AND "is_custom" AND NOT "is_system" AND
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  );
CREATE POLICY "app_role_permission_read" ON "role_permissions" FOR SELECT TO arclivo_app
  USING (EXISTS (SELECT 1 FROM "roles" WHERE "roles"."id" = "role_permissions"."role_id"));
CREATE POLICY "app_custom_role_permission_insert" ON "role_permissions" FOR INSERT TO arclivo_app
  WITH CHECK (EXISTS (
    SELECT 1 FROM "roles"
    WHERE "roles"."id" = "role_permissions"."role_id"
      AND "roles"."context" = 'SCHOOL'
      AND "roles"."is_custom"
      AND NOT "roles"."is_protected"
      AND "roles"."school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  ));
CREATE POLICY "app_custom_role_permission_update" ON "role_permissions" FOR UPDATE TO arclivo_app
  USING (EXISTS (
    SELECT 1 FROM "roles"
    WHERE "roles"."id" = "role_permissions"."role_id"
      AND "roles"."is_custom"
      AND NOT "roles"."is_protected"
      AND "roles"."school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "roles"
    WHERE "roles"."id" = "role_permissions"."role_id"
      AND "roles"."is_custom"
      AND NOT "roles"."is_protected"
      AND "roles"."school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  ));
CREATE POLICY "app_custom_role_permission_delete" ON "role_permissions" FOR DELETE TO arclivo_app
  USING (EXISTS (
    SELECT 1 FROM "roles"
    WHERE "roles"."id" = "role_permissions"."role_id"
      AND "roles"."is_custom"
      AND NOT "roles"."is_protected"
      AND "roles"."school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  ));
CREATE POLICY "app_school_role_assignments" ON "school_role_assignments" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_role_assignment_scopes" ON "role_assignment_scopes" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_permission_overrides" ON "permission_overrides" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_role_assignment_history_read" ON "role_assignment_history" FOR SELECT TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_school_role_assignment_history_insert" ON "role_assignment_history" FOR INSERT TO arclivo_app
  WITH CHECK (
    "school_assignment_id" IS NOT NULL AND "platform_assignment_id" IS NULL AND
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid AND
    "actor_school_membership_id" = NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid
  );
CREATE POLICY "app_school_authorization_version" ON "authorization_versions" FOR ALL TO arclivo_app
  USING ("context" = 'SCHOOL' AND "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("context" = 'SCHOOL' AND "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_school_access_reviews" ON "access_reviews" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

CREATE POLICY "platform_admin_permissions" ON "permissions" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_roles" ON "roles" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_role_permissions" ON "role_permissions" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_school_role_assignments" ON "school_role_assignments" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_platform_role_assignments" ON "platform_role_assignments" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_role_assignment_scopes" ON "role_assignment_scopes" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_permission_overrides" ON "permission_overrides" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_role_assignment_history" ON "role_assignment_history" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_authorization_versions" ON "authorization_versions" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_support_access_grants" ON "support_access_grants" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_support_grant_permissions" ON "support_grant_permissions" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_access_reviews" ON "access_reviews" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
