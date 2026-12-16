import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import {
  assertNoCircularHierarchy,
  buildXlsxBuffer,
  defaultRestrictedHrmsCustomFieldsPolicy,
  departmentInputSchema,
  designationInputSchema,
  employeeNumberConfigSchema,
  employeeReportingAssignmentSchema,
  formatEmployeeCode,
  generateHrReportPdf,
  hrmsCustomFieldDefinitionSchema,
  normalizePersonName,
  normalizePhoneDigits,
  parseUploadedEmployeeTabularFile,
  sanitizeSpreadsheetCell,
  serializeCsvTable,
  SYSTEM_DEFAULT_CATEGORIES,
  SYSTEM_DEFAULT_DEPARTMENTS,
  SYSTEM_DEFAULT_DESIGNATIONS,
  validateCustomFieldValue,
} from "@arclivo/hrms";
import {
  createEmployeePrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveEmployeePrivateStoragePath,
} from "@arclivo/storage";
import {
  allocateHrmsSequence,
  getAllowedEmployeeBranchFilterList,
  HrmsServiceError,
  invalidateHrmsWorkspaceCaches,
  recordHrmsAudit,
  runHrmsTransaction,
  writeHrmsPrivateFile,
} from "./hrms-auth";
import { commitOrReleaseEmployeeCapacityInTx, reserveEmployeeCapacityInTx } from "./hrms-capacity";

