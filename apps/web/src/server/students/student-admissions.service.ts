import "server-only";
import { randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { buildPhase17AdmissionHandoffPayload } from "@arclivo/cms";
import {
  admissionNumberConfigSchema,
  admissionWizardSchema,
  convertApplicationSchema,
  findDuplicateStudentCandidates,
  normalizeGuardianRelationshipType,
  normalizePersonName,
  normalizePhoneDigits,
  type AdmissionNumberConfigRecord,
  type DuplicateStudentCandidate,
} from "@arclivo/students";
import {
  assertBranchAuthorized,
  invalidateStudentWorkspaceCaches,
  runStudentTransaction,
  StudentServiceError,
} from "./student-auth";
import {
  assertStudentManagementEnabled,
  commitOrReleaseStudentCapacityInTx,
  getStudentCapacitySnapshotInTx,
  reserveActiveStudentCapacityInTx,
} from "./student-capacity";

const DEFAULT_ADM_CONFIG: Omit<AdmissionNumberConfigRecord, "id" | "schoolId"> = {
  prefix: "ADM",
  includeYear: true,
  sequenceLength: 4,
  startingNumber: 1,
  separator: "-",
};

function normalizePrefixForStorage(prefix: string, separator: string): string {
  const base = prefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "ADM";
  if (!separator) return base;
  return base.endsWith(separator) ? base : `${base}${separator}`;
}

export async function getAdmissionNumberConfigInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<AdmissionNumberConfigRecord> {
  const rows = await tx.$queryRaw<
    Array<{ id: string; prefix: string; include_year: boolean; padding: number; starting_number: number }>
  >`
    SELECT "id"::text, "prefix", "include_year", "padding", "starting_number"
    FROM "admission_number_configs"
    WHERE "school_id" = ${schoolId}::uuid
    LIMIT 1
  `.catch(() => []);

  const row = rows[0];
  if (!row) {
    return {
      id: schoolId,
      schoolId,
      ...DEFAULT_ADM_CONFIG,
    };
  }
  const hasTrailingDash = row.prefix.endsWith("-") || row.prefix.endsWith("/");
  const sep = row.prefix.endsWith("/") ? "/" : "-";
  return {
    id: row.id,
    schoolId,
    prefix: hasTrailingDash ? row.prefix.slice(0, -1) : row.prefix,
    includeYear: row.include_year,
    sequenceLength: row.padding,
    startingNumber: row.starting_number,
    separator: hasTrailingDash ? sep : "",
  };
}

export async function getAdmissionNumberConfig() {
  return runStudentTransaction("admissions.view", async (tx, scope) =>
    getAdmissionNumberConfigInTx(tx, scope.schoolId),
  );
}

export async function saveAdmissionNumberConfig(rawInput: unknown) {
  const parsed = admissionNumberConfigSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Admission number configuration is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  return runStudentTransaction("settings.update", async (tx, scope) => {
    const id = randomUUID();
    const storedPrefix = normalizePrefixForStorage(parsed.data.prefix, parsed.data.separator);
    await tx.$executeRaw`
      INSERT INTO "admission_number_configs" ("id", "school_id", "prefix", "include_year", "padding", "starting_number", "updated_at")
      VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${storedPrefix}, ${parsed.data.includeYear}, ${parsed.data.sequenceLength}, ${parsed.data.startingNumber}, CURRENT_TIMESTAMP)
      ON CONFLICT ("school_id")
      DO UPDATE SET
        "prefix" = ${storedPrefix},
        "include_year" = ${parsed.data.includeYear},
        "padding" = ${parsed.data.sequenceLength},
        "starting_number" = ${parsed.data.startingNumber},
        "updated_at" = CURRENT_TIMESTAMP
    `;

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
      {
        action: "ADMISSION_NUMBER_CONFIG_UPDATED",
        entityType: "AdmissionNumberConfig",
        entityId: scope.schoolId,
        metadata: {
          prefix: storedPrefix,
          includeYear: parsed.data.includeYear,
          padding: parsed.data.sequenceLength,
        },
      },
    );

    return getAdmissionNumberConfigInTx(tx, scope.schoolId);
  });
}

