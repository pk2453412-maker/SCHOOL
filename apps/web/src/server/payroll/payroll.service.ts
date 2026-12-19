import "server-only";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { getStorageRoot, resolvePayrollPrivateStoragePath } from "@arclivo/storage";
import {
  buildPayrollDisbursementJournalLines,
  buildPayrollRecognitionJournalLines,
  formatMinorUnits,
  parseMinorUnits,
} from "@arclivo/finance";
import {
  aggregateApprovedPayrollAdjustments,
  approvePayrollRun,
  assertCanDisburse,
  assertLiveBankTransferExecutionAllowed,
  assertNoDuplicateRegularEmployeeRun,
  assertValidPayrollPeriodRange,
  buildBankPaymentExportFile,
  buildPayslipSnapshot,
  buildPayrollSummaryByDepartment,
  calculateBatchPayrollRunEntries,
  calculateConfiguredStatutoryAmounts,
  computeSafePeriodRecovery,
  evaluateAttendanceSnapshotForPayroll,
  evaluateEmployeeFinalSettlement,
  exportPayrollRegisterCsv,
  exportPayrollRegisterXlsx,
  hashPayrollSnapshot,
  renderPayslipPdfBuffer,
  selectEffectiveCompensationWindows,
  type PayrollRunStatus,
  type PayslipSnapshotPayload,
} from "@arclivo/payroll";
import {
  nextPayrollSequenceNumber,
  PayrollServiceError,
  runPayrollTransaction,
  savePayrollPrivateFile,
  writePayrollAudit,
} from "./payroll-auth";
import {
  ensureSchoolFinanceBaselineInTx,
  postSystemJournalInTx,
} from "../finance/accounting.service";
import { invalidateFinanceAndDashboardCaches } from "../finance/finance-auth";

type JsonBigIntSafe<T> = T extends bigint
  ? string
  : T extends Date
    ? string
    : T extends Array<infer U>
      ? JsonBigIntSafe<U>[]
      : T extends object
        ? { [K in keyof T]: JsonBigIntSafe<T[K]> }
        : T;

function serializeBigIntFields<T>(value: T): JsonBigIntSafe<T> {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
  ) as JsonBigIntSafe<T>;
}

