import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { getPrismaClient } from "@arclivo/database/client";
import {
  calculateCompensationBreakdownMinor,
  compensationAssignmentInputSchema,
  DEFAULT_EXIT_CLEARANCE_ITEMS,
  decryptSensitiveBankField,
  employeeBankDetailsInputSchema,
  employeeCertificateIssueSchema,
  employeeIdCardIssueSchema,
  employeeSeparationInputSchema,
  employeeTransferPromotionSchema,
  encryptSensitiveBankField,
  exitClearanceUpdateSchema,
  extractLast4Digits,
  generateEmployeeCertificatePdf,
  generateEmployeeIdCardsPdf,
  hasOverlappingCompensationPeriod,
  maskBankAccountNumber,
  performanceReviewInputSchema,
  salaryStructureInputSchema,
  trainingRecordInputSchema,
  type EmployeeCertificateSnapshot,
  type EmployeeLifecycleStatus,
} from "@arclivo/hrms";
import {
  getStorageRoot,
  resolveSafeStoragePath,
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
} from "./hrms-auth";
import { getHrmsCapacitySnapshotInTx } from "./hrms-capacity";
import { loadAuthorizedEmployeeRowInTx } from "./hrms-employee.service";

const qrVerifyRateLimiter = new Map<string, { count: number; resetAt: number }>();

export async function listSalaryStructures() {
  return runHrmsTransaction("hr.compensation.view", async (tx, scope) => {
    const items = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT "id"::text, "code", "name", "payment_frequency", "currency", "components", "is_active", "updated_at"::text
      FROM "salary_structures"
      WHERE "school_id" = ${scope.schoolId}::uuid
      ORDER BY "name" ASC
    `;
    return {
      items,
      note: "Salary structures define configured templates only. Actual payroll runs belong to Phase 21.",
    };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function createSalaryStructure(rawInput: unknown) {
  const parsed = salaryStructureInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid salary structure payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const breakdown = calculateCompensationBreakdownMinor(input.components, input.currency, input.paymentFrequency);

  return runHrmsTransaction("hr.compensation.manage", async (tx, scope) => {
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "salary_structures" ("id", "school_id", "code", "name", "payment_frequency", "currency", "components", "is_active")
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.code.toUpperCase()}, ${input.name},
        ${input.paymentFrequency}, ${breakdown.currency}, ${JSON.stringify(input.components)}::jsonb, ${input.isActive}
      )
      RETURNING "id"::text, "code", "name", "payment_frequency", "currency"
    `;
    return { structure: rows[0], estimatedBreakdown: breakdown };
  });
}

