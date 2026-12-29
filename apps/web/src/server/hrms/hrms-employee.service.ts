import "server-only";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createSchoolInvitation } from "@arclivo/auth";
import type { Prisma } from "@arclivo/database/client";
import {
  assertNoCircularHierarchy,
  calculateCompensationBreakdownMinor,
  DEFAULT_ONBOARDING_TASKS,
  employeeAccountProvisionSchema,
  employeeDocumentCategories,
  employeeDocumentVerifySchema,
  employeeLifecycleTransitionSchema,
  employeeWizardSchema,
  employmentContractInputSchema,
  findDuplicateEmployeeCandidates,
  formatEmployeeCode,
  isTeacherEligibleForPublicCmsProfile,
  isValidEmployeeLifecycleTransition,
  normalizePersonName,
  normalizePhoneDigits,
  teacherClassAssignmentSchema,
  type EmployeeDocumentCategory,
  type EmployeeLifecycleStatus,
} from "@arclivo/hrms";
import { executeHrmsBackgroundJob } from "@arclivo/hrms/jobs";
import {
  assertUploadSize,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveSafeStoragePath,
  sanitizeFilename,
  type EmployeePrivateBucket,
} from "@arclivo/storage";
import {
  allocateHrmsSequence,
  assertEmployeeBranchAuthorized,
  getAllowedEmployeeBranchFilterList,
  HrmsServiceError,
  invalidateHrmsWorkspaceCaches,
  recordHrmsAudit,
  runHrmsTransaction,
  writeHrmsPrivateFile,
  type HrmsTransactionScope,
} from "./hrms-auth";
import { assertHrmsFeatureEnabled, commitOrReleaseEmployeeCapacityInTx, reserveEmployeeCapacityInTx } from "./hrms-capacity";
import { ensureHrmsSchoolDefaultsInTx } from "./hrms-org.service";

const ALLOWED_EMP_DOC_MIMES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_EMP_DOC_MB = 10;
const MAX_PHOTO_MB = 5;

const BLOCKED_DELEGATED_ROLES = new Set(["SUPER_ADMIN", "PLATFORM_OPS", "BILLING_ADMIN", "SUPPORT_AGENT"]);

export interface AuthorizedEmployeeRow {
  id: string;
  employee_code: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  display_name: string;
  category_key: string;
  is_teacher: boolean;
  employment_type: string;
  joining_date: string;
  status: EmployeeLifecycleStatus;
  current_branch_id: string | null;
  current_department_id: string | null;
  current_designation_id: string | null;
  official_email: string | null;
  personal_phone: string | null;
  branch_name: string | null;
  department_name: string | null;
  designation_name: string | null;
}

export interface EmployeeDirectoryRow {
  id: string;
  employee_code: string;
  display_name: string;
  category_key: string;
  is_teacher: boolean;
  employment_type: string;
  joining_date: string;
  status: EmployeeLifecycleStatus;
  photo_asset_id: string | null;
  branch_id: string | null;
  branch_name: string | null;
  department_name: string | null;
  designation_name: string | null;
  erp_account_status: string;
  subject_expertise: unknown;
  highest_qualification: string | null;
  years_teaching_experience: string | null;
}