export async function listPayrollPeriodsAndRuns() {
  return runPayrollTransaction(["school.payroll.view", "payroll.view"], async (tx, scope) => {
    const [periods, runs, statutoryRules, advances, loans, adjustments] = await Promise.all([
      tx.payrollPeriod.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: { startDate: "desc" },
      }),
      tx.payrollRun.findMany({
        where: { schoolId: scope.schoolId },
        include: {
          period: true,
          entries: { include: { employee: true, components: true } },
          approvals: true,
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      tx.statutoryPayrollRuleVersion.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: { effectiveFrom: "desc" },
      }),
      tx.salaryAdvance.findMany({
        where: { schoolId: scope.schoolId },
        include: { employee: true },
        orderBy: { createdAt: "desc" },
      }),
      tx.employeeLoan.findMany({
        where: { schoolId: scope.schoolId },
        include: { employee: true },
        orderBy: { createdAt: "desc" },
      }),
      tx.payrollAdjustment.findMany({
        where: { schoolId: scope.schoolId },
        include: { employee: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return serializeBigIntFields({
      currency: scope.currency,
      periods,
      runs,
      statutoryRules,
      advances,
      loans,
      adjustments,
    });
  });
}

export async function createPayrollPeriod(input: {
  branchId?: string | null;
  periodCode: string;
  label: string;
  startDate: string;
  endDate: string;
  paymentDate: string;
  payFrequency?: string;
}) {
  return runPayrollTransaction(
    ["school.payroll.calculate", "payroll.configure"],
    async (tx, scope) => {
      const start = new Date(`${input.startDate.slice(0, 10)}T00:00:00.000Z`);
      const end = new Date(`${input.endDate.slice(0, 10)}T00:00:00.000Z`);
      const payDate = new Date(`${input.paymentDate.slice(0, 10)}T00:00:00.000Z`);
      assertValidPayrollPeriodRange(start, end, payDate);

      const period = await tx.payrollPeriod.create({
        data: {
          schoolId: scope.schoolId,
          code: input.periodCode.trim().toUpperCase(),
          name: input.label.trim(),
          frequency: input.payFrequency ?? "MONTHLY",
          startDate: start,
          endDate: end,
          paymentDate: payDate,
          branchId: input.branchId ?? null,
          createdByUserId: scope.actorId,
        },
      });
      await writePayrollAudit(tx, scope, {
        action: "payroll.period.created",
        entityType: "PayrollPeriod",
        entityId: period.id,
        metadata: { code: period.code },
      });
      return serializeBigIntFields(period);
    },
  );
}

export async function createAndCalculatePayrollRun(input: {
  periodId: string;
  branchId?: string | null;
  runType?: "REGULAR" | "ADJUSTMENT" | "FINAL_SETTLEMENT";
  prorationBasis?: "CALENDAR_DAYS" | "SCHEDULED_WORKING_DAYS" | "FIXED_CONTRACTUAL";
}) {
  return runPayrollTransaction(
    ["school.payroll.calculate", "payroll.prepare"],
    async (tx, scope) => {
      const period = await tx.payrollPeriod.findFirst({
        where: { id: input.periodId, schoolId: scope.schoolId },
      });
      if (!period)
        throw new PayrollServiceError("Payroll period not found.", 404, "PERIOD_NOT_FOUND");

      const runType = input.runType ?? "REGULAR";
      const basis = input.prorationBasis ?? "CALENDAR_DAYS";

      const existingRegularRuns = await tx.payrollRun.findMany({
        where: {
          schoolId: scope.schoolId,
          periodId: period.id,
          runKind: "REGULAR",
          status: { not: "CANCELLED" },
        },
        include: { entries: { select: { employeeId: true } } },
      });
      const existingEmployeeIds = new Set(
        existingRegularRuns.flatMap((r) => r.entries.map((e) => e.employeeId)),
      );

      const [
        employees,
        attendanceSnapshots,
        statutoryRules,
        approvedAdjustments,
        activeAdvances,
        activeLoans,
        lastRun,
      ] = await Promise.all([
        tx.employee.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(input.branchId ? { currentBranchId: input.branchId } : {}),
            status: { in: ["ACTIVE", "ON_LEAVE"] },
          },
          include: {
            currentDepartment: true,
            currentDesignation: true,
            compensations: { orderBy: { effectiveFrom: "asc" } },
            bankDetails: true,
          },
        }),
        tx.payrollAttendanceSnapshot.findMany({
          where: {
            schoolId: scope.schoolId,
            yearMonth: period.code.slice(0, 7),
          },
        }),
        tx.statutoryPayrollRuleVersion.findMany({
          where: {
            schoolId: scope.schoolId,
            isEnabled: true,
            effectiveFrom: { lte: period.endDate },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: period.startDate } }],
          },
        }),
        tx.payrollAdjustment.findMany({
          where: {
            schoolId: scope.schoolId,
            periodId: period.id,
            status: "APPROVED",
            appliedRunId: null,
          },
        }),
        tx.salaryAdvance.findMany({
          where: {
            schoolId: scope.schoolId,
            approvalStatus: "APPROVED",
            disbursedAt: { not: null },
          },
          include: { recoveries: { include: { payrollEntry: { include: { run: true } } } } },
        }),
        tx.employeeLoan.findMany({
          where: {
            schoolId: scope.schoolId,
            approvalStatus: "APPROVED",
            disbursedAt: { not: null },
          },
          include: { repayments: { include: { payrollEntry: { include: { run: true } } } } },
        }),
        tx.payrollRun.findFirst({
          where: { schoolId: scope.schoolId, periodId: period.id },
          orderBy: { runNumber: "desc" },
        }),
      ]);

      const attByEmp = new Map(attendanceSnapshots.map((s) => [s.employeeId, s]));
      const isExemptReviewed = statutoryRules.some(
        (r) => (r.configuration as Record<string, unknown>)?.isExemptReviewed === true,
      );
      const activeStatRule = statutoryRules.find(
        (r) => (r.configuration as Record<string, unknown>)?.isExemptReviewed !== true,
      );

      const calcInputs = [];
      const empMetadataMap = new Map<
        string,
        {
          employee: (typeof employees)[number];
          primaryCompId: string;
          attSnapshotId: string | null;
          payableDaysHundredths: number;
          denominatorUnits: number;
          presentDaysHundredths: number;
          paidLeaveHundredths: number;
          unpaidLeaveHundredths: number;
          unresolvedExceptionsCount: number;
          advanceRecoveries: Array<{ advanceId: string; amountMinor: bigint }>;
          loanRepayments: Array<{ loanId: string; amountMinor: bigint }>;
        }
      >();

      for (const emp of employees) {
        assertNoDuplicateRegularEmployeeRun({
          runType,
          existingRegularPeriodEmployeeIds: existingEmployeeIds,
          employeeId: emp.id,
        });

        const compWindows = selectEffectiveCompensationWindows({
          employmentStartDate: emp.joiningDate,
          employmentEndDate: null,
          employmentStatus: emp.status,
          periodStart: period.startDate,
          periodEnd: period.endDate,
          compensations: emp.compensations.map((c) => {
            const snap = (c.componentsSnapshot ?? {}) as Record<string, unknown>;
            return {
              compensationId: c.id,
              salaryStructureId: c.salaryStructureId,
              effectiveFrom: c.effectiveFrom,
              effectiveTo: c.effectiveTo,
              basicMinor: BigInt(String(snap.basicMinor ?? c.earningsTotalMinor ?? "0")),
              hraMinor: BigInt(String(snap.hraMinor ?? "0")),
              travelAllowanceMinor: BigInt(String(snap.travelAllowanceMinor ?? "0")),
              specialAllowanceMinor: BigInt(String(snap.specialAllowanceMinor ?? "0")),
            };
          }),
        });
        if (!compWindows.eligible || compWindows.windows.length === 0) continue;

        const att = attByEmp.get(emp.id);
        const calendarDays = Math.max(
          1,
          Math.round((period.endDate.getTime() - period.startDate.getTime()) / 86_400_000) + 1,
        );
        const attEval = att
          ? evaluateAttendanceSnapshotForPayroll(
              {
                snapshotId: att.id,
                isFinalized: true,
                presentDays: att.presentDaysHundredths / 100,
                paidLeaveDays: att.paidLeaveHundredths / 100,
                unpaidLeaveDays: att.unpaidLeaveHundredths / 100,
                holidaysAndWeekends: att.weeklyOffDays + att.holidayDays,
                scheduledWorkingDays: att.scheduledWorkingDays,
                calendarDays,
                unresolvedExceptionsCount: att.unresolvedExceptionsCount,
              },
              basis,
            )
          : {
              payableUnits: compWindows.totalEmployedCalendarDays,
              denominatorUnits: calendarDays,
              paidLeaveIncluded: false,
              unpaidLeaveDays: 0,
              requiresReviewReasons: ["ATTENDANCE_NOT_FINALIZED"],
            };

        const empAdjustments = approvedAdjustments.filter((a) => a.employeeId === emp.id);
        const adjTotals = aggregateApprovedPayrollAdjustments(
          empAdjustments.map((a) => ({
            id: a.id,
            category: a.adjustmentKind as "BONUS",
            direction: a.adjustmentKind === "RECOVERY" ? "DEDUCTION" : "EARNING",
            amountMinor: a.amountMinor,
            approvalStatus: a.status,
          })),
        );

        let advRecoveryTotal = 0n;
        const empAdvRecoveries: Array<{ advanceId: string; amountMinor: bigint }> = [];
        for (const adv of activeAdvances.filter((a) => a.employeeId === emp.id)) {
          const alreadyThisPeriod = adv.recoveries.some(
            (r) => r.payrollEntry.run.periodId === period.id,
          );
          const rec = computeSafePeriodRecovery({
            isDisbursed: Boolean(adv.disbursedAt),
            approvalStatus: adv.approvalStatus,
            remainingPrincipalMinor: adv.principalMinor - adv.recoveredMinor,
            scheduledMonthlyRecoveryMinor: adv.monthlyRecoveryMinor,
            alreadyRecoveredThisPeriod: alreadyThisPeriod,
          });
          if (rec.recoverableMinor > 0n) {
            advRecoveryTotal += rec.recoverableMinor;
            empAdvRecoveries.push({ advanceId: adv.id, amountMinor: rec.recoverableMinor });
          }
        }

        let loanRecoveryTotal = 0n;
        const empLoanRepayments: Array<{ loanId: string; amountMinor: bigint }> = [];
        for (const ln of activeLoans.filter((l) => l.employeeId === emp.id)) {
          const alreadyThisPeriod = ln.repayments.some(
            (r) => r.payrollEntry?.run.periodId === period.id,
          );
          const rec = computeSafePeriodRecovery({
            isDisbursed: Boolean(ln.disbursedAt),
            approvalStatus: ln.approvalStatus,
            remainingPrincipalMinor: ln.principalMinor - ln.recoveredMinor,
            scheduledMonthlyRecoveryMinor: ln.monthlyRecoveryMinor,
            alreadyRecoveredThisPeriod: alreadyThisPeriod,
          });
          if (rec.recoverableMinor > 0n) {
            loanRecoveryTotal += rec.recoverableMinor;
            empLoanRepayments.push({ loanId: ln.id, amountMinor: rec.recoverableMinor });
          }
        }

        const segmentFactorRatio =
          compWindows.totalEmployedCalendarDays > 0
            ? attEval.payableUnits / compWindows.totalEmployedCalendarDays
            : 1;

        const calcSegments = compWindows.windows.map((w) => ({
          compensationId: w.compensationId,
          payableUnits: Math.max(0, w.activeDays * segmentFactorRatio),
          denominatorUnits: attEval.denominatorUnits,
          basicMinor: w.segment.basicMinor,
          hraMinor: w.segment.hraMinor,
          travelAllowanceMinor: w.segment.travelAllowanceMinor,
          specialAllowanceMinor: w.segment.specialAllowanceMinor,
        }));

        const basicSum = calcSegments.reduce((s, x) => s + x.basicMinor, 0n);
        let statutoryMode:
          | {
              configured: true;
              ruleVersionId: string;
              employeeContributionMinor: bigint;
              employerContributionMinor: bigint;
              taxWithholdingMinor: bigint;
            }
          | { configured: false; reviewedExempt: boolean };

        if (activeStatRule) {
          const cfg = (activeStatRule.configuration ?? {}) as {
            employeeRateBps?: number;
            employerRateBps?: number;
            wageCeilingMinor?: string;
          };
          const statCalc = calculateConfiguredStatutoryAmounts({
            grossEarningsMinor: basicSum,
            basicEarningsMinor: basicSum,
            employeeRateBps: cfg.employeeRateBps ?? 0,
            employerRateBps: cfg.employerRateBps ?? 0,
            wageCeilingMinor: cfg.wageCeilingMinor ? BigInt(cfg.wageCeilingMinor) : null,
          });
          statutoryMode = {
            configured: true,
            ruleVersionId: activeStatRule.id,
            employeeContributionMinor: statCalc.employeeDeductionMinor,
            employerContributionMinor: statCalc.employerContributionMinor,
            taxWithholdingMinor: statCalc.taxWithholdingMinor,
          };
        } else {
          statutoryMode = { configured: false, reviewedExempt: isExemptReviewed };
        }

        calcInputs.push({
          employeeId: emp.id,
          currency: scope.currency,
          segments: calcSegments,
          overtimeMinor: adjTotals.overtimeMinor,
          bonusMinor: adjTotals.bonusMinor,
          incentivesMinor: adjTotals.incentivesMinor,
          arrearsMinor: adjTotals.arrearsMinor,
          reimbursementMinor: adjTotals.reimbursementMinor,
          advanceRecoveryMinor: advRecoveryTotal,
          loanRecoveryMinor: loanRecoveryTotal,
          approvedOtherDeductionMinor: adjTotals.otherDeductionsMinor,
          statutoryMode,
          attendanceFinalized: !attEval.requiresReviewReasons.includes("ATTENDANCE_NOT_FINALIZED"),
          unresolvedAttendanceExceptions: attEval.requiresReviewReasons.includes(
            "UNRESOLVED_ATTENDANCE_EXCEPTIONS",
          ),
        });

        empMetadataMap.set(emp.id, {
          employee: emp,
          primaryCompId: compWindows.windows[compWindows.windows.length - 1]!.compensationId,
          attSnapshotId: att?.id ?? null,
          payableDaysHundredths: Math.round(attEval.payableUnits * 100),
          denominatorUnits: attEval.denominatorUnits,
          presentDaysHundredths: att?.presentDaysHundredths ?? 0,
          paidLeaveHundredths: att?.paidLeaveHundredths ?? 0,
          unpaidLeaveHundredths: att?.unpaidLeaveHundredths ?? 0,
          unresolvedExceptionsCount: att?.unresolvedExceptionsCount ?? 0,
          advanceRecoveries: empAdvRecoveries,
          loanRepayments: empLoanRepayments,
        });
      }

      const batch = calculateBatchPayrollRunEntries(calcInputs);
      const runStatus: PayrollRunStatus = batch.hasBlockingFlags
        ? "REVIEW_REQUIRED"
        : "PENDING_APPROVAL";
      const runNumber = (lastRun?.runNumber ?? 0) + 1;

      const run = await tx.payrollRun.create({
        data: {
          schoolId: scope.schoolId,
          periodId: period.id,
          branchId: input.branchId ?? null,
          runNumber,
          runKind: runType,
          status: runStatus,
          currency: scope.currency,
          snapshotHash: batch.snapshotHash,
          statutoryConfigSnapshot: serializeBigIntFields({
            configuredRuleId: activeStatRule?.id ?? null,
            reviewedExempt: isExemptReviewed,
          }),
          totalGrossMinor: batch.totalGrossMinor,
          totalDeductionsMinor: batch.totalDeductionsMinor,
          totalNetMinor: batch.totalNetPayableMinor,
          totalEmployerMinor: batch.totalEmployerContributionMinor,
          preparedByUserId: scope.actorId,
        },
      });

      for (const entry of batch.entries) {
        const meta = empMetadataMap.get(entry.employeeId)!;
        const emp = meta.employee;
        const snapHash = hashPayrollSnapshot(entry);

        await tx.payrollEmployeeSnapshot.create({
          data: {
            schoolId: scope.schoolId,
            runId: run.id,
            employeeId: emp.id,
            compensationId: meta.primaryCompId,
            attendanceSnapshotId: meta.attSnapshotId,
            employeeCode: emp.employeeCode,
            employeeName: emp.displayName,
            departmentName: emp.currentDepartment?.name ?? null,
            designationName: emp.currentDesignation?.name ?? null,
            bankLast4: emp.bankDetails?.accountLast4 ?? null,
            snapshotPayload: serializeBigIntFields(entry) as unknown as Prisma.InputJsonValue,
            snapshotHash: snapHash,
          },
        });

        const createdEntry = await tx.payrollEntry.create({
          data: {
            schoolId: scope.schoolId,
            runId: run.id,
            employeeId: emp.id,
            branchId: emp.currentBranchId ?? null,
            compensationId: meta.primaryCompId,
            attendanceSnapshotIds: meta.attSnapshotId ? [meta.attSnapshotId] : [],
            currency: scope.currency,
            grossMinor: entry.grossEarningsMinor,
            deductionsMinor: entry.totalDeductionsMinor,
            netMinor: entry.netSalaryMinor,
            employerContribMinor: entry.employerContributionMinor,
            payableDaysHundredths: meta.payableDaysHundredths,
            denominatorUnits: meta.denominatorUnits,
            prorationBasis: basis,
            presentDaysHundredths: meta.presentDaysHundredths,
            paidLeaveHundredths: meta.paidLeaveHundredths,
            unpaidLeaveHundredths: meta.unpaidLeaveHundredths,
            approvedOvertimeMinutes: 0,
            unresolvedExceptionsCount: meta.unresolvedExceptionsCount,
            status: entry.status,
            reviewReasons: entry.reviewFlags,
            snapshot: serializeBigIntFields(entry) as unknown as Prisma.InputJsonValue,
            components: {
              create: [
                ...entry.earnings.map((e) => ({
                  schoolId: scope.schoolId,
                  code: e.code,
                  label: e.name,
                  componentKind: "EARNING",
                  amountMinor: e.amountMinor,
                  isEmployerCost: false,
                })),
                ...entry.deductions.map((d) => ({
                  schoolId: scope.schoolId,
                  code: d.code,
                  label: d.name,
                  componentKind: "DEDUCTION",
                  amountMinor: d.amountMinor,
                  isEmployerCost: false,
                })),
                ...(entry.employerContributionMinor > 0n
                  ? [
                      {
                        schoolId: scope.schoolId,
                        code: "STATUTORY_ER",
                        label: "Employer Statutory Contribution",
                        componentKind: "EMPLOYER_CONTRIBUTION",
                        amountMinor: entry.employerContributionMinor,
                        isEmployerCost: true,
                      },
                    ]
                  : []),
              ],
            },
          },
        });

        for (const advRec of meta.advanceRecoveries) {
          await tx.salaryAdvanceRecovery.create({
            data: {
              schoolId: scope.schoolId,
              advanceId: advRec.advanceId,
              payrollEntryId: createdEntry.id,
              amountMinor: advRec.amountMinor,
            },
          });
        }
        for (const lnRec of meta.loanRepayments) {
          await tx.employeeLoanRepayment.create({
            data: {
              schoolId: scope.schoolId,
              loanId: lnRec.loanId,
              payrollEntryId: createdEntry.id,
              amountMinor: lnRec.amountMinor,
              sourceKind: "PAYROLL_RECOVERY",
              idempotencyKey: `LNREC:${run.id}:${lnRec.loanId}`,
            },
          });
        }
      }

      await writePayrollAudit(tx, scope, {
        action: "payroll.run.calculated",
        entityType: "PayrollRun",
        entityId: run.id,
        metadata: {
          runNumber: run.runNumber,
          status: run.status,
          entriesCount: batch.entries.length,
          hasBlockingFlags: batch.hasBlockingFlags,
        },
      });
      return serializeBigIntFields({
        run,
        entriesCount: batch.entries.length,
        hasBlockingFlags: batch.hasBlockingFlags,
      });
    },
  );
}

