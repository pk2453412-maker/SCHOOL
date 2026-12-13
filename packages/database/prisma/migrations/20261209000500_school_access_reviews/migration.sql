ALTER TABLE "access_reviews"
  ADD CONSTRAINT "access_reviews_id_school_id_key" UNIQUE ("id", "school_id");

CREATE TYPE "AccessReviewItemStatus" AS ENUM ('PENDING', 'RETAINED', 'REVOKED');

CREATE TABLE "access_review_items" (
  "id" UUID NOT NULL,
  "review_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "assignment_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "role_key" VARCHAR(80) NOT NULL,
  "authorization_snapshot" JSONB NOT NULL,
  "status" "AccessReviewItemStatus" NOT NULL DEFAULT 'PENDING',
  "decision_reason" VARCHAR(500),
  "reviewed_by_membership_id" UUID,
  "reviewed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "access_review_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "access_review_items_review_assignment_key" UNIQUE ("review_id", "assignment_id"),
  CONSTRAINT "access_review_items_review_school_fkey"
    FOREIGN KEY ("review_id", "school_id") REFERENCES "access_reviews" ("id", "school_id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "access_review_items_assignment_school_fkey"
    FOREIGN KEY ("assignment_id", "school_id") REFERENCES "school_role_assignments" ("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "access_review_items_membership_school_fkey"
    FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "access_review_items_reviewer_school_fkey"
    FOREIGN KEY ("reviewed_by_membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "access_review_items_decision_check" CHECK (
    ("status" = 'PENDING' AND "decision_reason" IS NULL AND "reviewed_by_membership_id" IS NULL AND "reviewed_at" IS NULL) OR
    (
      "status" <> 'PENDING' AND "decision_reason" IS NOT NULL AND
      length(btrim("decision_reason")) > 0 AND "reviewed_by_membership_id" IS NOT NULL AND
      "reviewed_at" IS NOT NULL
    )
  ),
  CONSTRAINT "access_review_items_authorization_snapshot_check"
    CHECK (
      jsonb_typeof("authorization_snapshot") = 'object' AND
      jsonb_typeof("authorization_snapshot" -> 'grants') = 'array' AND
      jsonb_typeof("authorization_snapshot" -> 'assignmentScopes') = 'array'
    )
);

CREATE INDEX "access_review_items_school_review_status_idx"
  ON "access_review_items" ("school_id", "review_id", "status");

CREATE FUNCTION "enforce_access_review_item_state"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected_assignment "school_role_assignments"%ROWTYPE;
  selected_review "access_reviews"%ROWTYPE;
BEGIN
  SELECT * INTO selected_review
  FROM "access_reviews"
  WHERE "id" = NEW."review_id" AND "school_id" = NEW."school_id";
  IF NOT FOUND OR selected_review."status" NOT IN ('OPEN', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Access review is not open' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO selected_assignment
  FROM "school_role_assignments"
  WHERE "id" = NEW."assignment_id" AND "school_id" = NEW."school_id";
  IF NOT FOUND OR selected_assignment."membership_id" <> NEW."membership_id" THEN
    RAISE EXCEPTION 'Access review item assignment does not match its member' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND (NEW."status" <> 'PENDING' OR selected_assignment."status" <> 'ACTIVE') THEN
    RAISE EXCEPTION 'Access review items must snapshot active assignments' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD."review_id" <> NEW."review_id" OR
       OLD."school_id" <> NEW."school_id" OR
       OLD."assignment_id" <> NEW."assignment_id" OR
       OLD."membership_id" <> NEW."membership_id" OR
       OLD."role_key" <> NEW."role_key" OR
       OLD."authorization_snapshot" <> NEW."authorization_snapshot" THEN
      RAISE EXCEPTION 'Access review snapshot fields are immutable' USING ERRCODE = '23514';
    END IF;
    IF OLD."status" <> 'PENDING' OR NEW."status" = 'PENDING' THEN
      RAISE EXCEPTION 'Access review decisions are final' USING ERRCODE = '23514';
    END IF;
    IF NEW."reviewed_by_membership_id" IS DISTINCT FROM
       NULLIF(current_setting('app.current_actor_membership_id', true), '')::uuid THEN
      RAISE EXCEPTION 'Access review decisions must be recorded by the current member' USING ERRCODE = '23514';
    END IF;
    IF NEW."status" = 'RETAINED' AND selected_assignment."status" <> 'ACTIVE' THEN
      RAISE EXCEPTION 'A revoked assignment cannot be retained' USING ERRCODE = '23514';
    END IF;
    IF NEW."status" = 'REVOKED' AND selected_assignment."status" <> 'REVOKED' THEN
      RAISE EXCEPTION 'The reviewed assignment must be revoked first' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "access_review_items_state_trigger"
  BEFORE INSERT OR UPDATE ON "access_review_items"
  FOR EACH ROW EXECUTE FUNCTION "enforce_access_review_item_state"();

ALTER TABLE "access_review_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "access_review_items" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "access_reviews", "access_review_items" TO arclivo_app;

CREATE POLICY "app_school_access_review_items" ON "access_review_items" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