export async function ensureHrmsSchoolDefaultsInTx(tx: Prisma.TransactionClient, schoolId: string): Promise<void> {
  const existingCat = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"::text FROM "employee_categories" WHERE "school_id" = ${schoolId}::uuid LIMIT 1
  `;
  if (existingCat.length === 0) {
    for (const cat of SYSTEM_DEFAULT_CATEGORIES) {
      await tx.$executeRaw`
        INSERT INTO "employee_categories" ("id", "school_id", "key", "name", "is_teaching", "is_system")
        VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, ${cat.key}, ${cat.name}, ${cat.isTeaching}, true)
        ON CONFLICT ("school_id", "key") DO NOTHING
      `;
    }
  }

  const existingDept = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"::text FROM "hr_departments" WHERE "school_id" = ${schoolId}::uuid LIMIT 1
  `;
  if (existingDept.length === 0) {
    for (const dept of SYSTEM_DEFAULT_DEPARTMENTS) {
      await tx.$executeRaw`
        INSERT INTO "hr_departments" ("id", "school_id", "code", "name", "description")
        VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, ${dept.code}, ${dept.name}, ${dept.description})
        ON CONFLICT ("school_id", "code") DO NOTHING
      `;
    }
  }

  const existingDesig = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"::text FROM "hr_designations" WHERE "school_id" = ${schoolId}::uuid LIMIT 1
  `;
  if (existingDesig.length === 0) {
    for (const desig of SYSTEM_DEFAULT_DESIGNATIONS) {
      await tx.$executeRaw`
        INSERT INTO "hr_designations" ("id", "school_id", "code", "name", "category_key", "hierarchy_level", "is_teaching_role")
        VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, ${desig.code}, ${desig.name}, ${desig.categoryKey}, ${desig.hierarchyLevel}, ${desig.isTeachingRole})
        ON CONFLICT ("school_id", "code") DO NOTHING
      `;
    }
  }

  await tx.$executeRaw`
    INSERT INTO "employee_number_configs" ("id", "school_id", "prefix", "include_year", "padding", "starting_number")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'EMP-', false, 6, 1)
    ON CONFLICT ("school_id") DO NOTHING
  `;
}

export async function listHrmsMetadata() {
  return runHrmsTransaction("hr.view", async (tx, scope) => {
    await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);

    const categories = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "key", "name", "is_teaching", "is_system", "is_active"
        FROM "employee_categories"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "name" ASC
      `;
    const departments = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT d."id"::text, d."branch_id"::text, d."parent_department_id"::text, d."code", d."name",
               d."description", d."head_employee_id"::text, d."is_active",
               COUNT(e."id") FILTER (WHERE e."archived_at" IS NULL)::int AS "employee_count"
        FROM "hr_departments" d
        LEFT JOIN "employees" e ON e."current_department_id" = d."id" AND e."school_id" = d."school_id"
        WHERE d."school_id" = ${scope.schoolId}::uuid
        GROUP BY d."id"
        ORDER BY d."name" ASC
      `;
    const designations = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT g."id"::text, g."code", g."name", g."category_key", g."hierarchy_level", g."is_teaching_role", g."is_active",
               COUNT(e."id") FILTER (WHERE e."archived_at" IS NULL)::int AS "employee_count"
        FROM "hr_designations" g
        LEFT JOIN "employees" e ON e."current_designation_id" = g."id" AND e."school_id" = g."school_id"
        WHERE g."school_id" = ${scope.schoolId}::uuid
        GROUP BY g."id"
        ORDER BY g."hierarchy_level" ASC, g."name" ASC
      `;
    const numberConfigs = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "prefix", "include_year", "padding", "starting_number"
        FROM "employee_number_configs"
        WHERE "school_id" = ${scope.schoolId}::uuid
        LIMIT 1
      `;
    const customFields = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "field_key", "label", "field_type", "is_required", "is_sensitive", "options", "display_order", "is_active"
        FROM "employee_custom_field_definitions"
        WHERE "school_id" = ${scope.schoolId}::uuid
        ORDER BY "display_order" ASC, "label" ASC
      `;

    return {
      categories,
      departments,
      designations,
      employeeNumberConfig: numberConfigs[0] ?? { prefix: "EMP-", include_year: false, padding: 6, starting_number: 1 },
      customFields,
    };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function updateEmployeeNumberConfig(rawInput: unknown) {
  const parsed = employeeNumberConfigSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid employee numbering configuration.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  let invalidatedSchoolId = "";
  const result = await runHrmsTransaction("hr.designations.manage", async (tx, scope) => {
    invalidatedSchoolId = scope.schoolId;
    await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      UPDATE "employee_number_configs"
      SET "prefix" = ${input.prefix},
          "include_year" = ${input.includeYear},
          "padding" = ${input.padding},
          "starting_number" = ${input.startingNumber},
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "school_id" = ${scope.schoolId}::uuid
      RETURNING "prefix", "include_year", "padding", "starting_number"
    `;
    await recordHrmsAudit(tx, scope, {
      action: "HRMS_NUMBER_CONFIG_UPDATED",
      entityType: "EmployeeNumberConfig",
      entityId: scope.schoolId,
      metadata: { prefix: input.prefix, includeYear: input.includeYear, padding: input.padding },
    });
    return rows[0];
  });
  if (invalidatedSchoolId) await invalidateHrmsWorkspaceCaches(invalidatedSchoolId);
  return result;
}

export async function createOrUpdateDepartment(rawInput: unknown, departmentId?: string) {
  const parsed = departmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Department input is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  const result = await runHrmsTransaction("hr.departments.manage", async (tx, scope) => {
    await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);
    const id = departmentId ?? randomUUID();

    if (input.parentDepartmentId) {
      const existingDepts = await tx.$queryRaw<Array<{ id: string; parent_department_id: string | null }>>`
        SELECT "id"::text, "parent_department_id"::text
        FROM "hr_departments"
        WHERE "school_id" = ${scope.schoolId}::uuid
      `;
      const parentMap = new Map(existingDepts.map((d) => [d.id, d.parent_department_id]));
      if (!parentMap.has(input.parentDepartmentId)) {
        throw new HrmsServiceError("Parent department not found in school.", 404, "PARENT_NOT_FOUND");
      }
      try {
        assertNoCircularHierarchy(parentMap, id, input.parentDepartmentId, "Department");
      } catch (err) {
        throw new HrmsServiceError(err instanceof Error ? err.message : "Circular department hierarchy.", 409, "CIRCULAR_HIERARCHY");
      }
    }

    if (departmentId) {
      const updated = await tx.$queryRaw<Array<Record<string, unknown>>>`
        UPDATE "hr_departments"
        SET "code" = ${input.code.toUpperCase()},
            "name" = ${input.name},
            "description" = ${input.description ?? null},
            "branch_id" = ${input.branchId ?? null}::uuid,
            "parent_department_id" = ${input.parentDepartmentId ?? null}::uuid,
            "head_employee_id" = ${input.headEmployeeId ?? null}::uuid,
            "is_active" = ${input.isActive},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${departmentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        RETURNING "id"::text, "code", "name", "parent_department_id"::text, "is_active"
      `;
      if (!updated[0]) throw new HrmsServiceError("Department not found.", 404, "NOT_FOUND");
      return updated[0];
    }

    const created = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "hr_departments" ("id", "school_id", "branch_id", "parent_department_id", "code", "name", "description", "head_employee_id", "is_active")
      VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.parentDepartmentId ?? null}::uuid, ${input.code.toUpperCase()}, ${input.name}, ${input.description ?? null}, ${input.headEmployeeId ?? null}::uuid, ${input.isActive})
      RETURNING "id"::text, "code", "name", "parent_department_id"::text, "is_active"
    `;
    await recordHrmsAudit(tx, scope, {
      action: "HRMS_DEPARTMENT_CREATED",
      entityType: "HrDepartment",
      entityId: id,
      metadata: { deptCode: input.code.toUpperCase() },
    });
    return created[0];
  });
  return result;
}

export async function deleteDepartment(departmentId: string) {
  return runHrmsTransaction("hr.departments.manage", async (tx, scope) => {
    const refs = await tx.$queryRaw<Array<{ emp_cnt: number; child_cnt: number }>>`
      SELECT
        (SELECT COUNT(*)::int FROM "employees" WHERE "school_id" = ${scope.schoolId}::uuid AND "current_department_id" = ${departmentId}::uuid) AS "emp_cnt",
        (SELECT COUNT(*)::int FROM "hr_departments" WHERE "school_id" = ${scope.schoolId}::uuid AND "parent_department_id" = ${departmentId}::uuid) AS "child_cnt"
    `;
    if ((refs[0]?.emp_cnt ?? 0) > 0 || (refs[0]?.child_cnt ?? 0) > 0) {
      throw new HrmsServiceError(
        "Cannot delete a department still referenced by employees or sub-departments. Deactivate it instead.",
        409,
        "DEPARTMENT_REFERENCED",
      );
    }
    await tx.$executeRaw`
      DELETE FROM "hr_departments" WHERE "id" = ${departmentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;
    return { deleted: true };
  });
}

export async function createOrUpdateDesignation(rawInput: unknown, designationId?: string) {
  const parsed = designationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Designation payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.designations.manage", async (tx, scope) => {
    await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);
    const id = designationId ?? randomUUID();
    if (designationId) {
      const updated = await tx.$queryRaw<Array<Record<string, unknown>>>`
        UPDATE "hr_designations"
        SET "code" = ${input.code.toUpperCase()},
            "name" = ${input.name},
            "category_key" = ${input.categoryKey},
            "hierarchy_level" = ${input.hierarchyLevel},
            "is_teaching_role" = ${input.isTeachingRole},
            "is_active" = ${input.isActive}
        WHERE "id" = ${designationId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        RETURNING "id"::text, "code", "name", "hierarchy_level", "is_teaching_role", "is_active"
      `;
      if (!updated[0]) throw new HrmsServiceError("Designation not found.", 404, "NOT_FOUND");
      return updated[0];
    }

    const created = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "hr_designations" ("id", "school_id", "code", "name", "category_key", "hierarchy_level", "is_teaching_role", "is_active")
      VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${input.code.toUpperCase()}, ${input.name}, ${input.categoryKey}, ${input.hierarchyLevel}, ${input.isTeachingRole}, ${input.isActive})
      RETURNING "id"::text, "code", "name", "hierarchy_level", "is_teaching_role", "is_active"
    `;
    return created[0];
  });
}

export async function assignEmployeeReportingManager(employeeId: string, rawInput: unknown) {
  const parsed = employeeReportingAssignmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Reporting assignment payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.designations.manage", async (tx, scope) => {
    const existingLinks = await tx.$queryRaw<Array<{ employee_id: string; manager_employee_id: string }>>`
      SELECT "employee_id"::text, "manager_employee_id"::text
      FROM "employee_reporting_assignments"
      WHERE "school_id" = ${scope.schoolId}::uuid
        AND "is_active" = true
    `;
    const parentMap = new Map(existingLinks.map((row) => [row.employee_id, row.manager_employee_id]));
    try {
      assertNoCircularHierarchy(parentMap, employeeId, input.managerEmployeeId, "Reporting");
    } catch (err) {
      throw new HrmsServiceError(err instanceof Error ? err.message : "Circular reporting relationship.", 409, "CIRCULAR_REPORTING");
    }

    await tx.$executeRaw`
      UPDATE "employee_reporting_assignments"
      SET "is_active" = false, "effective_to" = ${input.effectiveFrom}::date
      WHERE "school_id" = ${scope.schoolId}::uuid
        AND "employee_id" = ${employeeId}::uuid
        AND "reporting_role" = ${input.reportingRole}
        AND "is_active" = true
    `;

    const id = randomUUID();
    const inserted = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employee_reporting_assignments" (
        "id", "school_id", "employee_id", "manager_employee_id", "reporting_role", "effective_from", "is_active"
      )
      VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.managerEmployeeId}::uuid, ${input.reportingRole}, ${input.effectiveFrom}::date, true)
      RETURNING "id"::text, "employee_id"::text, "manager_employee_id"::text, "reporting_role", "effective_from"::text
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_REPORTING_UPDATED",
      entityType: "EmployeeReportingAssignment",
      entityId: id,
      metadata: { empId: employeeId, mgrId: input.managerEmployeeId },
    });

    return inserted[0];
  });
}