function minusOneDayIso(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export async function assignEmployeeCompensation(employeeId: string, rawInput: unknown) {
  const parsed = compensationAssignmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid compensation assignment payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const breakdown = calculateCompensationBreakdownMinor(input.components, input.currency, input.paymentFrequency);

  return runHrmsTransaction("hr.compensation.manage", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);

    const existing = await tx.$queryRaw<
      Array<{ id: string; effective_from: string; effective_to: string | null; status: string }>
    >`
      SELECT "id"::text, "effective_from"::text, "effective_to"::text, "status"
      FROM "employee_compensations"
      WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      ORDER BY "effective_from" DESC
    `;

    // Close out open-ended prior ACTIVE period safely if new effectiveFrom is strictly after prior effectiveFrom
    for (const prev of existing) {
      if (prev.status === "ACTIVE" && !prev.effective_to && input.effectiveFrom > prev.effective_from) {
        const closedDate = minusOneDayIso(input.effectiveFrom);
        await tx.$executeRaw`
          UPDATE "employee_compensations"
          SET "status" = 'SUPERSEDED', "effective_to" = ${closedDate}::date
          WHERE "id" = ${prev.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
        prev.status = "SUPERSEDED";
        prev.effective_to = closedDate;
      }
    }

    if (
      hasOverlappingCompensationPeriod(
        existing.map((e) => ({ id: e.id, effectiveFrom: e.effective_from, effectiveTo: e.effective_to, status: e.status })),
        input.effectiveFrom,
        input.effectiveTo,
      )
    ) {
      throw new HrmsServiceError(
        "Compensation period overlaps an existing effective salary record.",
        409,
        "COMPENSATION_PERIOD_OVERLAP",
      );
    }

    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employee_compensations" (
        "id", "school_id", "employee_id", "salary_structure_id", "effective_from", "effective_to",
        "payment_frequency", "currency", "earnings_total_minor", "deductions_total_minor",
        "employer_contrib_minor", "estimated_net_minor", "components_snapshot", "revision_reason",
        "status", "approved_by_user_id"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.salaryStructureId ?? null}::uuid,
        ${input.effectiveFrom}::date, ${input.effectiveTo ?? null}::date,
        ${input.paymentFrequency}, ${breakdown.currency},
        ${breakdown.earningsTotalMinor}, ${breakdown.deductionsTotalMinor}, ${breakdown.employerContribMinor},
        ${breakdown.estimatedNetMinor}, ${JSON.stringify(input.components)}::jsonb, ${input.revisionReason},
        'ACTIVE', ${scope.actorId}::uuid
      )
      RETURNING "id"::text, "effective_from"::text, "earnings_total_minor", "estimated_net_minor", "currency"
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_COMPENSATION_REVISED",
      entityType: "EmployeeCompensation",
      entityId: id,
      metadata: { empCode: emp.employee_code, effectiveFrom: input.effectiveFrom, currency: breakdown.currency },
    });

    return { record: rows[0], breakdown };
  });
}

export async function upsertEmployeeBankDetails(employeeId: string, rawInput: unknown) {
  const parsed = employeeBankDetailsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid employee bank details payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const encryptedAcct = encryptSensitiveBankField(input.accountNumber);
  const encryptedRouting = encryptSensitiveBankField(input.routingCode);
  const acctLast4 = extractLast4Digits(input.accountNumber);
  const routingLast4 = extractLast4Digits(input.routingCode);

  return runHrmsTransaction("hr.bank_details.manage", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employee_bank_details" (
        "id", "school_id", "employee_id", "account_holder_name", "bank_name",
        "account_number_encrypted", "account_last4", "routing_code_encrypted", "routing_last4",
        "verification_status", "updated_by_user_id"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.accountHolderName}, ${input.bankName},
        ${encryptedAcct}, ${acctLast4}, ${encryptedRouting}, ${routingLast4},
        ${input.verificationStatus}, ${scope.actorId}::uuid
      )
      ON CONFLICT ("school_id", "employee_id")
      DO UPDATE SET
        "account_holder_name" = ${input.accountHolderName},
        "bank_name" = ${input.bankName},
        "account_number_encrypted" = ${encryptedAcct},
        "account_last4" = ${acctLast4},
        "routing_code_encrypted" = ${encryptedRouting},
        "routing_last4" = ${routingLast4},
        "verification_status" = ${input.verificationStatus},
        "updated_by_user_id" = ${scope.actorId}::uuid,
        "updated_at" = CURRENT_TIMESTAMP
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_BANK_DETAILS_UPDATED",
      entityType: "EmployeeBankDetail",
      entityId: employeeId,
      metadata: { empCode: emp.employee_code, last4: acctLast4 },
    });

    return {
      employeeId,
      accountHolderName: input.accountHolderName,
      bankName: input.bankName,
      maskedAccountNumber: maskBankAccountNumber(acctLast4),
      maskedRoutingCode: maskBankAccountNumber(routingLast4),
      verificationStatus: input.verificationStatus,
    };
  });
}

export async function getMaskedEmployeeBankDetails(employeeId: string, revealFull = false) {
  return runHrmsTransaction("hr.bank_details.view", async (tx, scope) => {
    await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const rows = await tx.$queryRaw<
      Array<{
        account_holder_name: string;
        bank_name: string;
        account_number_encrypted: string;
        account_last4: string;
        routing_code_encrypted: string;
        routing_last4: string;
        verification_status: string;
        updated_at: string;
      }>
    >`
      SELECT "account_holder_name", "bank_name", "account_number_encrypted", "account_last4",
             "routing_code_encrypted", "routing_last4", "verification_status", "updated_at"::text
      FROM "employee_bank_details"
      WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) return null;

    let revealedAccount: string | undefined;
    if (revealFull) {
      if (!scope.permissions.has("hr.bank_details.manage")) {
        throw new HrmsServiceError("Revealing full bank details requires manage permission.", 403, "FORBIDDEN");
      }
      revealedAccount = decryptSensitiveBankField(row.account_number_encrypted);
      await recordHrmsAudit(tx, scope, {
        action: "HRMS_BANK_DETAILS_DECRYPTED",
        entityType: "EmployeeBankDetail",
        entityId: employeeId,
        metadata: { empId: employeeId, last4: row.account_last4 },
      });
    }

    return {
      accountHolderName: row.account_holder_name,
      bankName: row.bank_name,
      maskedAccountNumber: maskBankAccountNumber(row.account_last4),
      maskedRoutingCode: maskBankAccountNumber(row.routing_last4),
      accountLast4: row.account_last4,
      verificationStatus: row.verification_status,
      updatedAt: row.updated_at,
      ...(revealedAccount ? { decryptedAccountNumber: revealedAccount } : {}),
    };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function createOrSavePerformanceReview(employeeId: string, rawInput: unknown) {
  const parsed = performanceReviewInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid performance review payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const avgRating =
    input.criteriaScores.reduce((acc, item) => acc + item.score, 0) / Math.max(1, input.criteriaScores.length);

  return runHrmsTransaction("hr.performance.review", async (tx, scope) => {
    await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employee_performance_reviews" (
        "id", "school_id", "employee_id", "review_period_label", "reviewer_user_id",
        "criteria_scores", "goals", "overall_rating", "reviewer_comments", "development_plan", "status"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.reviewPeriodLabel}, ${scope.actorId}::uuid,
        ${JSON.stringify(input.criteriaScores)}::jsonb, ${JSON.stringify(input.goals)}::jsonb,
        ${Number(avgRating.toFixed(2))}, ${input.reviewerComments ?? null}, ${input.developmentPlan ?? null},
        ${input.status}::"PerformanceReviewStatus"
      )
      RETURNING "id"::text, "review_period_label", "overall_rating", "status"::text
    `;
    return rows[0];
  });
}

export async function recordEmployeeTraining(employeeId: string, rawInput: unknown) {
  const parsed = trainingRecordInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid training record payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.training.manage", async (tx, scope) => {
    await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const id = randomUUID();
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      INSERT INTO "employee_trainings" (
        "id", "school_id", "employee_id", "title", "category", "organizer",
        "start_date", "end_date", "completion_status", "cost_estimate_summary"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.title}, ${input.category}, ${input.organizer},
        ${input.startDate}::date, ${input.endDate ?? null}::date, ${input.completionStatus}, ${input.costEstimateSummary ?? null}
      )
      RETURNING "id"::text, "title", "category", "completion_status"
    `;
    return rows[0];
  });
}

export async function executeEmployeeTransferOrPromotion(employeeId: string, rawInput: unknown) {
  const parsed = employeeTransferPromotionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid transfer or promotion payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const requiredPerm = input.actionKind === "PROMOTION" ? "hr.promotions.manage" : "hr.transfers.manage";
  let clearSchoolId = "";

  const res = await runHrmsTransaction(requiredPerm, async (tx, scope) => {
    clearSchoolId = scope.schoolId;
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    if (input.toBranchId) assertEmployeeBranchAuthorized(scope, input.toBranchId);

    const nextBranchId = input.toBranchId ?? emp.current_branch_id;
    const nextDeptId = input.toDepartmentId ?? emp.current_department_id;
    const nextDesigId = input.toDesignationId ?? emp.current_designation_id;

    // Update master placement ONLY — NEVER auto-grants elevated RBAC roles!
    await tx.$executeRaw`
      UPDATE "employees"
      SET "current_branch_id" = ${nextBranchId}::uuid,
          "current_department_id" = ${nextDeptId}::uuid,
          "current_designation_id" = ${nextDesigId}::uuid,
          "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
    `;

    if (input.toBranchId && input.toBranchId !== emp.current_branch_id) {
      await tx.$executeRaw`
        UPDATE "employee_branch_assignments"
        SET "status" = 'COMPLETED', "effective_to" = ${input.effectiveDate}::date
        WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "status" = 'ACTIVE'
      `;
      await tx.$executeRaw`
        INSERT INTO "employee_branch_assignments" ("id", "school_id", "employee_id", "branch_id", "is_primary", "effective_from", "status")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.toBranchId}::uuid, true, ${input.effectiveDate}::date, 'ACTIVE')
      `;
    }

    const transferId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employee_transfers" (
        "id", "school_id", "employee_id", "action_kind",
        "from_branch_id", "to_branch_id", "from_department_id", "to_department_id",
        "from_designation_id", "to_designation_id", "effective_date", "reason", "approved_by_user_id"
      )
      VALUES (
        ${transferId}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.actionKind},
        ${emp.current_branch_id}::uuid, ${nextBranchId}::uuid,
        ${emp.current_department_id}::uuid, ${nextDeptId}::uuid,
        ${emp.current_designation_id}::uuid, ${nextDesigId}::uuid,
        ${input.effectiveDate}::date, ${input.reason}, ${scope.actorId}::uuid
      )
    `;

    await recordHrmsAudit(tx, scope, {
      action: input.actionKind === "PROMOTION" ? "HRMS_EMPLOYEE_PROMOTED" : "HRMS_EMPLOYEE_TRANSFERRED",
      entityType: "EmployeeTransfer",
      entityId: transferId,
      metadata: { empCode: emp.employee_code, actionKind: input.actionKind, toBranchId: nextBranchId },
    });

    return { transferId, employeeId, branchId: nextBranchId, departmentId: nextDeptId, designationId: nextDesigId };
  });

  if (clearSchoolId) await invalidateHrmsWorkspaceCaches(clearSchoolId);
  return res;
}

export async function initiateEmployeeSeparation(employeeId: string, rawInput: unknown) {
  const parsed = employeeSeparationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid separation request.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  const requiredPerm = input.finalizeAccessRevocationNow ? "hr.separation.approve" : "hr.separation.manage";

  return runHrmsTransaction(requiredPerm, async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const sepId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employee_separations" (
        "id", "school_id", "employee_id", "separation_type", "notice_date", "last_working_date", "reason", "status", "approved_by_user_id"
      )
      VALUES (
        ${sepId}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.separationType},
        ${input.noticeDate}::date, ${input.lastWorkingDate}::date, ${input.reason},
        'IN_CLEARANCE', ${input.finalizeAccessRevocationNow ? scope.actorId : null}::uuid
      )
    `;

    for (const item of DEFAULT_EXIT_CLEARANCE_ITEMS) {
      await tx.$executeRaw`
        INSERT INTO "employee_exit_clearances" ("id", "school_id", "separation_id", "item_key", "title", "status", "note")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${sepId}::uuid, ${item.itemKey}, ${item.title}, 'PENDING', ${item.note})
      `;
    }

    if (input.finalizeAccessRevocationNow) {
      const targetLifecycle: EmployeeLifecycleStatus =
        input.separationType === "TERMINATION"
          ? "TERMINATED"
          : input.separationType === "RETIREMENT"
            ? "RETIRED"
            : input.separationType === "CONTRACT_ENDED"
              ? "CONTRACT_ENDED"
              : "RESIGNED";
      await revokeEmployeeSchoolAccessOnSeparationInTx(tx, scope, emp, sepId, targetLifecycle, input.lastWorkingDate, input.reason);
    }

    return { separationId: sepId, employeeId, accessRevoked: input.finalizeAccessRevocationNow };
  });
}

