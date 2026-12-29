import "server-only";
import { canWithdrawLeave, parentLeaveError } from "@arclivo/portal-core";
import { createHash } from "node:crypto";
import { calculateStudentAttendancePercentage } from "@arclivo/attendance";
import type { StudentAttendanceStatus } from "@arclivo/attendance/types";
import {
  assertSeparationOfDutiesApproval,
  assertValidLeaveTransition,
  calculateLeaveDaysBreakdown,
  calculateProratedAccrualHundredths,
  computeAvailableLeaveHundredths,
} from "@arclivo/leave";
import {
  adjustLeaveBalanceSchema,
  createLeavePolicySchema,
  createLeaveTypeSchema,
  decideLeaveApplicationSchema,
  DEFAULT_EMPLOYEE_LEAVE_TYPES,
  submitLeaveApplicationSchema,
} from "@arclivo/leave/schemas";
import type { LeaveLifecycleStatus } from "@arclivo/leave/types";
import type { Prisma } from "@arclivo/database/client";
import { z } from "zod";
import {
  AttendanceServiceError,
  assertAttendanceBranchAuthorized,
  ensureAttendanceMonthUnlocked,
  getAllowedAttendanceBranchFilterList,
  getHolidayDatesInRangeInTx,
  getCurrentSchoolDateIso,
  invalidateAttendanceWorkspaceCaches,
  recordAttendanceAudit,
  resolveEffectiveAttendancePolicyInTx,
  runAttendanceTransaction,
} from "./attendance-auth";

async function acquireLeaveBalanceAdvisoryLockInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  employeeId: string,
  leaveTypeId: string,
) {
  if (typeof tx.$executeRaw !== "function") return;
  const hashHex = createHash("sha256")
    .update(`${schoolId}:${employeeId}:${leaveTypeId}`)
    .digest("hex")
    .slice(0, 12);
  const lockKey = Number.parseInt(hashHex, 16) % 2_000_000_000;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;
}

async function getOrCreateLeaveBalanceInTx(
  tx: Prisma.TransactionClient,
  params: {
    schoolId: string;
    employeeId: string;
    leaveTypeId: string;
    policyId?: string | null;
    yearCycle: number;
  },
) {
  const existing = await tx.leaveBalance.findFirst({
    where: {
      schoolId: params.schoolId,
      employeeId: params.employeeId,
      leaveTypeId: params.leaveTypeId,
      yearCycle: params.yearCycle,
    },
  });
  if (existing) return existing;

  return tx.leaveBalance.create({
    data: {
      schoolId: params.schoolId,
      employeeId: params.employeeId,
      leaveTypeId: params.leaveTypeId,
      policyId: params.policyId ?? null,
      yearCycle: params.yearCycle,
      openingHundredths: 0,
      accruedHundredths: 0,
      usedHundredths: 0,
      pendingReservedHundredths: 0,
      carryForwardHundredths: 0,
      expiredHundredths: 0,
      adjustedHundredths: 0,
      availableHundredths: 0,
    },
  });
}

export async function listLeaveTypes() {
  return runAttendanceTransaction(
    ["leave.view", "leave.apply", "leave.manage_policies"],
    async (tx, scope) =>
      tx.leaveType.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        orderBy: [{ code: "asc" }],
      }),
    {
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
      allowEmployeeSelfAccess: true,
      allowGuardianStudentAccess: true,
    },
  );
}

export async function seedDefaultLeaveTypes() {
  return runAttendanceTransaction("leave.manage_policies", async (tx, scope) => {
    const created = [];
    for (const tmpl of DEFAULT_EMPLOYEE_LEAVE_TYPES) {
      const existing = await tx.leaveType.findFirst({
        where: { schoolId: scope.schoolId, code: tmpl.code },
        select: { id: true },
      });
      if (existing) continue;
      const item = await tx.leaveType.create({
        data: {
          schoolId: scope.schoolId,
          code: tmpl.code,
          name: tmpl.name,
          isPaid: tmpl.isPaid,
          applicableAudience: "EMPLOYEE",
          allowHalfDay: tmpl.allowHalfDay,
          carryForwardEnabled: tmpl.carryForwardEnabled,
          isActive: true,
        },
      });
      created.push(item);
    }
    return { createdCount: created.length, items: created };
  });
}

export async function createLeaveType(rawInput: unknown) {
  const input = createLeaveTypeSchema.parse(rawInput);
  return runAttendanceTransaction("leave.manage_policies", async (tx, scope) => {
    const item = await tx.leaveType.create({
      data: {
        schoolId: scope.schoolId,
        code: input.code,
        name: input.name,
        description: input.description ?? null,
        isPaid: input.isPaid,
        applicableAudience: input.applicableAudience,
        requiresDocument: input.requiresDocument,
        minDaysHundredths: input.minDaysHundredths,
        maxDaysHundredths: input.maxDaysHundredths,
        allowHalfDay: input.allowHalfDay,
        carryForwardEnabled: input.carryForwardEnabled,
        isActive: true,
      },
    });
    await recordAttendanceAudit(tx, scope, {
      action: "LEAVE_TYPE_CREATED",
      entityType: "leave_type",
      entityId: item.id,
      metadata: { code: item.code, isPaid: item.isPaid },
    });
    return item;
  });
}

export async function listLeavePolicies() {
  return runAttendanceTransaction(
    ["leave.view", "leave.manage_policies"],
    async (tx, scope) =>
      tx.leavePolicy.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        include: { leaveType: { select: { code: true, name: true, isPaid: true } } },
        orderBy: { createdAt: "desc" },
      }),
    {
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
      allowEmployeeSelfAccess: true,
      allowGuardianStudentAccess: true,
    },
  );
}