export async function approveOrReviewPayrollRun(
  runId: string,
  action: "REVIEW" | "APPROVE",
  reason?: string,
) {
  const perm =
    action === "REVIEW" ? "school.payroll.review" : ["school.payroll.approve", "payroll.approve"];
  return runPayrollTransaction(perm, async (tx, scope) => {
    await tx.$executeRaw`SELECT id FROM "payroll_runs" WHERE id = ${runId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const run = await tx.payrollRun.findFirst({
      where: { id: runId, schoolId: scope.schoolId },
      include: { entries: true },
    });
    if (!run) throw new PayrollServiceError("Payroll run not found.", 404, "RUN_NOT_FOUND");

    if (action === "REVIEW") {
      if (run.preparedByUserId === scope.actorId) {
        throw new PayrollServiceError(
          "Preparer should not self-review when separation of duties is enforced.",
          403,
          "SEPARATION_OF_DUTIES",
        );
      }
      const updated = await tx.payrollRun.update({
        where: { id: run.id },
        data: { status: "PENDING_APPROVAL", reviewerUserId: scope.actorId, reviewedAt: new Date() },
      });
      await tx.payrollApproval.create({
        data: {
          schoolId: scope.schoolId,
          runId: run.id,
          stage: "REVIEWER",
          snapshotHash: run.snapshotHash ?? "",
          actorUserId: scope.actorId,
          decision: "APPROVED",
          reason: reason ?? null,
        },
      });
      return serializeBigIntFields(updated);
    }

    const statutoryBlocked = run.entries.some(
      (e) =>
        Array.isArray(e.reviewReasons) && e.reviewReasons.includes("STATUTORY_RULES_UNCONFIGURED"),
    );
    const hasReviewEntries = run.entries.some((e) => e.status === "REVIEW_REQUIRED");

    approvePayrollRun({
      preparedByUserId: run.preparedByUserId,
      reviewedByUserId: run.reviewerUserId,
      approverUserId: scope.actorId,
      expectedSnapshotHash: run.snapshotHash ?? "",
      currentSnapshotHash: run.snapshotHash ?? "",
      hasReviewRequiredEntries: hasReviewEntries,
      statutoryUnconfiguredBlocked: statutoryBlocked,
      currentStatus: run.status as PayrollRunStatus,
    });

    const updated = await tx.payrollRun.update({
      where: { id: run.id },
      data: { status: "APPROVED", approvedByUserId: scope.actorId, approvedAt: new Date() },
    });
    await tx.payrollApproval.create({
      data: {
        schoolId: scope.schoolId,
        runId: run.id,
        stage: "APPROVER",
        snapshotHash: run.snapshotHash ?? "",
        actorUserId: scope.actorId,
        decision: "APPROVED",
        reason: reason ?? null,
      },
    });
    await writePayrollAudit(tx, scope, {
      action: "payroll.run.approved",
      entityType: "PayrollRun",
      entityId: run.id,
      metadata: { runNumber: run.runNumber },
    });
    return serializeBigIntFields(updated);
  });
}

export async function postPayrollRunToAccounting(runId: string) {
  return runPayrollTransaction(
    ["school.payroll.post", "school.accounting.journals.post"],
    async (tx, scope) => {
      await tx.$executeRaw`SELECT id FROM "payroll_runs" WHERE id = ${runId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
      const run = await tx.payrollRun.findFirst({
        where: { id: runId, schoolId: scope.schoolId },
        include: {
          period: true,
          entries: { include: { advanceRecoveries: true, loanRepayments: true, components: true } },
        },
      });
      if (!run) throw new PayrollServiceError("Payroll run not found.", 404, "RUN_NOT_FOUND");
      if (run.status === "POSTED" && run.postedJournalId) return serializeBigIntFields(run);
      if (run.status !== "APPROVED") {
        throw new PayrollServiceError(
          "Payroll run must be APPROVED before posting to general ledger.",
          409,
          "INVALID_STATUS",
        );
      }

      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const salaryExpenseAcc = baseline.accountByRoleKey.get("SALARY_EXPENSE")!;
      const employerExpAcc = baseline.accountByRoleKey.get("EMPLOYER_STATUTORY_EXPENSE")!;
      const salaryPayableAcc = baseline.accountByRoleKey.get("SALARY_PAYABLE")!;
      const statPayableAcc = baseline.accountByRoleKey.get("STATUTORY_PAYABLE")!;
      const empAdvanceAcc = baseline.accountByRoleKey.get("EMPLOYEE_ADVANCE")!;

      const advanceRecoveryMinor = run.entries.reduce(
        (sum, e) =>
          sum +
          e.advanceRecoveries.reduce((s, r) => s + r.amountMinor, 0n) +
          e.loanRepayments.reduce((s, r) => s + r.amountMinor, 0n),
        0n,
      );
      const statutoryDeductionsMinor = run.entries.reduce(
        (sum, e) =>
          sum +
          e.components
            .filter(
              (c) => c.componentKind === "DEDUCTION" && ["STATUTORY_EMP", "TDS"].includes(c.code),
            )
            .reduce((s, c) => s + c.amountMinor, 0n),
        0n,
      );
      const otherDeductionsMinor =
        run.totalDeductionsMinor - statutoryDeductionsMinor - advanceRecoveryMinor;

      const journal = await postSystemJournalInTx(tx, scope, {
        transactionDate: run.period.endDate,
        description: `Payroll Recognition (${run.period.code} Run #${run.runNumber})`,
        sourceModule: "PAYROLL_RUN",
        sourceId: run.id,
        idempotencyKey: `PAYROLLPOST:${run.id}`,
        voucherType: "JOURNAL",
        branchId: run.branchId,
        lines: buildPayrollRecognitionJournalLines({
          salaryExpenseAccount: {
            accountId: salaryExpenseAcc.id,
            accountCode: salaryExpenseAcc.code,
            accountName: salaryExpenseAcc.name,
          },
          employerContributionExpenseAccount: {
            accountId: employerExpAcc.id,
            accountCode: employerExpAcc.code,
            accountName: employerExpAcc.name,
          },
          salaryPayableAccount: {
            accountId: salaryPayableAcc.id,
            accountCode: salaryPayableAcc.code,
            accountName: salaryPayableAcc.name,
          },
          statutoryPayableAccount: {
            accountId: statPayableAcc.id,
            accountCode: statPayableAcc.code,
            accountName: statPayableAcc.name,
          },
          advanceRecoveryAssetAccount: {
            accountId: empAdvanceAcc.id,
            accountCode: empAdvanceAcc.code,
            accountName: empAdvanceAcc.name,
          },
          grossSalaryMinor: run.totalGrossMinor,
          netPayableMinor: run.totalNetMinor,
          statutoryDeductionsMinor,
          advanceRecoveryMinor,
          otherDeductionsMinor: otherDeductionsMinor > 0n ? otherDeductionsMinor : 0n,
          employerContributionsMinor: run.totalEmployerMinor,
          runNumber: `${run.period.code}-#${run.runNumber}`,
          branchId: run.branchId,
        }),
      });

      // Update recovered principal on advances and loans atomically at posting
      for (const entry of run.entries) {
        for (const rec of entry.advanceRecoveries) {
          await tx.salaryAdvance.update({
            where: { id: rec.advanceId },
            data: { recoveredMinor: { increment: rec.amountMinor } },
          });
        }
        for (const ln of entry.loanRepayments) {
          await tx.employeeLoan.update({
            where: { id: ln.loanId },
            data: { recoveredMinor: { increment: ln.amountMinor } },
          });
        }
        await tx.payrollEntry.update({ where: { id: entry.id }, data: { status: "POSTED" } });
      }

      const updated = await tx.payrollRun.update({
        where: { id: run.id },
        data: {
          status: "POSTED",
          postedByUserId: scope.actorId,
          postedAt: new Date(),
          postedJournalId: journal.id,
        },
      });
      await writePayrollAudit(tx, scope, {
        action: "payroll.run.posted",
        entityType: "PayrollRun",
        entityId: run.id,
        metadata: { runNumber: run.runNumber, journalNumber: journal.journalNumber },
      });
      await invalidateFinanceAndDashboardCaches(scope.schoolId);
      return serializeBigIntFields(updated);
    },
  );
}

export async function recordSalaryDisbursement(input: {
  runId: string;
  method: "BANK_TRANSFER" | "CASH" | "BANK_FILE_EXPORT";
  bankAccountId?: string | null;
  externalReference?: string;
  employeeIds?: string[];
  executeLiveBankTransfer?: boolean;
}) {
  assertLiveBankTransferExecutionAllowed(Boolean(input.executeLiveBankTransfer));

  return runPayrollTransaction(
    ["school.payroll.disburse", "payroll.process"],
    async (tx, scope) => {
      await tx.$executeRaw`SELECT id FROM "payroll_runs" WHERE id = ${input.runId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
      const run = await tx.payrollRun.findFirst({
        where: { id: input.runId, schoolId: scope.schoolId },
        include: {
          period: true,
          entries: { include: { employee: { include: { bankDetails: true } } } },
        },
      });
      if (!run) throw new PayrollServiceError("Payroll run not found.", 404, "RUN_NOT_FOUND");

      assertCanDisburse({
        runStatus: run.status as PayrollRunStatus,
        approvedSnapshotHash: run.snapshotHash,
        currentSnapshotHash: run.snapshotHash ?? "",
        approverUserId: run.approvedByUserId,
        paymentAuthorizerUserId: scope.actorId,
        enforceDistinctPaymentAuthorizer: false,
      });

      const targetEntries = run.entries.filter(
        (e) =>
          ["POSTED", "PARTIALLY_PAID", "FAILED"].includes(e.status) &&
          (!input.employeeIds?.length || input.employeeIds.includes(e.employeeId)),
      );
      if (targetEntries.length === 0) {
        throw new PayrollServiceError(
          "No payable posted payroll entries match.",
          404,
          "NO_PAYABLE_ENTRIES",
        );
      }

      if (input.method === "BANK_FILE_EXPORT") {
        const bankFile = buildBankPaymentExportFile(
          targetEntries.map((e) => ({
            employeeCode: e.employee.employeeCode,
            employeeName: e.employee.displayName,
            bankName: e.employee.bankDetails?.bankName ?? "UNSPECIFIED",
            accountLast4: e.employee.bankDetails?.accountLast4 ?? "0000",
            routingLast4: e.employee.bankDetails?.routingLast4 ?? "0000",
            amountMajor: formatMinorUnits(e.netMinor, scope.currency),
            currency: scope.currency,
            paymentReference: `PAY-${run.period.code}-${e.employee.employeeCode}`,
          })),
        );
        const stored = await savePayrollPrivateFile({
          tx,
          schoolId: scope.schoolId,
          actorUserId: scope.actorId,
          bucket: "disbursements",
          originalName: `bank-batch-${run.period.code}-run-${run.runNumber}.csv`,
          mimeType: "text/csv",
          data: Buffer.from(bankFile.csvContent, "utf8"),
        });
        return {
          mode: "EXPORT_ONLY",
          notice: bankFile.notice,
          fileAssetId: stored.fileAssetId,
          recordCount: bankFile.recordCount,
          csvContent: bankFile.csvContent,
        };
      }

      const totalMinor = targetEntries.reduce((s, e) => s + e.netMinor, 0n);
      const disbursementId = randomUUID();
      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const salaryPayableAcc = baseline.accountByRoleKey.get("SALARY_PAYABLE")!;
      const paySource = baseline.accountByRoleKey.get(input.method === "CASH" ? "CASH" : "BANK")!;

      const journal = await postSystemJournalInTx(tx, scope, {
        transactionDate: new Date(),
        description: `Salary Disbursement (${run.period.code} Run #${run.runNumber})`,
        sourceModule: "PAYROLL_DISBURSEMENT",
        sourceId: disbursementId,
        idempotencyKey: `DISB:${disbursementId}`,
        voucherType: "PAYMENT",
        branchId: run.branchId,
        lines: buildPayrollDisbursementJournalLines({
          salaryPayableAccount: {
            accountId: salaryPayableAcc.id,
            accountCode: salaryPayableAcc.code,
            accountName: salaryPayableAcc.name,
          },
          bankOrCashAccount: {
            accountId: paySource.id,
            accountCode: paySource.code,
            accountName: paySource.name,
          },
          amountMinor: totalMinor,
          disbursementNumber: `${run.period.code}-#${run.runNumber}`,
          branchId: run.branchId,
        }),
      });

      const paymentMethod = input.method === "CASH" ? "CASH" : "BANK_TRANSFER";
      const disbursement = await tx.payrollDisbursement.create({
        data: {
          id: disbursementId,
          schoolId: scope.schoolId,
          runId: run.id,
          bankAccountId: input.bankAccountId ?? null,
          paymentMethod,
          currency: scope.currency,
          totalMinor,
          idempotencyKey: `DISB:${disbursementId}`,
          status: "COMPLETED",
          authorizedByUserId: scope.actorId,
          postedJournalId: journal.id,
          completedAt: new Date(),
        },
      });
      await tx.payrollDisbursementItem.createMany({
        data: targetEntries.map((e) => ({
          schoolId: scope.schoolId,
          disbursementId: disbursement.id,
          payrollEntryId: e.id,
          amountMinor: e.netMinor,
          currency: scope.currency,
          paymentMethod,
          paymentReference: input.externalReference ?? `SAL-${e.employee.employeeCode}`,
          status: "PAID",
          paidAt: new Date(),
        })),
      });
      const fullDisbursement = await tx.payrollDisbursement.findUnique({
        where: { id: disbursement.id },
        include: { items: true },
      });

      for (const e of targetEntries) {
        await tx.payrollEntry.update({ where: { id: e.id }, data: { status: "PAID" } });
      }
      const unpaidRemain = await tx.payrollEntry.count({
        where: { schoolId: scope.schoolId, runId: run.id, status: { not: "PAID" } },
      });
      await tx.payrollRun.update({
        where: { id: run.id },
        data: { status: unpaidRemain === 0 ? "PAID" : "PARTIALLY_PAID" },
      });

      await writePayrollAudit(tx, scope, {
        action: "payroll.disbursement.recorded",
        entityType: "PayrollDisbursement",
        entityId: disbursement.id,
        metadata: {
          runNumber: run.runNumber,
          totalMinor: totalMinor.toString(),
          itemsCount: targetEntries.length,
        },
      });
      await invalidateFinanceAndDashboardCaches(scope.schoolId);
      return serializeBigIntFields(fullDisbursement);
    },
  );
}