async function revokeEmployeeSchoolAccessOnSeparationInTx(
  tx: Parameters<Parameters<typeof runHrmsTransaction>[1]>[0],
  scope: { schoolId: string; actorId: string; actorMembershipId: string },
  emp: { id: string; employee_code: string; status: EmployeeLifecycleStatus },
  separationId: string,
  targetStatus: EmployeeLifecycleStatus,
  effectiveDate: string,
  reason: string,
) {
  const { schoolId, actorId } = scope;
  await tx.$executeRaw`
    UPDATE "employees" SET "status" = ${targetStatus}::"EmployeeLifecycleStatus", "updated_at" = CURRENT_TIMESTAMP
    WHERE "id" = ${emp.id}::uuid AND "school_id" = ${schoolId}::uuid
  `;

  await tx.$executeRaw`
    INSERT INTO "employee_status_history" ("id", "school_id", "employee_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, ${emp.id}::uuid, ${emp.status}::"EmployeeLifecycleStatus", ${targetStatus}::"EmployeeLifecycleStatus", ${effectiveDate}::date, ${reason}, ${actorId}::uuid)
  `;

  await tx.$executeRaw`
    UPDATE "employee_identity_cards"
    SET "status" = 'REVOKED', "revoked_at" = CURRENT_TIMESTAMP, "revocation_reason" = 'Employee separation finalized'
    WHERE "employee_id" = ${emp.id}::uuid AND "school_id" = ${schoolId}::uuid AND "status" = 'ACTIVE'
  `;

  // Scoped tenant access revocation ONLY: revokes membership + role/branch links + active sessions for THIS schoolId ONLY
  const accountLinks = await tx.$queryRaw<Array<{ id: string; membership_id: string; user_id: string }>>`
    SELECT "id"::text, "membership_id"::text, "user_id"::text
    FROM "employee_account_links"
    WHERE "employee_id" = ${emp.id}::uuid AND "school_id" = ${schoolId}::uuid
    LIMIT 1
  `;

  if (accountLinks[0]) {
    const { membership_id: membershipId, user_id: userId } = accountLinks[0];
    await tx.$executeRaw`
      UPDATE "employee_account_links" SET "status" = 'REVOKED', "updated_at" = CURRENT_TIMESTAMP
      WHERE "employee_id" = ${emp.id}::uuid AND "school_id" = ${schoolId}::uuid
    `;
    await tx.$executeRaw`
      UPDATE "school_memberships" SET "status" = 'REVOKED'::"MembershipStatus", "updated_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${membershipId}::uuid AND "school_id" = ${schoolId}::uuid
    `;
    await tx.$executeRaw`
      UPDATE "sessions"
      SET "revoked_at" = CURRENT_TIMESTAMP
      WHERE "user_id" = ${userId}::uuid AND "active_school_id" = ${schoolId}::uuid AND "revoked_at" IS NULL
    `.catch(() => undefined);
  }

  await tx.$executeRaw`
    UPDATE "employee_separations"
    SET "status" = 'COMPLETED', "access_revoked_at" = CURRENT_TIMESTAMP, "approved_by_user_id" = ${actorId}::uuid
    WHERE "id" = ${separationId}::uuid AND "school_id" = ${schoolId}::uuid
  `;

  await tx.$executeRaw`
    UPDATE "employee_exit_clearances"
    SET "status" = 'CLEARED', "cleared_by_user_id" = ${actorId}::uuid, "cleared_at" = CURRENT_TIMESTAMP
    WHERE "separation_id" = ${separationId}::uuid AND "school_id" = ${schoolId}::uuid
      AND "item_key" IN ('ID_CARD_RETURN', 'IT_ERP_ACCESS')
  `;

  await recordHrmsAudit(tx, scope, {
    action: "HRMS_SEPARATION_ACCESS_REVOKED",
    entityType: "EmployeeSeparation",
    entityId: separationId,
    metadata: { empCode: emp.employee_code, toStatus: targetStatus },
  });
}