export async function loadAuthorizedEmployeeRowInTx(
  tx: Prisma.TransactionClient,
  scope: HrmsTransactionScope,
  employeeId: string,
): Promise<AuthorizedEmployeeRow> {
  const rows = await tx.$queryRaw<AuthorizedEmployeeRow[]>`
    SELECT
      e."id"::text, e."employee_code", e."first_name", e."middle_name", e."last_name", e."display_name",
      e."category_key", e."is_teacher", e."employment_type"::text, e."joining_date"::text, e."status"::text,
      e."current_branch_id"::text, e."current_department_id"::text, e."current_designation_id"::text,
      e."official_email", e."personal_phone",
      b."name" AS "branch_name", d."name" AS "department_name", g."name" AS "designation_name"
    FROM "employees" e
    LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
    LEFT JOIN "hr_departments" d ON d."id" = e."current_department_id" AND d."school_id" = e."school_id"
    LEFT JOIN "hr_designations" g ON g."id" = e."current_designation_id" AND g."school_id" = e."school_id"
    WHERE e."id" = ${employeeId}::uuid AND e."school_id" = ${scope.schoolId}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) {
    throw new HrmsServiceError("Employee record not found.", 404, "EMPLOYEE_NOT_FOUND");
  }
  assertEmployeeBranchAuthorized(scope, row.current_branch_id);
  return row;
}

export async function listEmployeesDirectory(params: {
  search?: string;
  branchId?: string;
  departmentId?: string;
  designationId?: string;
  categoryKey?: string;
  employmentType?: string;
  status?: string;
  isTeacherOnly?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) {
  const page = Math.max(0, params.page ?? 0);
  const pageSize = Math.min(Math.max(params.pageSize ?? 25, 1), 100);
  const requiredPerm = params.isTeacherOnly ? "teachers.view" : "employees.view";

  return runHrmsTransaction(
    requiredPerm,
    async (tx, scope) => {
      const branchIds = getAllowedEmployeeBranchFilterList(scope, params.branchId);
      const searchLike = params.search?.trim() ? `%${params.search.trim().toLowerCase()}%` : null;

      const sortColumn =
        params.sortBy === "joiningDate"
          ? 'e."joining_date"'
          : params.sortBy === "employeeCode"
            ? 'e."employee_code"'
            : 'e."display_name"';
      const sortOrder = params.sortDir === "desc" ? "DESC" : "ASC";

      const whereClause = `
        e."school_id" = $1::uuid
        AND e."archived_at" IS NULL
        AND ($2::boolean = true OR e."current_branch_id" = ANY($3::uuid[]))
        AND ($4::boolean = false OR e."is_teacher" = true)
        AND ($5::uuid IS NULL OR e."current_department_id" = $5::uuid)
        AND ($6::uuid IS NULL OR e."current_designation_id" = $6::uuid)
        AND ($7::text IS NULL OR e."category_key" = $7::text)
        AND ($8::text IS NULL OR e."employment_type"::text = $8::text)
        AND ($9::text IS NULL OR e."status"::text = $9::text)
        AND (
          $10::text IS NULL
          OR LOWER(e."display_name") LIKE $10::text
          OR LOWER(e."employee_code") LIKE $10::text
          OR LOWER(COALESCE(e."normalized_official_email", '')) LIKE $10::text
        )
      `;

      const queryArgs = [
        scope.schoolId,
        branchIds === null,
        branchIds ?? [],
        Boolean(params.isTeacherOnly),
        params.departmentId ?? null,
        params.designationId ?? null,
        params.categoryKey ?? null,
        params.employmentType ?? null,
        params.status ?? null,
        searchLike,
      ];

      // Notice: directory rows intentionally NEVER expose salary structures or bank account details
      const items = await tx.$queryRawUnsafe<EmployeeDirectoryRow[]>(
        `SELECT
          e."id"::text, e."employee_code", e."display_name", e."category_key", e."is_teacher",
          e."employment_type"::text, e."joining_date"::text, e."status"::text,
          e."photo_asset_id"::text, e."current_branch_id"::text AS "branch_id",
          b."name" AS "branch_name", d."name" AS "department_name", g."name" AS "designation_name",
          COALESCE(al."status", 'NO_ACCOUNT') AS "erp_account_status",
          tp."subject_expertise", tp."highest_qualification", tp."years_teaching_experience"
        FROM "employees" e
        LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
        LEFT JOIN "hr_departments" d ON d."id" = e."current_department_id" AND d."school_id" = e."school_id"
        LEFT JOIN "hr_designations" g ON g."id" = e."current_designation_id" AND g."school_id" = e."school_id"
        LEFT JOIN "employee_account_links" al ON al."employee_id" = e."id" AND al."school_id" = e."school_id"
        LEFT JOIN "teacher_profiles" tp ON tp."employee_id" = e."id" AND tp."school_id" = e."school_id"
        WHERE ${whereClause}
        ORDER BY ${sortColumn} ${sortOrder}
        LIMIT ${pageSize} OFFSET ${page * pageSize}`,
        ...queryArgs,
      );
      // PostgreSQL numeric columns are returned as Decimal instances. Convert this
      // optional teacher-profile value before it crosses a Server/Client boundary.
      const serializableItems = items.map((item) => ({
        ...item,
        years_teaching_experience:
          item.years_teaching_experience == null ? null : String(item.years_teaching_experience),
      }));

      const totalRows = await tx.$queryRawUnsafe<Array<{ total: number }>>(
        `SELECT COUNT(*)::int AS "total" FROM "employees" e WHERE ${whereClause}`,
        ...queryArgs,
      );

      return {
        items: serializableItems,
        total: Number(totalRows[0]?.total ?? 0),
        page,
        pageSize,
      };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function provisionEmployeeErpAccountInTx(
  tx: Prisma.TransactionClient,
  scope: HrmsTransactionScope,
  employee: { id: string; first_name: string; last_name: string; official_email: string | null },
  input: { roleKey: string; branchIds: string[]; email?: string },
) {
  if (!scope.permissions.has("employees.manage_accounts")) {
    throw new HrmsServiceError("You lack permission to provision employee ERP logins.", 403, "FORBIDDEN");
  }

  const normalizedRoleKey = input.roleKey.trim().toUpperCase();
  if (BLOCKED_DELEGATED_ROLES.has(normalizedRoleKey)) {
    throw new HrmsServiceError("Platform-level roles cannot be assigned to school employees.", 403, "ROLE_ESCALATION_BLOCKED");
  }

  const email = (input.email ?? employee.official_email)?.trim().toLowerCase();
  if (!email) {
    throw new HrmsServiceError("An official email address is required to invite an employee ERP account.", 400, "EMAIL_REQUIRED");
  }

  const roles = await tx.$queryRaw<Array<{ id: string; key: string }>>`
    SELECT "id"::text, "key" FROM "roles"
    WHERE "key" = ${normalizedRoleKey} AND ("school_id" IS NULL OR "school_id" = ${scope.schoolId}::uuid)
    ORDER BY "school_id" NULLS LAST
    LIMIT 1
  `;
  const role = roles[0];
  if (!role) {
    throw new HrmsServiceError(`Requested role "${normalizedRoleKey}" does not exist for this school.`, 404, "ROLE_NOT_FOUND");
  }

  // Check if user already exists (multi-school user reuse)
  const existingUsers = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"::text FROM "users" WHERE "normalized_email" = ${email} LIMIT 1
  `;

  let userId: string;
  let membershipId: string;
  let linkStatus = "INVITED";

  if (existingUsers[0]) {
    userId = existingUsers[0].id;
    const existingMem = await tx.$queryRaw<Array<{ id: string; status: string }>>`
      SELECT "id"::text, "status"::text FROM "school_memberships"
      WHERE "user_id" = ${userId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    if (existingMem[0]) {
      membershipId = existingMem[0].id;
      linkStatus = existingMem[0].status === "ACTIVE" ? "ACTIVE" : "INVITED";
      await tx.$executeRaw`
        UPDATE "school_memberships" SET "status" = 'ACTIVE'::"MembershipStatus", "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${membershipId}::uuid
      `;
    } else {
      membershipId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "school_memberships" ("id", "user_id", "school_id", "membership_type", "status")
        VALUES (${membershipId}::uuid, ${userId}::uuid, ${scope.schoolId}::uuid, 'SCHOOL_EMPLOYEE', 'ACTIVE'::"MembershipStatus")
      `;
      linkStatus = "ACTIVE";
    }
  } else {
    // Delegate safely to Phase 04 invitation generator and never expose verification tokens in API responses
    await createSchoolInvitation({
      schoolId: scope.schoolId,
      email,
      firstName: employee.first_name,
      lastName: employee.last_name,
      membershipType: "SCHOOL_EMPLOYEE",
    });
    const invitedUsers = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"::text FROM "users" WHERE "normalized_email" = ${email} ORDER BY "created_at" DESC LIMIT 1
    `;
    const invitedUserId = invitedUsers[0]?.id;
    if (!invitedUserId) {
      throw new HrmsServiceError("Unable to locate invited user record.", 500, "INVITATION_LINK_FAILED");
    }
    const invitedMems = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"::text FROM "school_memberships"
      WHERE "user_id" = ${invitedUserId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const invitedMemId = invitedMems[0]?.id;
    if (!invitedMemId) {
      throw new HrmsServiceError("Unable to locate invited school membership.", 500, "INVITATION_LINK_FAILED");
    }
    userId = invitedUserId;
    membershipId = invitedMemId;
    linkStatus = "INVITED";
    await executeHrmsBackgroundJob("hrms.send-account-invitation", {
      schoolId: scope.schoolId,
      entityId: employee.id,
    });
  }

  const branchScopeMode = input.branchIds.length === 0 ? "ALL_ASSIGNED" : "RESTRICTED";
  await tx.$executeRaw`
    INSERT INTO "role_assignments" ("id", "membership_id", "role_id", "scope_type")
    VALUES (${randomUUID()}::uuid, ${membershipId}::uuid, ${role.id}::uuid, ${branchScopeMode}::"AuthorizationScope")
    ON CONFLICT DO NOTHING
  `.catch(() => undefined);

  for (const bId of input.branchIds) {
    assertEmployeeBranchAuthorized(scope, bId);
    await tx.$executeRaw`
      INSERT INTO "branch_assignments" ("id", "membership_id", "branch_id")
      VALUES (${randomUUID()}::uuid, ${membershipId}::uuid, ${bId}::uuid)
      ON CONFLICT DO NOTHING
    `.catch(() => undefined);
  }

  await tx.$executeRaw`
    INSERT INTO "employee_account_links" ("id", "school_id", "employee_id", "user_id", "membership_id", "status", "linked_by_user_id")
    VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employee.id}::uuid, ${userId}::uuid, ${membershipId}::uuid, ${linkStatus}, ${scope.actorId}::uuid)
    ON CONFLICT ("school_id", "employee_id")
    DO UPDATE SET "user_id" = ${userId}::uuid, "membership_id" = ${membershipId}::uuid, "status" = ${linkStatus}, "updated_at" = CURRENT_TIMESTAMP
  `;

  await recordHrmsAudit(tx, scope, {
    action: "HRMS_EMPLOYEE_ACCOUNT_LINKED",
    entityType: "EmployeeAccountLink",
    entityId: employee.id,
    metadata: { empId: employee.id, roleKey: normalizedRoleKey, linkStatus },
  });

  return { employeeId: employee.id, userId, membershipId, roleKey: normalizedRoleKey, status: linkStatus };
}

export async function registerEmployeeWizard(rawInput: unknown) {
  const parsed = employeeWizardSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Employee registration input is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const isTeacher =
    input.categoryKey.toUpperCase() === "TEACHING" ||
    input.categoryKey.toUpperCase() === "VISITING_FACULTY" ||
    Boolean(input.teacherProfile);

  let invalidatedSchoolId = "";

  const created = await runHrmsTransaction(
    isTeacher ? "teachers.create" : "employees.create",
    async (tx, scope) => {
      invalidatedSchoolId = scope.schoolId;
      await assertHrmsFeatureEnabled(tx, scope.schoolId);
      await ensureHrmsSchoolDefaultsInTx(tx, scope.schoolId);
      assertEmployeeBranchAuthorized(scope, input.branchId);

      // Gate privileged wizard sections strictly server-side
      if (input.initialCompensation && !scope.permissions.has("hr.compensation.manage")) {
        throw new HrmsServiceError("Compensation assignment permission required.", 403, "FORBIDDEN_COMPENSATION");
      }
      if (input.erpAccountInvite?.invite && !scope.permissions.has("employees.manage_accounts")) {
        throw new HrmsServiceError("Employee account provisioning permission required.", 403, "FORBIDDEN_ACCOUNT_INVITE");
      }

      // Check weighted duplicates without auto-merging
      const existingRows = await tx.$queryRaw<
        Array<{
          employee_id: string;
          employee_code: string;
          legacy_code: string | null;
          display_name: string;
          normalized_official_email: string | null;
          normalized_phone: string | null;
          date_of_birth: string | null;
          branch_name: string | null;
          status: EmployeeLifecycleStatus;
        }>
      >`
        SELECT e."id"::text AS "employee_id", e."employee_code", e."legacy_code", e."display_name",
               e."normalized_official_email", e."normalized_phone", e."date_of_birth"::text,
               b."name" AS "branch_name", e."status"::text
        FROM "employees" e
        LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
        WHERE e."school_id" = ${scope.schoolId}::uuid AND e."archived_at" IS NULL
        LIMIT 500
      `;

      const duplicates = findDuplicateEmployeeCandidates(
        {
          employeeCode: input.employeeCode,
          legacyCode: input.legacyCode,
          officialEmail: input.officialEmail,
          personalPhone: input.personalPhone,
          firstName: input.firstName,
          lastName: input.lastName,
          dateOfBirth: input.dateOfBirth,
        },
        existingRows.map((r) => ({
          employeeId: r.employee_id,
          employeeCode: r.employee_code,
          legacyCode: r.legacy_code,
          displayName: r.display_name,
          normalizedOfficialEmail: r.normalized_official_email,
          normalizedPhone: r.normalized_phone,
          dateOfBirth: r.date_of_birth,
          branchName: r.branch_name,
          status: r.status,
        })),
      );

      if (duplicates.length > 0 && !input.confirmDuplicateOverride) {
        throw new HrmsServiceError(
          "Potential duplicate employee detected. Review matches before confirming creation.",
          409,
          "DUPLICATE_EMPLOYEE_WARNING",
          { duplicates },
        );
      }

      const { reservationId } = await reserveEmployeeCapacityInTx(tx, scope.schoolId, {
        totalCount: 1,
        teacherCount: isTeacher ? 1 : 0,
      });

      const employeeId = randomUUID();
      const joiningYear = Number(input.joiningDate.slice(0, 4)) || new Date().getFullYear();

      const numConfigs = await tx.$queryRaw<Array<{ prefix: string; include_year: boolean; padding: number }>>`
        SELECT "prefix", "include_year", "padding" FROM "employee_number_configs" WHERE "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `;
      const numCfg = numConfigs[0] ?? { prefix: isTeacher ? "TCH-" : "EMP-", include_year: isTeacher, padding: 6 };

      let employeeCode = input.employeeCode?.trim().toUpperCase();
      if (!employeeCode) {
        const seqNum = await allocateHrmsSequence(tx, scope, {
          seriesKey: isTeacher ? "HRMS_TCH_CODE" : "HRMS_EMP_CODE",
          prefix: isTeacher ? "TCH" : "EMP",
          padding: 6,
        });
        employeeCode = formatEmployeeCode(
          { prefix: numCfg.prefix, includeYear: numCfg.include_year, padding: numCfg.padding },
          seqNum,
          joiningYear,
        );
      }

      const displayName =
        input.displayName?.trim() || [input.firstName, input.middleName, input.lastName].filter(Boolean).join(" ");

      const catRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"::text FROM "employee_categories"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "key" = ${input.categoryKey.toUpperCase()}
        LIMIT 1
      `;

      await tx.$executeRaw`
        INSERT INTO "employees" (
          "id", "school_id", "employee_code", "first_name", "middle_name", "last_name", "display_name", "normalized_name",
          "date_of_birth", "gender", "photo_asset_id", "official_email", "normalized_official_email",
          "personal_phone", "normalized_phone", "personal_email", "category_id", "category_key", "is_teacher",
          "employment_type", "joining_date", "status", "current_branch_id", "current_department_id", "current_designation_id",
          "legacy_code", "created_by_user_id"
        )
        VALUES (
          ${employeeId}::uuid, ${scope.schoolId}::uuid, ${employeeCode}, ${input.firstName}, ${input.middleName ?? null},
          ${input.lastName}, ${displayName}, ${normalizePersonName(displayName)},
          ${input.dateOfBirth ?? null}::date, ${input.gender}, ${input.photoAssetId ?? null}::uuid,
          ${input.officialEmail ?? null}, ${input.officialEmail?.trim().toLowerCase() ?? null},
          ${input.personalPhone ?? null}, ${normalizePhoneDigits(input.personalPhone) || null},
          ${input.personalEmail ?? null}, ${catRows[0]?.id ?? null}::uuid, ${input.categoryKey.toUpperCase()}, ${isTeacher},
          ${input.employmentType}::"EmploymentType", ${input.joiningDate}::date, ${input.initialStatus}::"EmployeeLifecycleStatus",
          ${input.branchId}::uuid, ${input.departmentId ?? null}::uuid, ${input.designationId ?? null}::uuid,
          ${input.legacyCode ?? null}, ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "employee_profiles" ("id", "school_id", "employee_id")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid)
      `;

      await tx.$executeRaw`
        INSERT INTO "employment_records" (
          "id", "school_id", "employee_id", "employment_type", "branch_id", "department_id", "designation_id",
          "joining_date", "probation_period_months", "notice_period_days", "status", "created_by_user_id"
        )
        VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.employmentType}::"EmploymentType",
          ${input.branchId}::uuid, ${input.departmentId ?? null}::uuid, ${input.designationId ?? null}::uuid,
          ${input.joiningDate}::date, ${input.probationPeriodMonths}, ${input.noticePeriodDays}, 'ACTIVE', ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "employee_branch_assignments" ("id", "school_id", "employee_id", "branch_id", "is_primary", "effective_from", "status")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.branchId}::uuid, true, ${input.joiningDate}::date, 'ACTIVE')
      `;

      if (input.reportingManagerEmployeeId) {
        const links = await tx.$queryRaw<Array<{ employee_id: string; manager_employee_id: string }>>`
          SELECT "employee_id"::text, "manager_employee_id"::text
          FROM "employee_reporting_assignments"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
        `;
        const map = new Map(links.map((l) => [l.employee_id, l.manager_employee_id]));
        assertNoCircularHierarchy(map, employeeId, input.reportingManagerEmployeeId, "Reporting");

        await tx.$executeRaw`
          INSERT INTO "employee_reporting_assignments" (
            "id", "school_id", "employee_id", "manager_employee_id", "reporting_role", "effective_from", "is_active"
          )
          VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.reportingManagerEmployeeId}::uuid, 'REPORTING_MANAGER', ${input.joiningDate}::date, true)
        `;
      }

      if (isTeacher) {
        const tp = input.teacherProfile;
        await tx.$executeRaw`
          INSERT INTO "teacher_profiles" (
            "id", "school_id", "employee_id", "subject_expertise", "grade_levels", "certifications",
            "languages", "highest_qualification", "years_teaching_experience", "biography",
            "is_class_teacher_eligible", "is_academic_coordinator"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid,
            ${JSON.stringify(tp?.subjectExpertise ?? [])}::jsonb,
            ${JSON.stringify(tp?.gradeLevels ?? [])}::jsonb,
            ${JSON.stringify(tp?.certifications ?? [])}::jsonb,
            ${JSON.stringify(tp?.languages ?? [])}::jsonb,
            ${tp?.highestQualification ?? null},
            ${tp?.yearsTeachingExperience ?? 0},
            ${tp?.biography ?? null},
            ${tp?.isClassTeacherEligible ?? true},
            ${tp?.isAcademicCoordinator ?? false}
          )
        `;
      }

      for (const addr of input.addresses) {
        await tx.$executeRaw`
          INSERT INTO "employee_addresses" (
            "id", "school_id", "employee_id", "address_type", "line_1", "line_2", "city", "state_province", "postal_code", "country_code"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${addr.addressType},
            ${addr.line1}, ${addr.line2 ?? null}, ${addr.city}, ${addr.stateProvince}, ${addr.postalCode}, ${addr.countryCode}
          )
        `;
      }

      for (const ec of input.emergencyContacts) {
        await tx.$executeRaw`
          INSERT INTO "employee_emergency_contacts" ("id", "school_id", "employee_id", "contact_name", "relationship", "phone", "priority")
          VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${ec.contactName}, ${ec.relationship}, ${ec.phone}, ${ec.priority})
        `;
      }

      for (const qual of input.qualifications) {
        await tx.$executeRaw`
          INSERT INTO "employee_qualifications" (
            "id", "school_id", "employee_id", "qualification", "institution", "specialization", "completion_year", "grade_or_score", "document_asset_id"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${qual.qualification}, ${qual.institution},
            ${qual.specialization ?? null}, ${qual.completionYear}, ${qual.gradeOrScore ?? null}, ${qual.documentAssetId ?? null}::uuid
          )
        `;
      }

      for (const exp of input.experiences) {
        await tx.$executeRaw`
          INSERT INTO "employee_experiences" (
            "id", "school_id", "employee_id", "organization_name", "designation", "start_date", "end_date", "responsibilities_summary"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${exp.organizationName}, ${exp.designation},
            ${exp.startDate}::date, ${exp.endDate ?? null}::date, ${exp.responsibilitiesSummary ?? null}
          )
        `;
      }

      if (input.initialStatus === "ONBOARDING") {
        const onboardingId = randomUUID();
        await tx.$executeRaw`
          INSERT INTO "employee_onboardings" ("id", "school_id", "employee_id", "status")
          VALUES (${onboardingId}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, 'IN_PROGRESS')
        `;
        for (const task of DEFAULT_ONBOARDING_TASKS) {
          await tx.$executeRaw`
            INSERT INTO "employee_onboarding_tasks" ("id", "school_id", "onboarding_id", "task_key", "title", "owner_role")
            VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${onboardingId}::uuid, ${task.taskKey}, ${task.title}, ${task.ownerRole})
          `;
        }
      }

      if (input.initialCompensation) {
        const comp = input.initialCompensation;
        const breakdown = calculateCompensationBreakdownMinor(comp.components, comp.currency, comp.paymentFrequency);
        await tx.$executeRaw`
          INSERT INTO "employee_compensations" (
            "id", "school_id", "employee_id", "salary_structure_id", "effective_from", "effective_to",
            "payment_frequency", "currency", "earnings_total_minor", "deductions_total_minor",
            "employer_contrib_minor", "estimated_net_minor", "components_snapshot", "revision_reason",
            "status", "approved_by_user_id"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${comp.salaryStructureId ?? null}::uuid,
            ${comp.effectiveFrom}::date, ${comp.effectiveTo ?? null}::date,
            ${comp.paymentFrequency}, ${breakdown.currency},
            ${breakdown.earningsTotalMinor}, ${breakdown.deductionsTotalMinor}, ${breakdown.employerContribMinor},
            ${breakdown.estimatedNetMinor}, ${JSON.stringify(comp.components)}::jsonb, ${comp.revisionReason},
            'ACTIVE', ${scope.actorId}::uuid
          )
        `;
      }

      let accountLink: unknown = null;
      if (input.erpAccountInvite?.invite && input.erpAccountInvite.roleKey) {
        accountLink = await provisionEmployeeErpAccountInTx(
          tx,
          scope,
          { id: employeeId, first_name: input.firstName, last_name: input.lastName, official_email: input.officialEmail ?? null },
          { roleKey: input.erpAccountInvite.roleKey, branchIds: input.erpAccountInvite.branchIds },
        );
      }

      await tx.$executeRaw`
        INSERT INTO "employee_status_history" ("id", "school_id", "employee_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, NULL, ${input.initialStatus}::"EmployeeLifecycleStatus", ${input.joiningDate}::date, 'Initial employee registration', ${scope.actorId}::uuid)
      `;

      await commitOrReleaseEmployeeCapacityInTx(tx, scope.schoolId, reservationId, "COMMIT");

      await recordHrmsAudit(tx, scope, {
        action: "HRMS_EMPLOYEE_REGISTERED",
        entityType: "Employee",
        entityId: employeeId,
        metadata: { empCode: employeeCode, isTeacher, branchId: input.branchId },
      });

      return { id: employeeId, employeeCode, displayName, isTeacher, status: input.initialStatus, accountLink };
    },
  );

  if (invalidatedSchoolId) await invalidateHrmsWorkspaceCaches(invalidatedSchoolId);
  return created;
}

export async function getEmployeeFullProfile(employeeId: string) {
  return runHrmsTransaction("employees.view", async (tx, scope) => {
    const employee = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const canViewSensitive = scope.permissions.has("employees.view_sensitive");
    const canViewComp = scope.permissions.has("hr.compensation.view");
    const canViewBank = scope.permissions.has("hr.bank_details.view");
    const canViewPerf = scope.permissions.has("hr.performance.view");

    const [
      profile,
      teacherProfile,
      teacherAssignments,
      addresses,
      emergencyContacts,
      employmentRecords,
      contracts,
      qualifications,
      experiences,
      documents,
      accountLink,
      statusHistory,
      reportingManagers,
      onboardingTasks,
      compensations,
      bankDetails,
      performanceReviews,
      trainings,
      transfers,
      idCards,
      certificates,
      customFields,
    ] = await Promise.all([
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "blood_group", "nationality", "languages_spoken", "notes"
        FROM "employee_profiles" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `,
      employee.is_teacher
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT "subject_expertise", "grade_levels", "certifications", "languages",
                   "highest_qualification", "years_teaching_experience", "biography",
                   "is_class_teacher_eligible", "is_academic_coordinator", "linked_public_staff_profile_id"::text
            FROM "teacher_profiles" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
          `
        : Promise.resolve([]),
      employee.is_teacher
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT tca."id"::text, tca."academic_session_id"::text, s."name" AS "session_name",
                   tca."branch_id"::text, b."name" AS "branch_name", tca."class_name", tca."section_name",
                   tca."subject_name", tca."assignment_type", tca."status", tca."effective_from"::text
            FROM "teacher_class_assignments" tca
            LEFT JOIN "academic_sessions" s ON s."id" = tca."academic_session_id" AND s."school_id" = tca."school_id"
            LEFT JOIN "branches" b ON b."id" = tca."branch_id" AND b."school_id" = tca."school_id"
            WHERE tca."employee_id" = ${employeeId}::uuid AND tca."school_id" = ${scope.schoolId}::uuid
            ORDER BY tca."effective_from" DESC
          `
        : Promise.resolve([]),
      canViewSensitive
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT "id"::text, "address_type", "line_1", "line_2", "city", "state_province", "postal_code", "country_code"
            FROM "employee_addresses" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
          `
        : Promise.resolve([]),
      canViewSensitive
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT "id"::text, "contact_name", "relationship", "phone", "priority"
            FROM "employee_emergency_contacts" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
            ORDER BY "priority" ASC
          `
        : Promise.resolve([]),
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "employment_type"::text, "joining_date"::text, "probation_period_months",
               "confirmation_date"::text, "contract_start_date"::text, "contract_end_date"::text,
               "notice_period_days", "status", "is_rejoin"
        FROM "employment_records" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "contract_number", "contract_type"::text, "start_date"::text, "end_date"::text,
               "working_arrangement", "notice_period_days", "status"
        FROM "employment_contracts" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "start_date" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "qualification", "institution", "specialization", "completion_year", "grade_or_score"
        FROM "employee_qualifications" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "completion_year" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "organization_name", "designation", "start_date"::text, "end_date"::text, "responsibilities_summary"
        FROM "employee_experiences" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "start_date" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "category"::text, "title", "verification_status"::text, "expires_at"::text, "created_at"::text
        FROM "employee_documents"
        WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "is_archived" = false
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "user_id"::text, "membership_id"::text, "status", "updated_at"::text
        FROM "employee_account_links" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "from_status"::text, "to_status"::text, "effective_date"::text, "reason", "created_at"::text
        FROM "employee_status_history" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT r."id"::text, r."reporting_role", r."effective_from"::text,
               m."id"::text AS "manager_employee_id", m."employee_code" AS "manager_code", m."display_name" AS "manager_name"
        FROM "employee_reporting_assignments" r
        INNER JOIN "employees" m ON m."id" = r."manager_employee_id" AND m."school_id" = r."school_id"
        WHERE r."employee_id" = ${employeeId}::uuid AND r."school_id" = ${scope.schoolId}::uuid AND r."is_active" = true
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT t."id"::text, t."task_key", t."title", t."owner_role", t."is_completed", t."evidence_note", t."completed_at"::text
        FROM "employee_onboardings" o
        INNER JOIN "employee_onboarding_tasks" t ON t."onboarding_id" = o."id" AND t."school_id" = o."school_id"
        WHERE o."employee_id" = ${employeeId}::uuid AND o."school_id" = ${scope.schoolId}::uuid
      `,
      canViewComp
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT "id"::text, "effective_from"::text, "effective_to"::text, "payment_frequency", "currency",
                   "earnings_total_minor", "deductions_total_minor", "employer_contrib_minor", "estimated_net_minor",
                   "components_snapshot", "revision_reason", "status", "created_at"::text
            FROM "employee_compensations"
            WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
            ORDER BY "effective_from" DESC
          `
        : Promise.resolve(null),
      canViewBank
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT "id"::text, "account_holder_name", "bank_name", "account_last4", "routing_last4", "verification_status", "updated_at"::text
            FROM "employee_bank_details"
            WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
          `
        : Promise.resolve(null),
      canViewPerf
        ? tx.$queryRaw<Array<Record<string, unknown>>>`
            SELECT "id"::text, "review_period_label", "overall_rating", "status"::text, "acknowledged_at"::text, "created_at"::text
            FROM "employee_performance_reviews"
            WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
            ORDER BY "created_at" DESC
          `
        : Promise.resolve(null),
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "title", "category", "organizer", "start_date"::text, "end_date"::text, "completion_status"
        FROM "employee_trainings" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "start_date" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "action_kind", "effective_date"::text, "reason", "created_at"::text
        FROM "employee_transfers" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "effective_date" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "card_number", "qr_reference_code", "status", "issued_at"::text, "expires_at"::text
        FROM "employee_identity_cards" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "issued_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT "id"::text, "certificate_type"::text, "certificate_number", "status", "issued_date"::text
        FROM "employee_certificates" WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
        ORDER BY "created_at" DESC
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT d."field_key", d."label", d."field_type", d."is_sensitive", v."value_payload"
        FROM "employee_custom_field_values" v
        INNER JOIN "employee_custom_field_definitions" d ON d."id" = v."field_definition_id" AND d."school_id" = v."school_id"
        WHERE v."employee_id" = ${employeeId}::uuid AND v."school_id" = ${scope.schoolId}::uuid
          AND (${canViewSensitive} OR d."is_sensitive" = false)
      `,
    ]);

    const rawProfile = profile[0] ?? null;
    const sanitizedProfile = rawProfile
      ? {
          nationality: rawProfile.nationality ?? null,
          languages_spoken: rawProfile.languages_spoken ?? null,
          blood_group: canViewSensitive ? (rawProfile.blood_group ?? null) : null,
          notes: canViewSensitive ? (rawProfile.notes ?? null) : null,
        }
      : null;

    return {
      employee,
      profile: sanitizedProfile,
      teacherProfile: teacherProfile[0] ?? null,
      teacherAssignments,
      addresses,
      emergencyContacts,
      employmentRecords,
      contracts,
      qualifications,
      experiences,
      documents,
      accountLink: accountLink[0] ?? null,
      statusHistory,
      reportingManagers,
      onboardingTasks,
      compensations,
      bankDetails: bankDetails?.[0] ?? null,
      performanceReviews,
      trainings,
      transfers,
      idCards,
      certificates,
      customFields,
      // Explicitly communicate future unimplemented phases rather than returning fake numbers
      moduleStates: {
        attendance: { status: "UNAVAILABLE", reason: "Daily attendance tracking begins in Phase 20." },
        leave: { status: "UNAVAILABLE", reason: "Leave balances and approvals begin in Phase 20." },
        payroll: { status: "UNAVAILABLE", reason: "Payroll disbursement and payslips begin in Phase 21." },
      },
    };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function transitionEmployeeLifecycleStatus(employeeId: string, rawInput: unknown) {
  const parsed = employeeLifecycleTransitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid lifecycle status transition.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  let schoolIdToClear = "";

  const result = await runHrmsTransaction("employees.update", async (tx, scope) => {
    schoolIdToClear = scope.schoolId;
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    if (!isValidEmployeeLifecycleTransition(emp.status, input.toStatus)) {
      throw new HrmsServiceError(`Transition from ${emp.status} to ${input.toStatus} is not allowed.`, 409, "INVALID_TRANSITION");
    }

    await tx.$executeRaw`
      UPDATE "employees"
      SET "status" = ${input.toStatus}::"EmployeeLifecycleStatus",
          "archived_at" = ${input.toStatus === "ARCHIVED" ? new Date() : null},
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    await tx.$executeRaw`
      INSERT INTO "employee_status_history" ("id", "school_id", "employee_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id")
      VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${emp.status}::"EmployeeLifecycleStatus", ${input.toStatus}::"EmployeeLifecycleStatus", ${input.effectiveDate}::date, ${input.reason}, ${scope.actorId}::uuid)
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_EMPLOYEE_STATUS_CHANGED",
      entityType: "Employee",
      entityId: employeeId,
      metadata: { empCode: emp.employee_code, fromStatus: emp.status, toStatus: input.toStatus },
    });

    return { employeeId, fromStatus: emp.status, toStatus: input.toStatus };
  });

  if (schoolIdToClear) await invalidateHrmsWorkspaceCaches(schoolIdToClear);
  return result;
}