export async function generatePayslipsForRun(runId: string) {
  return runPayrollTransaction(
    ["school.payroll.generate_payslips", "payroll.process"],
    async (tx, scope) => {
      const run = await tx.payrollRun.findFirst({
        where: { id: runId, schoolId: scope.schoolId },
        include: {
          period: true,
          entries: {
            include: {
              employee: { include: { currentDepartment: true, currentDesignation: true } },
              components: true,
            },
          },
        },
      });
      if (!run) throw new PayrollServiceError("Payroll run not found.", 404, "RUN_NOT_FOUND");
      if (!["APPROVED", "POSTED", "PARTIALLY_PAID", "PAID"].includes(run.status)) {
        throw new PayrollServiceError(
          "Payslips require an approved or posted payroll run.",
          409,
          "INVALID_STATUS",
        );
      }

      const school = await tx.school.findUnique({ where: { id: scope.schoolId } });
      const createdPayslips = [];

      for (const entry of run.entries) {
        const existing = await tx.payslip.findFirst({
          where: { schoolId: scope.schoolId, payrollEntryId: entry.id, version: 1 },
        });
        if (existing) {
          createdPayslips.push(existing);
          continue;
        }
        const payslipNumber = await nextPayrollSequenceNumber(
          tx,
          scope.schoolId,
          "FIN_PAYSLIP",
          `PS-${run.period.code}-`,
          4,
        );
        const snap: PayslipSnapshotPayload = buildPayslipSnapshot({
          schoolName: school?.name ?? "Arclivo School",
          schoolAddress: "Campus Campus",
          branchName: "Main Campus",
          payslipNumber,
          periodLabel: run.period.name,
          payDateIso: run.period.paymentDate.toISOString(),
          employeeCode: entry.employee.employeeCode,
          employeeName: entry.employee.displayName,
          departmentName: entry.employee.currentDepartment?.name ?? "General",
          designationName: entry.employee.currentDesignation?.name ?? "Staff",
          currency: scope.currency,
          payableUnits: entry.payableDaysHundredths / 100,
          denominatorUnits: entry.denominatorUnits,
          earnings: entry.components
            .filter((c) => c.componentKind === "EARNING")
            .map((c) => ({ code: c.code, name: c.label, amountMinor: c.amountMinor })),
          deductions: entry.components
            .filter((c) => c.componentKind === "DEDUCTION")
            .map((c) => ({ code: c.code, name: c.label, amountMinor: c.amountMinor })),
          employerContributions: entry.components
            .filter((c) => c.componentKind === "EMPLOYER_CONTRIBUTION")
            .map((c) => ({ code: c.code, name: c.label, amountMinor: c.amountMinor })),
          grossEarningsMinor: entry.grossMinor,
          totalDeductionsMinor: entry.deductionsMinor,
          netSalaryMinor: entry.netMinor,
          paymentStatus: entry.status === "PAID" ? "PAID" : "UNPAID",
        });

        const pdfBuffer = await renderPayslipPdfBuffer(snap);
        const storedPdf = await savePayrollPrivateFile({
          tx,
          schoolId: scope.schoolId,
          actorUserId: scope.actorId,
          bucket: "payslips",
          originalName: `${payslipNumber}.pdf`,
          mimeType: "application/pdf",
          data: pdfBuffer,
        });

        const payslip = await tx.payslip.create({
          data: {
            schoolId: scope.schoolId,
            payrollEntryId: entry.id,
            employeeId: entry.employeeId,
            periodId: run.periodId,
            runId: run.id,
            payslipNumber,
            version: 1,
            snapshotHash: hashPayrollSnapshot(snap),
            snapshot: serializeBigIntFields(snap) as unknown as Prisma.InputJsonValue,
            storageKey: storedPdf.storageKey,
            pdfFileId: storedPdf.fileAssetId,
            issuedByUserId: scope.actorId,
          },
        });
        createdPayslips.push(payslip);
      }

      await writePayrollAudit(tx, scope, {
        action: "payroll.payslips.generated",
        entityType: "PayrollRun",
        entityId: run.id,
        metadata: { count: createdPayslips.length },
      });
      return serializeBigIntFields({ count: createdPayslips.length, payslips: createdPayslips });
    },
  );
}