export async function updateExitClearanceChecklistItem(clearanceId: string, rawInput: unknown) {
  const parsed = exitClearanceUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid clearance item update.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.separation.manage", async (tx, scope) => {
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      UPDATE "employee_exit_clearances"
      SET "status" = ${input.status},
          "note" = COALESCE(${input.note ?? null}, "note"),
          "cleared_by_user_id" = ${scope.actorId}::uuid,
          "cleared_at" = ${input.status === "CLEARED" ? new Date() : null}
      WHERE "id" = ${clearanceId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      RETURNING "id"::text, "item_key", "status", "cleared_at"::text
    `;
    if (!rows[0]) throw new HrmsServiceError("Exit clearance item not found.", 404, "CLEARANCE_NOT_FOUND");
    return rows[0];
  });
}

export async function finalizeSeparationAccessRevocation(separationId: string) {
  return runHrmsTransaction("hr.separation.approve", async (tx, scope) => {
    const seps = await tx.$queryRaw<
      Array<{ id: string; employee_id: string; separation_type: string; last_working_date: string; reason: string; status: string }>
    >`
      SELECT "id"::text, "employee_id"::text, "separation_type", "last_working_date"::text, "reason", "status"
      FROM "employee_separations"
      WHERE "id" = ${separationId}::uuid AND "school_id" = ${scope.schoolId}::uuid LIMIT 1
    `;
    const sep = seps[0];
    if (!sep) throw new HrmsServiceError("Separation record not found.", 404, "SEPARATION_NOT_FOUND");
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, sep.employee_id);
    const targetLifecycle: EmployeeLifecycleStatus =
      sep.separation_type === "TERMINATION"
        ? "TERMINATED"
        : sep.separation_type === "RETIREMENT"
          ? "RETIRED"
          : sep.separation_type === "CONTRACT_ENDED"
            ? "CONTRACT_ENDED"
            : "RESIGNED";

    await revokeEmployeeSchoolAccessOnSeparationInTx(
      tx,
      scope,
      emp,
      sep.id,
      targetLifecycle,
      sep.last_working_date,
      sep.reason,
    );
    return { separationId, employeeId: emp.id, status: "COMPLETED", lifecycleStatus: targetLifecycle };
  });
}

export async function issueEmployeeIdCard(employeeId: string, rawInput: unknown) {
  const parsed = employeeIdCardIssueSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid employee ID card request.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.id_cards.generate", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const seqNum = await allocateHrmsSequence(tx, scope, { seriesKey: "HRMS_ID_CARD", prefix: "ECARD", padding: 6 });
    const cardNumber = `ECARD-${String(seqNum).padStart(6, "0")}`;
    const qrReferenceCode = `EV${randomBytes(6).toString("hex").toUpperCase()}`;
    const qrTokenHash = createHash("sha256").update(`${scope.schoolId}:${qrReferenceCode}`).digest("hex");

    const ecRows = await tx.$queryRaw<Array<{ phone: string }>>`
      SELECT "phone" FROM "employee_emergency_contacts"
      WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      ORDER BY "priority" ASC LIMIT 1
    `;

    const pdfBytes = await generateEmployeeIdCardsPdf(
      [
        {
          cardNumber,
          employeeName: emp.display_name,
          employeeCode: emp.employee_code,
          designationName: emp.designation_name,
          departmentName: emp.department_name,
          branchName: emp.branch_name,
          schoolName: scope.schoolName,
          schoolCode: scope.schoolCode,
          emergencyPhone: ecRows[0]?.phone ?? null,
          qrVerifyUrl: input.includeQrCode ? `/api/v1/public/employee-id-cards/verify?code=${qrReferenceCode}` : null,
          qrReferenceCode: input.includeQrCode ? qrReferenceCode : null,
          issuedAt: new Date().toISOString().slice(0, 10),
          expiresAt: input.expiresAt ?? null,
        },
      ],
      { orientation: input.orientation, includeQrCode: input.includeQrCode },
    );

    const { storageKey } = await writeHrmsPrivateFile(tx, scope.schoolId, employeeId, "id-cards", pdfBytes);
    const fileName = `${cardNumber}.pdf`;

    const pdfAssetId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "branch_id", "category", "visibility", "storage_key", "original_filename", "mime_type", "byte_size", "uploaded_by_user_id"
      )
      VALUES (
        ${pdfAssetId}::uuid, ${scope.schoolId}::uuid, ${emp.current_branch_id}::uuid,
        'DOCUMENTS'::"FileCategory", 'PRIVATE'::"FileVisibility",
        ${storageKey}, ${fileName}, 'application/pdf', ${pdfBytes.byteLength}, ${scope.actorId}::uuid
      )
    `;

    const cardId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employee_identity_cards" (
        "id", "school_id", "employee_id", "card_number", "qr_reference_code", "qr_token_hash",
        "status", "pdf_file_asset_id", "expires_at", "issued_by_user_id"
      )
      VALUES (
        ${cardId}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${cardNumber}, ${qrReferenceCode}, ${qrTokenHash},
        'ACTIVE', ${pdfAssetId}::uuid, ${input.expiresAt ?? null}::date, ${scope.actorId}::uuid
      )
    `;

    return { cardId, cardNumber, qrReferenceCode, pdfAssetId };
  });
}

export async function verifyPublicEmployeeIdCardQr(qrCode: string, requesterIp = "unknown") {
  const now = Date.now();
  const bucket = qrVerifyRateLimiter.get(requesterIp) ?? { count: 0, resetAt: now + 60_000 };
  if (bucket.resetAt <= now) {
    bucket.count = 0;
    bucket.resetAt = now + 60_000;
  }
  bucket.count += 1;
  qrVerifyRateLimiter.set(requesterIp, bucket);
  if (bucket.count > 40) {
    throw new HrmsServiceError("Too many QR verification attempts.", 429, "RATE_LIMITED");
  }

  const rows = await getPrismaClient().$queryRaw<
    Array<{
      card_number: string;
      status: string;
      expires_at: string | null;
      display_name: string;
      employee_code: string;
      employee_status: string;
      school_name: string;
      school_code: string;
      designation_name: string | null;
    }>
  >`
    SELECT c."card_number", c."status", c."expires_at"::text,
           e."display_name", e."employee_code", e."status"::text AS "employee_status",
           s."name" AS "school_name", s."code" AS "school_code", g."name" AS "designation_name"
    FROM "employee_identity_cards" c
    INNER JOIN "employees" e ON e."id" = c."employee_id" AND e."school_id" = c."school_id"
    INNER JOIN "schools" s ON s."id" = c."school_id"
    LEFT JOIN "hr_designations" g ON g."id" = e."current_designation_id" AND g."school_id" = e."school_id"
    WHERE c."qr_reference_code" = ${qrCode.trim()}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    return { valid: false, status: "NOT_FOUND" };
  }
  const isExpired = Boolean(row.expires_at && row.expires_at < new Date().toISOString().slice(0, 10));
  const isValid = row.status === "ACTIVE" && !isExpired && row.employee_status === "ACTIVE";

  // Strictly minimum public verification details — NEVER phone, address, compensation, or bank info!
  return {
    valid: isValid,
    status: isExpired ? "EXPIRED" : row.status,
    cardNumber: row.card_number,
    schoolName: row.school_name,
    schoolCode: row.school_code,
    displayName: row.display_name,
    employeeCode: row.employee_code,
    designationName: row.designation_name,
  };
}

