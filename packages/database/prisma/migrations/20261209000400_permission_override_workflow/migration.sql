CREATE TYPE "PermissionOverrideStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REVOKED');

ALTER TABLE "permission_overrides"
  ADD COLUMN "status" "PermissionOverrideStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "requested_by_membership_id" UUID,
  ADD COLUMN "approved_at" TIMESTAMPTZ(3),
  ADD COLUMN "decision_reason" VARCHAR(500);

ALTER TABLE "permission_overrides"
  ALTER COLUMN "requested_by_membership_id" DROP NOT NULL,
  ALTER COLUMN "approved_by_membership_id" DROP NOT NULL,
  ADD CONSTRAINT "permission_overrides_requester_school_fkey"
    FOREIGN KEY ("requested_by_membership_id", "school_id")
    REFERENCES "school_memberships" ("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "permission_overrides_status_check"
    CHECK (
      ("status" = 'APPROVED' AND "requested_by_membership_id" IS NOT NULL AND "approved_by_membership_id" IS NOT NULL AND "approved_at" IS NOT NULL) OR
      ("status" <> 'APPROVED')
    ),
  ADD CONSTRAINT "permission_overrides_approval_separation_check"
    CHECK (
      "status" <> 'APPROVED' OR
      ("requested_by_membership_id" <> "approved_by_membership_id" AND "membership_id" <> "requested_by_membership_id")
    );

CREATE INDEX "permission_overrides_school_status_expiry_idx"
  ON "permission_overrides" ("school_id", "status", "expires_at");

GRANT SELECT, INSERT, UPDATE ON "permission_overrides" TO arclivo_app;

CREATE FUNCTION "enforce_permission_override_workflow"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_permission "permissions"%ROWTYPE;
BEGIN
  IF NEW."status" IN ('PENDING', 'APPROVED') THEN
    SELECT * INTO selected_permission FROM "permissions" WHERE "id" = NEW."permission_id";
    IF NOT FOUND OR selected_permission."status" <> 'IMPLEMENTED' OR
       NOT ('SCHOOL' = ANY(selected_permission."contexts")) OR
       NOT (NEW."scope" = ANY(selected_permission."allowed_scopes")) OR
       NOT selected_permission."delegable" OR selected_permission."risk" = 'CRITICAL' OR
       NEW."scope" NOT IN ('SCHOOL', 'BRANCH') THEN
      RAISE EXCEPTION 'Permission override is outside the implemented delegation policy' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'INSERT' AND NEW."requested_by_membership_id" IS DISTINCT FROM
     NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid THEN
    RAISE EXCEPTION 'Permission override requester must be the current member' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" IN ('PENDING', 'APPROVED') AND (NOT EXISTS (
    SELECT 1 FROM "school_memberships"
    WHERE "id" = NEW."membership_id" AND "school_id" = NEW."school_id" AND "status" = 'ACTIVE'
  ) OR (
    NEW."requested_by_membership_id" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "school_memberships"
    WHERE "id" = NEW."requested_by_membership_id" AND "school_id" = NEW."school_id" AND "status" = 'ACTIVE'
    )
  )) THEN
    RAISE EXCEPTION 'Permission override participants must have active school memberships' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" = 'APPROVED' AND NEW."requested_by_membership_id" IS NULL THEN
    RAISE EXCEPTION 'Legacy permission overrides must be re-requested before approval' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" = 'APPROVED' AND (
    NEW."approved_by_membership_id" IS NULL OR
    NEW."approved_by_membership_id" = NEW."requested_by_membership_id" OR
    NEW."approved_by_membership_id" = NEW."membership_id" OR
    NEW."approved_by_membership_id" IS DISTINCT FROM
      NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid OR
    NOT EXISTS (
      SELECT 1 FROM "school_memberships"
      WHERE "id" = NEW."approved_by_membership_id"
        AND "school_id" = NEW."school_id"
        AND "status" = 'ACTIVE'
    )
  ) THEN
    RAISE EXCEPTION 'Permission override approval must be independent and active' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" IN ('PENDING', 'APPROVED') AND NEW."scope" = 'BRANCH' AND NOT EXISTS (
    SELECT 1 FROM "branch_memberships"
    WHERE "membership_id" = NEW."membership_id"
      AND "school_id" = NEW."school_id"
      AND "branch_id" = NEW."branch_id"
      AND "is_active"
  ) THEN
    RAISE EXCEPTION 'Branch permission override requires target branch membership' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "permission_override_workflow_guard"
  BEFORE INSERT OR UPDATE ON "permission_overrides"
  FOR EACH ROW EXECUTE FUNCTION "enforce_permission_override_workflow"();

ALTER TABLE "support_access_grants"
  ADD CONSTRAINT "support_access_grants_id_school_id_key" UNIQUE ("id", "school_id"),
  ALTER COLUMN "approved_by_membership_id" DROP NOT NULL,
  ADD COLUMN "workflow_version" SMALLINT NOT NULL DEFAULT 1,
  ADD CONSTRAINT "support_access_grants_workflow_version_check" CHECK ("workflow_version" IN (1, 2));

ALTER TABLE "support_grant_permissions"
  ADD COLUMN "school_id" UUID,
  ADD COLUMN "branch_id" UUID;

UPDATE "support_grant_permissions" AS grant_permission
SET "school_id" = grant_row."school_id"
FROM "support_access_grants" AS grant_row
WHERE grant_permission."grant_id" = grant_row."id";