export async function getSchoolOrganizationChart() {
  return runHrmsTransaction("hr.view", async (tx, scope) => {
    const branchIds = getAllowedEmployeeBranchFilterList(scope);
    const nodes = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT e."id"::text, e."employee_code", e."display_name", e."is_teacher", e."status"::text,
               e."current_branch_id"::text AS "branch_id", b."name" AS "branch_name",
               d."name" AS "department_name", g."name" AS "designation_name", g."hierarchy_level"
        FROM "employees" e
        LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
        LEFT JOIN "hr_departments" d ON d."id" = e."current_department_id" AND d."school_id" = e."school_id"
        LEFT JOIN "hr_designations" g ON g."id" = e."current_designation_id" AND g."school_id" = e."school_id"
        WHERE e."school_id" = ${scope.schoolId}::uuid
          AND e."archived_at" IS NULL
          AND e."status"::text IN ('ACTIVE', 'ON_LEAVE', 'ONBOARDING')
          AND (${branchIds === null} OR e."current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        ORDER BY COALESCE(g."hierarchy_level", 99) ASC, e."display_name" ASC
      `;
    const reportingEdges = await tx.$queryRaw<Array<{ employee_id: string; manager_employee_id: string; reporting_role: string }>>`
        SELECT "employee_id"::text, "manager_employee_id"::text, "reporting_role"
        FROM "employee_reporting_assignments"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "is_active" = true
      `;

    return {
      nodes,
      reportingEdges,
      note: "Organization chart excludes salary, bank, and confidential HR records by policy.",
    };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function createHrmsCustomFieldDefinition(rawInput: unknown) {
  const parsed = hrmsCustomFieldDefinitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Custom field definition is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  if (
    defaultRestrictedHrmsCustomFieldsPolicy.disallowedDefaultKeys.includes(
      input.fieldKey as (typeof defaultRestrictedHrmsCustomFieldsPolicy.disallowedDefaultKeys)[number],
    ) &&
    !input.isSensitive
  ) {
    throw new HrmsServiceError(
      `Field "${input.fieldKey}" requires explicit sensitive review classification and cannot be added as a default public field.`,
      400,
      "RESTRICTED_FIELD_KEY",
    );
  }

  return runHrmsTransaction("employees.update", async (tx, scope) => {
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employee_custom_field_definitions" (
        "id", "school_id", "field_key", "label", "field_type", "is_required", "is_sensitive", "options", "display_order"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.fieldKey}, ${input.label}, ${input.fieldType},
        ${input.isRequired}, ${input.isSensitive}, ${JSON.stringify(input.options)}::jsonb, ${input.displayOrder}
      )
      RETURNING "id"::text, "field_key", "label", "field_type", "is_required", "is_sensitive"
    `;
    return rows[0];
  });
}

export async function setEmployeeCustomFieldValues(employeeId: string, values: Record<string, unknown>) {
  return runHrmsTransaction("employees.update", async (tx, scope) => {
    const defs = await tx.$queryRaw<
      Array<{ id: string; field_key: string; field_type: string; is_required: boolean; options: string[] }>
    >`
      SELECT "id"::text, "field_key", "field_type", "is_required", "options"
      FROM "employee_custom_field_definitions"
      WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
    `;
    const defByKey = new Map(defs.map((d) => [d.field_key, d]));
    const saved: Array<{ fieldKey: string; value: unknown }> = [];

    for (const [k, rawVal] of Object.entries(values)) {
      const def = defByKey.get(k);
      if (!def) continue;
      const checked = validateCustomFieldValue(
        {
          fieldKey: def.field_key,
          fieldType: def.field_type as "TEXT" | "NUMBER" | "DATE" | "SELECT" | "MULTI_SELECT" | "BOOLEAN",
          isRequired: def.is_required,
          allowedOptions: Array.isArray(def.options) ? def.options : [],
        },
        rawVal,
      );
      if (!checked.ok) {
        throw new HrmsServiceError(checked.error, 400, "INVALID_CUSTOM_FIELD");
      }
      await tx.$executeRaw`
        INSERT INTO "employee_custom_field_values" ("id", "school_id", "employee_id", "field_definition_id", "value_payload")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${def.id}::uuid, ${JSON.stringify(checked.normalized)}::jsonb)
        ON CONFLICT ("school_id", "employee_id", "field_definition_id")
        DO UPDATE SET "value_payload" = ${JSON.stringify(checked.normalized)}::jsonb, "updated_at" = CURRENT_TIMESTAMP
      `;
      saved.push({ fieldKey: k, value: checked.normalized });
    }
    return saved;
  });
}

export async function createEmployeeImportBatch(input: {
  fileName: string;
  buffer: Buffer;
  branchId?: string | null;
}) {
  const sheet = parseUploadedEmployeeTabularFile(input.fileName, input.buffer);
  const fileType = input.fileName.toLowerCase().endsWith(".xlsx") ? "XLSX" : "CSV";

  return runHrmsTransaction("employees.import", async (tx, scope) => {
    const batchId = randomUUID();
    const totalRows = sheet.rows.length;
    let validRows = 0;
    let invalidRows = 0;

    await tx.$executeRaw`
      INSERT INTO "employee_import_batches" (
        "id", "school_id", "branch_id", "file_name", "file_type", "status", "total_rows", "created_by_user_id"
      )
      VALUES (
        ${batchId}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? scope.activeBranchId ?? null}::uuid,
        ${input.fileName}, ${fileType}, 'VALIDATED', ${totalRows}, ${scope.actorId}::uuid
      )
    `;

    for (let i = 0; i < sheet.rows.length; i += 1) {
      const row = sheet.rows[i]!;
      const errors: string[] = [];
      if (!row.first_name?.trim()) errors.push("first_name is required");
      if (!row.last_name?.trim()) errors.push("last_name is required");
      if (row.joining_date && !/^\d{4}-\d{2}-\d{2}$/.test(row.joining_date.trim())) {
        errors.push("joining_date must use YYYY-MM-DD");
      }
      const isValid = errors.length === 0;
      if (isValid) validRows += 1;
      else invalidRows += 1;

      await tx.$executeRaw`
        INSERT INTO "employee_import_rows" (
          "id", "school_id", "batch_id", "row_number", "raw_payload", "normalized_payload", "validation_errors", "row_status"
        )
        VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${batchId}::uuid, ${i + 1},
          ${JSON.stringify(row)}::jsonb, ${JSON.stringify(row)}::jsonb,
          ${JSON.stringify(errors)}::jsonb, ${isValid ? "PENDING" : "FAILED"}
        )
      `;
    }

    await tx.$executeRaw`
      UPDATE "employee_import_batches"
      SET "valid_rows" = ${validRows}, "invalid_rows" = ${invalidRows}, "failed_rows" = ${invalidRows}
      WHERE "id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    return {
      batchId,
      totalRows,
      validRows,
      invalidRows,
      rejectedFormulasCount: sheet.rejectedFormulasCount,
    };
  });
}

export async function processEmployeeImportBatch(batchId: string, onlyRetryFailed = false) {
  return runHrmsTransaction("employees.import", async (tx, scope) => {
    await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);

    const batches = await tx.$queryRaw<Array<{ id: string; status: string; branch_id: string | null }>>`
      SELECT "id"::text, "status", "branch_id"::text
      FROM "employee_import_batches"
      WHERE "id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
      FOR UPDATE
    `;
    const batch = batches[0];
    if (!batch) throw new HrmsServiceError("Import batch not found.", 404, "BATCH_NOT_FOUND");
    if (!onlyRetryFailed && batch.status === "COMPLETED") {
      throw new HrmsServiceError("Completed import batches cannot be re-run blindly.", 409, "BATCH_ALREADY_COMPLETED");
    }

    const rows = await tx.$queryRaw<
      Array<{ id: string; row_number: number; normalized_payload: Record<string, string>; row_status: string }>
    >`
      SELECT "id"::text, "row_number", "normalized_payload", "row_status"
      FROM "employee_import_rows"
      WHERE "batch_id" = ${batchId}::uuid
        AND "school_id" = ${scope.schoolId}::uuid
        AND ("row_status" = 'PENDING' OR (${onlyRetryFailed} AND "row_status" = 'FAILED'))
      ORDER BY "row_number" ASC
    `;

    const eligibleRows = rows.filter((r) => Boolean(r.normalized_payload.first_name?.trim() && r.normalized_payload.last_name?.trim()));
    const teacherPending = eligibleRows.filter((r) => String(r.normalized_payload.is_teacher).toLowerCase() === "true").length;

    const { reservationId } = await reserveEmployeeCapacityInTx(tx, scope.schoolId, {
      totalCount: eligibleRows.length,
      teacherCount: teacherPending,
    });

    const numConfigs = await tx.$queryRaw<Array<{ prefix: string; include_year: boolean; padding: number }>>`
      SELECT "prefix", "include_year", "padding" FROM "employee_number_configs" WHERE "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const numCfg = numConfigs[0] ?? { prefix: "EMP-", include_year: false, padding: 6 };

    const branches = await tx.$queryRaw<Array<{ id: string; code: string }>>`
      SELECT "id"::text, "code" FROM "branches" WHERE "school_id" = ${scope.schoolId}::uuid
    `;
    const depts = await tx.$queryRaw<Array<{ id: string; code: string }>>`
      SELECT "id"::text, "code" FROM "hr_departments" WHERE "school_id" = ${scope.schoolId}::uuid
    `;
    const desigs = await tx.$queryRaw<Array<{ id: string; code: string }>>`
      SELECT "id"::text, "code" FROM "hr_designations" WHERE "school_id" = ${scope.schoolId}::uuid
    `;
    const branchMap = new Map(branches.map((b) => [b.code.toUpperCase(), b.id]));
    const deptMap = new Map(depts.map((d) => [d.code.toUpperCase(), d.id]));
    const desigMap = new Map(desigs.map((g) => [g.code.toUpperCase(), g.id]));
    const fallbackBranchId = batch.branch_id ?? branches[0]?.id ?? null;

    let importedCount = 0;
    let failedCount = 0;

    for (const row of rows) {
      const p = row.normalized_payload;
      if (!p.first_name?.trim() || !p.last_name?.trim()) {
        failedCount += 1;
        await tx.$executeRaw`
          UPDATE "employee_import_rows"
          SET "row_status" = 'FAILED', "error_message" = 'Missing required employee first/last name.'
          WHERE "id" = ${row.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
        continue;
      }

      await tx.$executeRaw`SAVEPOINT employee_import_row`;
      try {
        const empId = randomUUID();
        const joiningDate = p.joining_date?.trim() || new Date().toISOString().slice(0, 10);
        const year = Number(joiningDate.slice(0, 4)) || new Date().getFullYear();
        let empCode = p.employee_code?.trim();
        if (!empCode) {
          const seqNum = await allocateHrmsSequence(tx, scope, {
            seriesKey: "HRMS_EMP_CODE",
            prefix: "EMP",
            padding: 6,
          });
          empCode = formatEmployeeCode(
            { prefix: numCfg.prefix, includeYear: numCfg.include_year, padding: numCfg.padding },
            seqNum,
            year,
          );
        }

        const displayName = [p.first_name.trim(), p.middle_name?.trim(), p.last_name.trim()].filter(Boolean).join(" ");
        const isTeacher = String(p.is_teacher).toLowerCase() === "true" || p.category?.toUpperCase() === "TEACHING";
        const branchId = (p.branch_code && branchMap.get(p.branch_code.trim().toUpperCase())) ?? fallbackBranchId;
        const deptId = (p.department_code && deptMap.get(p.department_code.trim().toUpperCase())) ?? null;
        const desigId = (p.designation_code && desigMap.get(p.designation_code.trim().toUpperCase())) ?? null;

        await tx.$executeRaw`
          INSERT INTO "employees" (
            "id", "school_id", "employee_code", "first_name", "middle_name", "last_name", "display_name", "normalized_name",
            "date_of_birth", "gender", "official_email", "normalized_official_email", "personal_phone", "normalized_phone",
            "category_key", "is_teacher", "employment_type", "joining_date", "status",
            "current_branch_id", "current_department_id", "current_designation_id", "created_by_user_id", "updated_at"
          )
          VALUES (
            ${empId}::uuid, ${scope.schoolId}::uuid, ${empCode}, ${p.first_name.trim()}, ${p.middle_name?.trim() || null},
            ${p.last_name.trim()}, ${displayName}, ${normalizePersonName(displayName)},
            ${p.date_of_birth?.trim() || null}::date, ${p.gender?.trim() || null},
            ${p.official_email?.trim() || null}, ${p.official_email?.trim().toLowerCase() || null},
            ${p.personal_phone?.trim() || null}, ${normalizePhoneDigits(p.personal_phone) || null},
            ${p.category?.trim().toUpperCase() || (isTeacher ? "TEACHING" : "NON_TEACHING")}, ${isTeacher},
            ${(p.employment_type?.trim().toUpperCase() || "PERMANENT")}::"EmploymentType",
            ${joiningDate}::date, 'ACTIVE'::"EmployeeLifecycleStatus",
            ${branchId}::uuid, ${deptId}::uuid, ${desigId}::uuid, ${scope.actorId}::uuid, CURRENT_TIMESTAMP
          )
        `;

        if (isTeacher) {
          await tx.$executeRaw`
            INSERT INTO "teacher_profiles" ("id", "school_id", "employee_id", "highest_qualification", "subject_expertise", "updated_at")
            VALUES (
              ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${empId}::uuid,
              ${p.highest_qualification?.trim() || null},
              ${JSON.stringify(p.subject_expertise ? p.subject_expertise.split("|").map((s) => s.trim()).filter(Boolean) : [])}::jsonb,
              CURRENT_TIMESTAMP
            )
          `;
        }

        await tx.$executeRaw`
          UPDATE "employee_import_rows"
          SET "row_status" = 'IMPORTED', "created_employee_id" = ${empId}::uuid, "error_message" = NULL
          WHERE "id" = ${row.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
        await tx.$executeRaw`RELEASE SAVEPOINT employee_import_row`;
        importedCount += 1;
      } catch (err) {
        await tx.$executeRaw`ROLLBACK TO SAVEPOINT employee_import_row`;
        await tx.$executeRaw`RELEASE SAVEPOINT employee_import_row`;
        failedCount += 1;
        await tx.$executeRaw`
          UPDATE "employee_import_rows"
          SET "row_status" = 'FAILED', "error_message" = ${err instanceof Error ? err.message.slice(0, 380) : "Import row error"}
          WHERE "id" = ${row.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
      }
    }

    await commitOrReleaseEmployeeCapacityInTx(tx, scope.schoolId, reservationId, importedCount > 0 ? "COMMIT" : "RELEASE");

    await tx.$executeRaw`
      UPDATE "employee_import_batches"
      SET "status" = ${failedCount > 0 ? "COMPLETED_WITH_ERRORS" : "COMPLETED"},
          "imported_rows" = "imported_rows" + ${importedCount},
          "failed_rows" = ${failedCount},
          "completed_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${batchId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_IMPORT_BATCH_PROCESSED",
      entityType: "EmployeeImportBatch",
      entityId: batchId,
      metadata: { batchId, importedCount, failedCount },
    });

    return { batchId, importedCount, failedCount };
  });
}

export async function exportEmployeesAuthorized(input: {
  format: "CSV" | "XLSX" | "PDF";
  includeCompensation?: boolean;
  branchId?: string | null;
  status?: string | null;
}) {
  return runHrmsTransaction("employees.export", async (tx, scope) => {
    const canIncludeComp = Boolean(input.includeCompensation) && scope.permissions.has("hr.compensation.view");
    const branchIds = getAllowedEmployeeBranchFilterList(scope, input.branchId);

    const rows = await tx.$queryRaw<
      Array<{
        employee_code: string;
        display_name: string;
        department_name: string | null;
        designation_name: string | null;
        branch_name: string | null;
        employment_type: string;
        joining_date: string;
        status: string;
        earnings_total_minor: string | null;
        currency: string | null;
      }>
    >`
      SELECT
        e."employee_code", e."display_name",
        d."name" AS "department_name", g."name" AS "designation_name", b."name" AS "branch_name",
        e."employment_type"::text, e."joining_date"::text, e."status"::text,
        c."earnings_total_minor", c."currency"
      FROM "employees" e
      LEFT JOIN "hr_departments" d ON d."id" = e."current_department_id" AND d."school_id" = e."school_id"
      LEFT JOIN "hr_designations" g ON g."id" = e."current_designation_id" AND g."school_id" = e."school_id"
      LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
      LEFT JOIN "employee_compensations" c
        ON c."employee_id" = e."id" AND c."school_id" = e."school_id" AND c."status" = 'ACTIVE' AND c."effective_to" IS NULL
      WHERE e."school_id" = ${scope.schoolId}::uuid
        AND e."archived_at" IS NULL
        AND (${branchIds === null} OR e."current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        AND (${input.status ?? null}::text IS NULL OR e."status"::text = ${input.status ?? null}::text)
      ORDER BY e."employee_code" ASC
      LIMIT 2500
    `;

    // Bank account numbers are NEVER exposed in ordinary directory or compensation exports
    const columns = canIncludeComp
      ? ["Employee Code", "Name", "Department", "Designation", "Branch", "Type", "Joining Date", "Status", "Configured Gross (Minor)", "Currency"]
      : ["Employee Code", "Name", "Department", "Designation", "Branch", "Type", "Joining Date", "Status"];

    const matrix = rows.map((r) => {
      const base = [
        sanitizeSpreadsheetCell(r.employee_code),
        sanitizeSpreadsheetCell(r.display_name),
        sanitizeSpreadsheetCell(r.department_name ?? "-"),
        sanitizeSpreadsheetCell(r.designation_name ?? "-"),
        sanitizeSpreadsheetCell(r.branch_name ?? "-"),
        sanitizeSpreadsheetCell(r.employment_type),
        sanitizeSpreadsheetCell(r.joining_date),
        sanitizeSpreadsheetCell(r.status),
      ];
      if (canIncludeComp) {
        base.push(sanitizeSpreadsheetCell(r.earnings_total_minor ?? "-"));
        base.push(sanitizeSpreadsheetCell(r.currency ?? "-"));
      }
      return base;
    });

    let buffer: Buffer;
    let mimeType: string;
    let ext: string;

    if (input.format === "XLSX") {
      buffer = buildXlsxBuffer("EmployeeRoster", columns, matrix);
      mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      ext = "xlsx";
    } else if (input.format === "PDF") {
      buffer = await generateHrReportPdf({
        title: "Authorized Employee Roster",
        schoolName: scope.schoolName,
        generatedAt: new Date().toISOString(),
        columns,
        rows: matrix,
      });
      mimeType = "application/pdf";
      ext = "pdf";
    } else {
      buffer = Buffer.from(serializeCsvTable(columns, matrix), "utf8");
      mimeType = "text/csv; charset=utf-8";
      ext = "csv";
    }

    await writeHrmsPrivateFile(scope.schoolId, scope.schoolId, "exports", buffer);

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_ROSTER_EXPORTED",
      entityType: "EmployeeExport",
      entityId: scope.schoolId,
      metadata: { format: input.format, rowCount: rows.length, includedComp: canIncludeComp },
    });

    return {
      fileName: `employees-export.${ext}`,
      mimeType,
      buffer,
      rowCount: rows.length,
    };
  });
}
