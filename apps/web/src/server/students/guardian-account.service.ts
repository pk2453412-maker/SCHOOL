import "server-only";
import { randomUUID } from "node:crypto";
import { createSchoolInvitation } from "@arclivo/auth";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  accountInviteSchema,
  evaluateGuardianRelationshipAccess,
  guardianInputSchema,
  normalizeGuardianRelationshipType,
  normalizePersonName,
  normalizePhoneDigits,
  siblingLinkSchema,
  studentGuardianPermissionUpdateSchema,
} from "@arclivo/students";
import { executeStudentBackgroundJob } from "@arclivo/students/jobs";
import { runStudentTransaction, StudentServiceError } from "./student-auth";
import { loadAuthorizedStudentRowInTx } from "./student-core.service";

export async function listSchoolGuardians(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(0, params.page ?? 0);
  const pageSize = Math.min(Math.max(params.pageSize ?? 25, 1), 100);
  const search = params.search?.trim() ? `%${params.search.trim().toLowerCase()}%` : null;

  return runStudentTransaction("guardians.view", async (tx, scope) => {
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        sg."id"::text, sg."full_name", sg."phone", sg."email", sg."preferred_contact_method", sg."status",
        gal."status" AS "account_status",
        COUNT(DISTINCT sgr."student_id") FILTER (WHERE sgr."status"::text <> 'REVOKED')::int AS "linked_students_count"
      FROM "student_guardians" sg
      LEFT JOIN "guardian_account_links" gal ON gal."guardian_id" = sg."id" AND gal."school_id" = sg."school_id"
      LEFT JOIN "student_guardian_relationships" sgr ON sgr."guardian_id" = sg."id" AND sgr."school_id" = sg."school_id"
      WHERE sg."school_id" = ${scope.schoolId}::uuid
        AND (
          ${search}::text IS NULL
          OR LOWER(sg."full_name") LIKE ${search}::text
          OR LOWER(COALESCE(sg."email", '')) LIKE ${search}::text
          OR sg."normalized_phone" LIKE ${search}::text
        )
      GROUP BY sg."id", gal."status"
      ORDER BY sg."full_name" ASC
      LIMIT ${pageSize} OFFSET ${page * pageSize}
    `;

    return { items: rows, page, pageSize };
  });
}

export async function getGuardianDetail(guardianId: string) {
  return runStudentTransaction("guardians.view", async (tx, scope) => {
    const guardians = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT sg."id"::text, sg."full_name", sg."phone", sg."email", sg."preferred_contact_method", sg."occupation",
             sg."address_summary", sg."status", gal."status" AS "account_status", gal."user_id"::text
      FROM "student_guardians" sg
      LEFT JOIN "guardian_account_links" gal ON gal."guardian_id" = sg."id" AND gal."school_id" = sg."school_id"
      WHERE sg."id" = ${guardianId}::uuid AND sg."school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const guardian = guardians[0];
    if (!guardian) {
      throw new StudentServiceError("Guardian profile not found.", 404, "GUARDIAN_NOT_FOUND");
    }

    const linkedStudents = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT
        sgr."id"::text AS "relationship_id",
        s."id"::text AS "student_id", s."admission_number", s."preferred_display_name",
        s."status"::text AS "student_status", s."current_branch_id"::text, b."name" AS "branch_name",
        sgr."relationship_type"::text, sgr."is_primary_contact", sgr."is_emergency_contact",
        sgr."is_authorized_pickup", sgr."can_access_academics", sgr."can_access_attendance",
        sgr."can_access_fees", sgr."can_access_documents", sgr."can_receive_notifications",
        sgr."status"::text AS "relationship_status"
      FROM "student_guardian_relationships" sgr
      INNER JOIN "students" s ON s."id" = sgr."student_id" AND s."school_id" = sgr."school_id"
      LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
      WHERE sgr."guardian_id" = ${guardianId}::uuid AND sgr."school_id" = ${scope.schoolId}::uuid
      ORDER BY s."preferred_display_name" ASC
    `;

    // Branch isolation: show only authorized students to Branch Admin/teachers
    const visibleStudents = scope.hasSchoolWideAccess
      ? linkedStudents
      : linkedStudents.filter(
          (row) =>
            !row.current_branch_id ||
            scope.authorizedBranchIds.includes(String(row.current_branch_id)),
        );

    return { guardian, linkedStudents: visibleStudents };
  });
}

