import "server-only";
import { randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import {
  customFieldDefinitionSchema,
  customFieldValueBatchSchema,
  defaultRestrictedCustomFieldsPolicy,
  isValidStudentLifecycleTransition,
  normalizePersonName,
  studentLifecycleTransitionSchema,
  studentListFilterSchema,
  studentTransferSchema,
  studentUpdateSchema,
  studentWithdrawSchema,
  validateCustomFieldValue,
  type StudentLifecycleStatus,
  type StudentSummaryRecord,
} from "@arclivo/students";
import {
  assertBranchAuthorized,
  getAllowedBranchFilterList,
  invalidateStudentWorkspaceCaches,
  runStudentTransaction,
  StudentServiceError,
} from "./student-auth";
import { commitOrReleaseStudentCapacityInTx } from "./student-capacity";

function toIsoDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export async function listSchoolStudents(rawFilter: unknown) {
  const parsed = studentListFilterSchema.safeParse(rawFilter);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Invalid student filter criteria.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const f = parsed.data;

  return runStudentTransaction("students.view", async (tx, scope) => {
    const allowedBranches = getAllowedBranchFilterList(scope, f.branchId);
    const sessionId = f.academicSessionId ?? scope.activeAcademicSessionId ?? null;
    const canViewGuardianNames = scope.permissions.has("guardians.view");
    const searchTerm = f.search ? `%${f.search.trim().toLowerCase()}%` : null;

    if (allowedBranches !== null && allowedBranches.length === 0) {
      return {
        items: [] as StudentSummaryRecord[],
        totalCount: 0,
        page: f.page,
        pageSize: f.pageSize,
      };
    }

    const orderColumn =
      f.sortBy === "admissionNumber"
        ? `s."admission_number"`
        : f.sortBy === "name"
          ? `s."normalized_name"`
          : f.sortBy === "status"
            ? `s."status"`
            : f.sortBy === "className"
              ? `enr."class_name"`
              : `s."admission_date"`;
    const orderDir = f.sortOrder === "asc" ? "ASC" : "DESC";

    const rows = await tx.$queryRawUnsafe<
      Array<{
        id: string;
        school_id: string;
        admission_number: string;
        first_name: string;
        middle_name: string | null;
        last_name: string;
        preferred_display_name: string;
        date_of_birth: Date | string | null;
        gender: string | null;
        photo_asset_id: string | null;
        admission_date: Date | string;
        status: string;
        current_branch_id: string | null;
        branch_name: string | null;
        branch_code: string | null;
        class_name: string | null;
        section_name: string | null;
        roll_number: string | null;
        enrollment_status: string | null;
        primary_guardian_name: string | null;
        missing_docs_count: string | number;
      }>
    >(
      `
      SELECT
        s."id"::text,
        s."school_id"::text,
        s."admission_number",
        s."first_name",
        s."middle_name",
        s."last_name",
        s."preferred_display_name",
        s."date_of_birth",
        s."gender",
        s."photo_asset_id"::text,
        s."admission_date",
        s."status"::text,
        s."current_branch_id"::text,
        b."name" AS "branch_name",
        b."code" AS "branch_code",
        enr."class_name",
        enr."section_name",
        enr."roll_number",
        enr."status"::text AS "enrollment_status",
        (
          SELECT sg."full_name"
          FROM "student_guardian_relationships" sgr
          INNER JOIN "student_guardians" sg ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
          WHERE sgr."student_id" = s."id" AND sgr."school_id" = s."school_id" AND sgr."status"::text <> 'REVOKED'
          ORDER BY sgr."is_primary_contact" DESC, sgr."created_at" ASC
          LIMIT 1
        ) AS "primary_guardian_name",
        (
          SELECT COUNT(*)::int
          FROM "student_documents" sd
          WHERE sd."student_id" = s."id"
            AND sd."school_id" = s."school_id"
            AND sd."is_archived" = false
            AND sd."verification_status"::text IN ('PENDING', 'REJECTED', 'EXPIRED')
        ) AS "missing_docs_count"
      FROM "students" s
      LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
      LEFT JOIN LATERAL (
        SELECT e."class_name", e."section_name", e."roll_number", e."status"
        FROM "student_enrollments" e
        WHERE e."student_id" = s."id"
          AND e."school_id" = s."school_id"
          AND ($1::uuid IS NULL OR e."academic_session_id" = $1::uuid)
        ORDER BY (CASE WHEN e."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT') THEN 0 ELSE 1 END), e."created_at" DESC
        LIMIT 1
      ) enr ON true
      WHERE s."school_id" = $2::uuid
        AND ($3::text[] IS NULL OR s."current_branch_id"::text = ANY($3::text[]))
        AND ($4::text IS NULL OR s."status"::text = $4::text)
        AND ($5::text IS NULL OR LOWER(COALESCE(enr."class_name", '')) = LOWER($5::text))
        AND ($6::text IS NULL OR LOWER(COALESCE(enr."section_name", '')) = LOWER($6::text))
        AND ($7::date IS NULL OR s."admission_date" >= $7::date)
        AND ($8::date IS NULL OR s."admission_date" <= $8::date)
        AND (
          $9::text IS NULL
          OR LOWER(s."preferred_display_name") LIKE $9::text
          OR LOWER(s."admission_number") LIKE $9::text
        )
      ORDER BY ${orderColumn} ${orderDir} NULLS LAST, s."created_at" DESC
      LIMIT $10 OFFSET $11
      `,
      sessionId,
      scope.schoolId,
      allowedBranches,
      f.lifecycleStatus ?? null,
      f.className ?? null,
      f.sectionName ?? null,
      f.admittedFrom ?? null,
      f.admittedTo ?? null,
      searchTerm,
      f.pageSize,
      f.page * f.pageSize,
    );

    const countRows = await tx.$queryRawUnsafe<Array<{ cnt: string | number }>>(
      `
      SELECT COUNT(*)::int AS "cnt"
      FROM "students" s
      LEFT JOIN LATERAL (
        SELECT e."class_name", e."section_name"
        FROM "student_enrollments" e
        WHERE e."student_id" = s."id"
          AND e."school_id" = s."school_id"
          AND ($1::uuid IS NULL OR e."academic_session_id" = $1::uuid)
        ORDER BY (CASE WHEN e."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT') THEN 0 ELSE 1 END), e."created_at" DESC
        LIMIT 1
      ) enr ON true
      WHERE s."school_id" = $2::uuid
        AND ($3::text[] IS NULL OR s."current_branch_id"::text = ANY($3::text[]))
        AND ($4::text IS NULL OR s."status"::text = $4::text)
        AND ($5::text IS NULL OR LOWER(COALESCE(enr."class_name", '')) = LOWER($5::text))
        AND ($6::text IS NULL OR LOWER(COALESCE(enr."section_name", '')) = LOWER($6::text))
        AND ($7::date IS NULL OR s."admission_date" >= $7::date)
        AND ($8::date IS NULL OR s."admission_date" <= $8::date)
        AND (
          $9::text IS NULL
          OR LOWER(s."preferred_display_name") LIKE $9::text
          OR LOWER(s."admission_number") LIKE $9::text
        )
      `,
      sessionId,
      scope.schoolId,
      allowedBranches,
      f.lifecycleStatus ?? null,
      f.className ?? null,
      f.sectionName ?? null,
      f.admittedFrom ?? null,
      f.admittedTo ?? null,
      searchTerm,
    );

    const items: StudentSummaryRecord[] = rows.map((r) => ({
      id: r.id,
      schoolId: r.school_id,
      admissionNumber: r.admission_number,
      firstName: r.first_name,
      middleName: r.middle_name,
      lastName: r.last_name,
      preferredName: r.preferred_display_name,
      displayName: r.preferred_display_name,
      dateOfBirth: toIsoDate(r.date_of_birth),
      gender: r.gender,
      photoAssetId: r.photo_asset_id,
      admissionDate: toIsoDate(r.admission_date) ?? "",
      lifecycleStatus: r.status as StudentLifecycleStatus,
      primaryBranchId: r.current_branch_id,
      branchName: r.branch_name,
      branchCode: r.branch_code,
      currentClassName: r.class_name,
      currentSectionName: r.section_name,
      currentRollNumber: r.roll_number,
      enrollmentStatus: (r.enrollment_status ?? null) as StudentSummaryRecord["enrollmentStatus"],
      primaryGuardianName: canViewGuardianNames ? r.primary_guardian_name : null,
      missingRequiredDocsCount: Number(r.missing_docs_count ?? 0),
    }));

    return {
      items,
      totalCount: Number(countRows[0]?.cnt ?? items.length),
      page: f.page,
      pageSize: f.pageSize,
    };
  });
}

export async function loadAuthorizedStudentRowInTx(
  tx: Prisma.TransactionClient,
  scope: { schoolId: string; hasSchoolWideAccess: boolean; authorizedBranchIds: string[] },
  studentId: string,
) {
  const rows = await tx.$queryRaw<
    Array<{
      id: string;
      school_id: string;
      admission_number: string;
      first_name: string;
      middle_name: string | null;
      last_name: string;
      preferred_display_name: string;
      date_of_birth: Date | string | null;
      gender: string | null;
      photo_asset_id: string | null;
      admission_date: Date | string;
      status: string;
      current_branch_id: string | null;
      branch_name: string | null;
      branch_code: string | null;
      legacy_identifier: string | null;
      archived_at: Date | null;
    }>
  >`
    SELECT
      s."id"::text, s."school_id"::text, s."admission_number",
      s."first_name", s."middle_name", s."last_name", s."preferred_display_name",
      s."date_of_birth", s."gender", s."photo_asset_id"::text, s."admission_date",
      s."status"::text, s."current_branch_id"::text, b."name" AS "branch_name", b."code" AS "branch_code",
      s."legacy_identifier", s."archived_at"
    FROM "students" s
    LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
    WHERE s."id" = ${studentId}::uuid AND s."school_id" = ${scope.schoolId}::uuid
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    throw new StudentServiceError("Student record not found.", 404, "STUDENT_NOT_FOUND");
  }
  if (
    row.current_branch_id &&
    !scope.hasSchoolWideAccess &&
    !scope.authorizedBranchIds.includes(row.current_branch_id)
  ) {
    throw new StudentServiceError(
      "Student belongs to an unauthorized branch.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
  return row;
}

export async function getStudentProfile(studentId: string) {
  return runStudentTransaction("students.view", async (tx, scope) => {
    const student = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const canViewSensitive = scope.permissions.has("students.view_sensitive");
    const canViewGuardians = scope.permissions.has("guardians.view");

    const [
      profiles,
      addresses,
      previousEducation,
      admissions,
      enrollments,
      guardians,
      siblings,
      emergencyContacts,
      documents,
      certificates,
      idCards,
      transfers,
      statusHistory,
      enrollmentHistory,
      accountLinkRows,
      customFields,
      auditLogs,
    ] = await Promise.all([
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "blood_group", "nationality", "mother_tongue", "medical_alert_summary", "allergies_summary", "dietary_notes", "notes"
        FROM "student_profiles" WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "address_type", "line_1", "line_2", "city", "state_province", "postal_code", "country_code", "is_primary"
        FROM "student_addresses" WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_primary" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "previous_school_name", "previous_class", "previous_session", "board", "transfer_certificate_no", "leaving_date"
        FROM "student_previous_education" WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT sa."id"::text, sa."admission_type", sa."admission_date", sa."intended_class", sa."intended_section",
               sa."admission_category", sa."admission_source", sa."status", sa."source_application_id"::text,
               b."name" AS "branch_name", ses."name" AS "academic_session_name"
        FROM "student_admissions" sa
        LEFT JOIN "branches" b ON b."id" = sa."branch_id" AND b."school_id" = sa."school_id"
        LEFT JOIN "academic_sessions" ses ON ses."id" = sa."academic_session_id" AND ses."school_id" = sa."school_id"
        WHERE sa."student_id" = ${studentId}::uuid AND sa."school_id" = ${scope.schoolId}::uuid
        ORDER BY sa."created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT e."id"::text, e."branch_id"::text, b."name" AS "branch_name",
               e."academic_session_id"::text, ses."name" AS "session_name", ses."code" AS "session_code",
               e."class_name", e."section_name", e."roll_number", e."enrollment_date", e."completion_date", e."status"::text
        FROM "student_enrollments" e
        LEFT JOIN "branches" b ON b."id" = e."branch_id" AND b."school_id" = e."school_id"
        LEFT JOIN "academic_sessions" ses ON ses."id" = e."academic_session_id" AND ses."school_id" = e."school_id"
        WHERE e."student_id" = ${studentId}::uuid AND e."school_id" = ${scope.schoolId}::uuid
        ORDER BY ses."start_date" DESC NULLS LAST, e."created_at" DESC
      `,
      canViewGuardians
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT
              sgr."id"::text AS "relationship_id",
              sg."id"::text AS "guardian_id",
              sg."full_name", sg."phone", sg."email", sg."preferred_contact_method", sg."occupation",
              sgr."relationship_type"::text, sgr."is_primary_contact", sgr."is_emergency_contact",
              sgr."is_authorized_pickup", sgr."can_access_academics", sgr."can_access_attendance",
              sgr."can_access_fees", sgr."can_access_documents", sgr."can_receive_notifications",
              sgr."status"::text AS "relationship_status",
              sgr."revoked_at", sgr."revocation_reason",
              gal."status" AS "account_status"
            FROM "student_guardian_relationships" sgr
            INNER JOIN "student_guardians" sg ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
            LEFT JOIN "guardian_account_links" gal ON gal."guardian_id" = sg."id" AND gal."school_id" = sg."school_id"
            WHERE sgr."student_id" = ${studentId}::uuid AND sgr."school_id" = ${scope.schoolId}::uuid
            ORDER BY sgr."is_primary_contact" DESC, sg."full_name" ASC
          `
        : Promise.resolve([]),
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT
          sl."id"::text,
          CASE WHEN sl."student_a_id" = ${studentId}::uuid THEN sb."id"::text ELSE sa."id"::text END AS "sibling_id",
          CASE WHEN sl."student_a_id" = ${studentId}::uuid THEN sb."preferred_display_name" ELSE sa."preferred_display_name" END AS "display_name",
          CASE WHEN sl."student_a_id" = ${studentId}::uuid THEN sb."admission_number" ELSE sa."admission_number" END AS "admission_number",
          CASE WHEN sl."student_a_id" = ${studentId}::uuid THEN sb."status"::text ELSE sa."status"::text END AS "status",
          sl."shared_guardian_id"::text
        FROM "student_sibling_links" sl
        INNER JOIN "students" sa ON sa."id" = sl."student_a_id" AND sa."school_id" = sl."school_id"
        INNER JOIN "students" sb ON sb."id" = sl."student_b_id" AND sb."school_id" = sl."school_id"
        WHERE sl."school_id" = ${scope.schoolId}::uuid
          AND (sl."student_a_id" = ${studentId}::uuid OR sl."student_b_id" = ${studentId}::uuid)
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "contact_name", "relationship", "phone", "priority", "is_authorized_pickup"
        FROM "student_emergency_contacts"
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "priority" ASC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT sd."id"::text, sd."category"::text, sd."title", sd."file_asset_id"::text,
               sd."verification_status"::text, sd."verified_at", sd."verification_notes", sd."rejection_reason",
               sd."expires_at", sd."created_at", fa."original_filename", fa."mime_type", fa."size_bytes"
        FROM "student_documents" sd
        LEFT JOIN "file_assets" fa ON fa."id" = sd."file_asset_id" AND fa."school_id" = sd."school_id"
        WHERE sd."student_id" = ${studentId}::uuid AND sd."school_id" = ${scope.schoolId}::uuid AND sd."is_archived" = false
        ORDER BY sd."created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "certificate_type"::text, "certificate_number", "status"::text,
               "signatory_name", "signatory_title", "issued_date", "created_at"
        FROM "student_certificates"
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "card_number", "qr_reference_code", "status", "issued_at", "expires_at", "revoked_at"
        FROM "student_identity_cards"
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "issued_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT st."id"::text, st."transfer_type", fb."name" AS "from_branch_name", tb."name" AS "to_branch_name",
               st."destination_school_name", st."effective_date", st."reason", st."status", st."created_at"
        FROM "student_transfers" st
        LEFT JOIN "branches" fb ON fb."id" = st."from_branch_id" AND fb."school_id" = st."school_id"
        LEFT JOIN "branches" tb ON tb."id" = st."to_branch_id" AND tb."school_id" = st."school_id"
        WHERE st."student_id" = ${studentId}::uuid AND st."school_id" = ${scope.schoolId}::uuid
        ORDER BY st."created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "from_status"::text, "to_status"::text, "effective_date", "reason", "created_at"
        FROM "student_status_history"
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "action", "from_class", "to_class", "from_section", "to_section", "note", "created_at"
        FROM "student_enrollment_history"
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<{ status: string; school_username: string | null; email: string | null }>>`
        SELECT sal."status", sm."school_username", u."email"
        FROM "student_account_links" sal
        INNER JOIN "school_memberships" sm ON sm."id" = sal."membership_id"
        INNER JOIN "users" u ON u."id" = sal."user_id"
        WHERE sal."student_id" = ${studentId}::uuid AND sal."school_id" = ${scope.schoolId}::uuid
        LIMIT 1
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT d."id"::text AS "definition_id", d."field_key", d."label", d."field_type"::text,
               d."is_sensitive", v."value_payload"
        FROM "student_custom_field_definitions" d
        LEFT JOIN "student_custom_field_values" v
          ON v."field_definition_id" = d."id" AND v."student_id" = ${studentId}::uuid AND v."school_id" = d."school_id"
        WHERE d."school_id" = ${scope.schoolId}::uuid AND d."is_active" = true
        ORDER BY d."display_order" ASC, d."label" ASC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "action", "entity_type", "created_at"
        FROM "audit_logs"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "entity_id" = ${studentId}
        ORDER BY "created_at" DESC
        LIMIT 25
      `.catch(() => []),
    ]);

    const profileRow = profiles[0] ?? null;
    const sanitizedProfile = profileRow
      ? {
          nationality: profileRow.nationality ?? null,
          mother_tongue: profileRow.mother_tongue ?? null,
          notes: canViewSensitive ? (profileRow.notes ?? null) : null,
          blood_group: canViewSensitive ? (profileRow.blood_group ?? null) : null,
          medical_alert_summary: canViewSensitive
            ? (profileRow.medical_alert_summary ?? null)
            : null,
          allergies_summary: canViewSensitive ? (profileRow.allergies_summary ?? null) : null,
          dietary_notes: canViewSensitive ? (profileRow.dietary_notes ?? null) : null,
        }
      : null;

    const visibleCustomFields = customFields.filter(
      (f) => canViewSensitive || !Boolean(f.is_sensitive),
    );

    return {
      student: {
        ...student,
        date_of_birth: canViewSensitive
          ? toIsoDate(student.date_of_birth)
          : toIsoDate(student.date_of_birth),
        admission_date: toIsoDate(student.admission_date),
      },
      profile: sanitizedProfile,
      addresses: canViewSensitive ? addresses : [],
      previousEducation,
      admissions,
      enrollments,
      guardians,
      siblings,
      emergencyContacts: canViewGuardians ? emergencyContacts : [],
      documents,
      certificates,
      idCards,
      transfers,
      statusHistory,
      enrollmentHistory,
      accountLink: accountLinkRows[0] ?? null,
      customFields: visibleCustomFields,
      auditLogs,
      futureModuleTabs: {
        attendance: {
          status: "UNAVAILABLE",
          reason: "Student attendance belongs to a subsequent operational phase.",
        },
        fees: {
          status: "UNAVAILABLE",
          reason: "Student fee collection belongs to a subsequent finance phase.",
        },
        examinations: {
          status: "UNAVAILABLE",
          reason: "Examination marks & results belong to a subsequent academic phase.",
        },
        homework: {
          status: "UNAVAILABLE",
          reason: "Homework module belongs to a subsequent academic phase.",
        },
      },
    };
  });
}

export async function updateStudentMasterRecord(studentId: string, rawInput: unknown) {
  const parsed = studentUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Student update payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const res = await runStudentTransaction("students.update", async (tx, scope) => {
    const existing = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const nextFirst = input.firstName ?? existing.first_name;
    const nextLast = input.lastName ?? existing.last_name;
    const nextMiddle = input.middleName !== undefined ? input.middleName : existing.middle_name;
    const nextDisplay =
      input.preferredName !== undefined
        ? input.preferredName || [nextFirst, nextMiddle, nextLast].filter(Boolean).join(" ")
        : existing.preferred_display_name;
    const normName = normalizePersonName(`${nextFirst} ${nextLast}`);

    await tx.$executeRaw`
      UPDATE "students"
      SET
        "first_name" = ${nextFirst},
        "middle_name" = ${nextMiddle},
        "last_name" = ${nextLast},
        "preferred_display_name" = ${nextDisplay},
        "normalized_name" = ${normName},
        "date_of_birth" = COALESCE(${input.dateOfBirth ?? null}::date, "date_of_birth"),
        "gender" = COALESCE(${input.gender ?? null}, "gender"),
        "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    if (
      (input.medicalAlertSummary !== undefined ||
        input.allergiesSummary !== undefined ||
        input.dietaryNotes !== undefined) &&
      !scope.permissions.has("students.view_sensitive")
    ) {
      throw new StudentServiceError(
        "Updating sensitive student medical alerts or allergy notes requires students.view_sensitive permission.",
        403,
        "SENSITIVE_HEALTH_UPDATE_FORBIDDEN",
      );
    }

    if (
      input.bloodGroup !== undefined ||
      input.medicalAlertSummary !== undefined ||
      input.allergiesSummary !== undefined ||
      input.dietaryNotes !== undefined ||
      input.nationality !== undefined ||
      input.languagesSpoken !== undefined
    ) {
      await tx.$executeRaw`
        INSERT INTO "student_profiles" (
          "id", "school_id", "student_id", "blood_group", "medical_alert_summary",
          "allergies_summary", "dietary_notes", "nationality", "mother_tongue"
        )
        VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
          ${input.bloodGroup ?? null}, ${input.medicalAlertSummary ?? null},
          ${input.allergiesSummary ?? null}, ${input.dietaryNotes ?? null},
          ${input.nationality ?? null}, ${input.languagesSpoken?.[0] ?? null}
        )
        ON CONFLICT ("school_id", "student_id")
        DO UPDATE SET
          "blood_group" = COALESCE(${input.bloodGroup ?? null}, "student_profiles"."blood_group"),
          "medical_alert_summary" = COALESCE(${input.medicalAlertSummary ?? null}, "student_profiles"."medical_alert_summary"),
          "allergies_summary" = COALESCE(${input.allergiesSummary ?? null}, "student_profiles"."allergies_summary"),
          "dietary_notes" = COALESCE(${input.dietaryNotes ?? null}, "student_profiles"."dietary_notes"),
          "nationality" = COALESCE(${input.nationality ?? null}, "student_profiles"."nationality"),
          "mother_tongue" = COALESCE(${input.languagesSpoken?.[0] ?? null}, "student_profiles"."mother_tongue"),
          "updated_at" = CURRENT_TIMESTAMP
      `;
    }

    if (input.addresses) {
      await tx.$executeRaw`
        DELETE FROM "student_addresses" WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      for (let i = 0; i < input.addresses.length; i += 1) {
        const a = input.addresses[i]!;
        await tx.$executeRaw`
          INSERT INTO "student_addresses" (
            "id", "school_id", "student_id", "address_type", "line_1", "line_2",
            "city", "state_province", "postal_code", "country_code", "is_primary"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
            ${a.addressType}, ${a.line1}, ${a.line2 ?? null}, ${a.city}, ${a.stateProvince},
            ${a.postalCode}, ${a.countryCode.slice(0, 2).toUpperCase()}, ${i === 0}
          )
        `;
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
        action: "STUDENT_PROFILE_UPDATED",
        entityType: "Student",
        entityId: studentId,
        metadata: { branchId: existing.current_branch_id },
      },
    );

    return { studentId, schoolId: scope.schoolId };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function transitionStudentLifecycle(studentId: string, rawInput: unknown) {
  const parsed = studentLifecycleTransitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Lifecycle transition payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const res = await runStudentTransaction("students.update", async (tx, scope) => {
    const existing = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const currentStatus = existing.status as StudentLifecycleStatus;
    if (!isValidStudentLifecycleTransition(currentStatus, input.targetStatus)) {
      throw new StudentServiceError(
        `Transition from ${currentStatus} to ${input.targetStatus} is not permitted.`,
        409,
        "INVALID_STATUS_TRANSITION",
      );
    }

    const archivedAt = input.targetStatus === "ARCHIVED" ? new Date() : null;
    await tx.$executeRaw`
      UPDATE "students"
      SET "status" = ${input.targetStatus}::"StudentLifecycleStatus",
          "archived_at" = COALESCE(${archivedAt}, "archived_at"),
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await tx.$executeRaw`
      INSERT INTO "student_status_history" (
        "id", "school_id", "student_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id"
      ) VALUES (
        ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
        ${currentStatus}::"StudentLifecycleStatus", ${input.targetStatus}::"StudentLifecycleStatus",
        ${input.effectiveDate}::date, ${input.reason}, ${scope.actorId}::uuid
      )
    `;

    await commitOrReleaseStudentCapacityInTx(tx, scope.schoolId, null, 0, "COMMIT");

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "STUDENT_LIFECYCLE_CHANGED",
        entityType: "Student",
        entityId: studentId,
        metadata: { fromStatus: currentStatus, toStatus: input.targetStatus },
      },
    );

    return {
      studentId,
      fromStatus: currentStatus,
      toStatus: input.targetStatus,
      schoolId: scope.schoolId,
    };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function transferStudentRecord(studentId: string, rawInput: unknown) {
  const parsed = studentTransferSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Transfer payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const res = await runStudentTransaction("students.transfer", async (tx, scope) => {
    const student = await loadAuthorizedStudentRowInTx(tx, scope, studentId);

    if (input.transferType === "INTERNAL_BRANCH") {
      if (!input.toBranchId) {
        throw new StudentServiceError(
          "Target branch is required for internal branch transfer.",
          400,
          "TARGET_BRANCH_REQUIRED",
        );
      }
      assertBranchAuthorized(scope, input.toBranchId);

      // Update current placement branch cleanly while preserving prior enrollment history
      const activeEnr = await tx.$queryRaw<
        Array<{
          id: string;
          academic_session_id: string;
          class_name: string;
          section_name: string | null;
        }>
      >`
        SELECT "id"::text, "academic_session_id"::text, "class_name", "section_name"
        FROM "student_enrollments"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "student_id" = ${studentId}::uuid
          AND "status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
        ORDER BY "created_at" DESC LIMIT 1
      `;

      const prevEnr = activeEnr[0];
      if (prevEnr) {
        await tx.$executeRaw`
          UPDATE "student_enrollments"
          SET "status" = 'TRANSFERRED'::"StudentEnrollmentStatus", "completion_date" = ${input.effectiveDate}::date, "updated_at" = CURRENT_TIMESTAMP
          WHERE "id" = ${prevEnr.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;

        const nextEnrId = randomUUID();
        const nextClass = input.targetClassName?.trim() || prevEnr.class_name;
        const nextSection =
          input.targetSectionName !== undefined ? input.targetSectionName : prevEnr.section_name;
        await tx.$executeRaw`
          INSERT INTO "student_enrollments" (
            "id", "school_id", "student_id", "branch_id", "academic_session_id",
            "class_name", "section_name", "enrollment_date", "status", "created_by_user_id"
          ) VALUES (
            ${nextEnrId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${input.toBranchId}::uuid,
            ${prevEnr.academic_session_id}::uuid, ${nextClass}, ${nextSection}, ${input.effectiveDate}::date,
            'ACTIVE'::"StudentEnrollmentStatus", ${scope.actorId}::uuid
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "student_enrollment_history" (
            "id", "school_id", "student_id", "enrollment_id", "action", "from_class", "to_class", "from_section", "to_section", "actor_user_id", "note"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${nextEnrId}::uuid,
            'INTERNAL_BRANCH_TRANSFER', ${prevEnr.class_name}, ${nextClass}, ${prevEnr.section_name}, ${nextSection},
            ${scope.actorId}::uuid, ${input.reason}
          )
        `;
      }

      await tx.$executeRaw`
        UPDATE "students" SET "current_branch_id" = ${input.toBranchId}::uuid, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    } else {
      const nextLifecycle: StudentLifecycleStatus =
        input.transferType === "WITHDRAWAL"
          ? "WITHDRAWN"
          : input.transferType === "GRADUATION"
            ? "GRADUATED"
            : "TRANSFERRED";
      const nextEnrStatus =
        input.transferType === "WITHDRAWAL"
          ? "WITHDRAWN"
          : input.transferType === "GRADUATION"
            ? "GRADUATED"
            : "TRANSFERRED";
      await tx.$executeRaw`
        UPDATE "students" SET "status" = ${nextLifecycle}::"StudentLifecycleStatus", "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
      await tx.$executeRaw`
        UPDATE "student_enrollments"
        SET "status" = ${nextEnrStatus}::"StudentEnrollmentStatus", "completion_date" = ${input.effectiveDate}::date, "updated_at" = CURRENT_TIMESTAMP
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
      `;
      await tx.$executeRaw`
        INSERT INTO "student_status_history" (
          "id", "school_id", "student_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
          ${student.status}::"StudentLifecycleStatus", ${nextLifecycle}::"StudentLifecycleStatus",
          ${input.effectiveDate}::date, ${input.reason}, ${scope.actorId}::uuid
        )
      `;
      await commitOrReleaseStudentCapacityInTx(tx, scope.schoolId, null, 0, "COMMIT");
    }

    const transferId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "student_transfers" (
        "id", "school_id", "student_id", "transfer_type", "from_branch_id", "to_branch_id",
        "destination_school_name", "effective_date", "reason", "status", "actor_user_id"
      ) VALUES (
        ${transferId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${input.transferType},
        ${student.current_branch_id}::uuid, ${input.toBranchId ?? null}::uuid,
        ${input.destinationSchoolName ?? null}, ${input.effectiveDate}::date, ${input.reason},
        'COMPLETED', ${scope.actorId}::uuid
      )
    `;

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: "STUDENT_TRANSFER_RECORDED",
        entityType: "Student",
        entityId: studentId,
        metadata: { transferType: input.transferType, toBranchId: input.toBranchId ?? null },
      },
    );

    return { transferId, studentId, transferType: input.transferType, schoolId: scope.schoolId };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function withdrawOrGraduateStudentRecord(studentId: string, rawInput: unknown) {
  const parsed = studentWithdrawSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Withdrawal/graduation payload is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;

  const res = await runStudentTransaction("students.withdraw", async (tx, scope) => {
    const student = await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const currentStatus = student.status as StudentLifecycleStatus;
    if (!isValidStudentLifecycleTransition(currentStatus, input.outcome)) {
      throw new StudentServiceError(
        `Cannot transition student from ${currentStatus} to ${input.outcome}.`,
        409,
        "INVALID_STATUS_TRANSITION",
      );
    }

    await tx.$executeRaw`
      UPDATE "students"
      SET "status" = ${input.outcome}::"StudentLifecycleStatus", "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await tx.$executeRaw`
      UPDATE "student_enrollments"
      SET "status" = ${input.outcome}::"StudentEnrollmentStatus",
          "completion_date" = ${input.effectiveDate}::date,
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        AND "status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
    `;

    await tx.$executeRaw`
      INSERT INTO "student_status_history" (
        "id", "school_id", "student_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id"
      ) VALUES (
        ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
        ${currentStatus}::"StudentLifecycleStatus", ${input.outcome}::"StudentLifecycleStatus",
        ${input.effectiveDate}::date, ${input.reason}, ${scope.actorId}::uuid
      )
    `;

    await tx.$executeRaw`
      INSERT INTO "student_transfers" (
        "id", "school_id", "student_id", "transfer_type", "from_branch_id",
        "effective_date", "reason", "status", "actor_user_id"
      ) VALUES (
        ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
        ${input.outcome === "GRADUATED" ? "GRADUATION" : "WITHDRAWAL"},
        ${student.current_branch_id}::uuid, ${input.effectiveDate}::date, ${input.reason},
        'COMPLETED', ${scope.actorId}::uuid
      )
    `;

    if (input.revokeAccountAccess) {
      await tx.$executeRaw`
        UPDATE "student_account_links"
        SET "status" = 'SUSPENDED', "updated_at" = CURRENT_TIMESTAMP
        WHERE "student_id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }

    await commitOrReleaseStudentCapacityInTx(tx, scope.schoolId, null, 0, "COMMIT");

    await writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId,
        actorMembershipId: scope.actorMembershipId,
      },
      {
        action: input.outcome === "GRADUATED" ? "STUDENT_GRADUATED" : "STUDENT_WITHDRAWN",
        entityType: "Student",
        entityId: studentId,
        metadata: { outcome: input.outcome },
      },
    );

    return { studentId, outcome: input.outcome, schoolId: scope.schoolId };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function listCustomFieldDefinitions() {
  return runStudentTransaction("students.view", async (tx, scope) => {
    const canViewSensitive = scope.permissions.has("students.view_sensitive");
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "id"::text, "field_key", "label", "field_type"::text, "is_required",
             "is_sensitive", "options", "visibility_scope", "display_order", "is_active"
      FROM "student_custom_field_definitions"
      WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
      ORDER BY "display_order" ASC, "label" ASC
    `;
    return rows.filter((r) => canViewSensitive || !Boolean(r.is_sensitive));
  });
}

export async function createCustomFieldDefinition(rawInput: unknown) {
  const parsed = customFieldDefinitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError(
      "Custom field definition is invalid.",
      400,
      "INVALID_INPUT",
      parsed.error.flatten(),
    );
  }
  const input = parsed.data;
  if (
    defaultRestrictedCustomFieldsPolicy.disallowedDefaultKeys.some((k) =>
      input.fieldKey.includes(k),
    ) &&
    !input.isSensitive
  ) {
    throw new StudentServiceError(
      "Restricted identity/demographic field keys must be explicitly marked sensitive before creation.",
      400,
      "SENSITIVE_CUSTOM_FIELD_POLICY",
    );
  }

  return runStudentTransaction("settings.update", async (tx, scope) => {
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "student_custom_field_definitions" (
        "id", "school_id", "field_key", "label", "field_type", "is_required",
        "is_sensitive", "options", "visibility_scope", "display_order", "is_active"
      ) VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.fieldKey}, ${input.label},
        ${input.fieldType}::"StudentCustomFieldType", ${input.isRequired}, ${input.isSensitive},
        ${JSON.stringify(input.allowedOptions)}::jsonb, ${input.isSensitive ? "RESTRICTED" : "SCHOOL_STAFF"},
        ${input.displayOrder}, true
      )
      ON CONFLICT ("school_id", "field_key")
      DO UPDATE SET
        "label" = EXCLUDED."label",
        "is_required" = EXCLUDED."is_required",
        "is_sensitive" = EXCLUDED."is_sensitive",
        "options" = EXCLUDED."options",
        "display_order" = EXCLUDED."display_order",
        "is_active" = true
    `;
    return { id, fieldKey: input.fieldKey };
  });
}

export async function saveStudentCustomFieldValues(studentId: string, rawInput: unknown) {
  const parsed = customFieldValueBatchSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Custom field values payload is invalid.", 400, "INVALID_INPUT");
  }

  return runStudentTransaction("students.update", async (tx, scope) => {
    await loadAuthorizedStudentRowInTx(tx, scope, studentId);
    const defs = await tx.$queryRaw<
      Array<{
        id: string;
        field_key: string;
        field_type: string;
        is_required: boolean;
        is_sensitive: boolean;
        options: unknown;
      }>
    >`
      SELECT "id"::text, "field_key", "field_type"::text, "is_required", "is_sensitive", "options"
      FROM "student_custom_field_definitions"
      WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
    `;

    for (const def of defs) {
      if (!(def.field_key in parsed.data.values)) continue;
      if (def.is_sensitive && !scope.permissions.has("students.view_sensitive")) {
        throw new StudentServiceError(
          `Modification of sensitive custom field "${def.field_key}" requires sensitive student permission.`,
          403,
          "FORBIDDEN",
        );
      }
      const allowedOptions = Array.isArray(def.options) ? def.options.map((x) => String(x)) : [];
      const validation = validateCustomFieldValue(
        {
          fieldKey: def.field_key,
          fieldType: def.field_type as Parameters<typeof validateCustomFieldValue>[0]["fieldType"],
          isRequired: def.is_required,
          allowedOptions,
        },
        parsed.data.values[def.field_key],
      );
      if (!validation.ok) {
        throw new StudentServiceError(validation.error, 400, "INVALID_CUSTOM_FIELD_VALUE");
      }

      await tx.$executeRaw`
        INSERT INTO "student_custom_field_values" ("id", "school_id", "student_id", "field_definition_id", "value_payload", "updated_at")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${def.id}::uuid, ${JSON.stringify(validation.normalized)}::jsonb, CURRENT_TIMESTAMP)
        ON CONFLICT ("school_id", "student_id", "field_definition_id")
        DO UPDATE SET "value_payload" = EXCLUDED."value_payload", "updated_at" = CURRENT_TIMESTAMP
      `;
    }

    return { studentId, updatedCount: Object.keys(parsed.data.values).length };
  });
}

export async function listSchoolStudentTransfers(limit = 50) {
  return runStudentTransaction("students.view", async (tx, scope) => {
    return tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT st."id"::text, st."student_id"::text, s."preferred_display_name", s."admission_number",
             st."transfer_type", fb."name" AS "from_branch_name", tb."name" AS "to_branch_name",
             st."destination_school_name", st."effective_date", st."reason", st."status", st."created_at"
      FROM "student_transfers" st
      INNER JOIN "students" s ON s."id" = st."student_id" AND s."school_id" = st."school_id"
      LEFT JOIN "branches" fb ON fb."id" = st."from_branch_id" AND fb."school_id" = st."school_id"
      LEFT JOIN "branches" tb ON tb."id" = st."to_branch_id" AND tb."school_id" = st."school_id"
      WHERE st."school_id" = ${scope.schoolId}::uuid
        AND (${scope.hasSchoolWideAccess} OR s."current_branch_id"::text = ANY(${scope.authorizedBranchIds}::text[]))
      ORDER BY st."created_at" DESC
      LIMIT ${Math.min(Math.max(limit, 1), 100)}
    `;
  });
}