export async function allocateAdmissionNumberInTx(
  tx: Prisma.TransactionClient,
  scope: { schoolId: string; actorId: string; actorMembershipId: string },
  admissionYear: number,
  manualOverride?: string | null,
): Promise<string> {
  if (manualOverride && manualOverride.trim().length > 0) {
    const candidate = manualOverride.trim().toUpperCase();
    const conflict = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"::text FROM "students"
      WHERE "school_id" = ${scope.schoolId}::uuid
        AND UPPER("admission_number") = ${candidate}
      LIMIT 1
    `;
    if (conflict[0]) {
      throw new StudentServiceError(
        `Admission number "${candidate}" is already assigned within this school.`,
        409,
        "DUPLICATE_ADMISSION_NUMBER",
      );
    }
    return candidate;
  }

  const config = await getAdmissionNumberConfigInTx(tx, scope.schoolId);
  const rawPrefix = config.includeYear
    ? `${normalizePrefixForStorage(config.prefix, config.separator)}${admissionYear}${config.separator}`
    : normalizePrefixForStorage(config.prefix, config.separator);
  const effectivePrefix = rawPrefix.replace(/[^A-Z0-9-]/g, "-");

  const padding = Math.min(Math.max(config.sequenceLength, 3), 10);
  const seriesKey = `STU_ADM_${effectivePrefix.replace(/[^A-Z0-9_-]/g, "")}_${padding}`;

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const allocated = await nextTenantNumber(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
      {
        seriesKey,
        prefix: effectivePrefix,
        padding,
      },
    );

    let candidateNumber = allocated;
    const allocatedValue = Number(allocated.match(/(\d+)$/)?.[1] ?? 0);
    if (allocatedValue < config.startingNumber) {
      const bumped = config.startingNumber;
      await tx.$executeRaw`
        UPDATE "number_series"
        SET "current_value" = ${bumped}
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "series_key" = ${seriesKey}
          AND "current_value" < ${bumped}
      `.catch(() => undefined);
      candidateNumber = `${effectivePrefix}${String(bumped).padStart(padding, "0")}`;
    }

    const exists = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"::text FROM "students"
      WHERE "school_id" = ${scope.schoolId}::uuid
        AND UPPER("admission_number") = ${candidateNumber.toUpperCase()}
      LIMIT 1
    `;
    if (!exists[0]) {
      return candidateNumber;
    }
  }

  throw new StudentServiceError(
    "Unable to allocate a unique admission number after multiple attempts.",
    409,
    "ADMISSION_NUMBER_EXHAUSTED",
  );
}

export async function findDuplicateStudentsInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  probe: {
    admissionNumber?: string | null;
    legacyStudentIdentifier?: string | null;
    sourceApplicationId?: string | null;
    firstName: string;
    lastName: string;
    dateOfBirth?: string | null;
    guardianPhones?: string[];
  },
): Promise<DuplicateStudentCandidate[]> {
  const existingRows = await tx.$queryRaw<
    Array<{
      id: string;
      admission_number: string;
      legacy_identifier: string | null;
      preferred_display_name: string;
      date_of_birth: Date | string | null;
      branch_name: string | null;
      status: string;
      guardian_phones: string[] | null;
      source_application_id: string | null;
    }>
  >`
    SELECT
      s."id"::text,
      s."admission_number",
      s."legacy_identifier",
      s."preferred_display_name",
      s."date_of_birth",
      b."name" AS "branch_name",
      s."status"::text,
      sa."source_application_id"::text,
      COALESCE(
        ARRAY(
          SELECT sg."phone"
          FROM "student_guardian_relationships" sgr
          INNER JOIN "student_guardians" sg ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
          WHERE sgr."student_id" = s."id" AND sgr."school_id" = s."school_id"
        ),
        ARRAY[]::text[]
      ) AS "guardian_phones"
    FROM "students" s
    LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
    LEFT JOIN "student_admissions" sa ON sa."student_id" = s."id" AND sa."school_id" = s."school_id"
    WHERE s."school_id" = ${schoolId}::uuid
    ORDER BY s."created_at" DESC
    LIMIT 600
  `;

  return findDuplicateStudentCandidates(
    probe,
    existingRows.map((r) => ({
      studentId: r.id,
      admissionNumber: r.admission_number,
      legacyStudentIdentifier: r.legacy_identifier,
      sourceApplicationId: r.source_application_id,
      displayName: r.preferred_display_name,
      dateOfBirth:
        r.date_of_birth instanceof Date
          ? r.date_of_birth.toISOString().slice(0, 10)
          : r.date_of_birth
            ? String(r.date_of_birth).slice(0, 10)
            : null,
      branchName: r.branch_name,
      lifecycleStatus: r.status as DuplicateStudentCandidate["lifecycleStatus"],
      guardianPhones: r.guardian_phones ?? [],
    })),
  );
}