export async function createLeavePolicy(rawInput: unknown) {
  const input = createLeavePolicySchema.parse(rawInput);
  return runAttendanceTransaction("leave.manage_policies", async (tx, scope) => {
    const lt = await tx.leaveType.findFirst({
      where: { schoolId: scope.schoolId, id: input.leaveTypeId },
      select: { id: true },
    });
    if (!lt) throw new AttendanceServiceError("Leave type not found.", 404, "LEAVE_TYPE_NOT_FOUND");

    const policy = await tx.leavePolicy.create({
      data: {
        schoolId: scope.schoolId,
        leaveTypeId: input.leaveTypeId,
        name: input.name,
        annualEntitlementHundredths: input.annualEntitlementHundredths,
        accrualFrequency: input.accrualFrequency,
        accrualAmountHundredths: input.accrualAmountHundredths,
        allowDuringProbation: input.allowDuringProbation,
        prorateOnJoin: input.prorateOnJoin,
        maxConsecutiveDays: input.maxConsecutiveDays,
        advanceNoticeDays: input.advanceNoticeDays,
        carryForwardMaxHundredths: input.carryForwardMaxHundredths,
        countNonWorkingDays: input.countNonWorkingDays,
        approvalLevels: input.approvalLevels,
        allowSelfApproval: input.allowSelfApproval,
        effectiveFrom: input.effectiveFrom
          ? new Date(`${input.effectiveFrom}T00:00:00.000Z`)
          : new Date(),
        effectiveTo: input.effectiveTo ? new Date(`${input.effectiveTo}T00:00:00.000Z`) : null,
        isActive: true,
      },
    });
    await recordAttendanceAudit(tx, scope, {
      action: "LEAVE_POLICY_CREATED",
      entityType: "leave_policy",
      entityId: policy.id,
      metadata: {
        approvalLevels: policy.approvalLevels,
        annualEntitlementHundredths: policy.annualEntitlementHundredths,
      },
    });
    return policy;
  });
}

export async function listLeaveBalances(params?: { employeeId?: string; yearCycle?: number }) {
  return runAttendanceTransaction(
    ["leave.view", "leave.manage_balances", "leave.apply"],
    async (tx, scope) => {
      const year = params?.yearCycle ?? new Date().getUTCFullYear();
      return tx.leaveBalance.findMany({
        where: {
          schoolId: scope.schoolId,
          yearCycle: year,
          ...(params?.employeeId ? { employeeId: params.employeeId } : {}),
        },
        include: {
          leaveType: { select: { code: true, name: true, isPaid: true } },
          employee: { select: { employeeCode: true, displayName: true } },
        },
        orderBy: [{ employeeId: "asc" }],
      });
    },
    {
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
      allowEmployeeSelfAccess: true,
      allowGuardianStudentAccess: true,
    },
  );
}

export async function adjustLeaveBalance(rawInput: unknown) {
  const input = adjustLeaveBalanceSchema.parse(rawInput);
  return runAttendanceTransaction(
    ["leave.manage_balances", "leave.adjust_balance"],
    async (tx, scope) => {
      await acquireLeaveBalanceAdvisoryLockInTx(
        tx,
        scope.schoolId,
        input.employeeId,
        input.leaveTypeId,
      );

      if (input.idempotencyKey) {
        const existingTx = await tx.leaveBalanceTransaction.findFirst({
          where: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
        });
        if (existingTx) {
          return { deduplicated: true, transaction: existingTx };
        }
      }

      const bal = await getOrCreateLeaveBalanceInTx(tx, {
        schoolId: scope.schoolId,
        employeeId: input.employeeId,
        leaveTypeId: input.leaveTypeId,
        yearCycle: input.yearCycle,
      });

      const nextState = {
        openingHundredths:
          bal.openingHundredths + (input.txType === "OPENING" ? input.deltaHundredths : 0),
        accruedHundredths:
          bal.accruedHundredths + (input.txType === "ACCRUAL" ? input.deltaHundredths : 0),
        usedHundredths: bal.usedHundredths,
        pendingReservedHundredths: bal.pendingReservedHundredths,
        carryForwardHundredths:
          bal.carryForwardHundredths +
          (input.txType === "CARRY_FORWARD" ? input.deltaHundredths : 0),
        expiredHundredths:
          bal.expiredHundredths + (input.txType === "EXPIRE" ? Math.abs(input.deltaHundredths) : 0),
        adjustedHundredths:
          bal.adjustedHundredths + (input.txType === "ADJUSTMENT" ? input.deltaHundredths : 0),
      };
      const nextAvail = computeAvailableLeaveHundredths(nextState);
      if (nextAvail < 0) {
        throw new AttendanceServiceError(
          "Leave balance adjustment would result in a negative available balance.",
          409,
          "NEGATIVE_LEAVE_BALANCE",
        );
      }

      const updatedBal = await tx.leaveBalance.update({
        where: { id: bal.id },
        data: { ...nextState, availableHundredths: nextAvail },
      });

      const ledgerTx = await tx.leaveBalanceTransaction.create({
        data: {
          schoolId: scope.schoolId,
          balanceId: bal.id,
          employeeId: input.employeeId,
          leaveTypeId: input.leaveTypeId,
          txType: input.txType,
          deltaHundredths: input.deltaHundredths,
          balanceAfterHundredths: nextAvail,
          idempotencyKey: input.idempotencyKey ?? null,
          reason: input.reason,
          actorUserId: scope.actorId,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "LEAVE_BALANCE_ADJUSTED",
        entityType: "leave_balance",
        entityId: bal.id,
        metadata: { txType: input.txType, deltaHundredths: input.deltaHundredths, nextAvail },
      });

      return { deduplicated: false, balance: updatedBal, transaction: ledgerTx };
    },
  );
}

export async function runLeaveCycleAccrual(params: {
  yearCycle: number;
  cycleKey: string;
  employeeId?: string;
}) {
  return runAttendanceTransaction("leave.manage_balances", async (tx, scope) => {
    const employees = await tx.employee.findMany({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        ...(params.employeeId ? { id: params.employeeId } : {}),
      },
      select: { id: true, joiningDate: true },
    });

    const policies = await tx.leavePolicy.findMany({
      where: {
        schoolId: scope.schoolId,
        isActive: true,
        accrualFrequency: { not: "NONE" },
      },
    });

    let creditedCount = 0;
    let skippedDuplicateCount = 0;

    for (const emp of employees) {
      const joiningIso = emp.joiningDate.toISOString().slice(0, 10);
      for (const policy of policies) {
        const idempotencyKey = `accrual:${scope.schoolId}:${emp.id}:${policy.leaveTypeId}:${params.cycleKey}`;
        const dup = await tx.leaveBalanceTransaction.findFirst({
          where: { schoolId: scope.schoolId, idempotencyKey },
          select: { id: true },
        });
        if (dup) {
          skippedDuplicateCount += 1;
          continue;
        }

        const amount = calculateProratedAccrualHundredths({
          annualEntitlementHundredths: policy.annualEntitlementHundredths,
          accrualFrequency: policy.accrualFrequency as "ANNUAL" | "MONTHLY" | "QUARTERLY" | "NONE",
          joiningDate: joiningIso,
          cycleYear: params.yearCycle,
          prorateOnJoin: policy.prorateOnJoin,
        });
        if (amount <= 0) continue;

        await acquireLeaveBalanceAdvisoryLockInTx(tx, scope.schoolId, emp.id, policy.leaveTypeId);
        const bal = await getOrCreateLeaveBalanceInTx(tx, {
          schoolId: scope.schoolId,
          employeeId: emp.id,
          leaveTypeId: policy.leaveTypeId,
          policyId: policy.id,
          yearCycle: params.yearCycle,
        });

        const nextAccrued = bal.accruedHundredths + amount;
        const nextAvail = computeAvailableLeaveHundredths({
          openingHundredths: bal.openingHundredths,
          accruedHundredths: nextAccrued,
          usedHundredths: bal.usedHundredths,
          pendingReservedHundredths: bal.pendingReservedHundredths,
          carryForwardHundredths: bal.carryForwardHundredths,
          expiredHundredths: bal.expiredHundredths,
          adjustedHundredths: bal.adjustedHundredths,
        });

        await tx.leaveBalance.update({
          where: { id: bal.id },
          data: { accruedHundredths: nextAccrued, availableHundredths: nextAvail },
        });

        await tx.leaveBalanceTransaction.create({
          data: {
            schoolId: scope.schoolId,
            balanceId: bal.id,
            employeeId: emp.id,
            leaveTypeId: policy.leaveTypeId,
            txType: "ACCRUAL",
            deltaHundredths: amount,
            balanceAfterHundredths: nextAvail,
            idempotencyKey,
            reason: `Cycle ${params.cycleKey} automatic accrual`,
            actorUserId: scope.actorId,
          },
        });
        creditedCount += 1;
      }
    }

    return { cycleKey: params.cycleKey, creditedCount, skippedDuplicateCount };
  });
}

