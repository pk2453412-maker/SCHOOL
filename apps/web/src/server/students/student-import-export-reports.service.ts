import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  buildXlsxBuffer,
  exportRequestSchema,
  findDuplicateStudentCandidates,
  generateStudentReportPdf,
  normalizeGuardianRelationshipType,
  normalizePersonName,
  normalizePhoneDigits,
  parseCsvTable,
  parseXlsxBuffer,
  serializeCsvTable,
  studentReportFilterSchema,
  type StandardImportColumnKey,
} from "@arclivo/students";
import { ensureStorageDirectory, getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";
import {
  assertBranchAuthorized,
  getAllowedBranchFilterList,
  invalidateStudentWorkspaceCaches,
  runStudentTransaction,
  StudentServiceError,
} from "./student-auth";
import { allocateAdmissionNumberInTx, findDuplicateStudentsInTx } from "./student-admissions.service";
import {
  assertStudentManagementEnabled,
  commitOrReleaseStudentCapacityInTx,
  getStudentCapacitySnapshotInTx,
  reserveActiveStudentCapacityInTx,
} from "./student-capacity";

const DEFAULT_STUDENT_EXPORT_COLUMNS = [
  "admission_number",
  "display_name",
  "branch_name",
  "class_name",
  "section_name",
  "roll_number",
  "admission_date",
  "status",
];

export async function previewStudentImportUpload(input: {
  fileName: string;
  fileType: "CSV" | "XLSX";
  fileBytes: Uint8Array;
  defaultBranchId?: string | null;
  defaultAcademicSessionId?: string | null;
  columnMapping?: Record<string, string>;
}) {
  if (input.fileBytes.byteLength === 0 || input.fileBytes.byteLength > 8 * 1024 * 1024) {
    throw new StudentServiceError("Import file must be non-empty and under 8 MB.", 400, "INVALID_FILE_SIZE");
  }

  let parsedSheet;
  try {
    parsedSheet =
      input.fileType === "XLSX"
        ? parseXlsxBuffer(Buffer.from(input.fileBytes))
        : parseCsvTable(Buffer.from(input.fileBytes).toString("utf8"));
  } catch (err) {
    throw new StudentServiceError(
      err instanceof Error ? err.message : "Could not parse uploaded spreadsheet.",
      400,
      "PARSE_ERROR",
    );
  }

  if (parsedSheet.rows.length === 0) {
    throw new StudentServiceError("Uploaded spreadsheet contains zero data rows.", 400, "EMPTY_IMPORT");
  }

  return runStudentTransaction("students.import", async (tx, scope) => {
    await assertStudentManagementEnabled(tx, scope.schoolId);
    if (input.defaultBranchId) assertBranchAuthorized(scope, input.defaultBranchId);

    const branches = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
        SELECT "id"::text, UPPER("code") AS "code", "name"
        FROM "branches" WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
      `;
    const sessions = await tx.$queryRaw<Array<{ id: string; code: string; name: string; is_locked: boolean }>>`
        SELECT "id"::text, UPPER("code") AS "code", UPPER("name") AS "name", "is_locked"
        FROM "academic_sessions" WHERE "school_id" = ${scope.schoolId}::uuid
      `;
    const capacity = await getStudentCapacitySnapshotInTx(tx, scope.schoolId);
    const existingAdmRows = await tx.$queryRaw<Array<{ admission_number: string }>>`
        SELECT UPPER("admission_number") AS "admission_number" FROM "students" WHERE "school_id" = ${scope.schoolId}::uuid
      `;

    const branchByCode = new Map(branches.map((b) => [b.code, b.id]));
    const sessionByKey = new Map<string, { id: string; isLocked: boolean }>();
    for (const s of sessions) {
      sessionByKey.set(s.code, { id: s.id, isLocked: s.is_locked });
      sessionByKey.set(s.name, { id: s.id, isLocked: s.is_locked });
    }
    const existingAdmSet = new Set(existingAdmRows.map((r) => r.admission_number));
    const seenBatchAdms = new Set<string>();

    const mapping = input.columnMapping ?? {};
    const getCell = (row: Record<string, string>, stdCol: StandardImportColumnKey): string => {
      const customKey = Object.entries(mapping).find(([, target]) => target === stdCol)?.[0];
      return (customKey ? row[customKey] : row[stdCol])?.trim() ?? "";
    };

    const batchId = randomUUID();
    let validCount = 0;
    let invalidCount = 0;
    const previewRows: Array<{
      rowNumber: number;
      status: "VALID" | "INVALID";
      errors: string[];
      duplicateWarning: string | null;
      normalized: Record<string, unknown>;
    }> = [];

    for (let idx = 0; idx < parsedSheet.rows.length; idx += 1) {
      const row = parsedSheet.rows[idx]!;
      const rowNum = idx + 1;
      const errors: string[] = [];

      const firstName = getCell(row, "first_name");
      const lastName = getCell(row, "last_name");
      const dob = getCell(row, "date_of_birth") || null;
      const admDate = getCell(row, "admission_date") || new Date().toISOString().slice(0, 10);
      const admNo = getCell(row, "admission_number").toUpperCase() || null;
      const branchCode = getCell(row, "branch_code").toUpperCase();
      const sessionLabel = getCell(row, "academic_session").toUpperCase();
      const className = getCell(row, "class") || "Unplaced";
      const sectionName = getCell(row, "section") || null;
      const rollNo = getCell(row, "roll_number") || null;
      const guardianName = getCell(row, "guardian_name");
      const guardianPhone = getCell(row, "guardian_phone");
      const guardianEmail = getCell(row, "guardian_email") || null;
      const guardianRel = getCell(row, "guardian_relationship") || "PARENT";

      if (!firstName) errors.push("first_name is required");
      if (!lastName) errors.push("last_name is required");
      if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) errors.push("date_of_birth must be YYYY-MM-DD");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(admDate)) errors.push("admission_date must be YYYY-MM-DD");

      const resolvedBranchId = branchCode ? branchByCode.get(branchCode) ?? null : (input.defaultBranchId ?? null);
      if (!resolvedBranchId) {
        errors.push(`Unknown or unauthorized branch_code "${branchCode || "(empty)"}"`);
      } else if (!scope.hasSchoolWideAccess && !scope.authorizedBranchIds.includes(resolvedBranchId)) {
        errors.push(`Branch "${branchCode}" is outside your branch authorization`);
      }

      const resolvedSession = sessionLabel
        ? sessionByKey.get(sessionLabel)
        : input.defaultAcademicSessionId
          ? { id: input.defaultAcademicSessionId, isLocked: false }
          : undefined;

      if (!resolvedSession) {
        errors.push(`Unknown academic_session "${sessionLabel || "(empty)"}"`);
      } else if (resolvedSession.isLocked) {
        errors.push(`Academic session "${sessionLabel}" is locked`);
      }

      if (admNo) {
        if (existingAdmSet.has(admNo) || seenBatchAdms.has(admNo)) {
          errors.push(`Duplicate admission_number "${admNo}"`);
        }
        seenBatchAdms.add(admNo);
      }

      let duplicateWarning: string | null = null;
      if (firstName && lastName && errors.length === 0) {
        const dupCandidates = await findDuplicateStudentsInTx(tx, scope.schoolId, {
          admissionNumber: admNo,
          firstName,
          lastName,
          dateOfBirth: dob,
          guardianPhones: guardianPhone ? [guardianPhone] : [],
        });
        const top = dupCandidates[0];
        if (top && top.confidenceScore >= 0.75) {
          duplicateWarning = `Possible duplicate of ${top.displayName} (${top.admissionNumber})`;
        }
      }

      const normalized = {
        admissionNumber: admNo,
        firstName,
        middleName: getCell(row, "middle_name") || null,
        lastName,
        dateOfBirth: dob,
        gender: getCell(row, "gender") || "UNSPECIFIED",
        admissionDate: admDate,
        branchId: resolvedBranchId,
        academicSessionId: resolvedSession?.id ?? null,
        className,
        sectionName,
        rollNumber: rollNo,
        guardianName: guardianName || null,
        guardianRelationship: guardianRel,
        guardianPhone: guardianPhone || null,
        guardianEmail,
        address: getCell(row, "address") || null,
        city: getCell(row, "city") || "Not Specified",
        state: getCell(row, "state") || "Not Specified",
        postalCode: getCell(row, "postal_code") || "000000",
        lifecycleStatus: getCell(row, "student_status") || "ACTIVE",
      };

      const isValid = errors.length === 0;
      if (isValid) validCount += 1;
      else invalidCount += 1;

      previewRows.push({
        rowNumber: rowNum,
        status: isValid ? "VALID" : "INVALID",
        errors,
        duplicateWarning,
        normalized,
      });
    }

    const capacityExceeded = capacity.limit !== null && validCount > (capacity.availableCount ?? 0);

    await tx.$executeRaw`
      INSERT INTO "student_import_batches" (
        "id", "school_id", "branch_id", "academic_session_id", "file_name", "file_type",
        "status", "total_rows", "valid_rows", "invalid_rows", "mapping_config", "created_by_user_id"
      ) VALUES (
        ${batchId}::uuid, ${scope.schoolId}::uuid, ${input.defaultBranchId ?? null}::uuid,
        ${input.defaultAcademicSessionId ?? null}::uuid, ${input.fileName.slice(0, 255)}, ${input.fileType},
        'VALIDATED'::"StudentImportBatchStatus", ${parsedSheet.rows.length}, ${validCount}, ${invalidCount},
        ${JSON.stringify(mapping)}::jsonb, ${scope.actorId}::uuid
      )
    `;

    for (const r of previewRows) {
      await tx.$executeRaw`
        INSERT INTO "student_import_rows" (
          "id", "school_id", "batch_id", "row_number", "raw_payload", "normalized_payload",
          "validation_errors", "duplicate_warning", "row_status"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${batchId}::uuid, ${r.rowNumber},
          ${JSON.stringify(parsedSheet.rows[r.rowNumber - 1] ?? {})}::jsonb,
          ${JSON.stringify(r.normalized)}::jsonb,
          ${JSON.stringify(r.errors)}::jsonb,
          ${r.duplicateWarning},
          ${r.status === "VALID" ? "PENDING" : "INVALID"}
        )
      `;
    }

    return {
      batchId,
      fileName: input.fileName,
      fileType: input.fileType,
      totalRows: parsedSheet.rows.length,
      validRows: validCount,
      invalidRows: invalidCount,
      rejectedFormulasCount: parsedSheet.rejectedFormulasCount,
      capacity,
      capacityExceeded,
      previewRows: previewRows.slice(0, 100),
    };
  });
}

export async function executeStudentImportBatch(batchId: string, options?: { retryFailedOnly?: boolean }) {
  const res = await runStudentTransaction("students.import", async (tx, scope) => {
    await assertStudentManagementEnabled(tx, scope.schoolId);

    const batches = await tx.$queryRaw<
      Array<{ id: string; status: string; total_rows: number; imported_rows: number }>
    >`
      SELECT "id"::text, "status"::text, "total_rows", "imported_rows"
      FROM "student_import_batches"
      WHERE "id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      FOR UPDATE
    `;
    const batch = batches[0];
    if (!batch) throw new StudentServiceError("Import batch not found.", 404, "BATCH_NOT_FOUND");

    if (batch.status === "COMPLETED" && !options?.retryFailedOnly) {
      throw new StudentServiceError(
        "Import batch has already completed and cannot be restarted to duplicate students.",
        409,
        "IMPORT_ALREADY_COMPLETED",
      );
    }
    if (batch.status === "CANCELLED") {
      throw new StudentServiceError("Cancelled import batch cannot be executed.", 409, "IMPORT_CANCELLED");
    }

    const targetStatuses = options?.retryFailedOnly ? ["FAILED"] : ["PENDING"];
    const rowsToProcess = await tx.$queryRaw<
      Array<{ id: string; row_number: number; normalized_payload: Record<string, unknown> }>
    >`
      SELECT "id"::text, "row_number", "normalized_payload"
      FROM "student_import_rows"
      WHERE "batch_id" = ${batchId}::uuid
        AND "school_id" = ${scope.schoolId}::uuid
        AND "row_status" = ANY(${targetStatuses}::text[])
      ORDER BY "row_number" ASC
    `;

    if (rowsToProcess.length === 0) {
      return { batchId, importedCount: 0, failedCount: 0, status: batch.status, schoolId: scope.schoolId };
    }

    const { reservationId } = await reserveActiveStudentCapacityInTx(tx, scope.schoolId, rowsToProcess.length);
    let importedCount = 0;
    let failedCount = 0;

    for (const row of rowsToProcess) {
      const p = row.normalized_payload;
      await tx.$executeRaw`SAVEPOINT student_import_row`;
      try {
        const admDate = String(p.admissionDate ?? new Date().toISOString().slice(0, 10));
        const admYear = Number(admDate.slice(0, 4)) || new Date().getUTCFullYear();
        const manualAdmNo = typeof p.admissionNumber === "string" && p.admissionNumber ? p.admissionNumber : null;
        const admissionNumber = await allocateAdmissionNumberInTx(tx, scope, admYear, manualAdmNo);

        const branchId = String(p.branchId);
        const sessionId = String(p.academicSessionId);
        assertBranchAuthorized(scope, branchId);

        const studentId = randomUUID();
        const firstName = String(p.firstName);
        const lastName = String(p.lastName);
        const middleName = typeof p.middleName === "string" ? p.middleName : null;
        const displayName = [firstName, middleName, lastName].filter(Boolean).join(" ");

        await tx.$executeRaw`
          INSERT INTO "students" (
            "id", "school_id", "admission_number", "first_name", "middle_name", "last_name",
            "preferred_display_name", "normalized_name", "date_of_birth", "gender",
            "admission_date", "status", "current_branch_id", "created_by_user_id"
          ) VALUES (
            ${studentId}::uuid, ${scope.schoolId}::uuid, ${admissionNumber}, ${firstName}, ${middleName}, ${lastName},
            ${displayName}, ${normalizePersonName(displayName)}, ${p.dateOfBirth ? String(p.dateOfBirth) : null}::date,
            ${String(p.gender ?? "UNSPECIFIED")}, ${admDate}::date, 'ACTIVE'::"StudentLifecycleStatus",
            ${branchId}::uuid, ${scope.actorId}::uuid
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "student_admissions" (
            "id", "school_id", "student_id", "admission_type", "admission_date",
            "branch_id", "academic_session_id", "intended_class", "intended_section",
            "admission_source", "status", "created_by_user_id"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, 'BULK_IMPORT',
            ${admDate}::date, ${branchId}::uuid, ${sessionId}::uuid,
            ${String(p.className ?? "Unplaced")}, ${p.sectionName ? String(p.sectionName) : null},
            'BULK_IMPORT', 'CONFIRMED', ${scope.actorId}::uuid
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "student_enrollments" (
            "id", "school_id", "student_id", "branch_id", "academic_session_id",
            "class_name", "section_name", "roll_number", "enrollment_date", "status", "created_by_user_id"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${branchId}::uuid, ${sessionId}::uuid,
            ${String(p.className ?? "Unplaced")}, ${p.sectionName ? String(p.sectionName) : null},
            ${p.rollNumber ? String(p.rollNumber) : null}, ${admDate}::date,
            ${String(p.className ?? "") && String(p.className) !== "Unplaced" ? "ACTIVE" : "PENDING_PLACEMENT"}::"StudentEnrollmentStatus",
            ${scope.actorId}::uuid
          )
        `;

        if (p.guardianName) {
          const gid = randomUUID();
          const phone = String(p.guardianPhone ?? "Not Provided");
          await tx.$executeRaw`
            INSERT INTO "student_guardians" (
              "id", "school_id", "full_name", "normalized_name", "phone", "normalized_phone", "email", "normalized_email"
            ) VALUES (
              ${gid}::uuid, ${scope.schoolId}::uuid, ${String(p.guardianName)}, ${normalizePersonName(String(p.guardianName))},
              ${phone}, ${normalizePhoneDigits(phone) || "0000000"},
              ${p.guardianEmail ? String(p.guardianEmail) : null},
              ${p.guardianEmail ? String(p.guardianEmail).toLowerCase() : null}
            )
          `;
          await tx.$executeRaw`
            INSERT INTO "student_guardian_relationships" (
              "id", "school_id", "student_id", "guardian_id", "relationship_type", "is_primary_contact"
            ) VALUES (
              ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${gid}::uuid,
              ${normalizeGuardianRelationshipType(String(p.guardianRelationship ?? "PARENT"))}::"StudentGuardianRelationshipType",
              true
            )
          `;
        }

        await tx.$executeRaw`
          UPDATE "student_import_rows"
          SET "row_status" = 'IMPORTED', "created_student_id" = ${studentId}::uuid, "error_message" = NULL
          WHERE "id" = ${row.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
        await tx.$executeRaw`RELEASE SAVEPOINT student_import_row`;
        importedCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message.slice(0, 390) : "Row import failed";
        await tx.$executeRaw`ROLLBACK TO SAVEPOINT student_import_row`;
        await tx.$executeRaw`
          UPDATE "student_import_rows"
          SET "row_status" = 'FAILED', "error_message" = ${message}
          WHERE "id" = ${row.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
        await tx.$executeRaw`RELEASE SAVEPOINT student_import_row`;
        failedCount += 1;
      }
    }

    await commitOrReleaseStudentCapacityInTx(tx, scope.schoolId, reservationId, rowsToProcess.length, "COMMIT");

    const finalStatus = failedCount > 0 ? "COMPLETED_WITH_ERRORS" : "COMPLETED";
    await tx.$executeRaw`
      UPDATE "student_import_batches"
      SET "status" = ${finalStatus}::"StudentImportBatchStatus",
          "imported_rows" = "imported_rows" + ${importedCount},
          "failed_rows" = ${failedCount},
          "completed_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
      {
        action: "BULK_STUDENT_IMPORT_COMPLETED",
        entityType: "StudentImportBatch",
        entityId: batchId,
        metadata: { importedCount, failedCount, finalStatus },
      },
    );

    return { batchId, importedCount, failedCount, status: finalStatus, schoolId: scope.schoolId };
  });

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function getStudentImportBatchStatus(batchId: string) {
  return runStudentTransaction("students.import", async (tx, scope) => {
    const batches = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "id"::text, "file_name", "file_type", "status"::text,
             "total_rows", "valid_rows", "invalid_rows", "imported_rows", "failed_rows", "created_at", "completed_at"
      FROM "student_import_batches"
      WHERE "id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const batch = batches[0];
    if (!batch) throw new StudentServiceError("Import batch not found.", 404, "BATCH_NOT_FOUND");

    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "id"::text, "row_number", "row_status", "validation_errors", "duplicate_warning", "created_student_id"::text, "error_message"
      FROM "student_import_rows"
      WHERE "batch_id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      ORDER BY "row_number" ASC LIMIT 250
    `;
    return { batch, rows };
  });
}

export async function exportAuthorizedStudents(rawInput: unknown) {
  const parsed = exportRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Export request is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runStudentTransaction("students.export", async (tx, scope) => {
    if (input.reportType === "GUARDIAN_CONTACTS" && !scope.permissions.has("guardians.view")) {
      throw new StudentServiceError("Guardian export requires guardian view permissions.", 403, "FORBIDDEN");
    }

    const allowedBranches = getAllowedBranchFilterList(scope, input.branchId);
    const schoolRows = await tx.$queryRaw<Array<{ name: string }>>`
      SELECT "name" FROM "schools" WHERE "id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const schoolName = schoolRows[0]?.name ?? "School";

    const rows = await tx.$queryRaw<
      Array<{
        admission_number: string;
        preferred_display_name: string;
        branch_name: string | null;
        class_name: string | null;
        section_name: string | null;
        roll_number: string | null;
        admission_date: Date | string;
        status: string;
        guardian_name: string | null;
        guardian_phone: string | null;
      }>
    >`
      SELECT
        s."admission_number", s."preferred_display_name", b."name" AS "branch_name",
        enr."class_name", enr."section_name", enr."roll_number", s."admission_date", s."status"::text,
        (
          SELECT sg."full_name" FROM "student_guardian_relationships" sgr
          INNER JOIN "student_guardians" sg ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
          WHERE sgr."student_id" = s."id" AND sgr."school_id" = s."school_id" AND sgr."status"::text <> 'REVOKED'
          ORDER BY sgr."is_primary_contact" DESC LIMIT 1
        ) AS "guardian_name",
        (
          SELECT sg."phone" FROM "student_guardian_relationships" sgr
          INNER JOIN "student_guardians" sg ON sg."id" = sgr."guardian_id" AND sg."school_id" = sgr."school_id"
          WHERE sgr."student_id" = s."id" AND sgr."school_id" = s."school_id" AND sgr."status"::text <> 'REVOKED'
          ORDER BY sgr."is_primary_contact" DESC LIMIT 1
        ) AS "guardian_phone"
      FROM "students" s
      LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
      LEFT JOIN LATERAL (
        SELECT e."class_name", e."section_name", e."roll_number"
        FROM "student_enrollments" e
        WHERE e."student_id" = s."id" AND e."school_id" = s."school_id"
          AND (${input.academicSessionId ?? null}::uuid IS NULL OR e."academic_session_id" = ${input.academicSessionId ?? null}::uuid)
        ORDER BY (CASE WHEN e."status"::text = 'ACTIVE' THEN 0 ELSE 1 END), e."created_at" DESC LIMIT 1
      ) enr ON true
      WHERE s."school_id" = ${scope.schoolId}::uuid
        AND (${allowedBranches}::text[] IS NULL OR s."current_branch_id"::text = ANY(${allowedBranches}::text[]))
        AND (${input.lifecycleStatus ?? null}::text IS NULL OR s."status"::text = ${input.lifecycleStatus ?? null}::text)
        AND (${input.className ?? null}::text IS NULL OR LOWER(COALESCE(enr."class_name", '')) = LOWER(${input.className ?? null}::text))
      ORDER BY s."admission_number" ASC
      LIMIT 2000
    `;

    const headers =
      input.reportType === "GUARDIAN_CONTACTS"
        ? ["admission_number", "display_name", "guardian_name", "guardian_phone", "branch_name", "class_name"]
        : (input.columns?.length ? input.columns : DEFAULT_STUDENT_EXPORT_COLUMNS);

    const matrix = rows.map((r) =>
      headers.map((col) => {
        switch (col) {
          case "admission_number":
            return r.admission_number;
          case "display_name":
            return r.preferred_display_name;
          case "branch_name":
            return r.branch_name ?? "";
          case "class_name":
            return r.class_name ?? "";
          case "section_name":
            return r.section_name ?? "";
          case "roll_number":
            return r.roll_number ?? "";
          case "admission_date":
            return r.admission_date instanceof Date ? r.admission_date.toISOString().slice(0, 10) : String(r.admission_date).slice(0, 10);
          case "status":
            return r.status;
          case "guardian_name":
            return scope.permissions.has("guardians.view") ? (r.guardian_name ?? "") : "Redacted";
          case "guardian_phone":
            return scope.permissions.has("guardians.view") ? (r.guardian_phone ?? "") : "Redacted";
          default:
            return "";
        }
      }),
    );

    let buffer: Buffer;
    let mimeType: string;
    let ext: string;

    if (input.format === "XLSX") {
      buffer = buildXlsxBuffer(input.reportType, headers, matrix);
      mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      ext = "xlsx";
    } else if (input.format === "PDF") {
      buffer = await generateStudentReportPdf({
        title: `Student Export — ${input.reportType}`,
        schoolName,
        generatedAtIso: new Date().toISOString(),
        headers,
        rows: matrix.map((row) => row.map((v) => String(v ?? ""))),
      });
      mimeType = "application/pdf";
      ext = "pdf";
    } else {
      buffer = Buffer.from(serializeCsvTable(headers, matrix), "utf8");
      mimeType = "text/csv; charset=utf-8";
      ext = "csv";
    }

    const exportId = randomUUID();
    const fileName = `students-${input.reportType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.${ext}`;
    const exportPath = resolveSafeStoragePath(getStorageRoot(), "private", "schools", scope.schoolId, "students", "exports", `${exportId}.${ext}`);
    await ensureStorageDirectory(exportPath.replace(/[/\\][^/\\]+$/, ""), getStorageRoot());
    await writeFile(exportPath, buffer);

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
      {
        action: "SENSITIVE_STUDENT_EXPORT_GENERATED",
        entityType: "School",
        entityId: scope.schoolId,
        metadata: { reportType: input.reportType, format: input.format, rowCount: rows.length },
      },
    );

    return {
      fileName,
      mimeType,
      rowCount: rows.length,
      contentBase64: buffer.toString("base64"),
      sha256: createHash("sha256").update(buffer).digest("hex"),
    };
  });
}

export async function runStudentReportOrAnalytics(rawFilter?: unknown) {
  const filter = rawFilter
    ? studentReportFilterSchema.parse(rawFilter)
    : studentReportFilterSchema.parse({ reportKey: "student_strength" });

  return runStudentTransaction("students.reports.view", async (tx, scope) => {
    const allowedBranches = getAllowedBranchFilterList(scope, filter.branchId);
    const sessionId = filter.academicSessionId ?? scope.activeAcademicSessionId ?? null;

    const [
      capacity,
      byStatus,
      byClass,
      byBranch,
      pendingPlacements,
      missingDocsCount,
      verifiedGuardiansCount,
      convertedAppsCount,
      reportRows,
    ] = await Promise.all([
      getStudentCapacitySnapshotInTx(tx, scope.schoolId),
      tx.$queryRaw<Array<{ status: string; count: string | number }>>`
        SELECT "status"::text, COUNT(*)::int AS "count"
        FROM "students"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND (${allowedBranches}::text[] IS NULL OR "current_branch_id"::text = ANY(${allowedBranches}::text[]))
        GROUP BY "status"
      `,
      tx.$queryRaw<Array<{ class_name: string; count: string | number }>>`
        SELECT e."class_name", COUNT(*)::int AS "count"
        FROM "student_enrollments" e
        INNER JOIN "students" s ON s."id" = e."student_id" AND s."school_id" = e."school_id"
        WHERE e."school_id" = ${scope.schoolId}::uuid
          AND e."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
          AND (${sessionId}::uuid IS NULL OR e."academic_session_id" = ${sessionId}::uuid)
          AND (${allowedBranches}::text[] IS NULL OR e."branch_id"::text = ANY(${allowedBranches}::text[]))
        GROUP BY e."class_name"
        ORDER BY e."class_name" ASC
      `,
      tx.$queryRaw<Array<{ branch_name: string; count: string | number }>>`
        SELECT COALESCE(b."name", 'Unassigned') AS "branch_name", COUNT(*)::int AS "count"
        FROM "students" s
        LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
        WHERE s."school_id" = ${scope.schoolId}::uuid
          AND s."status"::text = 'ACTIVE'
          AND (${allowedBranches}::text[] IS NULL OR s."current_branch_id"::text = ANY(${allowedBranches}::text[]))
        GROUP BY b."name"
      `,
      tx.$queryRaw<Array<{ count: string | number }>>`
        SELECT COUNT(*)::int AS "count"
        FROM "student_enrollments"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "status" = 'PENDING_PLACEMENT'::"StudentEnrollmentStatus"
          AND (${allowedBranches}::text[] IS NULL OR "branch_id"::text = ANY(${allowedBranches}::text[]))
      `,
      tx.$queryRaw<Array<{ count: string | number }>>`
        SELECT COUNT(*)::int AS "count"
        FROM "student_documents" sd
        INNER JOIN "students" s ON s."id" = sd."student_id" AND s."school_id" = sd."school_id"
        WHERE sd."school_id" = ${scope.schoolId}::uuid
          AND sd."is_archived" = false
          AND sd."verification_status"::text IN ('PENDING', 'REJECTED', 'EXPIRED')
          AND (${allowedBranches}::text[] IS NULL OR s."current_branch_id"::text = ANY(${allowedBranches}::text[]))
      `,
      tx.$queryRaw<Array<{ count: string | number }>>`
        SELECT COUNT(*)::int AS "count"
        FROM "guardian_account_links"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "status" = 'ACTIVE'
      `,
      tx.$queryRaw<Array<{ count: string | number }>>`
        SELECT COUNT(*)::int AS "count"
        FROM "student_admissions"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "admission_type" = 'ONLINE_CONVERSION'
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT s."id"::text, s."admission_number", s."preferred_display_name",
               s."admission_date", s."status"::text, b."name" AS "branch_name",
               enr."class_name", enr."section_name"
        FROM "students" s
        LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
        LEFT JOIN LATERAL (
          SELECT e."class_name", e."section_name"
          FROM "student_enrollments" e
          WHERE e."student_id" = s."id" AND e."school_id" = s."school_id"
          ORDER BY e."created_at" DESC LIMIT 1
        ) enr ON true
        WHERE s."school_id" = ${scope.schoolId}::uuid
          AND (${allowedBranches}::text[] IS NULL OR s."current_branch_id"::text = ANY(${allowedBranches}::text[]))
          AND (${filter.fromDate ?? null}::date IS NULL OR s."admission_date" >= ${filter.fromDate ?? null}::date)
          AND (${filter.toDate ?? null}::date IS NULL OR s."admission_date" <= ${filter.toDate ?? null}::date)
        ORDER BY s."admission_date" DESC
        LIMIT 250
      `,
    ]);

    return {
      reportKey: filter.reportKey,
      capacity,
      summary: {
        activeStudents: Number(byStatus.find((s) => s.status === "ACTIVE")?.count ?? 0),
        totalHistoricalStudents: byStatus.reduce((sum, s) => sum + Number(s.count), 0),
        pendingPlacementCount: Number(pendingPlacements[0]?.count ?? 0),
        missingDocumentsCount: Number(missingDocsCount[0]?.count ?? 0),
        verifiedGuardianAccountsCount: Number(verifiedGuardiansCount[0]?.count ?? 0),
        convertedApplicationsCount: Number(convertedAppsCount[0]?.count ?? 0),
      },
      breakdowns: {
        byStatus: byStatus.map((r) => ({ status: r.status, count: Number(r.count) })),
        byClass: byClass.map((r) => ({ className: r.class_name, count: Number(r.count) })),
        byBranch: byBranch.map((r) => ({ branchName: r.branch_name, count: Number(r.count) })),
      },
      rows: reportRows,
    };
  });
}