export async function listAuthorizedPayslips() {
  return runPayrollTransaction(
    ["school.payroll.view", "payroll.view"],
    async (tx, scope) => {
      const payslips = await tx.payslip.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(scope.accessMode === "SELF_EMPLOYEE"
            ? { employeeId: scope.linkedEmployeeId ?? "__NONE__" }
            : {}),
        },
        include: { employee: true, period: true },
        orderBy: { issuedAt: "desc" },
        take: 100,
      });
      return serializeBigIntFields({ accessMode: scope.accessMode, payslips });
    },
    { allowSelfEmployeePayslipAccess: true },
  );
}

export async function listOwnEmployeePayslips() {
  return runPayrollTransaction(
    ["school.payroll.payslips.view_own", "school.payroll.view", "payroll.view"],
    async (tx, scope) => {
      const link = await tx.employeeAccountLink.findFirst({
        where: {
          schoolId: scope.schoolId,
          userId: scope.actorId,
          membershipId: scope.actorMembershipId,
          status: "ACTIVE",
        },
        select: { employeeId: true },
      });
      if (!link)
        throw new PayrollServiceError(
          "No active employee identity is linked to this membership.",
          403,
          "EMPLOYEE_LINK_REQUIRED",
        );

      const payslips = await tx.payslip.findMany({
        where: { schoolId: scope.schoolId, employeeId: link.employeeId },
        select: {
          id: true,
          payslipNumber: true,
          version: true,
          issuedAt: true,
          snapshot: true,
          pdfFileId: true,
          period: { select: { code: true, name: true, paymentDate: true } },
        },
        orderBy: { issuedAt: "desc" },
        take: 60,
      });
      return payslips.map((payslip) => {
        const snapshot = payslip.snapshot as {
          currency?: string;
          grossEarningsMinor?: number | string;
          totalDeductionsMinor?: number | string;
          netSalaryMinor?: number | string;
          paymentStatus?: string;
        };
        return {
          id: payslip.id,
          payslipNumber: payslip.payslipNumber,
          version: payslip.version,
          issuedAt: payslip.issuedAt.toISOString(),
          period: payslip.period,
          currency: snapshot.currency ?? scope.currency,
          grossEarningsMinor: String(snapshot.grossEarningsMinor ?? "0"),
          totalDeductionsMinor: String(snapshot.totalDeductionsMinor ?? "0"),
          netSalaryMinor: String(snapshot.netSalaryMinor ?? "0"),
          paymentStatus: snapshot.paymentStatus ?? "UNKNOWN",
          pdfAvailable: Boolean(payslip.pdfFileId),
        };
      });
    },
    { allowSelfEmployeePayslipAccess: true, allowSuspendedSchoolReadOnly: true },
  );
}