export async function listLeaveApplications(params?: {
  branchId?: string | null;
  status?: string | null;
  applicantKind?: "EMPLOYEE" | "STUDENT";
  studentId?: string | null;
}) {
  return runAttendanceTransaction(
    ["leave.view", "leave.approve", "leave.apply", "leave.view_assigned"],
    async (tx, scope) => {
      const includeClause = {
        leaveType: { select: { code: true, name: true, isPaid: true } },
        employee: { select: { employeeCode: true, displayName: true } },
        student: { select: { admissionNumber: true, preferredDisplayName: true } },
        approvals: { orderBy: { stepOrder: "asc" as const } },
      };
      if (scope.accessMode === "LINKED_GUARDIAN") {
        const targetStudentIds =
          params?.studentId && scope.verifiedGuardianStudentIds.includes(params.studentId)
            ? [params.studentId]
            : params?.studentId
              ? []
              : scope.verifiedGuardianStudentIds;
        if (targetStudentIds.length === 0) return [];
        return tx.leaveApplication.findMany({
          where: {
            schoolId: scope.schoolId,
            applicantKind: "STUDENT",
            studentId: { in: targetStudentIds },
            ...(params?.status ? { status: params.status as LeaveLifecycleStatus } : {}),
          },
          include: includeClause,
          orderBy: [{ createdAt: "desc" }],
          take: 100,
        });
      }
      if (!scope.hasStaffSchoolOrBranchAccess) {
        let assignedStudentIds: string[] = [];
        if (scope.employeeId && scope.permissions.has("leave.view_assigned")) {
          const [sections, classTeacherRows] = await Promise.all([
            tx.classSection.findMany({
              where: {
                schoolId: scope.schoolId,
                OR: [
                  { classTeacherEmployeeId: scope.employeeId },
                  { assistantClassTeacherEmployeeId: scope.employeeId },
                ],
                ...(scope.activeAcademicSessionId
                  ? { academicSessionId: scope.activeAcademicSessionId }
                  : {}),
              },
              select: {
                name: true,
                code: true,
                academicSessionId: true,
                academicClass: { select: { name: true, code: true } },
              },
            }),
            tx.classTeacherAssignment.findMany({
              where: {
                schoolId: scope.schoolId,
                employeeId: scope.employeeId,
                isActive: true,
                ...(scope.activeAcademicSessionId
                  ? { academicSessionId: scope.activeAcademicSessionId }
                  : {}),
              },
              select: {
                section: {
                  select: {
                    name: true,
                    code: true,
                    academicSessionId: true,
                    academicClass: { select: { name: true, code: true } },
                  },
                },
              },
            }),
          ]);
          const allSections = [...sections, ...classTeacherRows.map((r) => r.section)];
          if (allSections.length > 0) {
            const enrRows = await tx.studentEnrollment.findMany({
              where: {
                schoolId: scope.schoolId,
                status: "ACTIVE",
                OR: allSections.map((sec) => ({
                  academicSessionId: sec.academicSessionId,
                  className: { in: [sec.academicClass.name, sec.academicClass.code] },
                  sectionName: { in: [sec.name, sec.code] },
                })),
              },
              select: { studentId: true },
              take: 500,
            });
            assignedStudentIds = Array.from(new Set(enrRows.map((e) => e.studentId)));
          }
        }
        const orClauses: Prisma.LeaveApplicationWhereInput[] = [];
        if (scope.employeeId && params?.applicantKind !== "STUDENT") {
          orClauses.push({ applicantKind: "EMPLOYEE", employeeId: scope.employeeId });
        }
        if (assignedStudentIds.length > 0 && params?.applicantKind !== "EMPLOYEE") {
          orClauses.push({
            applicantKind: "STUDENT",
            studentId: {
              in: params?.studentId
                ? assignedStudentIds.filter((id) => id === params.studentId)
                : assignedStudentIds,
            },
          });
        }
        if (orClauses.length === 0) return [];
        return tx.leaveApplication.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: orClauses,
            ...(params?.status ? { status: params.status as LeaveLifecycleStatus } : {}),
          },
          include: includeClause,
          orderBy: [{ createdAt: "desc" }],
          take: 100,
        });
      }
      const allowed = getAllowedAttendanceBranchFilterList(scope, params?.branchId);
      return tx.leaveApplication.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(allowed ? { branchId: { in: allowed } } : {}),
          ...(params?.status ? { status: params.status as LeaveLifecycleStatus } : {}),
          ...(params?.applicantKind ? { applicantKind: params.applicantKind } : {}),
          ...(params?.studentId ? { studentId: params.studentId } : {}),
        },
        include: includeClause,
        orderBy: [{ createdAt: "desc" }],
        take: 100,
      });
    },
    {
      allowSuspendedSchoolReadOnly: true,
      requestedBranchId: params?.branchId,
      allowTeacherAssignedScope: true,
      allowEmployeeSelfAccess: true,
      allowGuardianStudentAccess: true,
    },
  );
}