export async function linkGuardianToStudent(studentId: string, rawInput: unknown) {
  const parsed = guardianInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Guardian payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  return runStudentTransaction("guardians.manage", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    let guardianId = input.existingGuardianId;

    if (guardianId) {
      const check = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "student_guardians" WHERE "id" = ${guardianId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      if (!check[0])
        throw new StudentServiceError(
          "Referenced guardian does not belong to this school.",
          404,
          "GUARDIAN_NOT_FOUND",
        );
    } else {
      guardianId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "student_guardians" (
          "id", "school_id", "full_name", "normalized_name", "phone", "normalized_phone",
          "email", "normalized_email", "preferred_contact_method", "occupation", "status"
        ) VALUES (
          ${guardianId}::uuid, ${scope.schoolId}::uuid, ${input.fullName}, ${normalizePersonName(input.fullName)},
          ${input.phoneE164 ?? "Not Provided"}, ${normalizePhoneDigits(input.phoneE164 ?? "0000000") || "0000000"},
          ${input.email ?? null}, ${input.email ? input.email.trim().toLowerCase() : null},
          ${input.preferredChannel}, ${input.occupation ?? null}, 'ACTIVE'
        )
      `;
    }

    const relationshipId = randomUUID();
    const relType = normalizeGuardianRelationshipType(input.relationshipType);
    await tx.$executeRaw`
      INSERT INTO "student_guardian_relationships" (
        "id", "school_id", "student_id", "guardian_id", "relationship_type",
        "is_primary_contact", "is_emergency_contact", "is_authorized_pickup",
        "can_access_academics", "can_access_attendance", "can_access_fees", "can_access_documents",
        "can_receive_notifications",
        "status", "verified_at", "verified_by_user_id"
      ) VALUES (
        ${relationshipId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${guardianId}::uuid,
        ${relType}::"StudentGuardianRelationshipType",
        ${input.isPrimaryContact}, ${input.isEmergencyContact}, ${input.isAuthorizedPickup},
        ${input.canViewAcademic}, ${input.canViewAttendance}, ${input.canViewFees},
        ${input.canViewDocuments}, ${input.canReceiveNotifications},
        'ACTIVE'::"GuardianRelationshipStatus", CURRENT_TIMESTAMP, ${scope.actorId}::uuid
      )
      ON CONFLICT ("school_id", "student_id", "guardian_id")
      DO UPDATE SET
        "status" = 'ACTIVE'::"GuardianRelationshipStatus",
        "is_primary_contact" = EXCLUDED."is_primary_contact",
        "is_emergency_contact" = EXCLUDED."is_emergency_contact",
        "is_authorized_pickup" = EXCLUDED."is_authorized_pickup",
        "can_access_academics" = EXCLUDED."can_access_academics",
        "can_access_attendance" = EXCLUDED."can_access_attendance",
        "can_access_fees" = EXCLUDED."can_access_fees",
        "can_access_documents" = EXCLUDED."can_access_documents",
        "can_receive_notifications" = EXCLUDED."can_receive_notifications",
        "revoked_at" = NULL,
        "updated_at" = CURRENT_TIMESTAMP
    `;

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "GUARDIAN_LINKED",
        entityType: "Student",
        entityId: studentId,
        metadata: { guardianId, relType },
      },
    );

    return { guardianId, relationshipId };
  });
}

export async function updateGuardianRelationshipPermissions(
  studentId: string,
  relationshipId: string,
  rawInput: unknown,
) {
  const parsed = studentGuardianPermissionUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Guardian permission update is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  return runStudentTransaction("guardians.manage_access", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const rows = await tx.$queryRaw<Array<{ id: string; guardian_id: string }>>`
      SELECT "id"::text, "guardian_id"::text
      FROM "student_guardian_relationships"
      WHERE "id" = ${relationshipId}::uuid AND "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const rel = rows[0];
    if (!rel)
      throw new StudentServiceError(
        "Guardian relationship not found.",
        404,
        "RELATIONSHIP_NOT_FOUND",
      );

    const nextStatus = input.isRevoked ? "REVOKED" : "ACTIVE";
    const relType = input.relationshipType
      ? normalizeGuardianRelationshipType(input.relationshipType)
      : null;

    await tx.$executeRaw`
      UPDATE "student_guardian_relationships"
      SET
        "relationship_type" = COALESCE(${relType}::"StudentGuardianRelationshipType", "relationship_type"),
        "is_primary_contact" = COALESCE(${input.isPrimaryContact ?? null}, "is_primary_contact"),
        "is_emergency_contact" = COALESCE(${input.isEmergencyContact ?? null}, "is_emergency_contact"),
        "is_authorized_pickup" = COALESCE(${input.isAuthorizedPickup ?? null}, "is_authorized_pickup"),
        "can_access_academics" = COALESCE(${input.canViewAcademic ?? null}, "can_access_academics"),
        "can_access_attendance" = COALESCE(${input.canViewAttendance ?? null}, "can_access_attendance"),
        "can_access_fees" = COALESCE(${input.canViewFees ?? null}, "can_access_fees"),
        "can_access_documents" = COALESCE(${input.canViewDocuments ?? null}, "can_access_documents"),
        "can_receive_notifications" = COALESCE(${input.canReceiveNotifications ?? null}, "can_receive_notifications"),
        "status" = ${nextStatus}::"GuardianRelationshipStatus",
        "revoked_at" = ${input.isRevoked ? new Date() : null},
        "revocation_reason" = ${input.revocationReason ?? null},
        "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${relationshipId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    if (input.isRevoked) {
      await tx.$executeRaw`
        UPDATE "guardian_account_links" SET "status" = 'SUSPENDED', "updated_at" = CURRENT_TIMESTAMP
        WHERE "guardian_id" = ${rel.guardian_id}::uuid AND "school_id" = ${scope.schoolId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM "student_guardian_relationships" r2
            WHERE r2."guardian_id" = ${rel.guardian_id}::uuid
              AND r2."school_id" = ${scope.schoolId}::uuid
              AND r2."status"::text = 'ACTIVE'
          )
      `;
    }

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: input.isRevoked ? "GUARDIAN_ACCESS_REVOKED" : "GUARDIAN_PERMISSIONS_UPDATED",
        entityType: "Student",
        entityId: studentId,
        metadata: { relationshipId, status: nextStatus },
      },
    );

    return { relationshipId, status: nextStatus };
  });
}

export async function linkStudentSiblings(studentId: string, rawInput: unknown) {
  const parsed = siblingLinkSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Sibling link payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;
  if (input.relatedStudentId === studentId) {
    throw new StudentServiceError(
      "Cannot link a student as their own sibling.",
      400,
      "SELF_SIBLING_LINK",
    );
  }

  return runStudentTransaction("students.update", async (tx, scope) => {
    await Promise.all([
      loadAuthorizedStudentRowInTx(tx, scope, studentId),
      loadAuthorizedStudentRowInTx(tx, scope, input.relatedStudentId),
    ]);

    const [aId, bId] =
      studentId < input.relatedStudentId
        ? [studentId, input.relatedStudentId]
        : [input.relatedStudentId, studentId];

    // If sharedGuardianId provided, verify guardian actually belongs to both or at least one verified link
    let verifiedSharedGuardianId = input.verifiedViaGuardianId ?? null;
    if (verifiedSharedGuardianId) {
      const sharedCheck = await tx.$queryRaw<Array<{ cnt: string | number }>>`
        SELECT COUNT(DISTINCT "student_id")::int AS "cnt"
        FROM "student_guardian_relationships"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "guardian_id" = ${verifiedSharedGuardianId}::uuid
          AND "student_id" IN (${aId}::uuid, ${bId}::uuid)
          AND "status"::text <> 'REVOKED'
      `;
      if (Number(sharedCheck[0]?.cnt ?? 0) === 0) {
        throw new StudentServiceError(
          "Specified guardian does not have an active verified relationship with the siblings.",
          403,
          "GUARDIAN_VERIFICATION_REQUIRED",
        );
      }
    } else {
      const common = await tx.$queryRaw<Array<{ guardian_id: string }>>`
        SELECT r1."guardian_id"::text
        FROM "student_guardian_relationships" r1
        INNER JOIN "student_guardian_relationships" r2
          ON r1."guardian_id" = r2."guardian_id" AND r1."school_id" = r2."school_id"
        WHERE r1."school_id" = ${scope.schoolId}::uuid
          AND r1."student_id" = ${aId}::uuid AND r2."student_id" = ${bId}::uuid
          AND r1."status"::text <> 'REVOKED' AND r2."status"::text <> 'REVOKED'
        LIMIT 1
      `;
      verifiedSharedGuardianId = common[0]?.guardian_id ?? null;
    }

    const linkId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "student_sibling_links" ("id", "school_id", "student_a_id", "student_b_id", "shared_guardian_id", "verified_by_user_id")
      VALUES (${linkId}::uuid, ${scope.schoolId}::uuid, ${aId}::uuid, ${bId}::uuid, ${verifiedSharedGuardianId}::uuid, ${scope.actorId}::uuid)
      ON CONFLICT ("school_id", "student_a_id", "student_b_id") DO NOTHING
    `;

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "SIBLING_LINK_RECORDED",
        entityType: "Student",
        entityId: studentId,
        metadata: {
          relatedRecordId: input.relatedStudentId,
          hasSharedGuardian: Boolean(verifiedSharedGuardianId),
        },
      },
    );

    return { linkId, studentAId: aId, studentBId: bId, verifiedSharedGuardianId };
  });
}