export async function downloadOwnEmployeePayslipPdf(payslipId: string) {
  return runPayrollTransaction(
    ["school.payroll.payslips.view_own", "school.payroll.view", "payroll.view"],
    async (tx, scope) => {
      const link = await tx.employeeAccountLink.findFirst({
        where: {
          schoolId: scope.schoolId,
          userId: scope.actorId,
          membershipId: scope.actorMembershipId,
          status: "ACTIVE",
        },
        select: { employeeId: true },
      });
      if (!link)
        throw new PayrollServiceError(
          "No active employee identity is linked to this membership.",
          403,
          "EMPLOYEE_LINK_REQUIRED",
        );

      const payslip = await tx.payslip.findFirst({
        where: { id: payslipId, schoolId: scope.schoolId, employeeId: link.employeeId },
        select: { id: true, payslipNumber: true, pdfFileId: true },
      });
      if (!payslip?.pdfFileId)
        throw new PayrollServiceError("Published payslip PDF not found.", 404, "PAYSLIP_NOT_FOUND");
      const asset = await tx.fileAsset.findFirst({
        where: {
          id: payslip.pdfFileId,
          schoolId: scope.schoolId,
          category: "PAYROLL",
          visibility: "PRIVATE",
          lifecycleStatus: "ACTIVE",
        },
        select: { id: true, mimeType: true, originalFilename: true },
      });
      if (!asset)
        throw new PayrollServiceError(
          "Published payslip PDF is unavailable.",
          404,
          "PAYSLIP_FILE_UNAVAILABLE",
        );

      const path = resolvePayrollPrivateStoragePath(
        getStorageRoot(),
        scope.schoolId,
        "payslips",
        asset.id,
      );
      let buffer: Buffer;
      try {
        buffer = await readFile(path);
      } catch {
        throw new PayrollServiceError(
          "Published payslip PDF could not be read.",
          404,
          "PAYSLIP_FILE_UNAVAILABLE",
        );
      }
      await writePayrollAudit(tx, scope, {
        action: "employee.payslip.downloaded",
        entityType: "Payslip",
        entityId: payslip.id,
        metadata: { fileId: asset.id },
      });
      return {
        filename: asset.originalFilename || `${payslip.payslipNumber}.pdf`,
        mimeType: asset.mimeType,
        buffer,
      };
    },
    { allowSelfEmployeePayslipAccess: true, allowSuspendedSchoolReadOnly: true },
  );
}