const ownEmployeeLeaveInputSchema = z
  .object({
    leaveTypeId: z.string().uuid(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    unitDuration: z.enum(["FULL_DAY", "FIRST_HALF", "SECOND_HALF"]).default("FULL_DAY"),
    generalReason: z.string().trim().min(2).max(500),
    handoverNotes: z.string().trim().max(400).optional(),
  })
  .strict()
  .refine((input) => input.startDate <= input.endDate, {
    message: "endDate must be on or after startDate",
  });

const verifiedGuardianStudentLeaveInputSchema = z
  .object({
    studentId: z.string().uuid(),
    leaveTypeId: z.string().uuid(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    unitDuration: z.enum(["FULL_DAY", "FIRST_HALF", "SECOND_HALF"]).default("FULL_DAY"),
    generalReason: z.string().trim().min(2).max(500),
    handoverNotes: z.string().trim().max(400).optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const message = parentLeaveError(
      input.startDate, input.endDate, input.unitDuration, input.generalReason, true,
    );
    if (message) ctx.addIssue({ code: "custom", message });
  });

export async function submitLeaveApplication(rawInput: unknown) {
  return submitLeaveApplicationInternal(rawInput, "STAFF");
}

export async function submitOwnEmployeeLeaveApplication(rawInput: unknown) {
  return submitLeaveApplicationInternal(rawInput, "EMPLOYEE_SELF");
}

export async function submitVerifiedGuardianStudentLeaveApplication(rawInput: unknown) {
  return submitLeaveApplicationInternal(rawInput, "GUARDIAN_STUDENT");
}

async function submitLeaveApplicationInternal(
  rawInput: unknown,
  accessMode: "STAFF" | "EMPLOYEE_SELF" | "GUARDIAN_STUDENT",
) {
  const submittedInput =
    accessMode === "EMPLOYEE_SELF"
      ? ownEmployeeLeaveInputSchema.parse(rawInput)
      : accessMode === "GUARDIAN_STUDENT"
        ? verifiedGuardianStudentLeaveInputSchema.parse(rawInput)
        : submitLeaveApplicationSchema.parse(rawInput);
  const res = await runAttendanceTransaction(
    ["leave.apply", "leave.request", "leave.manage"],
    async (tx, scope) => {
      let input: z.infer<typeof submitLeaveApplicationSchema>;
      if (accessMode === "EMPLOYEE_SELF") {
        const link = await tx.employeeAccountLink.findFirst({
          where: {
            schoolId: scope.schoolId,
            userId: scope.actor.userId,
            membershipId: scope.actorMembershipId,
            status: "ACTIVE",
          },
          select: { employeeId: true },
        });
        if (!link)
          throw new AttendanceServiceError(
            "No active employee identity is linked to this membership.",
            403,
            "EMPLOYEE_LINK_REQUIRED",
          );
        const employee = await tx.employee.findFirst({
          where: {
            schoolId: scope.schoolId,
            id: link.employeeId,
            status: "ACTIVE",
            archivedAt: null,
          },
          select: { id: true, currentBranchId: true },
        });
        if (!employee?.currentBranchId)
          throw new AttendanceServiceError(
            "An active employee branch is required before applying for leave.",
            409,
            "EMPLOYEE_BRANCH_REQUIRED",
          );
        input = submitLeaveApplicationSchema.parse({
          ...submittedInput,
          applicantKind: "EMPLOYEE",
          employeeId: employee.id,
          branchId: employee.currentBranchId,
          academicSessionId: scope.activeAcademicSessionId,
        });
      } else if (accessMode === "GUARDIAN_STUDENT") {
        const guardianInput = submittedInput as z.infer<
          typeof verifiedGuardianStudentLeaveInputSchema
        >;
        if (!scope.verifiedGuardianStudentIds.includes(guardianInput.studentId))
          throw new AttendanceServiceError(
            "This student is not linked to an active verified guardian relationship with attendance access.",
            403,
            "GUARDIAN_STUDENT_FORBIDDEN",
          );
        const guardianLink = await tx.guardianAccountLink.findFirst({
          where: {
            schoolId: scope.schoolId,
            userId: scope.actor.userId,
            membershipId: scope.actorMembershipId,
            status: "ACTIVE",
          },
          select: { guardianId: true },
        });
        const relationship = guardianLink
          ? await tx.studentGuardianRelationship.findFirst({
              where: {
                schoolId: scope.schoolId,
                guardianId: guardianLink.guardianId,
                studentId: guardianInput.studentId,
                revokedAt: null,
                student: { archivedAt: null },
                status: "ACTIVE",
                verifiedAt: { not: null },
                canAccessAttendance: true,
              },
              select: { id: true },
            })
          : null;
        if (!relationship)
          throw new AttendanceServiceError(
            "Guardian access to this student's attendance has been revoked.",
            403,
            "GUARDIAN_ACCESS_REVOKED",
          );
        if (!scope.activeAcademicSessionId)
          throw new AttendanceServiceError(
            "Select an academic session before applying for student leave.",
            409,
            "ACADEMIC_SESSION_REQUIRED",
          );
        const enrollment = await tx.studentEnrollment.findFirst({
          where: {
            schoolId: scope.schoolId,
            studentId: guardianInput.studentId,
            academicSessionId: scope.activeAcademicSessionId,
            status: "ACTIVE",
          },
          select: { branchId: true },
        });
        if (!enrollment)
          throw new AttendanceServiceError(
            "The selected student has no active enrollment in this academic session.",
            409,
            "ENROLLMENT_REQUIRED",
          );
        input = submitLeaveApplicationSchema.parse({
          ...guardianInput,
          applicantKind: "STUDENT",
          studentId: guardianInput.studentId,
          branchId: enrollment.branchId,
          academicSessionId: scope.activeAcademicSessionId,
        });
      } else {
        input = submittedInput as z.infer<typeof submitLeaveApplicationSchema>;
      }
      if (accessMode !== "GUARDIAN_STUDENT")
        assertAttendanceBranchAuthorized(scope, input.branchId);
      await ensureAttendanceMonthUnlocked(tx, scope.schoolId, input.branchId, input.startDate);

      const leaveType = await tx.leaveType.findFirst({
        where: { schoolId: scope.schoolId, id: input.leaveTypeId, isActive: true },
      });
      if (!leaveType)
        throw new AttendanceServiceError("Leave type not found.", 404, "LEAVE_TYPE_NOT_FOUND");
      if (
        accessMode === "EMPLOYEE_SELF" &&
        !["EMPLOYEE", "BOTH"].includes(leaveType.applicableAudience)
      ) {
        throw new AttendanceServiceError(
          "This leave type is not available to employees.",
          403,
          "LEAVE_TYPE_AUDIENCE_MISMATCH",
        );
      }
      if (
        accessMode === "GUARDIAN_STUDENT" &&
        !["STUDENT", "BOTH"].includes(leaveType.applicableAudience)
      ) {
        throw new AttendanceServiceError(
          "This leave type is not available to students.",
          403,
          "LEAVE_TYPE_AUDIENCE_MISMATCH",
        );
      }
      if (input.unitDuration !== "FULL_DAY" && !leaveType.allowHalfDay) {
        throw new AttendanceServiceError(
          "This leave type does not allow half-day applications.",
          400,
          "HALF_DAY_NOT_ALLOWED",
        );
      }

      const startDt = new Date(`${input.startDate}T00:00:00.000Z`);
      const endDt = new Date(`${input.endDate}T00:00:00.000Z`);

      // Serialize simultaneous requests for the same child across guardian devices.
      if (accessMode === "GUARDIAN_STUDENT" && input.studentId) {
        await acquireLeaveBalanceAdvisoryLockInTx(tx, scope.schoolId, input.studentId, "student-leave");
      }
      // Overlap guard
      const overlap = await tx.leaveApplication.findFirst({
        where: {
          schoolId: scope.schoolId,
          applicantKind: input.applicantKind,
          ...(input.applicantKind === "EMPLOYEE"
            ? { employeeId: input.employeeId! }
            : { studentId: input.studentId! }),
          status: {
            in: ["DRAFT", "SUBMITTED", "PENDING_APPROVAL", "APPROVED", "CANCELLATION_REQUESTED"],
          },
          startDate: { lte: endDt },
          endDate: { gte: startDt },
        },
        select: { id: true, startDate: true, endDate: true, status: true },
      });
      if (overlap) {
        throw new AttendanceServiceError(
          "An overlapping active leave application already exists for these dates.",
          409,
          "OVERLAPPING_LEAVE",
        );
      }

      const policy = await tx.leavePolicy.findFirst({
        where: { schoolId: scope.schoolId, leaveTypeId: input.leaveTypeId, isActive: true },
        orderBy: { createdAt: "desc" },
      });

      let workingWeekdays = [1, 2, 3, 4, 5];
      if (input.applicantKind === "EMPLOYEE" && input.employeeId) {
        const assign = await tx.employeeShiftAssignment.findFirst({
          where: { schoolId: scope.schoolId, employeeId: input.employeeId, isActive: true },
          include: { workShift: { select: { workingWeekdays: true } } },
        });
        if (assign?.workShift?.workingWeekdays && Array.isArray(assign.workShift.workingWeekdays)) {
          workingWeekdays = assign.workShift.workingWeekdays as number[];
        }
      }

      const holidaySet = await getHolidayDatesInRangeInTx(tx, scope.schoolId, {
        branchId: input.branchId,
        academicSessionId: input.academicSessionId ?? scope.activeAcademicSessionId,
        startDate: input.startDate,
        endDate: input.endDate,
      });

      const breakdown = calculateLeaveDaysBreakdown({
        startDate: input.startDate,
        endDate: input.endDate,
        unitDuration: input.unitDuration,
        workingWeekdays,
        holidayDates: [...holidaySet],
        countNonWorkingDays: policy?.countNonWorkingDays ?? false,
      });

      if (breakdown.calculatedDaysHundredths <= 0) {
        throw new AttendanceServiceError(
          "Selected dates contain zero working days after holiday and weekly-off exclusions.",
          400,
          "ZERO_ELIGIBLE_LEAVE_DAYS",
        );
      }

      const yearCycle = startDt.getUTCFullYear();
      if (input.applicantKind === "EMPLOYEE" && input.employeeId && leaveType.isPaid) {
        await acquireLeaveBalanceAdvisoryLockInTx(
          tx,
          scope.schoolId,
          input.employeeId,
          input.leaveTypeId,
        );
        const bal = await getOrCreateLeaveBalanceInTx(tx, {
          schoolId: scope.schoolId,
          employeeId: input.employeeId,
          leaveTypeId: input.leaveTypeId,
          policyId: policy?.id ?? null,
          yearCycle,
        });
        if (bal.availableHundredths < breakdown.calculatedDaysHundredths) {
          throw new AttendanceServiceError(
            `Insufficient leave balance: available ${(bal.availableHundredths / 100).toFixed(2)} day(s), requested ${(breakdown.calculatedDaysHundredths / 100).toFixed(2)} day(s).`,
            409,
            "INSUFFICIENT_LEAVE_BALANCE",
          );
        }
      }

      const totalSteps = policy?.approvalLevels ?? 1;
      const app = await tx.leaveApplication.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId ?? scope.activeAcademicSessionId ?? null,
          applicantKind: input.applicantKind,
          employeeId: input.applicantKind === "EMPLOYEE" ? input.employeeId! : null,
          studentId: input.applicantKind === "STUDENT" ? input.studentId! : null,
          leaveTypeId: input.leaveTypeId,
          policyId: policy?.id ?? null,
          startDate: startDt,
          endDate: endDt,
          unitDuration: input.unitDuration,
          calculatedDaysHundredths: breakdown.calculatedDaysHundredths,
          workingDaysCount: breakdown.workingDaysCount,
          holidaysExcludedCount: breakdown.holidaysExcludedCount,
          generalReason: input.generalReason,
          handoverNotes: input.handoverNotes ?? null,
          status: "PENDING_APPROVAL",
          currentStep: 1,
          totalSteps,
          submittedByUserId: scope.actorId,
        },
      });

      for (let step = 1; step <= totalSteps; step += 1) {
        await tx.leaveApprovalStep.create({
          data: {
            schoolId: scope.schoolId,
            applicationId: app.id,
            stepOrder: step,
            requiredRoleKey: step === 1 ? "HR_MANAGER" : "PRINCIPAL",
            decision: "PENDING",
          },
        });
      }

      if (input.applicantKind === "EMPLOYEE" && input.employeeId && leaveType.isPaid) {
        const bal = await getOrCreateLeaveBalanceInTx(tx, {
          schoolId: scope.schoolId,
          employeeId: input.employeeId,
          leaveTypeId: input.leaveTypeId,
          policyId: policy?.id ?? null,
          yearCycle,
        });
        const nextReserved = bal.pendingReservedHundredths + breakdown.calculatedDaysHundredths;
        const nextAvail = computeAvailableLeaveHundredths({
          openingHundredths: bal.openingHundredths,
          accruedHundredths: bal.accruedHundredths,
          usedHundredths: bal.usedHundredths,
          pendingReservedHundredths: nextReserved,
          carryForwardHundredths: bal.carryForwardHundredths,
          expiredHundredths: bal.expiredHundredths,
          adjustedHundredths: bal.adjustedHundredths,
        });
        if (nextAvail < 0) {
          throw new AttendanceServiceError(
            "Concurrent leave submission exhausted available leave balance.",
            409,
            "INSUFFICIENT_LEAVE_BALANCE",
          );
        }
        await tx.leaveBalance.update({
          where: { id: bal.id },
          data: { pendingReservedHundredths: nextReserved, availableHundredths: nextAvail },
        });
        await tx.leaveBalanceTransaction.create({
          data: {
            schoolId: scope.schoolId,
            balanceId: bal.id,
            employeeId: input.employeeId,
            leaveTypeId: input.leaveTypeId,
            txType: "RESERVE",
            deltaHundredths: -breakdown.calculatedDaysHundredths,
            balanceAfterHundredths: nextAvail,
            applicationId: app.id,
            idempotencyKey: `reserve:${app.id}`,
            reason: `Reserved for leave application ${input.startDate} to ${input.endDate}`,
            actorUserId: scope.actorId,
          },
        });
      }

      await recordAttendanceAudit(tx, scope, {
        action: "LEAVE_APPLICATION_SUBMITTED",
        entityType: "leave_application",
        entityId: app.id,
        metadata: {
          applicantKind: app.applicantKind,
          calculatedDaysHundredths: app.calculatedDaysHundredths,
          holidaysExcludedCount: app.holidaysExcludedCount,
        },
      });

      return { application: app, breakdown };
    },
    {
      requestedBranchId:
        accessMode === "STAFF"
          ? (submittedInput as z.infer<typeof submitLeaveApplicationSchema>).branchId
          : undefined,
      requireFeatureKey: "attendance",
      forceGuardianStudentAccess: accessMode === "GUARDIAN_STUDENT",
      allowEmployeeSelfAccess: accessMode === "EMPLOYEE_SELF",
    },
  );

  await invalidateAttendanceWorkspaceCaches(res.application.schoolId);
  return res;
}