export async function addTeacherClassAssignmentFoundation(employeeId: string, rawInput: unknown) {
  const parsed = teacherClassAssignmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid teacher assignment foundation payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("teachers.manage_assignments", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    if (!emp.is_teacher) {
      throw new HrmsServiceError("Class/subject assignments require an employee flagged as teacher.", 400, "NOT_A_TEACHER");
    }
    assertEmployeeBranchAuthorized(scope, input.branchId);
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "teacher_class_assignments" (
        "id", "school_id", "employee_id", "academic_session_id", "branch_id",
        "class_name", "section_name", "subject_name", "assignment_type", "status", "effective_from", "effective_to"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.academicSessionId}::uuid, ${input.branchId}::uuid,
        ${input.className}, ${input.sectionName ?? null}, ${input.subjectName ?? null},
        ${input.assignmentType}, ${input.status}, ${input.effectiveFrom}::date, ${input.effectiveTo ?? null}::date
      )
      RETURNING "id"::text, "class_name", "section_name", "subject_name", "assignment_type", "status"
    `;
    return rows[0];
  });
}

export async function createPublicTeacherCmsDraft(employeeId: string) {
  return runHrmsTransaction("teachers.manage", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    if (!isTeacherEligibleForPublicCmsProfile({ isTeacher: emp.is_teacher, lifecycleStatus: emp.status })) {
      throw new HrmsServiceError("Only active teachers may be proposed for the school public directory.", 409, "TEACHER_NOT_ACTIVE");
    }

    const tpRows = await tx.$queryRaw<
      Array<{ highest_qualification: string | null; subject_expertise: string[]; biography: string | null; linked_public_staff_profile_id: string | null }>
    >`
      SELECT "highest_qualification", "subject_expertise", "biography", "linked_public_staff_profile_id"::text
      FROM "teacher_profiles"
      WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const tp = tpRows[0];

    const publicId = tp?.linked_public_staff_profile_id ?? randomUUID();
    const specText = Array.isArray(tp?.subject_expertise) ? tp.subject_expertise.join(", ") : null;

    // Strictly exports ONLY approved non-PII public fields as DRAFT for CMS review (zero salary/bank/phone/address)
    await tx.$executeRaw`
      INSERT INTO "public_staff_profiles" (
        "id", "school_id", "branch_id", "profile_group", "display_name", "designation", "department",
        "subject_specialization", "qualifications", "biography", "linked_employee_ref", "status"
      )
      VALUES (
        ${publicId}::uuid, ${scope.schoolId}::uuid, ${emp.current_branch_id}::uuid, 'TEACHERS',
        ${emp.display_name}, ${emp.designation_name ?? "Teacher"}, ${emp.department_name ?? "Academics"},
        ${specText}, ${tp?.highest_qualification ?? null}, ${tp?.biography ?? null},
        ${employeeId}, 'DRAFT'::"CmsContentStatus"
      )
      ON CONFLICT ("id")
      DO UPDATE SET
        "display_name" = ${emp.display_name},
        "designation" = ${emp.designation_name ?? "Teacher"},
        "department" = ${emp.department_name ?? "Academics"},
        "subject_specialization" = ${specText},
        "qualifications" = ${tp?.highest_qualification ?? null},
        "biography" = ${tp?.biography ?? null},
        "status" = 'DRAFT'::"CmsContentStatus"
    `.catch(() => undefined);

    await tx.$executeRaw`
      UPDATE "teacher_profiles"
      SET "linked_public_staff_profile_id" = ${publicId}::uuid
      WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    return { publicProfileId: publicId, status: "DRAFT" };
  });
}

export async function createOrRenewEmploymentContract(employeeId: string, rawInput: unknown) {
  const parsed = employmentContractInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid contract details.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.contracts.manage", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const seqNum = await allocateHrmsSequence(tx, scope, {
      seriesKey: "HRMS_CONTRACT",
      prefix: "CTR",
      padding: 6,
    });
    const contractNumber = `CTR-${new Date().getFullYear()}-${String(seqNum).padStart(5, "0")}`;

    if (input.renewedFromId) {
      await tx.$executeRaw`
        UPDATE "employment_contracts"
        SET "status" = 'RENEWED', "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${input.renewedFromId}::uuid AND "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }

    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employment_contracts" (
        "id", "school_id", "employee_id", "contract_number", "contract_type", "start_date", "end_date",
        "probation_terms", "working_arrangement", "notice_period_days", "compensation_summary",
        "signed_document_asset_id", "renewed_from_id", "created_by_user_id"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${contractNumber}, ${input.contractType}::"EmploymentType",
        ${input.startDate}::date, ${input.endDate ?? null}::date, ${input.probationTerms ?? null},
        ${input.workingArrangement}, ${input.noticePeriodDays}, ${input.compensationSummary ?? null},
        ${input.signedDocumentAssetId ?? null}::uuid, ${input.renewedFromId ?? null}::uuid, ${scope.actorId}::uuid
      )
      RETURNING "id"::text, "contract_number", "contract_type"::text, "start_date"::text, "end_date"::text, "status"
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_CONTRACT_CREATED",
      entityType: "EmploymentContract",
      entityId: id,
      metadata: { empCode: emp.employee_code, contractNumber },
    });

    return rows[0];
  });
}