export async function issueEmployeeCertificate(employeeId: string, rawInput: unknown) {
  const parsed = employeeCertificateIssueSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HrmsServiceError("Invalid employee certificate payload.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  return runHrmsTransaction("hr.certificates.issue", async (tx, scope) => {
    const emp = await loadAuthorizedEmployeeRowInTx(tx, scope, employeeId);
    const seqNum = await allocateHrmsSequence(tx, scope, { seriesKey: "HRMS_CERT", prefix: "ECERT", padding: 6 });
    const certNumber = `ECERT-${new Date().getFullYear()}-${String(seqNum).padStart(6, "0")}`;
    const issuedDate = new Date().toISOString().slice(0, 10);

    const sepRows = await tx.$queryRaw<Array<{ last_working_date: string }>>`
      SELECT "last_working_date"::text FROM "employee_separations"
      WHERE "employee_id" = ${employeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      ORDER BY "created_at" DESC LIMIT 1
    `;

    const snapshot: EmployeeCertificateSnapshot = {
      certificateNumber: certNumber,
      certificateType: input.certificateType,
      schoolName: scope.schoolName,
      schoolCode: scope.schoolCode,
      branchName: emp.branch_name,
      employeeCode: emp.employee_code,
      employeeName: emp.display_name,
      designationName: emp.designation_name,
      departmentName: emp.department_name,
      employmentType: emp.employment_type as EmployeeCertificateSnapshot["employmentType"],
      joiningDate: emp.joining_date,
      lastWorkingDate: sepRows[0]?.last_working_date ?? null,
      issuedDate,
      signatoryName: input.signatoryName,
      signatoryTitle: input.signatoryTitle,
      remarks: input.remarks ?? null,
    };

    const pdfBytes = await generateEmployeeCertificatePdf(snapshot);
    const { storageKey } = await writeHrmsPrivateFile(tx, scope.schoolId, employeeId, "certificates", pdfBytes);
    const fileName = `${certNumber}.pdf`;

    const pdfAssetId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "branch_id", "category", "visibility", "storage_key", "original_filename", "mime_type", "byte_size", "uploaded_by_user_id"
      )
      VALUES (
        ${pdfAssetId}::uuid, ${scope.schoolId}::uuid, ${emp.current_branch_id}::uuid,
        'CERTIFICATES'::"FileCategory", 'PRIVATE'::"FileVisibility",
        ${storageKey}, ${fileName}, 'application/pdf', ${pdfBytes.byteLength}, ${scope.actorId}::uuid
      )
    `;

    const certId = randomUUID();
    await tx.$executeRaw`
      INSERT INTO "employee_certificates" (
        "id", "school_id", "employee_id", "certificate_type", "certificate_number", "status",
        "issued_snapshot", "signatory_name", "signatory_title", "pdf_file_asset_id",
        "issued_date", "approved_by_user_id", "issued_by_user_id"
      )
      VALUES (
        ${certId}::uuid, ${scope.schoolId}::uuid, ${employeeId}::uuid, ${input.certificateType}::"EmployeeCertificateType",
        ${certNumber}, ${input.issueImmediately ? "ISSUED" : "DRAFT"},
        ${JSON.stringify(snapshot)}::jsonb, ${input.signatoryName}, ${input.signatoryTitle}, ${pdfAssetId}::uuid,
        ${input.issueImmediately ? issuedDate : null}::date, ${scope.actorId}::uuid, ${input.issueImmediately ? scope.actorId : null}::uuid
      )
    `;

    await recordHrmsAudit(tx, scope, {
      action: "HRMS_CERTIFICATE_ISSUED",
      entityType: "EmployeeCertificate",
      entityId: certId,
      metadata: { empCode: emp.employee_code, certNumber, certType: input.certificateType },
    });

    return { certificateId: certId, certificateNumber: certNumber, pdfAssetId, snapshot };
  });
}

export async function downloadPrivateEmployeePdfAsset(assetId: string) {
  return runHrmsTransaction("employees.view", async (tx, scope) => {
    const rows = await tx.$queryRaw<Array<{ storage_key: string; original_filename: string; mime_type: string }>>`
      SELECT "storage_key", "original_filename", "mime_type"
      FROM "file_assets"
      WHERE "id" = ${assetId}::uuid AND "school_id" = ${scope.schoolId}::uuid AND "mime_type" = 'application/pdf'
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) throw new HrmsServiceError("PDF file asset not found.", 404, "ASSET_NOT_FOUND");
    const absPath = resolveSafeStoragePath(getStorageRoot(), ...row.storage_key.split("/"));
    const bytes = await readFile(absPath).catch(() => null);
    if (!bytes) throw new HrmsServiceError("PDF binary not found on disk.", 404, "FILE_MISSING");
    return { fileName: row.original_filename, mimeType: row.mime_type, buffer: bytes };
  }, { allowSuspendedSchoolReadOnly: true });
}