export async function checkDuplicates(rawProbe: {
  admissionNumber?: string | null;
  legacyStudentIdentifier?: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth?: string | null;
  guardianPhones?: string[];
}) {
  return runStudentTransaction("admissions.review", async (tx, scope) =>
    findDuplicateStudentsInTx(tx, scope.schoolId, rawProbe),
  );
}

async function createOrLinkGuardianInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  actorUserId: string,
  guardian: {
    existingGuardianId?: string;
    fullName: string;
    relationshipType: string;
    phoneE164?: string | null;
    email?: string | null;
    preferredChannel: string;
    occupation?: string | null;
    isPrimaryContact: boolean;
    isEmergencyContact: boolean;
    isAuthorizedPickup: boolean;
    canViewAcademic: boolean;
    canViewAttendance: boolean;
    canViewFees: boolean;
    canReceiveNotifications: boolean;
  },
): Promise<string> {
  let guardianId = guardian.existingGuardianId;

  if (guardianId) {
    const check = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"::text FROM "student_guardians"
      WHERE "id" = ${guardianId}::uuid AND "school_id" = ${schoolId}::uuid
      LIMIT 1
    `;
    if (!check[0]) {
      throw new StudentServiceError("Referenced guardian record does not belong to this school.", 404, "GUARDIAN_NOT_FOUND");
    }
  } else {
    guardianId = randomUUID();
    const normPhone = normalizePhoneDigits(guardian.phoneE164 ?? "0000000") || "0000000";
    const normEmail = guardian.email ? guardian.email.trim().toLowerCase() : null;
    await tx.$executeRaw`
      INSERT INTO "student_guardians" (
        "id", "school_id", "full_name", "normalized_name", "phone", "normalized_phone",
        "email", "normalized_email", "preferred_contact_method", "occupation", "status"
      ) VALUES (
        ${guardianId}::uuid, ${schoolId}::uuid, ${guardian.fullName}, ${normalizePersonName(guardian.fullName)},
        ${guardian.phoneE164 ?? "Not Provided"}, ${normPhone}, ${guardian.email ?? null}, ${normEmail},
        ${guardian.preferredChannel}, ${guardian.occupation ?? null}, 'ACTIVE'
      )
    `;
  }

  const relType = normalizeGuardianRelationshipType(guardian.relationshipType);
  await tx.$executeRaw`
    INSERT INTO "student_guardian_relationships" (
      "id", "school_id", "student_id", "guardian_id", "relationship_type",
      "is_primary_contact", "is_emergency_contact", "is_authorized_pickup",
      "can_access_academics", "can_access_attendance", "can_access_fees", "can_receive_notifications",
      "status", "verified_at", "verified_by_user_id"
    ) VALUES (
      ${randomUUID()}::uuid, ${schoolId}::uuid, ${studentId}::uuid, ${guardianId}::uuid,
      ${relType}::"StudentGuardianRelationshipType",
      ${guardian.isPrimaryContact}, ${guardian.isEmergencyContact}, ${guardian.isAuthorizedPickup},
      ${guardian.canViewAcademic}, ${guardian.canViewAttendance}, ${guardian.canViewFees}, ${guardian.canReceiveNotifications},
      'ACTIVE'::"GuardianRelationshipStatus", CURRENT_TIMESTAMP, ${actorUserId}::uuid
    )
    ON CONFLICT ("school_id", "student_id", "guardian_id")
    DO UPDATE SET
      "is_primary_contact" = EXCLUDED."is_primary_contact",
      "is_emergency_contact" = EXCLUDED."is_emergency_contact",
      "is_authorized_pickup" = EXCLUDED."is_authorized_pickup",
      "updated_at" = CURRENT_TIMESTAMP
  `;

  if (guardian.isEmergencyContact && guardian.phoneE164) {
    await tx.$executeRaw`
      INSERT INTO "student_emergency_contacts" (
        "id", "school_id", "student_id", "contact_name", "relationship", "phone", "priority", "is_authorized_pickup"
      ) VALUES (
        ${randomUUID()}::uuid, ${schoolId}::uuid, ${studentId}::uuid, ${guardian.fullName},
        ${guardian.relationshipType}, ${guardian.phoneE164}, ${guardian.isPrimaryContact ? 1 : 2}, ${guardian.isAuthorizedPickup}
      )
    `;
  }

  return guardianId;
}

export async function createWalkInStudentAdmission(rawInput: unknown) {
  const parsed = admissionWizardSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Admission submission failed validation.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const data = parsed.data;

  const result = await runStudentTransaction(
    "students.create",
    async (tx, scope) => {
      assertBranchAuthorized(scope, data.admission.branchId);
      await assertStudentManagementEnabled(tx, scope.schoolId);

      // Verify branch and academic session belong to school
      const branchRow = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "branches" WHERE "id" = ${data.admission.branchId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      const sessionRow = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "academic_sessions" WHERE "id" = ${data.admission.academicSessionId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      if (!branchRow[0]) throw new StudentServiceError("Selected branch not found.", 404, "BRANCH_NOT_FOUND");
      if (!sessionRow[0]) throw new StudentServiceError("Selected academic session not found.", 404, "SESSION_NOT_FOUND");

      // Duplicate check before creating student record
      const duplicates = await findDuplicateStudentsInTx(tx, scope.schoolId, {
        admissionNumber: data.admission.manualAdmissionNumber,
        legacyStudentIdentifier: data.admission.legacyStudentIdentifier,
        firstName: data.student.firstName,
        lastName: data.student.lastName,
        dateOfBirth: data.student.dateOfBirth,
        guardianPhones: data.guardians.map((g) => g.phoneE164 ?? "").filter(Boolean),
      });

      const strongMatches = duplicates.filter((d) => d.confidenceScore >= 0.78);
      if (strongMatches.length > 0 && !data.confirmDuplicateOverride) {
        throw new StudentServiceError(
          "Potential duplicate student records detected. Review matches before confirming admission.",
          409,
          "DUPLICATE_STUDENT_DETECTED",
          { candidates: strongMatches },
        );
      }

      // Atomic seat reservation
      const { reservationId } = await reserveActiveStudentCapacityInTx(tx, scope.schoolId, 1);

      const admYear = Number(data.admission.admissionDate.slice(0, 4)) || new Date().getUTCFullYear();
      const admissionNumber = await allocateAdmissionNumberInTx(
        tx,
        scope,
        admYear,
        data.admission.manualAdmissionNumber,
      );

      const studentId = randomUUID();
      const displayName =
        data.student.preferredName?.trim() ||
        [data.student.firstName, data.student.middleName, data.student.lastName].filter(Boolean).join(" ");
      const normalizedName = normalizePersonName(`${data.student.firstName} ${data.student.lastName}`);

      await tx.$executeRaw`
        INSERT INTO "students" (
          "id", "school_id", "admission_number", "first_name", "middle_name", "last_name",
          "preferred_display_name", "normalized_name", "date_of_birth", "gender",
          "photo_asset_id", "admission_date", "status", "current_branch_id", "legacy_identifier", "created_by_user_id"
        ) VALUES (
          ${studentId}::uuid, ${scope.schoolId}::uuid, ${admissionNumber}, ${data.student.firstName},
          ${data.student.middleName ?? null}, ${data.student.lastName}, ${displayName}, ${normalizedName},
          ${data.student.dateOfBirth ?? null}::date, ${data.student.gender},
          ${data.student.photoAssetId ?? null}::uuid, ${data.admission.admissionDate}::date,
          'ACTIVE'::"StudentLifecycleStatus", ${data.admission.branchId}::uuid,
          ${data.admission.legacyStudentIdentifier ?? null}, ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_profiles" (
          "id", "school_id", "student_id", "blood_group", "nationality", "mother_tongue", "notes"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
          ${data.student.bloodGroup ?? null}, ${data.student.nationality ?? null},
          ${data.student.languagesSpoken[0] ?? null}, ${data.admission.notes ?? null}
        )
      `;

      for (let i = 0; i < data.addresses.length; i += 1) {
        const addr = data.addresses[i]!;
        await tx.$executeRaw`
          INSERT INTO "student_addresses" (
            "id", "school_id", "student_id", "address_type", "line_1", "line_2",
            "city", "state_province", "postal_code", "country_code", "is_primary"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
            ${addr.addressType}, ${addr.line1}, ${addr.line2 ?? null},
            ${addr.city}, ${addr.stateProvince}, ${addr.postalCode}, ${addr.countryCode.slice(0, 2).toUpperCase()},
            ${i === 0}
          )
        `;
      }

      for (const prev of data.previousEducation) {
        await tx.$executeRaw`
          INSERT INTO "student_previous_education" (
            "id", "school_id", "student_id", "previous_school_name", "previous_class",
            "previous_session", "board", "transfer_certificate_no"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
            ${prev.schoolName}, ${prev.previousClass}, ${prev.academicSessionLabel},
            ${prev.boardOrDistrict ?? null}, ${prev.transferCertificateNumber ?? null}
          )
        `;
      }

      const guardianIds: string[] = [];
      for (const g of data.guardians) {
        const gid = await createOrLinkGuardianInTx(tx, scope.schoolId, studentId, scope.actorId, g);
        guardianIds.push(gid);
      }

      for (const doc of data.documents) {
        if (!doc.fileAssetId) continue;
        await tx.$executeRaw`
          INSERT INTO "student_documents" (
            "id", "school_id", "student_id", "category", "title", "file_asset_id",
            "verification_status", "uploaded_by_user_id"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
            ${doc.category}::"StudentDocumentCategory", ${doc.title}, ${doc.fileAssetId}::uuid,
            'PENDING'::"StudentDocumentVerificationStatus", ${scope.actorId}::uuid
          )
        `;
      }

      const admissionId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "student_admissions" (
          "id", "school_id", "student_id", "admission_type", "admission_date",
          "branch_id", "academic_session_id", "intended_class", "intended_section",
          "admission_category", "admission_source", "status", "approved_by_user_id",
          "approved_at", "created_by_user_id", "handoff_metadata"
        ) VALUES (
          ${admissionId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
          'WALK_IN', ${data.admission.admissionDate}::date, ${data.admission.branchId}::uuid,
          ${data.admission.academicSessionId}::uuid, ${data.admission.intendedClass},
          ${data.admission.intendedSection ?? null}, ${data.admission.admissionCategory},
          ${data.admission.admissionSource}, 'CONFIRMED', ${scope.actorId}::uuid,
          CURRENT_TIMESTAMP, ${scope.actorId}::uuid,
          ${JSON.stringify({ duplicateOverride: data.confirmDuplicateOverride })}::jsonb
        )
      `;

      const enrollmentId = randomUUID();
      const targetClass = data.enrollment.className?.trim() || data.admission.intendedClass;
      const targetSection = data.enrollment.sectionName?.trim() || data.admission.intendedSection || null;
      const enrollmentStatus = data.enrollment.assignPlacementNow ? "ACTIVE" : "PENDING_PLACEMENT";
      const rollNo = data.enrollment.rollNumber?.trim() || null;

      await tx.$executeRaw`
        INSERT INTO "student_enrollments" (
          "id", "school_id", "student_id", "branch_id", "academic_session_id",
          "class_name", "section_name", "roll_number", "enrollment_date", "status", "created_by_user_id"
        ) VALUES (
          ${enrollmentId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${data.admission.branchId}::uuid,
          ${data.admission.academicSessionId}::uuid, ${targetClass}, ${targetSection}, ${rollNo},
          ${data.admission.admissionDate}::date, ${enrollmentStatus}::"StudentEnrollmentStatus", ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_status_history" (
          "id", "school_id", "student_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
          NULL, 'ACTIVE'::"StudentLifecycleStatus", ${data.admission.admissionDate}::date,
          'Confirmed direct school admission', ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_enrollment_history" (
          "id", "school_id", "student_id", "enrollment_id", "action", "to_class", "to_section", "actor_user_id", "note"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${enrollmentId}::uuid,
          ${data.enrollment.assignPlacementNow ? "ADMISSION_ENROLLED" : "PENDING_PLACEMENT"},
          ${targetClass}, ${targetSection}, ${scope.actorId}::uuid, 'Initial enrollment upon admission'
        )
      `;

      await commitOrReleaseStudentCapacityInTx(tx, scope.schoolId, reservationId, 1, "COMMIT");

      await writeAuditEvent(
        tx,
        { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
        {
          action: "STUDENT_ADMISSION_CONFIRMED",
          entityType: "Student",
          entityId: studentId,
          metadata: {
            admNo: admissionNumber,
            branchId: data.admission.branchId,
            sessionId: data.admission.academicSessionId,
            source: "WALK_IN",
          },
        },
      );

      return {
        studentId,
        admissionId,
        enrollmentId,
        admissionNumber,
        guardianIds,
        schoolId: scope.schoolId,
      };
    },
    { requireUnlockedSessionId: data.admission.academicSessionId },
  );

  await invalidateStudentWorkspaceCaches(result.schoolId);
  return result;
}