ALTER TABLE "support_grant_permissions"
  ALTER COLUMN "school_id" SET NOT NULL,
  DROP CONSTRAINT "support_grant_permissions_grant_id_fkey",
  ADD CONSTRAINT "support_grant_permissions_grant_school_fkey"
    FOREIGN KEY ("grant_id", "school_id")
    REFERENCES "support_access_grants" ("id", "school_id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "support_grant_permissions_branch_school_fkey"
    FOREIGN KEY ("branch_id", "school_id")
    REFERENCES "branches" ("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "support_grant_permissions_school_permission_branch_idx"
  ON "support_grant_permissions" ("school_id", "permission_id", "branch_id");

GRANT SELECT, INSERT, UPDATE ON "support_access_grants" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "support_grant_permissions" TO arclivo_app;

CREATE POLICY "app_platform_support_grants" ON "support_access_grants" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "app_platform_support_grant_permissions" ON "support_grant_permissions" FOR ALL TO arclivo_app
  USING (EXISTS (
    SELECT 1 FROM "support_access_grants"
    WHERE "support_access_grants"."id" = "support_grant_permissions"."grant_id"
      AND "support_access_grants"."school_id" = "support_grant_permissions"."school_id"
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "support_access_grants"
    WHERE "support_access_grants"."id" = "support_grant_permissions"."grant_id"
      AND "support_access_grants"."school_id" = "support_grant_permissions"."school_id"
  ));

CREATE FUNCTION "enforce_support_access_grant_workflow"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_school_status "SchoolStatus";
BEGIN
  IF NEW."workflow_version" = 1 THEN
    IF TG_OP = 'INSERT' OR NEW."status" <> 'REVOKED' THEN
      RAISE EXCEPTION 'Legacy support grants cannot be activated or modified except to revoke' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  ELSIF NEW."workflow_version" <> 2 THEN
    RAISE EXCEPTION 'Unsupported support grant workflow version' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND NEW."status" <> 'PENDING' THEN
    RAISE EXCEPTION 'Support requests must start pending' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND NEW."platform_membership_id" IS DISTINCT FROM
     NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid THEN
    RAISE EXCEPTION 'Support requester must be the current platform member' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" = 'ACTIVE' AND NEW."starts_at" IS NULL THEN
    RAISE EXCEPTION 'Active support grants require a start time' USING ERRCODE = '23514';
  END IF;
  SELECT "status" INTO selected_school_status
  FROM "schools" WHERE "id" = NEW."school_id";
  IF NEW."status" IN ('PENDING', 'APPROVED', 'ACTIVE') AND (
    selected_school_status <> 'ACTIVE' OR NOT EXISTS (
    SELECT 1
    FROM "platform_memberships" AS requester
    JOIN "users" AS account ON account."id" = requester."user_id"
    WHERE requester."id" = NEW."platform_membership_id"
      AND requester."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
    )
  ) THEN
    RAISE EXCEPTION 'Support access requires active platform and school contexts' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" IN ('APPROVED', 'ACTIVE', 'REJECTED') AND NOT EXISTS (
    SELECT 1
    FROM "platform_memberships" AS approver
    JOIN "users" AS account ON account."id" = approver."user_id"
    WHERE approver."id" = NEW."approved_by_membership_id"
      AND approver."status" = 'ACTIVE'
      AND account."status" = 'ACTIVE'
      AND approver."id" <> NEW."platform_membership_id"
      AND approver."id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
  ) THEN
    RAISE EXCEPTION 'Support access approval must be independent and active' USING ERRCODE = '23514';
  END IF;
  IF NEW."status" IN ('PENDING', 'APPROVED', 'ACTIVE') AND (
    NEW."expires_at" <= NEW."created_at" OR
    NEW."expires_at" > NEW."created_at" + INTERVAL '2 hours' OR
    NEW."expires_at" <= CURRENT_TIMESTAMP
  ) THEN
    RAISE EXCEPTION 'Support access must expire within two hours' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "support_access_grant_workflow_guard"
  BEFORE INSERT OR UPDATE ON "support_access_grants"
  FOR EACH ROW EXECUTE FUNCTION "enforce_support_access_grant_workflow"();

CREATE FUNCTION "enforce_support_grant_permission"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_permission "permissions"%ROWTYPE;
BEGIN
  SELECT * INTO selected_permission FROM "permissions" WHERE "id" = NEW."permission_id";
  IF NOT FOUND OR selected_permission."status" <> 'IMPLEMENTED' OR
     NOT ('SCHOOL' = ANY(selected_permission."contexts")) OR
     selected_permission."action" <> 'view' OR
     selected_permission."risk" <> 'LOW' OR
     cardinality(NEW."scopes") <> 1 OR
     (NEW."scopes" = ARRAY['SCHOOL'::"AuthorizationScope"] AND NEW."branch_id" IS NOT NULL) OR
     (NEW."scopes" = ARRAY['BRANCH'::"AuthorizationScope"] AND NEW."branch_id" IS NULL) OR
     EXISTS (
       SELECT 1 FROM unnest(NEW."scopes") AS requested(scope)
       WHERE requested.scope NOT IN ('SCHOOL', 'BRANCH')
          OR NOT (requested.scope = ANY(selected_permission."allowed_scopes"))
     ) THEN
    RAISE EXCEPTION 'Support access may grant only implemented low-risk school read permissions' USING ERRCODE = '23514';
  END IF;
  IF NEW."branch_id" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "branches"
    WHERE "id" = NEW."branch_id" AND "school_id" = NEW."school_id" AND "is_active"
  ) THEN
    RAISE EXCEPTION 'Support access branch must be active in the requested school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "support_grant_permission_policy_guard"
  BEFORE INSERT OR UPDATE ON "support_grant_permissions"
  FOR EACH ROW EXECUTE FUNCTION "enforce_support_grant_permission"();