export async function getHrReportsAndAnalytics(reportType?: string) {
  return runHrmsTransaction("hr.reports.view", async (tx, scope) => {
    const branchIds = getAllowedEmployeeBranchFilterList(scope);
    const [
      capacity,
      byDepartment,
      byCategory,
      byBranch,
      byEmploymentType,
      byStatus,
      expiringContracts,
      pendingVerifications,
      pendingOnboardings,
    ] = await Promise.all([
      getHrmsCapacitySnapshotInTx(tx, scope.schoolId),
      tx.$queryRaw<Array<{ label: string; count: number }>>`
        SELECT COALESCE(d."name", 'Unassigned') AS "label", COUNT(e."id")::int AS "count"
        FROM "employees" e
        LEFT JOIN "hr_departments" d ON d."id" = e."current_department_id" AND d."school_id" = e."school_id"
        WHERE e."school_id" = ${scope.schoolId}::uuid AND e."archived_at" IS NULL
          AND (${branchIds === null} OR e."current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        GROUP BY d."name" ORDER BY "count" DESC
      `,
      tx.$queryRaw<Array<{ label: string; count: number }>>`
        SELECT "category_key" AS "label", COUNT(*)::int AS "count"
        FROM "employees"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "archived_at" IS NULL
          AND (${branchIds === null} OR "current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        GROUP BY "category_key" ORDER BY "count" DESC
      `,
      tx.$queryRaw<Array<{ label: string; count: number }>>`
        SELECT COALESCE(b."name", 'School-Wide') AS "label", COUNT(e."id")::int AS "count"
        FROM "employees" e
        LEFT JOIN "branches" b ON b."id" = e."current_branch_id" AND b."school_id" = e."school_id"
        WHERE e."school_id" = ${scope.schoolId}::uuid AND e."archived_at" IS NULL
          AND (${branchIds === null} OR e."current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        GROUP BY b."name" ORDER BY "count" DESC
      `,
      tx.$queryRaw<Array<{ label: string; count: number }>>`
        SELECT "employment_type"::text AS "label", COUNT(*)::int AS "count"
        FROM "employees"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "archived_at" IS NULL
          AND (${branchIds === null} OR "current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        GROUP BY "employment_type"
      `,
      tx.$queryRaw<Array<{ label: string; count: number }>>`
        SELECT "status"::text AS "label", COUNT(*)::int AS "count"
        FROM "employees"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "archived_at" IS NULL
          AND (${branchIds === null} OR "current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
        GROUP BY "status"
      `,
      tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT c."id"::text, c."contract_number", c."end_date"::text, e."employee_code", e."display_name"
        FROM "employment_contracts" c
        INNER JOIN "employees" e ON e."id" = c."employee_id" AND e."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid
          AND c."status" = 'ACTIVE' AND c."end_date" IS NOT NULL
          AND c."end_date" <= (CURRENT_DATE + INTERVAL '60 days')
        ORDER BY c."end_date" ASC LIMIT 25
      `,
      tx.$queryRaw<Array<{ cnt: number }>>`
        SELECT COUNT(*)::int AS "cnt"
        FROM "employee_documents"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "verification_status"::text = 'PENDING' AND "is_archived" = false
      `,
      tx.$queryRaw<Array<{ cnt: number }>>`
        SELECT COUNT(*)::int AS "cnt"
        FROM "employee_onboardings" WHERE "school_id" = ${scope.schoolId}::uuid AND "status" = 'IN_PROGRESS'
      `,
    ]);

    return {
      reportType: reportType ?? "OVERVIEW",
      capacity,
      byDepartment,
      byCategory,
      byBranch,
      byEmploymentType,
      byStatus,
      expiringContracts,
      pendingDocumentVerifications: Number(pendingVerifications[0]?.cnt ?? 0),
      pendingOnboardings: Number(pendingOnboardings[0]?.cnt ?? 0),
    };
  }, { allowSuspendedSchoolReadOnly: true });
}