export async function convertOnlineApplicationToStudent(applicationId: string, rawInput: unknown) {
  const parsed = convertApplicationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Conversion payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  const result = await runStudentTransaction(
    "admissions.convert",
    async (tx, scope) => {
      assertBranchAuthorized(scope, input.branchId);
      await assertStudentManagementEnabled(tx, scope.schoolId);

      // Lock application row against concurrent double-click conversion
      const appRows = await tx.$queryRaw<
        Array<{
          id: string;
          reference_number: string;
          preferred_branch_id: string | null;
          academic_session: string;
          applying_class: string;
          student_name: string;
          date_of_birth: Date | string | null;
          guardian_name: string;
          relationship: string;
          guardian_phone: string;
          guardian_email: string | null;
          contact_preference: string;
          address_summary: string;
          previous_education: Record<string, unknown> | null;
          status: string;
          enrollment_converted: boolean;
          form_version: number;
        }>
      >`
        SELECT
          "id"::text, "reference_number", "preferred_branch_id"::text, "academic_session",
          "applying_class", "student_name", "date_of_birth", "guardian_name", "relationship",
          "guardian_phone", "guardian_email", "contact_preference", "address_summary",
          "previous_education", "status"::text, "enrollment_converted", "form_version"
        FROM "admission_applications"
        WHERE "id" = ${applicationId}::uuid
          AND "school_id" = ${scope.schoolId}::uuid
        FOR UPDATE
      `;

      const app = appRows[0];
      if (!app) {
        throw new StudentServiceError("Admission application not found.", 404, "NOT_FOUND");
      }

      if (app.enrollment_converted) {
        throw new StudentServiceError(
          "This online admission application has already been converted into a student record.",
          409,
          "ALREADY_CONVERTED",
        );
      }

      if (app.status !== "ACCEPTED_FOR_NEXT_STEP") {
        throw new StudentServiceError(
          `Application must be in ACCEPTED_FOR_NEXT_STEP status before student conversion (current: ${app.status}).`,
          409,
          "APPLICATION_NOT_APPROVED",
        );
      }

      if (app.preferred_branch_id && app.preferred_branch_id !== input.branchId) {
        throw new StudentServiceError(
          "The selected enrollment branch must match the applicant's preferred branch.",
          409,
          "APPLICATION_BRANCH_MISMATCH",
        );
      }

      const existingConversion = await tx.$queryRaw<Array<{ student_id: string }>>`
        SELECT "student_id"::text
        FROM "student_admissions"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "source_application_id" = ${applicationId}::uuid
        LIMIT 1
      `;
      if (existingConversion[0]) {
        throw new StudentServiceError(
          "This application is already linked to a permanent student record.",
          409,
          "ALREADY_CONVERTED",
        );
      }

      const nameParts = app.student_name.trim().split(/\s+/);
      const firstName = nameParts[0] ?? app.student_name.trim();
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "(Applicant)";
      const dobIso =
        app.date_of_birth instanceof Date
          ? app.date_of_birth.toISOString().slice(0, 10)
          : app.date_of_birth
            ? String(app.date_of_birth).slice(0, 10)
            : null;

      const duplicates = await findDuplicateStudentsInTx(tx, scope.schoolId, {
        admissionNumber: input.manualAdmissionNumber,
        sourceApplicationId: applicationId,
        firstName,
        lastName,
        dateOfBirth: dobIso,
        guardianPhones: [app.guardian_phone],
      });
      const strongMatches = duplicates.filter((d) => d.confidenceScore >= 0.78);
      if (strongMatches.length > 0 && !input.confirmDuplicateOverride) {
        throw new StudentServiceError(
          "Potential existing student matched this applicant. Review and confirm before converting.",
          409,
          "DUPLICATE_STUDENT_DETECTED",
          { candidates: strongMatches },
        );
      }

      const { reservationId } = await reserveActiveStudentCapacityInTx(tx, scope.schoolId, 1);

      const todayIso = new Date().toISOString().slice(0, 10);
      const admYear = Number(todayIso.slice(0, 4)) || new Date().getUTCFullYear();
      const admissionNumber = await allocateAdmissionNumberInTx(tx, scope, admYear, input.manualAdmissionNumber);
      const studentId = randomUUID();

      await tx.$executeRaw`
        INSERT INTO "students" (
          "id", "school_id", "admission_number", "first_name", "last_name",
          "preferred_display_name", "normalized_name", "date_of_birth",
          "admission_date", "status", "current_branch_id", "created_by_user_id"
        ) VALUES (
          ${studentId}::uuid, ${scope.schoolId}::uuid, ${admissionNumber}, ${firstName}, ${lastName},
          ${app.student_name.trim()}, ${normalizePersonName(app.student_name)}, ${dobIso}::date,
          ${todayIso}::date, 'ACTIVE'::"StudentLifecycleStatus", ${input.branchId}::uuid, ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_profiles" ("id", "school_id", "student_id", "notes")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${input.approvalNote ?? null})
      `;

      if (app.address_summary.trim()) {
        await tx.$executeRaw`
          INSERT INTO "student_addresses" (
            "id", "school_id", "student_id", "address_type", "line_1", "city", "state_province", "postal_code", "country_code"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, 'RESIDENTIAL',
            ${app.address_summary.slice(0, 240)}, 'Not Specified', 'Not Specified', '000000', 'IN'
          )
        `;
      }

      const prevSchool = typeof app.previous_education?.schoolName === "string" ? app.previous_education.schoolName : null;
      if (prevSchool) {
        await tx.$executeRaw`
          INSERT INTO "student_previous_education" (
            "id", "school_id", "student_id", "previous_school_name", "previous_class", "previous_session"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
            ${prevSchool.slice(0, 200)},
            ${typeof app.previous_education?.lastClass === "string" ? app.previous_education.lastClass.slice(0, 100) : app.applying_class},
            ${app.academic_session}
          )
        `;
      }

      await createOrLinkGuardianInTx(tx, scope.schoolId, studentId, scope.actorId, {
        fullName: app.guardian_name,
        relationshipType: app.relationship,
        phoneE164: app.guardian_phone,
        email: app.guardian_email,
        preferredChannel: app.contact_preference === "EMAIL" ? "EMAIL" : "PHONE",
        isPrimaryContact: true,
        isEmergencyContact: true,
        isAuthorizedPickup: true,
        canViewAcademic: true,
        canViewAttendance: true,
        canViewFees: true,
        canReceiveNotifications: true,
      });

      // Migrate Phase 14 private intake documents into StudentDocument references
      const intakeDocs = await tx.$queryRaw<Array<{ file_asset_id: string; label: string }>>`
        SELECT "file_asset_id"::text, "label"
        FROM "admission_application_documents"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "application_id" = ${applicationId}::uuid
      `;
      for (const d of intakeDocs) {
        await tx.$executeRaw`
          INSERT INTO "student_documents" (
            "id", "school_id", "student_id", "category", "title", "file_asset_id",
            "verification_status", "uploaded_by_user_id"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
            'OTHER'::"StudentDocumentCategory", ${d.label.slice(0, 160)}, ${d.file_asset_id}::uuid,
            'PENDING'::"StudentDocumentVerificationStatus", ${scope.actorId}::uuid
          )
        `;
      }

      const handoff = buildPhase17AdmissionHandoffPayload({
        id: app.id,
        referenceNumber: app.reference_number,
        schoolId: scope.schoolId,
        branchId: input.branchId,
        academicSession: app.academic_session,
        applyingClass: input.intendedClass,
        studentName: app.student_name,
        guardianName: app.guardian_name,
        guardianPhone: app.guardian_phone,
        guardianEmail: app.guardian_email,
        status: app.status,
        formVersion: app.form_version,
      });

      const admissionId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "student_admissions" (
          "id", "school_id", "student_id", "source_application_id", "admission_type", "admission_date",
          "branch_id", "academic_session_id", "intended_class", "intended_section",
          "admission_category", "admission_source", "status", "approved_by_user_id",
          "approved_at", "created_by_user_id", "handoff_metadata"
        ) VALUES (
          ${admissionId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${applicationId}::uuid,
          'ONLINE_CONVERSION', ${todayIso}::date, ${input.branchId}::uuid, ${input.academicSessionId}::uuid,
          ${input.intendedClass}, ${input.intendedSection ?? null}, 'GENERAL', 'ONLINE_APPLICATION',
          'CONFIRMED', ${scope.actorId}::uuid, CURRENT_TIMESTAMP, ${scope.actorId}::uuid,
          ${JSON.stringify({ ...handoff, preservedFormVersion: app.form_version })}::jsonb
        )
      `;

      const enrollmentId = randomUUID();
      const enrollmentStatus = input.assignPlacementNow ? "ACTIVE" : "PENDING_PLACEMENT";
      await tx.$executeRaw`
        INSERT INTO "student_enrollments" (
          "id", "school_id", "student_id", "branch_id", "academic_session_id",
          "class_name", "section_name", "roll_number", "enrollment_date", "status", "created_by_user_id"
        ) VALUES (
          ${enrollmentId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${input.branchId}::uuid,
          ${input.academicSessionId}::uuid, ${input.intendedClass}, ${input.intendedSection ?? null},
          ${input.rollNumber ?? null}, ${todayIso}::date, ${enrollmentStatus}::"StudentEnrollmentStatus", ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_status_history" (
          "id", "school_id", "student_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid,
          NULL, 'ACTIVE'::"StudentLifecycleStatus", ${todayIso}::date,
          'Converted from approved online admission application', ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_enrollment_history" (
          "id", "school_id", "student_id", "enrollment_id", "action", "to_class", "to_section", "actor_user_id", "note"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${enrollmentId}::uuid,
          ${input.assignPlacementNow ? "APPLICATION_CONVERTED" : "PENDING_PLACEMENT"},
          ${input.intendedClass}, ${input.intendedSection ?? null}, ${scope.actorId}::uuid,
          ${`Converted from application ${app.reference_number}`}
        )
      `;

      await tx.$executeRaw`
        UPDATE "admission_applications"
        SET "enrollment_converted" = true, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${applicationId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;

      await tx.$executeRaw`
        INSERT INTO "admission_application_history" (
          "id", "school_id", "application_id", "from_status", "to_status", "actor_user_id", "internal_note"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${applicationId}::uuid,
          'ACCEPTED_FOR_NEXT_STEP'::"AdmissionApplicationStatus",
          'ACCEPTED_FOR_NEXT_STEP'::"AdmissionApplicationStatus",
          ${scope.actorId}::uuid,
          ${`Converted to student admission ${admissionNumber}`}
        )
      `;

      await commitOrReleaseStudentCapacityInTx(tx, scope.schoolId, reservationId, 1, "COMMIT");

      await writeAuditEvent(
        tx,
        { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
        {
          action: "APPLICATION_CONVERTED_TO_STUDENT",
          entityType: "AdmissionApplication",
          entityId: applicationId,
          metadata: {
            admNo: admissionNumber,
            branchId: input.branchId,
            sessionId: input.academicSessionId,
            convertedRecordId: studentId,
          },
        },
      );

      return {
        studentId,
        admissionId,
        enrollmentId,
        admissionNumber,
        sourceApplicationId: applicationId,
        referenceNumber: app.reference_number,
        schoolId: scope.schoolId,
      };
    },
    { requireUnlockedSessionId: input.academicSessionId },
  );

  await invalidateStudentWorkspaceCaches(result.schoolId);
  return result;
}

export async function getStudentCapacityAndAdmissionMetadata() {
  return runStudentTransaction("students.view", async (tx, scope) => {
    const capacity = await getStudentCapacitySnapshotInTx(tx, scope.schoolId);
    const numberConfig = await getAdmissionNumberConfigInTx(tx, scope.schoolId);
    const branches = await tx.$queryRaw<Array<{ id: string; code: string; name: string; is_primary: boolean }>>`
        SELECT "id"::text, "code", "name", "is_primary"
        FROM "branches"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
        ORDER BY "is_primary" DESC, "name" ASC
      `;
    const sessions = await tx.$queryRaw<
        Array<{ id: string; code: string; name: string; is_current: boolean; is_locked: boolean; status: string }>
      >`
        SELECT "id"::text, "code", "name", "is_current", "is_locked", "status"::text
        FROM "academic_sessions"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "is_current" DESC, "start_date" DESC
      `;

    const visibleBranches = scope.hasSchoolWideAccess
      ? branches
      : branches.filter((b) => scope.authorizedBranchIds.includes(b.id));

    return {
      capacity,
      numberConfig,
      branches: visibleBranches,
      sessions,
    };
  });
}