function mapEmpDocCategoryToBucket(category: EmployeeDocumentCategory): EmployeePrivateBucket {
  switch (category) {
    case "PROFILE_PHOTO":
      return "profile";
    case "QUALIFICATION":
      return "qualifications";
    case "EXPERIENCE":
      return "experience";
    case "EMPLOYMENT":
    case "OTHER":
      return "employment";
    case "CONTRACT":
      return "contracts";
    case "IDENTITY":
      return "identity";
    case "COMPENSATION":
      return "compensation";
    case "CERTIFICATE":
      return "certificates";
  }
}

export async function uploadEmployeePrivateDocument(input: {
  employeeId: string;
  category: string;
  title: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  expiresAt?: string | null;
}) {
  if (!employeeDocumentCategories.includes(input.category as EmployeeDocumentCategory)) {
    throw new HrmsServiceError("Unsupported employee document category.", 400, "INVALID_CATEGORY");
  }
  const category = input.category as EmployeeDocumentCategory;
  const isPhoto = category === "PROFILE_PHOTO";

  if (isPhoto && !ALLOWED_PHOTO_MIMES.has(input.mimeType)) {
    throw new HrmsServiceError("Employee portrait must be JPEG, PNG, or WEBP.", 400, "UNSUPPORTED_MEDIA_TYPE");
  }
  if (!ALLOWED_EMP_DOC_MIMES.has(input.mimeType)) {
    throw new HrmsServiceError("Only PDF, JPEG, PNG, and WEBP employee files are allowed.", 400, "UNSUPPORTED_MEDIA_TYPE");
  }

  try {
    assertUploadSize(input.bytes.byteLength, isPhoto ? MAX_PHOTO_MB : MAX_EMP_DOC_MB);
  } catch (err) {
    throw new HrmsServiceError(err instanceof Error ? err.message : "File exceeds allowed limit.", 400, "INVALID_FILE_SIZE");
  }

  const sig = inspectUploadedFileSignature(input.mimeType, input.bytes);
  if (!sig.valid) {
    throw new HrmsServiceError(sig.reason ?? "Uploaded file failed signature verification.", 400, "INVALID_FILE_SIGNATURE");
  }

  return runHrmsTransaction("employees.manage_documents", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, input.employeeId);
    const bucket = mapEmpDocCategoryToBucket(category);
    const { storageKey } = await writeHrmsPrivateFile(tx, scope.schoolId, input.employeeId, bucket, input.bytes);
    const safeName = `${Date.now()}-${sanitizeFilename(input.fileName)}`;
    const storageRelativePath = storageKey;
    const assetId = randomUUID();
    const docId = randomUUID();

    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "branch_id", "category", "visibility", "storage_key",
        "original_filename", "mime_type", "byte_size", "uploaded_by_user_id"
      )
      VALUES (
        ${assetId}::uuid, ${scope.schoolId}::uuid, ${emp.current_branch_id}::uuid,
        ${emp.is_teacher ? "TEACHERS" : "STAFF"}::"FileCategory", 'PRIVATE'::"FileVisibility",
        ${storageRelativePath}, ${safeName}, ${input.mimeType}, ${input.bytes.byteLength}, ${scope.actorId}::uuid
      )
    `;

    await tx.$executeRaw`
      INSERT INTO "employee_documents" (
        "id", "school_id", "employee_id", "category", "title", "file_asset_id",
        "expires_at", "uploaded_by_user_id"
      )
      VALUES (
        ${docId}::uuid, ${scope.schoolId}::uuid, ${input.employeeId}::uuid,
        ${category}::"EmployeeDocumentCategory", ${input.title}, ${assetId}::uuid,
        ${input.expiresAt ?? null}::date, ${scope.actorId}::uuid
      )
    `;

    if (isPhoto) {
      await tx.$executeRaw`
        UPDATE "employees" SET "photo_asset_id" = ${assetId}::uuid, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${input.employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;
    }

    return { documentId: docId, fileAssetId: assetId, category, byteSize: input.bytes.byteLength };
  });
}