export async function searchPotentialStudentSiblings(studentId: string, query: string) {
  const clean = `%${query.trim().toLowerCase()}%`;
  return runStudentTransaction("students.view", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT s."id"::text, s."admission_number", s."preferred_display_name", s."status"::text, b."name" AS "branch_name",
             EXISTS (
               SELECT 1
               FROM "student_guardian_relationships" g1
               INNER JOIN "student_guardian_relationships" g2
                 ON g1."guardian_id" = g2."guardian_id" AND g1."school_id" = g2."school_id"
               WHERE g1."student_id" = ${studentId}::uuid
                 AND g2."student_id" = s."id"
                 AND g1."school_id" = ${scope.schoolId}::uuid
                 AND g1."status"::text <> 'REVOKED'
                 AND g2."status"::text <> 'REVOKED'
             ) AS "has_shared_verified_guardian"
      FROM "students" s
      LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
      WHERE s."school_id" = ${scope.schoolId}::uuid
        AND s."id" <> ${studentId}::uuid
        AND (${scope.hasSchoolWideAccess} OR s."current_branch_id"::text = ANY(${scope.authorizedBranchIds}::text[]))
        AND (LOWER(s."preferred_display_name") LIKE ${clean} OR LOWER(s."admission_number") LIKE ${clean})
      ORDER BY "has_shared_verified_guardian" DESC, s."preferred_display_name" ASC
      LIMIT 15
    `;
  });
}

export async function provisionStudentOrGuardianAccountInvite(
  studentId: string,
  rawInput: unknown,
) {
  const parsed = accountInviteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Account invitation payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const prep = await runStudentTransaction("students.manage_accounts", async (tx, scope) => {
    const student = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const normalizedEmail = input.email.trim().toLowerCase();

    if (input.accountType === "GUARDIAN") {
      if (!input.guardianId) {
        throw new StudentServiceError(
          "guardianId is required to provision a guardian portal account.",
          400,
          "GUARDIAN_REQUIRED",
        );
      }
      const relRows = await tx.$queryRaw<
        Array<{
          relationship_type: string;
          is_primary_contact: boolean;
          is_emergency_contact: boolean;
          is_authorized_pickup: boolean;
          can_access_academics: boolean;
          can_access_attendance: boolean;
          can_access_fees: boolean;
          can_receive_notifications: boolean;
          status: string;
        }>
      >`
        SELECT         "relationship_type"::text, "is_primary_contact", "is_emergency_contact", "is_authorized_pickup",
               "can_access_academics", "can_access_attendance", "can_access_fees", "can_receive_notifications", "status"::text
        FROM "student_guardian_relationships"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "student_id" = ${studentId}::uuid
          AND "guardian_id" = ${input.guardianId}::uuid
        LIMIT 1
      `;
      const rel = relRows[0];
      if (
        !rel ||
        !evaluateGuardianRelationshipAccess(
          {
            relationshipType: rel.relationship_type,
            isPrimaryContact: rel.is_primary_contact,
            isEmergencyContact: rel.is_emergency_contact,
            isAuthorizedPickup: rel.is_authorized_pickup,
            canViewAcademic: rel.can_access_academics,
            canViewAttendance: rel.can_access_attendance,
            canViewFees: rel.can_access_fees,
            canReceiveNotifications: rel.can_receive_notifications,
            isRevoked: rel.status === "REVOKED",
          },
          "PORTAL_LINK",
        )
      ) {
        throw new StudentServiceError(
          "Guardian does not hold an active verified relationship authorizing portal access.",
          403,
          "GUARDIAN_ACCESS_NOT_AUTHORIZED",
        );
      }

      const existingLink = await tx.$queryRaw<
        Array<{ id: string; user_id: string; status: string }>
      >`
        SELECT "id"::text, "user_id"::text, "status"
        FROM "guardian_account_links"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "guardian_id" = ${input.guardianId}::uuid
        LIMIT 1
      `;
      if (existingLink[0]) {
        return {
          mode: "REUSED_EXISTING_LINK" as const,
          schoolId: scope.schoolId,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
          userId: existingLink[0].user_id,
          student,
          normalizedEmail,
        };
      }
    } else {
      if (
        student.status === "WITHDRAWN" ||
        student.status === "TRANSFERRED" ||
        student.status === "ARCHIVED"
      ) {
        throw new StudentServiceError(
          "Cannot invite login account for an inactive/withdrawn student.",
          409,
          "INVALID_LIFECYCLE_STATUS",
        );
      }
      const existingStudentLink = await tx.$queryRaw<
        Array<{ id: string; user_id: string; status: string }>
      >`
        SELECT "id"::text, "user_id"::text, "status"
        FROM "student_account_links"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "student_id" = ${studentId}::uuid
        LIMIT 1
      `;
      if (existingStudentLink[0]) {
        return {
          mode: "REUSED_EXISTING_LINK" as const,
          schoolId: scope.schoolId,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
          userId: existingStudentLink[0].user_id,
          student,
          normalizedEmail,
        };
      }
    }

    // Check if User already exists globally by email -> reuse safely without duplicate creation
    const existingUsers = await tx.$queryRaw<Array<{ id: string; status: string }>>`
      SELECT "id"::text, "status"::text FROM "users" WHERE "normalized_email" = ${normalizedEmail} LIMIT 1
    `;
    const existingUser = existingUsers[0] ?? null;

    if (existingUser) {
      const membershipId = randomUUID();
      const memType = input.accountType === "GUARDIAN" ? "PARENT" : "STUDENT";
      await tx.$executeRaw`
        INSERT INTO "school_memberships" ("id", "user_id", "school_id", "school_username", "normalized_school_username", "membership_type", "status")
        VALUES (
          ${membershipId}::uuid, ${existingUser.id}::uuid, ${scope.schoolId}::uuid,
          ${input.schoolUsername ?? null}, ${input.schoolUsername?.toLowerCase() ?? null},
          ${memType}::"MembershipType", 'ACTIVE'::"MembershipStatus"
        )
        ON CONFLICT ("user_id", "school_id") DO UPDATE SET "updated_at" = CURRENT_TIMESTAMP
      `;

      const memRow = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "school_memberships"
        WHERE "user_id" = ${existingUser.id}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      const effectiveMembershipId = memRow[0]?.id ?? membershipId;

      if (input.accountType === "GUARDIAN" && input.guardianId) {
        await tx.$executeRaw`
          INSERT INTO "guardian_account_links" ("id", "school_id", "guardian_id", "user_id", "membership_id", "status", "linked_by_user_id")
          VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${input.guardianId}::uuid, ${existingUser.id}::uuid, ${effectiveMembershipId}::uuid, 'ACTIVE', ${scope.actorId}::uuid)
          ON CONFLICT ("school_id", "guardian_id") DO NOTHING
        `;
      } else {
        await tx.$executeRaw`
          INSERT INTO "student_account_links" ("id", "school_id", "student_id", "user_id", "membership_id", "status", "linked_by_user_id")
          VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${existingUser.id}::uuid, ${effectiveMembershipId}::uuid, 'ACTIVE', ${scope.actorId}::uuid)
          ON CONFLICT ("school_id", "student_id") DO NOTHING
        `;
      }

      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        {
          action: "EXISTING_ACCOUNT_LINKED",
          entityType: input.accountType === "GUARDIAN" ? "StudentGuardian" : "Student",
          entityId: input.accountType === "GUARDIAN" ? (input.guardianId ?? studentId) : studentId,
          metadata: { accountType: input.accountType },
        },
      );

      return {
        mode: "LINKED_EXISTING_USER" as const,
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
        userId: existingUser.id,
        student,
        normalizedEmail,
      };
    }

    return {
      mode: "CREATE_INVITATION" as const,
      schoolId: scope.schoolId,
      actorId: scope.actorId,
      actorMembershipId: scope.actorMembershipId,
      userId: null,
      student,
      normalizedEmail,
    };
  });

  if (prep.mode === "CREATE_INVITATION") {
    const parts = input.fullName.trim().split(/\s+/);
    // Call Phase 04 invitation engine without ever returning raw verificationToken to client
    await createSchoolInvitation({
      schoolId: prep.schoolId,
      email: input.email,
      firstName: parts[0],
      lastName: parts.slice(1).join(" ") || undefined,
      schoolUsername: input.schoolUsername ?? undefined,
      membershipType: input.accountType === "GUARDIAN" ? "PARENT" : "STUDENT",
    });

    await runStudentTransaction("students.manage_accounts", async (tx, scope) => {
      const invitedUsers = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "users" WHERE "normalized_email" = ${prep.normalizedEmail} ORDER BY "created_at" DESC LIMIT 1
      `;
      const uid = invitedUsers[0]?.id;
      if (uid) {
        const mems = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"::text FROM "school_memberships" WHERE "user_id" = ${uid}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
        `;
        const mid = mems[0]?.id;
        if (mid) {
          if (input.accountType === "GUARDIAN" && input.guardianId) {
            await tx.$executeRaw`
              INSERT INTO "guardian_account_links" ("id", "school_id", "guardian_id", "user_id", "membership_id", "status", "linked_by_user_id")
              VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${input.guardianId}::uuid, ${uid}::uuid, ${mid}::uuid, 'INVITED', ${scope.actorId}::uuid)
              ON CONFLICT ("school_id", "guardian_id") DO NOTHING
            `;
          } else {
            await tx.$executeRaw`
              INSERT INTO "student_account_links" ("id", "school_id", "student_id", "user_id", "membership_id", "status", "linked_by_user_id")
              VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${uid}::uuid, ${mid}::uuid, 'INVITED', ${scope.actorId}::uuid)
              ON CONFLICT ("school_id", "student_id") DO NOTHING
            `;
          }
        }
      }

      await writeAuditEvent(
        tx,
        {
          schoolId: scope.schoolId,
          actorId: scope.actorId,
          actorMembershipId: scope.actorMembershipId,
        },
        {
          action: "PORTAL_ACCOUNT_INVITED",
          entityType: input.accountType === "GUARDIAN" ? "StudentGuardian" : "Student",
          entityId: input.accountType === "GUARDIAN" ? (input.guardianId ?? studentId) : studentId,
          metadata: { accountType: input.accountType },
        },
      );
    });
  }

  const jobOutcome = await executeStudentBackgroundJob("students.send-account-invitation", {
    schoolId: prep.schoolId,
    entityId: input.accountType === "GUARDIAN" ? (input.guardianId ?? studentId) : studentId,
    accountType: input.accountType,
  }).catch(() => ({ status: "DEFERRED_NO_SMTP" as const }));

  return {
    accountType: input.accountType,
    status: prep.mode === "CREATE_INVITATION" ? "INVITED" : "ACTIVE",
    deliveryStatus: jobOutcome.status,
  };
}