export async function createOrDisburseSalaryAdvance(input: {
  employeeId: string;
  principalDecimal: string;
  monthlyRecoveryDecimal: string;
  reason: string;
  approveAndDisburse?: boolean;
}) {
  return runPayrollTransaction(["school.payroll.manage_advances"], async (tx, scope) => {
    const emp = await tx.employee.findFirst({
      where: { id: input.employeeId, schoolId: scope.schoolId },
    });
    if (!emp) throw new PayrollServiceError("Employee not found.", 404, "EMPLOYEE_NOT_FOUND");
    const principalMinor = parseMinorUnits(input.principalDecimal, scope.currency).amountMinor;
    const monthlyMinor = parseMinorUnits(input.monthlyRecoveryDecimal, scope.currency).amountMinor;
    const advanceNumber = await nextPayrollSequenceNumber(tx, scope.schoolId, "FIN_ADV", "ADV-", 5);
    const id = randomUUID();
    let postedJournalId: string | null = null;

    if (input.approveAndDisburse) {
      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const advAsset = baseline.accountByRoleKey.get("EMPLOYEE_ADVANCE")!;
      const bankAcc = baseline.accountByRoleKey.get("BANK")!;
      const journal = await postSystemJournalInTx(tx, scope, {
        transactionDate: new Date(),
        description: `Salary Advance ${advanceNumber} (${emp.employeeCode})`,
        sourceModule: "SALARY_ADVANCE",
        sourceId: id,
        idempotencyKey: `SALADV:${id}`,
        voucherType: "PAYMENT",
        lines: [
          {
            accountId: advAsset.id,
            accountCode: advAsset.code,
            accountName: advAsset.name,
            description: `Advance disbursed (${advanceNumber})`,
            debitMinor: principalMinor,
            creditMinor: 0n,
          },
          {
            accountId: bankAcc.id,
            accountCode: bankAcc.code,
            accountName: bankAcc.name,
            description: `Advance bank outflow (${advanceNumber})`,
            debitMinor: 0n,
            creditMinor: principalMinor,
          },
        ],
      });
      postedJournalId = journal.id;
    }

    const advance = await tx.salaryAdvance.create({
      data: {
        id,
        schoolId: scope.schoolId,
        employeeId: emp.id,
        advanceNumber,
        currency: scope.currency,
        principalMinor,
        monthlyRecoveryMinor: monthlyMinor,
        reason: input.reason,
        requestedByUserId: scope.actorId,
        approvedByUserId: input.approveAndDisburse ? scope.actorId : null,
        approvalStatus: input.approveAndDisburse ? "APPROVED" : "PENDING",
        disbursedAt: input.approveAndDisburse ? new Date() : null,
        postedJournalId,
      },
    });
    await writePayrollAudit(tx, scope, {
      action: "payroll.salary_advance.created",
      entityType: "SalaryAdvance",
      entityId: advance.id,
      metadata: { advanceNumber, principalMinor: principalMinor.toString() },
    });
    return serializeBigIntFields(advance);
  });
}