export async function verifyEmployeeDocumentRecord(documentId: string, rawInput: unknown) {
  const parsed = employeeDocumentVerifySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Document verification payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("employees.verify_documents", async (tx, scope) => {
    const docs = await tx.$queryRaw<Array<{ id: string; employee_id: string }>>`
      SELECT "id"::text, "employee_id"::text FROM "employee_documents"
      WHERE "id" = ${documentId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const doc = docs[0];
    if (!doc) throw new HrmsServiceError("Employee document not found.", 404, "DOCUMENT_NOT_FOUND");
    await loadAuthorizedEmployeeRowInTx(tx, scope, doc.employee_id);

    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      UPDATE "employee_documents"
      SET "verification_status" = ${input.verificationStatus}::"EmployeeDocumentVerificationStatus",
          "verified_by_user_id" = ${scope.actorId}::uuid,
          "verified_at" = CURRENT_TIMESTAMP,
          "verification_notes" = ${input.verificationNotes ?? null},
          "rejection_reason" = ${input.rejectionReason ?? null},
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${documentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      RETURNING "id"::text, "verification_status"::text, "verified_at"::text
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_DOCUMENT_VERIFIED",
      entityType: "EmployeeDocument",
      entityId: documentId,
      metadata: { empId: doc.employee_id, verStatus: input.verificationStatus },
    });

    return rows[0];
  });
}

export async function downloadPrivateEmployeeDocument(documentId: string) {
  return runHrmsTransaction("employees.manage_documents", async (tx, scope) => {
    const rows = await tx.$queryRaw<
      Array<{ employee_id: string; storage_key: string; original_filename: string; mime_type: string }>
    >`
      SELECT d."employee_id"::text, f."storage_key", f."original_filename", f."mime_type"
      FROM "employee_documents" d
      INNER JOIN "file_assets" f ON f."id" = d."file_asset_id" AND f."school_id" = d."school_id"
      WHERE d."id" = ${documentId}::uuid AND d."school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) throw new HrmsServiceError("Employee document not found.", 404, "DOCUMENT_NOT_FOUND");
    await loadAuthorizedEmployeeRowInTx(tx, scope, row.employee_id);

    const filePath = resolveSafeStoragePath(getStorageRoot(), ...row.storage_key.split("/"));
    const bytes = await readFile(filePath).catch(() => null);
    if (!bytes) throw new HrmsServiceError("Private employee file not found on storage volume.", 404, "FILE_MISSING");

    return { fileName: row.original_filename, mimeType: row.mime_type, buffer: bytes };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function provisionEmployeeErpAccount(employeeId: string, rawInput: unknown) {
  const parsed = employeeAccountProvisionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid ERP account provisioning payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("employees.manage_accounts", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    return provisionEmployeeErpAccountInTx(tx, scope, emp, input);
  });
}