export async function decideLeaveApplication(applicationId: string, rawInput: unknown, guardianStudentId?: string) {
  const input = decideLeaveApplicationSchema.parse(rawInput);
  const res = await runAttendanceTransaction(
    ["leave.approve", "leave.cancel", "leave.apply"],
    async (tx, scope) => {
      const app = await tx.leaveApplication.findFirst({
        where: { schoolId: scope.schoolId, id: applicationId },
        include: {
          leaveType: true,
          approvals: { orderBy: { stepOrder: "asc" } },
        },
      });
      if (!app)
        throw new AttendanceServiceError("Leave application not found.", 404, "LEAVE_NOT_FOUND");
      if (scope.accessMode === "LINKED_GUARDIAN") {
        if (
          (input.action !== "WITHDRAW" && input.action !== "CANCEL") ||
          app.applicantKind !== "STUDENT" ||
          !app.studentId ||
          !scope.verifiedGuardianStudentIds.includes(app.studentId) ||
          app.submittedByUserId !== scope.actorId ||
          (guardianStudentId && app.studentId !== guardianStudentId) ||
          !canWithdrawLeave(app.status)
        ) {
          throw new AttendanceServiceError(
            "Guardians may only withdraw or cancel pending leave requests for verified linked children.",
            403,
            "FORBIDDEN",
          );
        }
      } else {
        assertAttendanceBranchAuthorized(scope, app.branchId);
        if (!scope.hasStaffSchoolOrBranchAccess) {
          if (input.action === "WITHDRAW" || input.action === "CANCEL") {
            if (
              app.applicantKind !== "EMPLOYEE" ||
              !scope.employeeId ||
              app.employeeId !== scope.employeeId
            ) {
              throw new AttendanceServiceError(
                "You may only withdraw or cancel your own leave requests.",
                403,
                "FORBIDDEN",
              );
            }
          } else {
            if (app.applicantKind !== "STUDENT" || !app.studentId || !scope.employeeId) {
              throw new AttendanceServiceError(
                "Class teachers may only review student leave applications for their assigned classes.",
                403,
                "FORBIDDEN",
              );
            }
            const enr = await tx.studentEnrollment.findFirst({
              where: {
                schoolId: scope.schoolId,
                branchId: app.branchId,
                studentId: app.studentId,
                status: "ACTIVE",
                ...(app.academicSessionId ? { academicSessionId: app.academicSessionId } : {}),
              },
              select: { className: true, sectionName: true, academicSessionId: true },
            });
            const [directSec, assignedSec] = enr
              ? await Promise.all([
                  tx.classSection.findFirst({
                    where: {
                      schoolId: scope.schoolId,
                      branchId: app.branchId,
                      academicSessionId: enr.academicSessionId,
                      OR: [
                        { classTeacherEmployeeId: scope.employeeId },
                        { assistantClassTeacherEmployeeId: scope.employeeId },
                      ],
                      academicClass: { OR: [{ name: enr.className }, { code: enr.className }] },
                      ...(enr.sectionName ? { OR: [{ name: enr.sectionName }, { code: enr.sectionName }] } : {}),
                    },
                    select: { id: true },
                  }),
                  tx.classTeacherAssignment.findFirst({
                    where: {
                      schoolId: scope.schoolId,
                      employeeId: scope.employeeId,
                      academicSessionId: enr.academicSessionId,
                      isActive: true,
                      section: {
                        branchId: app.branchId,
                        academicClass: { OR: [{ name: enr.className }, { code: enr.className }] },
                        ...(enr.sectionName ? { OR: [{ name: enr.sectionName }, { code: enr.sectionName }] } : {}),
                      },
                    },
                    select: { id: true },
                  }),
                ])
              : [null, null];
            if (!directSec && !assignedSec) {
              throw new AttendanceServiceError(
                "You may only review leave requests for students in your assigned class section.",
                403,
                "FORBIDDEN",
              );
            }
          }
        }
      }

      const policy = app.policyId
        ? await tx.leavePolicy.findFirst({ where: { schoolId: scope.schoolId, id: app.policyId } })
        : null;

      if (
        input.action === "APPROVE" ||
        input.action === "REJECT" ||
        input.action === "REQUEST_CHANGES"
      ) {
        if (!scope.permissions.has("leave.approve")) {
          throw new AttendanceServiceError(
            "Only authorized leave approvers can approve or reject requests.",
            403,
            "FORBIDDEN",
          );
        }
        try {
          assertSeparationOfDutiesApproval({
            applicantUserId: app.submittedByUserId,
            approverUserId: scope.actorId,
            allowSelfApproval: policy?.allowSelfApproval ?? false,
          });
        } catch (err) {
          throw new AttendanceServiceError(
            err instanceof Error ? err.message : "Self-approval blocked.",
            403,
            "SELF_APPROVAL_BLOCKED",
          );
        }
      }

      const targetStatusMap: Record<typeof input.action, LeaveLifecycleStatus> = {
        APPROVE: app.currentStep < app.totalSteps ? "PENDING_APPROVAL" : "APPROVED",
        REJECT: "REJECTED",
        REQUEST_CHANGES: "CHANGES_REQUESTED",
        WITHDRAW: "WITHDRAWN",
        CANCEL: "CANCELLED",
      };
      const nextStatus = targetStatusMap[input.action];
      try {
        assertValidLeaveTransition(app.status as LeaveLifecycleStatus, nextStatus);
      } catch (err) {
        throw new AttendanceServiceError(
          err instanceof Error ? err.message : "Invalid transition",
          409,
          "INVALID_LEAVE_TRANSITION",
        );
      }

      const startIso = app.startDate.toISOString().slice(0, 10);
      const yearCycle = app.startDate.getUTCFullYear();
      const substituteRequirements: Array<{
        timetableEntryId: string;
        weekday: number;
        startTime: string;
        endTime: string;
        date: string;
      }> = [];
      let reconciliationCorrectionsCreated = 0;

      if (input.action === "REJECT" || input.action === "REQUEST_CHANGES") {
        const currentStepRow = app.approvals.find((s) => s.stepOrder === app.currentStep);
        if (currentStepRow) {
          await tx.leaveApprovalStep.update({
            where: { id: currentStepRow.id },
            data: {
              decision: input.action === "REJECT" ? "REJECTED" : "CHANGES_REQUESTED",
              actedByUserId: scope.actorId,
              comments: input.comments?.trim() || null,
              actedAt: new Date(),
            },
          });
        }
      }

      if (input.action === "APPROVE") {
        const currentStepRow = app.approvals.find((s) => s.stepOrder === app.currentStep);
        if (currentStepRow) {
          await tx.leaveApprovalStep.update({
            where: { id: currentStepRow.id },
            data: {
              decision: "APPROVED",
              actedByUserId: scope.actorId,
              comments: input.comments ?? null,
              actedAt: new Date(),
            },
          });
        }

        if (nextStatus === "APPROVED") {
          // Convert pending reservation -> used deduction inside advisory lock
          if (app.applicantKind === "EMPLOYEE" && app.employeeId && app.leaveType.isPaid) {
            await acquireLeaveBalanceAdvisoryLockInTx(
              tx,
              scope.schoolId,
              app.employeeId,
              app.leaveTypeId,
            );
            const bal = await getOrCreateLeaveBalanceInTx(tx, {
              schoolId: scope.schoolId,
              employeeId: app.employeeId,
              leaveTypeId: app.leaveTypeId,
              yearCycle,
            });
            const nextPending = Math.max(
              0,
              bal.pendingReservedHundredths - app.calculatedDaysHundredths,
            );
            const nextUsed = bal.usedHundredths + app.calculatedDaysHundredths;
            const nextAvail = computeAvailableLeaveHundredths({
              openingHundredths: bal.openingHundredths,
              accruedHundredths: bal.accruedHundredths,
              usedHundredths: nextUsed,
              pendingReservedHundredths: nextPending,
              carryForwardHundredths: bal.carryForwardHundredths,
              expiredHundredths: bal.expiredHundredths,
              adjustedHundredths: bal.adjustedHundredths,
            });
            await tx.leaveBalance.update({
              where: { id: bal.id },
              data: {
                pendingReservedHundredths: nextPending,
                usedHundredths: nextUsed,
                availableHundredths: nextAvail,
              },
            });
            await tx.leaveBalanceTransaction.create({
              data: {
                schoolId: scope.schoolId,
                balanceId: bal.id,
                employeeId: app.employeeId,
                leaveTypeId: app.leaveTypeId,
                txType: "DEDUCT",
                deltaHundredths: -app.calculatedDaysHundredths,
                balanceAfterHundredths: nextAvail,
                applicationId: app.id,
                idempotencyKey: `deduct:${app.id}`,
                reason: `Leave approved (${startIso})`,
                actorUserId: scope.actorId,
              },
            });
          }

          // Detect Phase 19 published teacher timetable slots impacted by approved teacher leave!
          if (app.applicantKind === "EMPLOYEE" && app.employeeId) {
            const teacherEntries = await tx.timetableEntry.findMany({
              where: {
                schoolId: scope.schoolId,
                primaryTeacherEmployeeId: app.employeeId,
                version: { status: "PUBLISHED" },
              },
              select: { id: true, weekday: true, startTime: true, endTime: true },
            });

            if (teacherEntries.length > 0) {
              let cursorMs = app.startDate.getTime();
              const endMs = app.endDate.getTime();
              let guard = 0;
              while (cursorMs <= endMs && guard < 60) {
                const dt = new Date(cursorMs);
                const wd = dt.getUTCDay();
                const dtIso = dt.toISOString().slice(0, 10);
                for (const te of teacherEntries) {
                  if (te.weekday === wd) {
                    substituteRequirements.push({
                      timetableEntryId: te.id,
                      weekday: wd,
                      startTime: te.startTime,
                      endTime: te.endTime,
                      date: dtIso,
                    });
                  }
                }
                cursorMs += 24 * 60 * 60_000;
                guard += 1;
              }
            }
          }
        }
      } else if (
        input.action === "REJECT" ||
        input.action === "WITHDRAW" ||
        input.action === "CANCEL"
      ) {
        if (app.applicantKind === "EMPLOYEE" && app.employeeId && app.leaveType.isPaid) {
          await acquireLeaveBalanceAdvisoryLockInTx(
            tx,
            scope.schoolId,
            app.employeeId,
            app.leaveTypeId,
          );
          const bal = await getOrCreateLeaveBalanceInTx(tx, {
            schoolId: scope.schoolId,
            employeeId: app.employeeId,
            leaveTypeId: app.leaveTypeId,
            yearCycle,
          });
          const wasApproved = app.status === "APPROVED" || app.status === "CANCELLATION_REQUESTED";
          const nextPending = wasApproved
            ? bal.pendingReservedHundredths
            : Math.max(0, bal.pendingReservedHundredths - app.calculatedDaysHundredths);
          const nextUsed = wasApproved
            ? Math.max(0, bal.usedHundredths - app.calculatedDaysHundredths)
            : bal.usedHundredths;
          const nextAvail = computeAvailableLeaveHundredths({
            openingHundredths: bal.openingHundredths,
            accruedHundredths: bal.accruedHundredths,
            usedHundredths: nextUsed,
            pendingReservedHundredths: nextPending,
            carryForwardHundredths: bal.carryForwardHundredths,
            expiredHundredths: bal.expiredHundredths,
            adjustedHundredths: bal.adjustedHundredths,
          });
          await tx.leaveBalance.update({
            where: { id: bal.id },
            data: {
              pendingReservedHundredths: nextPending,
              usedHundredths: nextUsed,
              availableHundredths: nextAvail,
            },
          });
          await tx.leaveBalanceTransaction.create({
            data: {
              schoolId: scope.schoolId,
              balanceId: bal.id,
              employeeId: app.employeeId,
              leaveTypeId: app.leaveTypeId,
              txType: "RESTORE",
              deltaHundredths: app.calculatedDaysHundredths,
              balanceAfterHundredths: nextAvail,
              applicationId: app.id,
              idempotencyKey: `restore:${app.id}:${input.action}`,
              reason: `Leave ${input.action.toLowerCase()} restored balance`,
              actorUserId: scope.actorId,
            },
          });

          // If finalized attendance existed in this cancelled leave range, open correction requests rather than overwriting finalized history!
          if (input.action === "CANCEL") {
            const lockedDailies = await tx.employeeDailyAttendance.findMany({
              where: {
                schoolId: scope.schoolId,
                employeeId: app.employeeId,
                attendanceDate: { gte: app.startDate, lte: app.endDate },
                OR: [{ isFinalized: true }, { isLocked: true }],
              },
            });
            for (const ld of lockedDailies) {
              await tx.attendanceCorrectionRequest.create({
                data: {
                  schoolId: scope.schoolId,
                  branchId: ld.branchId,
                  targetDomain: "EMPLOYEE_DAILY",
                  targetRecordId: ld.id,
                  attendanceDate: ld.attendanceDate,
                  previousStatus: ld.status,
                  requestedStatus: "NOT_MARKED",
                  reason: `Cancelled approved leave requires payroll/attendance reconciliation.`,
                  status: "PENDING",
                  requestedByUserId: scope.actorId,
                },
              });
              reconciliationCorrectionsCreated += 1;
            }
          }
        }
      }

      const updated = await tx.leaveApplication.update({
        where: { id: app.id, status: app.status, currentStep: app.currentStep },
        data: {
          status: nextStatus,
          currentStep:
            input.action === "APPROVE" && app.currentStep < app.totalSteps
              ? app.currentStep + 1
              : app.currentStep,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: `LEAVE_${input.action}`,
        entityType: "leave_application",
        entityId: updated.id,
        metadata: {
          nextStatus,
          substituteRequirementsCount: substituteRequirements.length,
          reconciliationCorrectionsCreated,
        },
      });

      return {
        application: updated,
        substituteRequirements,
        reconciliationCorrectionsCreated,
      };
    },
    {
      allowTeacherAssignedScope: true,
      allowEmployeeSelfAccess: true,
      allowGuardianStudentAccess: true,
      forceGuardianStudentAccess: Boolean(guardianStudentId),
    },
  );

  await invalidateAttendanceWorkspaceCaches(res.application.schoolId);
  return res;
}

export async function getAttendanceAndLeaveReportSummary(params?: {
  branchId?: string | null;
  targetDate?: string;
  academicSessionId?: string | null;
}) {
  return runAttendanceTransaction(
    ["attendance.reports", "attendance.view", "leave.reports", "leave.view"],
    async (tx, scope) => {
      const allowed = getAllowedAttendanceBranchFilterList(scope, params?.branchId);
      const targetDate = params?.targetDate ?? getCurrentSchoolDateIso(scope.timezone);
      const dateObj = new Date(`${targetDate}T00:00:00.000Z`);

      const [
        studentRecords,
        staffRecords,
        pendingCorrections,
        pendingLeaves,
        lockPeriods,
        recentAlerts,
      ] = await Promise.all([
        tx.studentDailyAttendance.findMany({
          where: {
            schoolId: scope.schoolId,
            attendanceDate: dateObj,
            ...(allowed ? { branchId: { in: allowed } } : {}),
          },
          select: { attendanceDate: true, status: true },
        }),
        tx.employeeDailyAttendance.findMany({
          where: {
            schoolId: scope.schoolId,
            attendanceDate: dateObj,
            ...(allowed ? { branchId: { in: allowed } } : {}),
          },
          select: { status: true, isIncompleteCheckout: true, workedMinutes: true },
        }),
        tx.attendanceCorrectionRequest.count({
          where: {
            schoolId: scope.schoolId,
            status: "PENDING",
            ...(allowed ? { branchId: { in: allowed } } : {}),
          },
        }),
        tx.leaveApplication.count({
          where: {
            schoolId: scope.schoolId,
            status: { in: ["SUBMITTED", "PENDING_APPROVAL"] },
            ...(allowed ? { branchId: { in: allowed } } : {}),
          },
        }),
        tx.attendanceLockPeriod.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(allowed ? { branchId: { in: allowed } } : {}),
          },
          orderBy: { yearMonth: "desc" },
          take: 6,
        }),
        tx.studentAttendanceAlert.count({
          where: {
            schoolId: scope.schoolId,
            alertDate: dateObj,
            ...(allowed ? { branchId: { in: allowed } } : {}),
          },
        }),
      ]);

      const policy = await resolveEffectiveAttendancePolicyInTx(tx, scope.schoolId, {
        audience: "STUDENT",
        branchId: params?.branchId ?? scope.activeBranchId,
        academicSessionId: params?.academicSessionId ?? scope.activeAcademicSessionId,
        onDate: targetDate,
      });

      const studentPct = calculateStudentAttendancePercentage(
        studentRecords.map((r) => ({
          attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status as StudentAttendanceStatus,
        })),
        policy,
      );

      return {
        targetDate,
        studentAttendance: {
          totalRecords: studentRecords.length,
          presentCount: studentRecords.filter((r) => r.status === "PRESENT" || r.status === "LATE")
            .length,
          absentCount: studentRecords.filter((r) => r.status === "ABSENT").length,
          percentage: studentPct,
        },
        staffAttendance: {
          totalRecords: staffRecords.length,
          presentCount: staffRecords.filter((r) => r.status === "PRESENT" || r.status === "LATE")
            .length,
          incompleteCheckoutCount: staffRecords.filter((r) => r.isIncompleteCheckout).length,
          onLeaveCount: staffRecords.filter(
            (r) => r.status === "PAID_LEAVE" || r.status === "UNPAID_LEAVE",
          ).length,
        },
        exceptions: {
          pendingCorrections,
          pendingLeaveApprovals: pendingLeaves,
          alertsQueuedToday: recentAlerts,
        },
        lockPeriods,
      };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: params?.branchId },
  );
}