export async function configureStatutoryRuleVersion(input: {
  ruleCode: string;
  jurisdiction: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  employeeRateBps: number;
  employerRateBps: number;
  wageCeilingDecimal?: string;
  isExemptReviewed: boolean;
  reviewerNote: string;
}) {
  return runPayrollTransaction(
    ["school.payroll.calculate", "payroll.configure"],
    async (tx, scope) => {
      const rule = await tx.statutoryPayrollRuleVersion.create({
        data: {
          schoolId: scope.schoolId,
          code: input.ruleCode.trim().toUpperCase(),
          name: `${input.ruleCode.trim()} (${input.jurisdiction})`,
          statutoryCategory: input.ruleCode.trim().toUpperCase(),
          jurisdiction: input.jurisdiction.trim(),
          effectiveFrom: new Date(`${input.effectiveFrom.slice(0, 10)}T00:00:00.000Z`),
          effectiveTo: input.effectiveTo
            ? new Date(`${input.effectiveTo.slice(0, 10)}T00:00:00.000Z`)
            : null,
          configuration: {
            employeeRateBps: input.employeeRateBps,
            employerRateBps: input.employerRateBps,
            wageCeilingMinor: input.wageCeilingDecimal
              ? parseMinorUnits(input.wageCeilingDecimal, scope.currency).amountMinor.toString()
              : null,
            isExemptReviewed: input.isExemptReviewed,
          },
          sourceReference: input.reviewerNote,
          reviewedByUserId: scope.actorId,
          reviewedAt: new Date(),
          isEnabled: true,
        },
      });
      return serializeBigIntFields(rule);
    },
  );
}

export async function exportPayrollRunRegister(runId: string, format: "CSV" | "XLSX") {
  return runPayrollTransaction(
    ["school.payroll.reports.export", "payroll.export"],
    async (tx, scope) => {
      const run = await tx.payrollRun.findFirst({
        where: { id: runId, schoolId: scope.schoolId },
        include: {
          period: true,
          entries: {
            include: {
              employee: { include: { currentDepartment: true } },
              branch: true,
            },
          },
        },
      });
      if (!run) throw new PayrollServiceError("Payroll run not found.", 404, "RUN_NOT_FOUND");
      const rows = run.entries.map((e) => ({
        employeeCode: e.employee.employeeCode,
        employeeName: e.employee.displayName,
        departmentName: e.employee.currentDepartment?.name ?? "General",
        branchName: e.branch?.name ?? "Main",
        payableUnits: e.payableDaysHundredths / 100,
        denominatorUnits: e.denominatorUnits,
        grossEarningsMinor: e.grossMinor,
        totalDeductionsMinor: e.deductionsMinor,
        netSalaryMinor: e.netMinor,
        employerContributionMinor: e.employerContribMinor,
        status: e.status,
      }));

      const deptSummary = buildPayrollSummaryByDepartment(rows);
      const data =
        format === "CSV"
          ? Buffer.from(exportPayrollRegisterCsv(rows, scope.currency), "utf8")
          : exportPayrollRegisterXlsx(rows, scope.currency);

      const stored = await savePayrollPrivateFile({
        tx,
        schoolId: scope.schoolId,
        actorUserId: scope.actorId,
        bucket: "exports",
        originalName: `payroll-${run.period.code}-run-${run.runNumber}.${format.toLowerCase()}`,
        mimeType:
          format === "CSV"
            ? "text/csv"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        data,
      });

      await writePayrollAudit(tx, scope, {
        action: "payroll.register.exported",
        entityType: "PayrollRun",
        entityId: run.id,
        metadata: { format, count: rows.length },
      });

      return serializeBigIntFields({
        fileAssetId: stored.fileAssetId,
        departmentSummary: deptSummary,
        base64: data.toString("base64"),
      });
    },
  );
}
