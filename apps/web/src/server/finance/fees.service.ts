import "server-only";
import { studentSchoolDate } from "@arclivo/portal-core";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { enqueueCommunicationOutboxEventInTx } from "@/server/communication/outbox-writer";
import {
  allocatePayment,
  assertCanTransitionChequeStatus,
  assertCanTransitionRefundStatus,
  assertStudentCategoryEligibility,
  buildFeeCollectionJournalLines,
  buildFeeInvoiceJournalLines,
  buildFeeReceiptSnapshot,
  buildFeeRefundJournalLines,
  buildPresetInstallmentDates,
  buildStudentFinancialLedger,
  calculateDiscount,
  calculateStructureTotalMinor,
  classifyInvoiceAging,
  createReceiptQrPayload,
  evaluateRefundRequest,
  filterEligibleStructureItemsForStudent,
  feeAssignmentIdempotencyKey,
  formatMinorUnits,
  generateInstallmentSchedule,
  invoiceIdempotencyKey,
  invoiceLifecycleStatus,
  isStudentEligibleForScheduledGeneration,
  parseMinorUnits,
  renderFeeReceiptPdfBuffer,
  reverseJournalLines,
  verifyStudentFeeAssignmentEligibility,
  type CurrencyCode,
  type FeeReceiptSnapshotData,
} from "@arclivo/finance";
import {
  assertFinanceBranchAuthorized,
  assertLinkedStudentScope,
  FinanceServiceError,
  invalidateFinanceAndDashboardCaches,
  nextFinanceSequenceNumber,
  runFinanceTransaction,
  saveFinancePrivateFile,
  writeFinanceAudit,
} from "./finance-auth";
import { ensureSchoolFinanceBaselineInTx, postSystemJournalInTx } from "./accounting.service";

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

export async function listFeeCategoriesAndStructures(options?: {
  academicSessionId?: string | null;
  branchId?: string | null;
}) {
  return runFinanceTransaction(["school.fees.view", "fees.view"], async (tx, scope) => {
    await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    const categories = await tx.feeCategory.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { code: "asc" },
    });
    const structures = await tx.feeStructure.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(options?.academicSessionId ? { academicSessionId: options.academicSessionId } : {}),
          ...(options?.branchId ? { branchId: options.branchId } : {}),
        },
        include: {
          items: { include: { feeCategory: true } },
          installments: { orderBy: { dueDate: "asc" } },
          gradeLevel: true,
          academicClass: true,
          branch: true,
        },
        orderBy: { createdAt: "desc" },
      });
    const discounts = await tx.feeDiscount.findMany({ where: { schoolId: scope.schoolId }, orderBy: { code: "asc" } });
    const scholarships = await tx.scholarship.findMany({ where: { schoolId: scope.schoolId }, orderBy: { code: "asc" } });
    const lateRules = await tx.lateFeeRule.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { createdAt: "desc" },
    });

    return serializeBigIntFields({
      currency: scope.currency,
      categories,
      structures,
      discounts,
      scholarships,
      lateRules,
    });
  });
}

export async function createFeeCategory(input: {
  code: string;
  name: string;
  description?: string;
  frequency: string;
  isOptional?: boolean;
  isRefundable?: boolean;
  applicableGrades?: string[];
  incomeAccountId?: string | null;
  liabilityAccountId?: string | null;
}) {
  return runFinanceTransaction(["school.fees.structures.manage"], async (tx, scope) => {
    const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    const defaultIncome = baseline.accountByRoleKey.get("TUITION_INCOME")!.id;
    const defaultDeposit = baseline.accountByRoleKey.get("SECURITY_DEPOSIT")!.id;

    const category = await tx.feeCategory.create({
      data: {
        schoolId: scope.schoolId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        description: input.description ?? null,
        frequency: input.frequency,
        isCompulsory: !input.isOptional,
        isRefundable: Boolean(input.isRefundable),
        refundPolicy: input.isRefundable ? "REFUNDABLE_LIABILITY" : "NON_REFUNDABLE_REVENUE",
        applicableGrades: input.applicableGrades ?? [],
        incomeAccountId: input.incomeAccountId ?? (input.isRefundable ? null : defaultIncome),
        depositLiabilityAccountId:
          input.liabilityAccountId ?? (input.isRefundable ? defaultDeposit : null),
      },
    });
    await writeFinanceAudit(tx, scope, {
      action: "finance.fee_category.created",
      entityType: "FeeCategory",
      entityId: category.id,
      metadata: { code: category.code, isRefundable: category.isRefundable },
    });
    return serializeBigIntFields(category);
  });
}

export async function createVersionedFeeStructure(input: {
  academicSessionId: string;
  branchId: string;
  gradeLevelId?: string | null;
  academicClassId?: string | null;
  streamId?: string | null;
  name: string;
  studentCategory?: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  items: Array<{ feeCategoryId: string; amountDecimal: string; isOptional?: boolean }>;
  installments?: Array<{
    label: string;
    dueDate: string;
    percentageBps: number;
    graceDays?: number;
    lateFeeEligible?: boolean;
  }>;
}) {
  return runFinanceTransaction(
    ["school.fees.structures.manage"],
    async (tx, scope) => {
      assertFinanceBranchAuthorized(scope, input.branchId);
      const cats = await tx.feeCategory.findMany({
        where: { schoolId: scope.schoolId, id: { in: input.items.map((i) => i.feeCategoryId) } },
      });
      const catMap = new Map(cats.map((c) => [c.id, c]));

      const preparedItems = input.items.map((item) => {
        const cat = catMap.get(item.feeCategoryId);
        if (!cat)
          throw new FinanceServiceError("Fee category not found.", 404, "FEE_CATEGORY_NOT_FOUND");
        return {
          feeCategoryId: cat.id,
          categoryCode: cat.code,
          categoryName: cat.name,
          amountMinor: parseMinorUnits(item.amountDecimal, scope.currency).amountMinor,
          isOptional: item.isOptional ?? !cat.isCompulsory,
          isRefundableDeposit: cat.isRefundable,
        };
      });

      const totalMinor = calculateStructureTotalMinor(preparedItems);
      const installmentSlices =
        input.installments && input.installments.length > 0
          ? input.installments.map((s) => ({
              label: s.label,
              dueDateIso: s.dueDate,
              percentageBps: s.percentageBps,
              graceDays: s.graceDays ?? 7,
              lateFeeEligible: s.lateFeeEligible ?? true,
            }))
          : buildPresetInstallmentDates({
              frequency: "QUARTERLY",
              startDateIso: input.effectiveFrom,
            }).map((p) => ({ ...p, graceDays: 7, lateFeeEligible: true }));

      const schedule = generateInstallmentSchedule({
        totalMinor,
        slices: installmentSlices,
      });

      const structure = await tx.feeStructure.create({
        data: {
          schoolId: scope.schoolId,
          academicSessionId: input.academicSessionId,
          branchId: input.branchId,
          gradeLevelId: input.gradeLevelId ?? null,
          academicClassId: input.academicClassId ?? null,
          streamId: input.streamId ?? null,
          studentCategory: input.studentCategory ?? null,
          name: input.name.trim(),
          version: 1,
          currency: scope.currency,
          effectiveFrom: new Date(`${input.effectiveFrom.slice(0, 10)}T00:00:00.000Z`),
          effectiveTo: input.effectiveTo
            ? new Date(`${input.effectiveTo.slice(0, 10)}T00:00:00.000Z`)
            : null,
          status: "ACTIVE",
          createdByUserId: scope.actorId,
          approvedByUserId: scope.actorId,
          approvedAt: new Date(),
        },
      });

      const versionRow = await tx.feeStructureVersion.create({
        data: {
          schoolId: scope.schoolId,
          structureId: structure.id,
          versionNumber: 1,
          snapshotPayload: serializeBigIntFields({
            totalMinor,
            items: preparedItems,
            schedule,
          }) as unknown as Prisma.InputJsonValue,
          changeNotes: "Initial approved fee structure version",
          createdByUserId: scope.actorId,
        },
      });

      await tx.feeStructureItem.createMany({
        data: preparedItems.map((i) => ({
          schoolId: scope.schoolId,
          structureId: structure.id,
          structureVersionId: versionRow.id,
          feeCategoryId: i.feeCategoryId,
          amountMinor: i.amountMinor,
          optional: i.isOptional,
          refundPolicy: i.isRefundableDeposit ? "REFUNDABLE_LIABILITY" : "NON_REFUNDABLE_REVENUE",
        })),
      });

      const plan = await tx.feeInstallmentPlan.create({
        data: {
          schoolId: scope.schoolId,
          structureId: structure.id,
          code: "DEFAULT",
          name: "Approved Schedule",
          planCadence:
            schedule.length === 4 ? "QUARTERLY" : schedule.length === 12 ? "MONTHLY" : "CUSTOM",
          isDefault: true,
        },
      });

      await tx.feeInstallment.createMany({
        data: schedule.map((inst) => ({
          schoolId: scope.schoolId,
          structureId: structure.id,
          installmentPlanId: plan.id,
          installmentKey: `INST-${inst.sequenceNumber}`,
          label: inst.label,
          dueDate: new Date(`${inst.dueDateIso.slice(0, 10)}T00:00:00.000Z`),
          amountMinor: inst.amountMinor,
          gracePeriodDays: inst.graceDays,
          lateFeeEligible: inst.lateFeeEligible,
        })),
      });

      await writeFinanceAudit(tx, scope, {
        action: "finance.fee_structure.created",
        entityType: "FeeStructure",
        entityId: structure.id,
        metadata: { version: 1, totalMinor: totalMinor.toString() },
      });
      return serializeBigIntFields({
        structure,
        versionRow,
        totalMinor,
        items: preparedItems,
        schedule,
      });
    },
    { requestedBranchId: input.branchId },
  );
}

export async function assignFeeStructureToStudents(input: {
  feeStructureId: string;
  academicSessionId: string;
  studentIds: string[];
  optedInCategoryIds?: string[];
  discountId?: string | null;
}) {
  return runFinanceTransaction(["school.fees.assign"], async (tx, scope) => {
    const structure = await tx.feeStructure.findFirst({
      where: { id: input.feeStructureId, schoolId: scope.schoolId },
      include: { items: { include: { feeCategory: true } } },
    });
    if (!structure)
      throw new FinanceServiceError("Fee structure not found.", 404, "STRUCTURE_NOT_FOUND");
    assertFinanceBranchAuthorized(scope, structure.branchId);

    const optedSet = new Set(input.optedInCategoryIds ?? []);
    const eligibleItems = filterEligibleStructureItemsForStudent(
      structure.items.map((it) => ({
        feeCategoryId: it.feeCategoryId,
        categoryCode: it.feeCategory.code,
        categoryName: it.feeCategory.name,
        amountMinor: it.amountMinor,
        isOptional: it.optional,
        isRefundableDeposit: it.feeCategory.isRefundable,
      })),
      optedSet,
    );
    if (eligibleItems.length === 0) {
      throw new FinanceServiceError(
        "No eligible fee items remain after optional filtering.",
        400,
        "NO_ELIGIBLE_ITEMS",
      );
    }

    const students = await tx.student.findMany({
      where: { schoolId: scope.schoolId, id: { in: input.studentIds } },
      include: {
        enrollments: {
          where: { schoolId: scope.schoolId, academicSessionId: input.academicSessionId },
          orderBy: { enrollmentDate: "desc" },
          take: 1,
        },
        feeAssignments: {
          where: {
            schoolId: scope.schoolId,
            academicSessionId: input.academicSessionId,
          },
        },
      },
    });

    const discount = input.discountId
      ? await tx.feeDiscount.findFirst({
          where: { id: input.discountId, schoolId: scope.schoolId, isActive: true },
        })
      : null;

    const assignedResults = [];
    for (const learner of students) {
      const enrollment = learner.enrollments[0];
      if (!enrollment) {
        throw new FinanceServiceError(
          `Active session enrollment missing for admission ${learner.admissionNumber}.`,
          400,
          "ENROLLMENT_MISSING",
        );
      }
      const existingAssignment = learner.feeAssignments[0];
      if (existingAssignment) {
        if (existingAssignment.structureId !== structure.id || existingAssignment.status !== "ACTIVE") {
          throw new FinanceServiceError(
            `An active-session fee assignment already exists for admission ${learner.admissionNumber}.`,
            409,
            "FEE_ASSIGNMENT_EXISTS",
          );
        }
        assignedResults.push(existingAssignment);
        continue;
      }
      verifyStudentFeeAssignmentEligibility({
        studentStatus: learner.status,
        studentSchoolId: learner.schoolId,
        structureSchoolId: structure.schoolId,
        academicSessionId: enrollment.academicSessionId,
        structureSessionId: structure.academicSessionId,
          alreadyAssignedCount: 0,
      });

      const assignmentId = randomUUID();
      const idempKey = feeAssignmentIdempotencyKey({
        studentId: learner.id,
        academicSessionId: input.academicSessionId,
        structureId: structure.id,
      });
      const assignment = await tx.studentFeeAssignment.create({
        data: {
          id: assignmentId,
          schoolId: scope.schoolId,
          studentId: learner.id,
          enrollmentId: enrollment.id,
          academicSessionId: input.academicSessionId,
          branchId: enrollment.branchId,
          structureId: structure.id,
          structureVersion: structure.version,
          selectedOptionalCatIds: [...optedSet],
          status: "ACTIVE",
          idempotencyKey: idempKey,
          assignedByUserId: scope.actorId,
        },
      });

      if (discount) {
        await tx.studentFeeConcession.create({
          data: {
            schoolId: scope.schoolId,
            studentId: learner.id,
            academicSessionId: input.academicSessionId,
            discountId: discount.id,
            assignmentId: assignment.id,
            currency: scope.currency,
            approvedCapMinor: discount.maximumMinor,
            reason: `Assigned during fee assignment (${discount.code})`,
            status: "APPROVED",
            requestedByUserId: scope.actorId,
            approvedByUserId: scope.actorId,
            approvedAt: new Date(),
          },
        });
      }
      assignedResults.push(assignment);
    }

    await writeFinanceAudit(tx, scope, {
      action: "finance.fee_assignment.created",
      entityType: "FeeStructure",
      entityId: structure.id,
      metadata: { assignedCount: assignedResults.length },
    });
    return serializeBigIntFields({
      assignedCount: assignedResults.length,
      assignments: assignedResults,
    });
  });
}

export async function generateFeeInvoicesForAssignments(input: {
  academicSessionId: string;
  branchId: string;
  billingPeriodKey: string;
  dueDate: string;
  studentIds?: string[];
  feeStructureId?: string;
  issueImmediately?: boolean;
}) {
  return runFinanceTransaction(
    ["school.fees.assign", "school.fees.structures.manage"],
    async (tx, scope) => {
      assertFinanceBranchAuthorized(scope, input.branchId);
      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const settings = await tx.schoolFinanceSettings.findUnique({
        where: { schoolId: scope.schoolId },
      });
      const receivableAcc = baseline.accountByRoleKey.get("FEE_RECEIVABLE")!;
      const tuitionIncomeAcc = baseline.accountByRoleKey.get("TUITION_INCOME")!;
      const depositLiabilityAcc = baseline.accountByRoleKey.get("SECURITY_DEPOSIT")!;
      const concessionAcc = baseline.accountByRoleKey.get("CONCESSION_EXPENSE")!;

      const dueDate = new Date(`${input.dueDate.slice(0, 10)}T00:00:00.000Z`);
      const periodStart = new Date(`${input.dueDate.slice(0, 7)}-01T00:00:00.000Z`);

      const assignments = await tx.studentFeeAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          academicSessionId: input.academicSessionId,
          branchId: input.branchId,
          status: "ACTIVE",
          ...(input.studentIds?.length ? { studentId: { in: input.studentIds } } : {}),
          ...(input.feeStructureId ? { structureId: input.feeStructureId } : {}),
        },
        include: {
          student: true,
          enrollment: true,
          structure: {
            include: { items: { include: { feeCategory: true } } },
          },
          concessions: {
            where: { status: "APPROVED" },
            include: { discount: true },
          },
        },
      });

      const createdInvoices = [];
      for (const assign of assignments) {
        if (
          !isStudentEligibleForScheduledGeneration({
            enrollmentDate: assign.enrollment.enrollmentDate,
            withdrawalDate: assign.enrollment.completionDate,
            billingPeriodStart: periodStart,
            billingPeriodEnd: dueDate,
            studentStatus: assign.student.status,
          })
        ) {
          continue;
        }

        const idempKey = invoiceIdempotencyKey({
          schoolId: scope.schoolId,
          studentId: assign.studentId,
          academicSessionId: input.academicSessionId,
          billingPeriodKey: input.billingPeriodKey,
        });

        const existing = await tx.studentFeeInvoice.findUnique({
          where: {
            schoolId_assignmentId_billingPeriodKey: {
              schoolId: scope.schoolId,
              assignmentId: assign.id,
              billingPeriodKey: input.billingPeriodKey,
            },
          },
        });
        if (existing) continue;

        const selectedOpt = new Set(
          Array.isArray(assign.selectedOptionalCatIds)
            ? assign.selectedOptionalCatIds.map(String)
            : [],
        );
        const itemsToBill = assign.structure.items.filter(
          (item) => !item.optional || selectedOpt.has(item.feeCategoryId),
        );
        for (const item of itemsToBill) {
          assertStudentCategoryEligibility({
            isOptional: item.optional,
            isStudentOptedIn: selectedOpt.has(item.feeCategoryId),
            categoryCode: item.feeCategory.code,
          });
        }

        let subtotalMinor = 0n;
        let totalDiscountMinor = 0n;
        const invoiceLinesData: Array<{
          feeCategoryId: string;
          description: string;
          unitAmountMinor: bigint;
          discountMinor: bigint;
          amountMinor: bigint;
          creditAccount: { accountId: string; accountCode: string; accountName: string };
        }> = [];

        for (const item of itemsToBill) {
          let itemDiscount = 0n;
          for (const conc of assign.concessions) {
            itemDiscount += calculateDiscount({
              rule: {
                mode: conc.discount.discountKind === "FIXED" ? "FIXED" : "PERCENTAGE",
                fixedAmountMinor: conc.discount.amountMinor ?? 0n,
                percentageBps: conc.discount.basisPoints ?? 0,
                maxDiscountMinor: conc.approvedCapMinor ?? conc.discount.maximumMinor ?? null,
                applicableFeeCategoryIds: Array.isArray(conc.discount.categoryIds)
                  ? conc.discount.categoryIds.map(String)
                  : null,
              },
              eligibleAmountMinor: item.amountMinor - itemDiscount,
              feeCategoryId: item.feeCategoryId,
            });
          }
          const netLine = item.amountMinor - itemDiscount;
          subtotalMinor += item.amountMinor;
          totalDiscountMinor += itemDiscount;

          const targetAccId = item.feeCategory.isRefundable
            ? (item.feeCategory.depositLiabilityAccountId ?? depositLiabilityAcc.id)
            : (item.feeCategory.incomeAccountId ?? tuitionIncomeAcc.id);
          const targetAcc = await tx.chartOfAccount.findFirst({
            where: { id: targetAccId, schoolId: scope.schoolId },
          });

          invoiceLinesData.push({
            feeCategoryId: item.feeCategoryId,
            description: item.feeCategory.name,
            unitAmountMinor: item.amountMinor,
            discountMinor: itemDiscount,
            amountMinor: netLine,
            creditAccount: {
              accountId: targetAcc?.id ?? tuitionIncomeAcc.id,
              accountCode: targetAcc?.code ?? tuitionIncomeAcc.code,
              accountName: targetAcc?.name ?? tuitionIncomeAcc.name,
            },
          });
        }

        const totalMinor = subtotalMinor - totalDiscountMinor;
        if (totalMinor <= 0n) continue;

        const invoiceNumber = await nextFinanceSequenceNumber(
          tx,
          scope.schoolId,
          "FIN_FEE_INV",
          settings?.invoicePrefix ?? "INV-",
          6,
        );
        const invoiceId = randomUUID();
        let postedJournalId: string | null = null;

        if (input.issueImmediately !== false) {
          const journal = await postSystemJournalInTx(tx, scope, {
            transactionDate: new Date(),
            description: `Fee Invoice ${invoiceNumber} (${assign.student.admissionNumber})`,
            sourceModule: "FEE_INVOICE",
            sourceId: invoiceId,
            idempotencyKey: idempKey,
            voucherType: "JOURNAL",
            branchId: assign.branchId,
            lines: buildFeeInvoiceJournalLines({
              receivableAccount: {
                accountId: receivableAcc.id,
                accountCode: receivableAcc.code,
                accountName: receivableAcc.name,
              },
              creditBreakdowns: invoiceLinesData.map((l) => ({
                account: l.creditAccount,
                amountMinor: l.unitAmountMinor,
                description: `${l.description} (${invoiceNumber})`,
              })),
              discountAccount: {
                accountId: concessionAcc.id,
                accountCode: concessionAcc.code,
                accountName: concessionAcc.name,
              },
              discountMinor: totalDiscountMinor,
              branchId: assign.branchId,
            }),
          });
          postedJournalId = journal.id;
        }

        const invoice = await tx.studentFeeInvoice.create({
          data: {
            id: invoiceId,
            schoolId: scope.schoolId,
            studentId: assign.studentId,
            assignmentId: assign.id,
            academicSessionId: input.academicSessionId,
            branchId: assign.branchId,
            invoiceNumber,
            billingPeriodKey: input.billingPeriodKey,
            currency: scope.currency,
            issueDate: input.issueImmediately !== false ? new Date() : null,
            dueDate,
            subtotalMinor,
            discountMinor: totalDiscountMinor,
            adjustmentMinor: 0n,
            totalMinor,
            status: input.issueImmediately !== false ? "ISSUED" : "DRAFT",
            issuedSnapshot: serializeBigIntFields({
              structureVersion: assign.structureVersion,
              lines: invoiceLinesData,
            }) as unknown as Prisma.InputJsonValue,
            postedJournalId,
            issuedByUserId: scope.actorId,
            issuedAt: input.issueImmediately !== false ? new Date() : null,
          },
        });
        await tx.studentFeeInvoiceItem.createMany({
          data: invoiceLinesData.map((l) => ({
            schoolId: scope.schoolId,
            invoiceId: invoice.id,
            feeCategoryId: l.feeCategoryId,
            description: l.description,
            quantity: 1,
            unitAmountMinor: l.unitAmountMinor,
            discountMinor: l.discountMinor,
            amountMinor: l.amountMinor,
          })),
        });
        const invoiceWithItems = await tx.studentFeeInvoice.findUniqueOrThrow({
          where: { id_schoolId: { id: invoice.id, schoolId: scope.schoolId } },
          include: { items: true },
        });
        createdInvoices.push(invoiceWithItems);
      }

      await invalidateFinanceAndDashboardCaches(scope.schoolId);
      return serializeBigIntFields({
        createdCount: createdInvoices.length,
        invoices: createdInvoices,
      });
    },
  );
}

export async function collectOrRecordStudentFeePaymentInTx(
  tx: Prisma.TransactionClient,
  scope: { schoolId: string; actorId: string; actorMembershipId: string; currency: CurrencyCode },
  input: {
    studentId: string;
    branchId: string;
    amountMinor: bigint;
    method: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
    externalReference?: string;
    chequeNumber?: string;
    chequeBankName?: string;
    bankAccountId?: string | null;
    cashRegisterSessionId?: string | null;
    paymentOrderId?: string | null;
    idempotencyKey: string;
    allocations: Array<{ invoiceId: string; feeCategoryId?: string | null; amountMinor?: bigint }>;
    verifyImmediately: boolean;
    collectorName?: string;
  },
) {
  const existing = await tx.feePayment.findUnique({
    where: {
      schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
    },
    include: { receipt: true, allocations: true, studentCredit: true },
  });
  if (existing) {
    return {
      payment: existing,
      receipt: existing.receipt,
      studentCredit: existing.studentCredit,
      allocPlan: null,
    };
  }

  const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
  const settings = await tx.schoolFinanceSettings.findUnique({
    where: { schoolId: scope.schoolId },
  });

  const student = await tx.student.findFirst({
    where: { id: input.studentId, schoolId: scope.schoolId },
    include: {
      enrollments: {
        orderBy: { enrollmentDate: "desc" },
        take: 1,
        include: { academicSession: true, branch: true },
      },
    },
  });
  if (!student)
    throw new FinanceServiceError("Student record not found.", 404, "STUDENT_NOT_FOUND");
  const school = await tx.school.findUnique({ where: { id: scope.schoolId } });

  const targetInvoiceIds = Array.from(new Set(input.allocations.map((a) => a.invoiceId)));
  if (targetInvoiceIds.length > 0) {
    // Row lock target invoices in deterministic sorted order to prevent concurrent offline/online over-allocation
    const sortedIds = [...targetInvoiceIds].sort();
    for (const invId of sortedIds) {
      await tx.$executeRaw`SELECT id FROM "student_fee_invoices" WHERE id = ${invId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    }
  }

  const invoices = await tx.studentFeeInvoice.findMany({
    where: {
      schoolId: scope.schoolId,
      studentId: student.id,
      status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
      ...(targetInvoiceIds.length > 0 ? { id: { in: targetInvoiceIds } } : {}),
    },
    include: {
      paymentAllocations: {
        where: { payment: { is: { status: "VERIFIED" } } },
      },
      creditAllocations: true,
      items: { include: { feeCategory: true } },
    },
    orderBy: { dueDate: "asc" },
  });

  const targets = invoices.map((inv) => {
    const alreadySettled =
      inv.paymentAllocations.reduce((s, a) => s + a.amountMinor, 0n) +
      inv.creditAllocations.reduce((s, a) => s + a.amountMinor, 0n);
    const derived = invoiceLifecycleStatus({
      totalMinor: inv.subtotalMinor,
      discountMinor: inv.discountMinor,
      adjustmentMinor: inv.adjustmentMinor,
      allocatedMinor: alreadySettled,
      dueDate: inv.dueDate,
      asOfDate: new Date(),
      isCancelled: inv.status === "CANCELLED",
      isDraft: inv.status === "DRAFT",
    });
    const reqSpec = input.allocations.find((a) => a.invoiceId === inv.id);
    return {
      invoiceId: inv.id,
      feeCategoryId: reqSpec?.feeCategoryId ?? inv.items[0]?.feeCategoryId ?? null,
      outstandingMinor: derived.outstandingMinor,
      requestedAmountMinor: reqSpec?.amountMinor ?? derived.outstandingMinor,
    };
  });

  const allocPlan = allocatePayment({
    paymentAmountMinor: input.amountMinor,
    targets,
  });

  const isClaimedOnly =
    !input.verifyImmediately ||
    input.method === "CHEQUE" ||
    ((input.method === "UPI" || input.method === "BANK_TRANSFER") && !input.verifyImmediately);

  const paymentId = randomUUID();
  const paymentRow = await tx.feePayment.create({
    data: {
      id: paymentId,
      schoolId: scope.schoolId,
      studentId: student.id,
      branchId: input.branchId,
      amountMinor: input.amountMinor,
      currency: scope.currency,
      method: input.method,
      status: isClaimedOnly ? "PENDING_VERIFICATION" : "VERIFIED",
      chequeStatus: input.method === "CHEQUE" ? "RECEIVED" : "NONE",
      chequeNumber: input.chequeNumber ?? null,
      chequeBankName: input.chequeBankName ?? null,
      reference: input.externalReference ?? null,
      idempotencyKey: input.idempotencyKey,
      cashRegisterSessionId: input.cashRegisterSessionId ?? null,
      bankAccountId: input.bankAccountId ?? null,
      paymentOrderId: input.paymentOrderId ?? null,
      claimedAt: new Date(),
      verifiedAt: isClaimedOnly ? null : new Date(),
      verifiedByUserId: isClaimedOnly ? null : scope.actorId,
      createdByUserId: scope.actorId,
    },
  });
  if (allocPlan.allocations.length > 0) {
    await tx.feePaymentAllocation.createMany({
      data: allocPlan.allocations.map((a) => ({
        schoolId: scope.schoolId,
        paymentId: paymentRow.id,
        invoiceId: a.invoiceId,
        feeCategoryId: a.feeCategoryId,
        amountMinor: a.allocatedMinor,
      })),
    });
  }
  const payment = await tx.feePayment.findUniqueOrThrow({
    where: { id_schoolId: { id: paymentRow.id, schoolId: scope.schoolId } },
    include: { allocations: true },
  });

  let receipt = null;
  let studentCredit = null;

  if (!isClaimedOnly) {
    // Only post ledger, issue official receipt, and credit unapplied advance once funds are verified!
    const cashAcc = baseline.accountByRoleKey.get(input.method === "CASH" ? "CASH" : "BANK")!;
    const receivableAcc = baseline.accountByRoleKey.get("FEE_RECEIVABLE")!;
    const advanceAcc = baseline.accountByRoleKey.get("STUDENT_ADVANCE")!;

    const receiptNumber = await nextFinanceSequenceNumber(
      tx,
      scope.schoolId,
      "FIN_RECEIPT",
      settings?.receiptPrefix ?? "REC-",
      6,
    );

    const journal = await postSystemJournalInTx(tx, scope, {
      transactionDate: new Date(),
      description: `Fee Collection ${receiptNumber} (${student.admissionNumber})`,
      sourceModule: "FEE_PAYMENT",
      sourceId: payment.id,
      idempotencyKey: `PAYJRN:${payment.id}`,
      voucherType: "RECEIPT",
      branchId: input.branchId,
      payeeOrPayerName: student.preferredDisplayName,
      lines: buildFeeCollectionJournalLines({
        cashOrBankAccount: {
          accountId: cashAcc.id,
          accountCode: cashAcc.code,
          accountName: cashAcc.name,
        },
        receivableAccount: {
          accountId: receivableAcc.id,
          accountCode: receivableAcc.code,
          accountName: receivableAcc.name,
        },
        advanceLiabilityAccount: {
          accountId: advanceAcc.id,
          accountCode: advanceAcc.code,
          accountName: advanceAcc.name,
        },
        allocatedToInvoicesMinor: allocPlan.totalAllocatedMinor,
        advanceCreditMinor: allocPlan.unappliedCreditMinor,
        branchId: input.branchId,
        referenceLabel: receiptNumber,
      }),
    });

    await tx.feePayment.update({
      where: { id: payment.id },
      data: { postedJournalId: journal.id },
    });

    if (allocPlan.unappliedCreditMinor > 0n) {
      studentCredit = await tx.studentCredit.create({
        data: {
          schoolId: scope.schoolId,
          studentId: student.id,
          sourcePaymentId: payment.id,
          currency: scope.currency,
          amountMinor: allocPlan.unappliedCreditMinor,
        },
      });
    }

    for (const a of allocPlan.allocations) {
      await tx.studentFeeInvoice.update({
        where: { id: a.invoiceId },
        data: {
          status: a.remainingInvoiceOutstandingMinor === 0n ? "PAID" : "PARTIALLY_PAID",
        },
      });
    }

    if (input.method === "CASH" && input.cashRegisterSessionId) {
      await tx.cashRegisterTransaction.create({
        data: {
          schoolId: scope.schoolId,
          sessionId: input.cashRegisterSessionId,
          entryType: "FEE_COLLECTION",
          direction: "IN",
          currency: scope.currency,
          amountMinor: input.amountMinor,
          description: `Cash fee collection ${receiptNumber}`,
          sourceModule: "FEE_PAYMENT",
          sourceId: payment.id,
          postedJournalId: journal.id,
          recordedById: scope.actorId,
        },
      });
    }

    const totalAssignedBalance = allocPlan.allocations.reduce(
      (s, a) => s + a.remainingInvoiceOutstandingMinor,
      0n,
    );
    const snap: FeeReceiptSnapshotData = buildFeeReceiptSnapshot({
      schoolName: school?.name ?? "Arclivo School",
      schoolAddress: student.enrollments[0]?.branch?.city ?? "School Campus",
      branchName: student.enrollments[0]?.branch?.name ?? "Main Branch",
      receiptNumber,
      studentName: student.preferredDisplayName,
      admissionNumber: student.admissionNumber,
      className: student.enrollments[0]?.className ?? "Enrolled",
      sectionName: student.enrollments[0]?.sectionName ?? null,
      academicSessionName: student.enrollments[0]?.academicSession?.name ?? "Current Session",
      paymentDateIso: new Date().toISOString(),
      currency: scope.currency,
      paymentAmountMinor: input.amountMinor,
      allocatedAmountMinor: allocPlan.totalAllocatedMinor,
      unappliedCreditMinor: allocPlan.unappliedCreditMinor,
      remainingBalanceMinor: totalAssignedBalance,
      paymentMethod: input.method,
      paymentReference: input.externalReference ?? receiptNumber,
      collectorName: input.collectorName ?? "Authorized Accounts Desk",
      breakdown: allocPlan.allocations.map((a) => ({
        categoryCode: "FEE",
        categoryName:
          invoices.find((inv) => inv.id === a.invoiceId)?.invoiceNumber ?? "Fee Invoice",
        amountMinor: a.allocatedMinor,
      })),
    });

    const pdfBytes = await renderFeeReceiptPdfBuffer(snap, { layout: "A4" });
    const storedPdf = await saveFinancePrivateFile({
      tx,
      schoolId: scope.schoolId,
      branchId: input.branchId,
      actorUserId: scope.actorId,
      bucket: "receipts",
      originalName: `${receiptNumber}.pdf`,
      mimeType: "application/pdf",
      data: pdfBytes,
    });

    const qrJson = createReceiptQrPayload({
      schoolId: scope.schoolId,
      receiptNumber,
      issuedAtIso: new Date().toISOString(),
      amountFormatted: formatMinorUnits(input.amountMinor, scope.currency),
      cancelled: false,
      secret: process.env.AUTH_SECRET ?? "dev-receipt-verify-secret",
    });
    const qrHash = createHash("sha256").update(qrJson).digest("hex");

    receipt = await tx.feeReceipt.create({
      data: {
        schoolId: scope.schoolId,
        paymentId: payment.id,
        receiptNumber,
        snapshot: serializeBigIntFields({
          ...snap,
          qrPayload: qrJson,
        }) as unknown as Prisma.InputJsonValue,
        storageKey: storedPdf.storageKey,
        pdfFileId: storedPdf.fileAssetId,
        verificationCodeHash: qrHash,
        issuedByUserId: scope.actorId,
      },
    });

    await enqueueCommunicationOutboxEventInTx(tx, {
      schoolId: scope.schoolId,
      branchId: input.branchId ?? null,
      aggregateType: "FeePayment",
      aggregateId: payment.id,
      eventName: "finance.payment.verified",
      idempotencyKey: `fee:paid:${payment.id}:${receiptNumber}`,
      payload: {
        studentId: input.studentId,
        receipt_no: receiptNumber,
        amount: formatMinorUnits(input.amountMinor, scope.currency),
        currency: scope.currency,
        invoiceId: allocPlan.allocations[0]?.invoiceId ?? null,
        isPaymentVerified: true,
      },
    });
  }

  return { payment, receipt, studentCredit, allocPlan };
}

export async function collectStudentFeePayment(input: {
  studentId: string;
  branchId: string;
  amountDecimal: string;
  method: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
  externalReference?: string;
  chequeNumber?: string;
  chequeBankName?: string;
  bankAccountId?: string | null;
  cashRegisterSessionId?: string | null;
  idempotencyKey: string;
  allocations?: Array<{ invoiceId: string; feeCategoryId?: string | null; amountDecimal?: string }>;
  verifyImmediately?: boolean;
}) {
  return runFinanceTransaction(
    ["school.fees.collect", "fees.collect"],
    async (tx, scope) => {
      assertFinanceBranchAuthorized(scope, input.branchId);
      const amountMinor = parseMinorUnits(input.amountDecimal, scope.currency).amountMinor;
      const canInstantVerify =
        Boolean(input.verifyImmediately) &&
        (input.method === "CASH" || scope.permissions.has("school.fees.verify_payment"));

      const result = await collectOrRecordStudentFeePaymentInTx(tx, scope, {
        studentId: input.studentId,
        branchId: input.branchId,
        amountMinor,
        method: input.method,
        externalReference: input.externalReference,
        chequeNumber: input.chequeNumber,
        chequeBankName: input.chequeBankName,
        bankAccountId: input.bankAccountId,
        cashRegisterSessionId: input.cashRegisterSessionId,
        idempotencyKey: input.idempotencyKey,
        allocations: (input.allocations ?? []).map((a) => ({
          invoiceId: a.invoiceId,
          feeCategoryId: a.feeCategoryId,
          amountMinor: a.amountDecimal
            ? parseMinorUnits(a.amountDecimal, scope.currency).amountMinor
            : undefined,
        })),
        verifyImmediately: canInstantVerify,
      });

      await writeFinanceAudit(tx, scope, {
        action: "finance.fee_payment.recorded",
        entityType: "FeePayment",
        entityId: result.payment.id,
        metadata: {
          amountMinor: amountMinor.toString(),
          method: input.method,
          status: result.payment.status,
          receiptNumber: result.receipt?.receiptNumber ?? null,
        },
      });
      await invalidateFinanceAndDashboardCaches(scope.schoolId);
      return serializeBigIntFields(result);
    },
    { requestedBranchId: input.branchId },
  );
}

export async function verifyClaimedPayment(
  paymentId: string,
  chequeNextStatus?: "DEPOSITED" | "CLEARED" | "RETURNED" | "CANCELLED",
) {
  return runFinanceTransaction(
    ["school.fees.verify_payment", "payments.reconcile"],
    async (tx, scope) => {
      await tx.$executeRaw`SELECT id FROM "fee_payments" WHERE id = ${paymentId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
      const payment = await tx.feePayment.findFirst({
        where: { id: paymentId, schoolId: scope.schoolId },
        include: {
          allocations: { include: { invoice: true } },
          student: {
            include: {
              enrollments: {
                orderBy: { enrollmentDate: "desc" },
                take: 1,
                include: { academicSession: true, branch: true },
              },
            },
          },
          receipt: true,
        },
      });
      if (!payment)
        throw new FinanceServiceError("Fee payment not found.", 404, "PAYMENT_NOT_FOUND");
      assertFinanceBranchAuthorized(scope, payment.branchId);

      if (payment.status === "VERIFIED" && payment.receipt) {
        return serializeBigIntFields(payment);
      }
      if (["FAILED", "REVERSED", "REFUNDED", "CANCELLED"].includes(payment.status)) {
        throw new FinanceServiceError(
          `Cannot verify a ${payment.status.toLowerCase()} payment.`,
          409,
          "PAYMENT_NOT_VERIFIABLE",
        );
      }

      if (payment.method === "CHEQUE" && chequeNextStatus) {
        assertCanTransitionChequeStatus(payment.chequeStatus as "RECEIVED", chequeNextStatus);
        await tx.feePayment.update({
          where: { id: payment.id },
          data: { chequeStatus: chequeNextStatus },
        });
        if (chequeNextStatus !== "CLEARED") {
          if (chequeNextStatus === "RETURNED" || chequeNextStatus === "CANCELLED") {
            await tx.feePayment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
          }
          return serializeBigIntFields({ paymentId: payment.id, chequeStatus: chequeNextStatus });
        }
      }

      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const settings = await tx.schoolFinanceSettings.findUnique({
        where: { schoolId: scope.schoolId },
      });
      const receiptNumber = await nextFinanceSequenceNumber(
        tx,
        scope.schoolId,
        "FIN_RECEIPT",
        settings?.receiptPrefix ?? "REC-",
        6,
      );

      const allocatedMinor = payment.allocations.reduce((s, a) => s + a.amountMinor, 0n);
      const advanceMinor = payment.amountMinor - allocatedMinor;

      const journal = await postSystemJournalInTx(tx, scope, {
        transactionDate: new Date(),
        description: `Verified Fee Payment ${receiptNumber} (${payment.student.admissionNumber})`,
        sourceModule: "FEE_PAYMENT",
        sourceId: payment.id,
        idempotencyKey: `PAYJRN:${payment.id}`,
        voucherType: "RECEIPT",
        branchId: payment.branchId,
        lines: buildFeeCollectionJournalLines({
          cashOrBankAccount: {
            accountId: baseline.accountByRoleKey.get(payment.method === "CASH" ? "CASH" : "BANK")!
              .id,
            accountCode: baseline.accountByRoleKey.get(payment.method === "CASH" ? "CASH" : "BANK")!
              .code,
            accountName: baseline.accountByRoleKey.get(payment.method === "CASH" ? "CASH" : "BANK")!
              .name,
          },
          receivableAccount: {
            accountId: baseline.accountByRoleKey.get("FEE_RECEIVABLE")!.id,
            accountCode: baseline.accountByRoleKey.get("FEE_RECEIVABLE")!.code,
            accountName: baseline.accountByRoleKey.get("FEE_RECEIVABLE")!.name,
          },
          advanceLiabilityAccount: {
            accountId: baseline.accountByRoleKey.get("STUDENT_ADVANCE")!.id,
            accountCode: baseline.accountByRoleKey.get("STUDENT_ADVANCE")!.code,
            accountName: baseline.accountByRoleKey.get("STUDENT_ADVANCE")!.name,
          },
          allocatedToInvoicesMinor: allocatedMinor,
          advanceCreditMinor: advanceMinor > 0n ? advanceMinor : 0n,
          branchId: payment.branchId,
          referenceLabel: receiptNumber,
        }),
      });

      await tx.feePayment.update({
        where: { id: payment.id },
        data: {
          status: "VERIFIED",
          verifiedAt: new Date(),
          verifiedByUserId: scope.actorId,
          postedJournalId: journal.id,
        },
      });

      if (advanceMinor > 0n) {
        await tx.studentCredit.upsert({
          where: {
            sourcePaymentId_schoolId: { sourcePaymentId: payment.id, schoolId: scope.schoolId },
          },
          create: {
            schoolId: scope.schoolId,
            studentId: payment.studentId,
            sourcePaymentId: payment.id,
            currency: scope.currency,
            amountMinor: advanceMinor,
          },
          update: {},
        });
      }

      let totalRemainingInvoiceBalance = 0n;
      for (const alloc of payment.allocations) {
        const [invAllocSum, invCreditSum] = await Promise.all([
          tx.feePaymentAllocation.aggregate({
            where: {
              schoolId: scope.schoolId,
              invoiceId: alloc.invoiceId,
              payment: { is: { status: "VERIFIED" } },
            },
            _sum: { amountMinor: true },
          }),
          tx.creditAllocation.aggregate({
            where: { schoolId: scope.schoolId, invoiceId: alloc.invoiceId },
            _sum: { amountMinor: true },
          }),
        ]);
        const paid = (invAllocSum._sum.amountMinor ?? 0n) + (invCreditSum._sum.amountMinor ?? 0n);
        const remaining = alloc.invoice.totalMinor > paid ? alloc.invoice.totalMinor - paid : 0n;
        totalRemainingInvoiceBalance += remaining;
        await tx.studentFeeInvoice.update({
          where: { id: alloc.invoiceId },
          data: { status: remaining === 0n ? "PAID" : "PARTIALLY_PAID" },
        });
      }

      const school = await tx.school.findUnique({ where: { id: scope.schoolId } });
      const snap: FeeReceiptSnapshotData = buildFeeReceiptSnapshot({
        schoolName: school?.name ?? "Arclivo School",
        schoolAddress: payment.student.enrollments[0]?.branch?.city ?? "School Campus",
        branchName: payment.student.enrollments[0]?.branch?.name ?? "Main Branch",
        receiptNumber,
        studentName: payment.student.preferredDisplayName,
        admissionNumber: payment.student.admissionNumber,
        className: payment.student.enrollments[0]?.className ?? "Enrolled",
        sectionName: payment.student.enrollments[0]?.sectionName ?? null,
        academicSessionName: payment.student.enrollments[0]?.academicSession?.name ?? "Current Session",
        paymentDateIso: new Date().toISOString(),
        currency: scope.currency,
        paymentAmountMinor: payment.amountMinor,
        allocatedAmountMinor: allocatedMinor,
        unappliedCreditMinor: advanceMinor > 0n ? advanceMinor : 0n,
        remainingBalanceMinor: totalRemainingInvoiceBalance,
        paymentMethod: payment.method as FeeReceiptSnapshotData["paymentMethod"],
        paymentReference: payment.reference ?? receiptNumber,
        collectorName: "Authorized Accounts Desk",
        breakdown: payment.allocations.map((a) => ({
          categoryCode: "FEE",
          categoryName: a.invoice.invoiceNumber ?? "Fee Invoice",
          amountMinor: a.amountMinor,
        })),
      });

      const pdfBytes = await renderFeeReceiptPdfBuffer(snap, { layout: "A4" });
      const storedPdf = await saveFinancePrivateFile({
        tx,
        schoolId: scope.schoolId,
        branchId: payment.branchId,
        actorUserId: scope.actorId,
        bucket: "receipts",
        originalName: `${receiptNumber}.pdf`,
        mimeType: "application/pdf",
        data: pdfBytes,
      });

      const qrJson = createReceiptQrPayload({
        schoolId: scope.schoolId,
        receiptNumber,
        issuedAtIso: new Date().toISOString(),
        amountFormatted: formatMinorUnits(payment.amountMinor, scope.currency),
        cancelled: false,
        secret: process.env.AUTH_SECRET ?? "dev-receipt-verify-secret",
      });
      const qrHash = createHash("sha256").update(qrJson).digest("hex");

      const receipt = await tx.feeReceipt.create({
        data: {
          schoolId: scope.schoolId,
          paymentId: payment.id,
          receiptNumber,
          snapshot: serializeBigIntFields({
            ...snap,
            qrPayload: qrJson,
          }) as unknown as Prisma.InputJsonValue,
          storageKey: storedPdf.storageKey,
          pdfFileId: storedPdf.fileAssetId,
          verificationCodeHash: qrHash,
          issuedByUserId: scope.actorId,
        },
      });

      await writeFinanceAudit(tx, scope, {
        action: "finance.fee_payment.verified",
        entityType: "FeePayment",
        entityId: payment.id,
        metadata: { receiptNumber },
      });
      await invalidateFinanceAndDashboardCaches(scope.schoolId);
      return serializeBigIntFields({ paymentId: payment.id, status: "VERIFIED", receipt });
    },
  );
}

export async function reverseVerifiedPayment(paymentId: string, reason: string) {
  return runFinanceTransaction(["school.fees.reverse_payment"], async (tx, scope) => {
    if (!reason || reason.trim().length < 5) {
      throw new FinanceServiceError("Reversal reason is mandatory.", 400, "REASON_REQUIRED");
    }
    await tx.$executeRaw`SELECT id FROM "fee_payments" WHERE id = ${paymentId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const orig = await tx.feePayment.findFirst({
      where: { id: paymentId, schoolId: scope.schoolId },
      include: { postedJournal: { include: { lines: true } }, allocations: true, receipt: true },
    });
    if (!orig) throw new FinanceServiceError("Fee payment not found.", 404, "PAYMENT_NOT_FOUND");
    if (orig.status !== "VERIFIED") {
      throw new FinanceServiceError(
        "Only verified payments require linked reversal entries.",
        409,
        "INVALID_STATUS",
      );
    }

    let reversalJournalId: string | null = null;
    if (orig.postedJournal) {
      const revJournal = await postSystemJournalInTx(tx, scope, {
        transactionDate: new Date(),
        description: `Payment reversal ${orig.receipt?.receiptNumber ?? orig.id}: ${reason.trim()}`,
        sourceModule: "FEE_PAYMENT_REVERSAL",
        sourceId: orig.id,
        idempotencyKey: `PAYREV:${orig.id}`,
        lines: reverseJournalLines(
          orig.postedJournal.lines.map((l) => ({
            accountId: l.accountId,
            accountCode: l.accountCodeSnapshot,
            accountName: l.accountNameSnapshot,
            branchId: l.branchId,
            costCenterId: l.costCenterId,
            description: l.description,
            debitMinor: l.debitMinor,
            creditMinor: l.creditMinor,
          })),
        ),
        voucherType: "JOURNAL",
        branchId: orig.branchId,
      });
      reversalJournalId = revJournal.id;
    }

    await tx.feePayment.update({
      where: { id: orig.id },
      data: { status: "REVERSED", reversalReason: reason.trim() },
    });

    if (orig.receipt) {
      await tx.feeReceipt.update({
        where: { id: orig.receipt.id },
        data: {
          cancelledAt: new Date(),
          cancelledByUserId: scope.actorId,
          cancellationReason: reason.trim(),
        },
      });
    }

    for (const a of orig.allocations) {
      await tx.studentFeeInvoice.update({
        where: { id: a.invoiceId },
        data: { status: "ISSUED" },
      });
    }

    await writeFinanceAudit(tx, scope, {
      action: "finance.fee_payment.reversed",
      entityType: "FeePayment",
      entityId: orig.id,
      metadata: { reason: reason.trim(), reversalJournalId },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields({ reversedPaymentId: orig.id, reversalJournalId });
  });
}

export async function createAndApproveOrCompleteRefund(input: {
  paymentId: string;
  amountDecimal: string;
  refundReason: string;
  reasonNotes: string;
  method: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
  completeImmediately?: boolean;
}) {
  const perms = input.completeImmediately
    ? ["school.fees.approve_refund", "fees.approve_refund"]
    : ["school.fees.refund", "fees.refund"];

  return runFinanceTransaction(perms, async (tx, scope) => {
    await tx.$executeRaw`SELECT id FROM "fee_payments" WHERE id = ${input.paymentId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const payment = await tx.feePayment.findFirst({
      where: { id: input.paymentId, schoolId: scope.schoolId },
      include: { refunds: true, studentCredit: true },
    });
    if (!payment || payment.status !== "VERIFIED") {
      throw new FinanceServiceError(
        "Only verified payments are eligible for refunds.",
        409,
        "PAYMENT_INELIGIBLE",
      );
    }

    const reqAmt = parseMinorUnits(input.amountDecimal, scope.currency).amountMinor;
    const completedMinor = payment.refunds
      .filter((r) => r.status === "COMPLETED")
      .reduce((s, r) => s + r.refundedMinor, 0n);
    const pendingMinor = payment.refunds
      .filter((r) => ["REQUESTED", "APPROVED", "PENDING", "PARTIALLY_COMPLETED"].includes(r.status))
      .reduce((s, r) => s + r.amountMinor, 0n);

    evaluateRefundRequest({
      verifiedPaymentMinor: payment.amountMinor,
      completedRefundsMinor: completedMinor,
      pendingOrApprovedRefundsMinor: pendingMinor,
      requestedRefundMinor: reqAmt,
    });

    const refundNumber = await nextFinanceSequenceNumber(
      tx,
      scope.schoolId,
      "FIN_REFUND",
      "REF-",
      6,
    );
    const id = randomUUID();
    let status: "REQUESTED" | "COMPLETED" = "REQUESTED";
    let postedJournalId: string | null = null;

    if (input.completeImmediately && scope.permissions.has("school.fees.approve_refund")) {
      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const debitSource =
        input.refundReason === "SECURITY_DEPOSIT_RETURN"
          ? baseline.accountByRoleKey.get("SECURITY_DEPOSIT")!
          : baseline.accountByRoleKey.get("STUDENT_ADVANCE")!;
      const creditAcc = baseline.accountByRoleKey.get(input.method === "CASH" ? "CASH" : "BANK")!;

      const journal = await postSystemJournalInTx(tx, scope, {
        transactionDate: new Date(),
        description: `Fee Refund ${refundNumber}: ${input.reasonNotes}`,
        sourceModule: "FEE_REFUND",
        sourceId: id,
        idempotencyKey: `REFUND:${id}`,
        voucherType: "PAYMENT",
        branchId: payment.branchId,
        lines: buildFeeRefundJournalLines({
          debitSourceAccount: {
            accountId: debitSource.id,
            accountCode: debitSource.code,
            accountName: debitSource.name,
          },
          cashOrBankAccount: {
            accountId: creditAcc.id,
            accountCode: creditAcc.code,
            accountName: creditAcc.name,
          },
          amountMinor: reqAmt,
          branchId: payment.branchId,
          refundNumber,
        }),
      });
      postedJournalId = journal.id;
      status = "COMPLETED";
    }

    const created = await tx.feeRefund.create({
      data: {
        id,
        schoolId: scope.schoolId,
        paymentId: payment.id,
        creditId: payment.studentCredit?.id ?? null,
        refundNumber,
        amountMinor: reqAmt,
        refundedMinor: status === "COMPLETED" ? reqAmt : 0n,
        currency: scope.currency,
        refundMethod: input.method,
        refundCategory: input.refundReason,
        reason: input.reasonNotes,
        status,
        idempotencyKey: `REQ:${id}`,
        requestedByUserId: scope.actorId,
        approvedByUserId: status === "COMPLETED" ? scope.actorId : null,
        approvedAt: status === "COMPLETED" ? new Date() : null,
        completedAt: status === "COMPLETED" ? new Date() : null,
        postedJournalId,
      },
    });
    await writeFinanceAudit(tx, scope, {
      action: `finance.refund.${status.toLowerCase()}`,
      entityType: "FeeRefund",
      entityId: created.id,
      metadata: { refundNumber, amountMinor: reqAmt.toString() },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(created);
  });
}

export async function decideRefundApproval(
  refundId: string,
  action: "APPROVE" | "COMPLETE" | "REJECT",
  providerReference?: string,
) {
  return runFinanceTransaction(
    ["school.fees.approve_refund", "fees.approve_refund"],
    async (tx, scope) => {
      await tx.$executeRaw`SELECT id FROM "fee_refunds" WHERE id = ${refundId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
      const refund = await tx.feeRefund.findFirst({
        where: { id: refundId, schoolId: scope.schoolId },
        include: { payment: true },
      });
      if (!refund)
        throw new FinanceServiceError("Refund record not found.", 404, "REFUND_NOT_FOUND");
      if (action === "APPROVE" && refund.requestedByUserId === scope.actorId) {
        throw new FinanceServiceError(
          "Refund requester cannot self-approve.",
          403,
          "SEPARATION_OF_DUTIES",
        );
      }

      const nextStatus =
        action === "APPROVE" ? "APPROVED" : action === "COMPLETE" ? "COMPLETED" : "REJECTED";
      assertCanTransitionRefundStatus(refund.status as "REQUESTED", nextStatus);

      let postedJournalId = refund.postedJournalId;
      if (nextStatus === "COMPLETED" && !postedJournalId) {
        const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
        const debitSource = baseline.accountByRoleKey.get(
          refund.refundCategory === "SECURITY_DEPOSIT_RETURN"
            ? "SECURITY_DEPOSIT"
            : "STUDENT_ADVANCE",
        )!;
        const creditAcc = baseline.accountByRoleKey.get(
          refund.refundMethod === "CASH" ? "CASH" : "BANK",
        )!;
        const journal = await postSystemJournalInTx(tx, scope, {
          transactionDate: new Date(),
          description: `Completed Fee Refund ${refund.refundNumber}`,
          sourceModule: "FEE_REFUND",
          sourceId: refund.id,
          idempotencyKey: `REFUND:${refund.id}`,
          voucherType: "PAYMENT",
          branchId: refund.payment.branchId,
          lines: buildFeeRefundJournalLines({
            debitSourceAccount: {
              accountId: debitSource.id,
              accountCode: debitSource.code,
              accountName: debitSource.name,
            },
            cashOrBankAccount: {
              accountId: creditAcc.id,
              accountCode: creditAcc.code,
              accountName: creditAcc.name,
            },
            amountMinor: refund.amountMinor,
            branchId: refund.payment.branchId,
            refundNumber: refund.refundNumber,
          }),
        });
        postedJournalId = journal.id;
      }

      const updated = await tx.feeRefund.update({
        where: { id: refund.id },
        data: {
          status: nextStatus,
          ...(nextStatus === "APPROVED"
            ? { approvedByUserId: scope.actorId, approvedAt: new Date() }
            : {}),
          ...(nextStatus === "COMPLETED"
            ? {
                approvedByUserId: refund.approvedByUserId ?? scope.actorId,
                approvedAt: refund.approvedAt ?? new Date(),
                completedAt: new Date(),
                refundedMinor: refund.amountMinor,
                providerReference: providerReference ?? null,
                postedJournalId,
              }
            : {}),
        },
      });
      await writeFinanceAudit(tx, scope, {
        action: `finance.refund.${nextStatus.toLowerCase()}`,
        entityType: "FeeRefund",
        entityId: refund.id,
        metadata: { refundNumber: refund.refundNumber },
      });
      await invalidateFinanceAndDashboardCaches(scope.schoolId);
      return serializeBigIntFields(updated);
    },
  );
}

export async function getStudentFinancialLedger(studentId: string) {
  return runFinanceTransaction(
    ["school.fees.view", "fees.view"],
    async (tx, scope) => {
      assertLinkedStudentScope(scope, studentId);
      const student = await tx.student.findFirst({
        where: { id: studentId, schoolId: scope.schoolId },
        include: {
          enrollments: {
            orderBy: { enrollmentDate: "desc" },
            take: 1,
            include: { branch: true, academicSession: true },
          },
        },
      });
      if (!student)
        throw new FinanceServiceError("Student record not found.", 404, "STUDENT_NOT_FOUND");
      assertFinanceBranchAuthorized(scope, student.currentBranchId);

      const [invoices, payments, credits, concessions, scholarships, paymentOrders, paymentProviders] = await Promise.all([
        tx.studentFeeInvoice.findMany({
          where: {
            schoolId: scope.schoolId,
            studentId: student.id,
            ...(scope.accessMode === "LINKED_GUARDIAN"
              ? { status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"] } }
              : {}),
          },
          include: {
            items: { include: { feeCategory: true } },
            paymentAllocations: { where: { payment: { is: { status: "VERIFIED" } } } },
            creditAllocations: true,
          },
          orderBy: { dueDate: "asc" },
        }),
        tx.feePayment.findMany({
          where: { schoolId: scope.schoolId, studentId: student.id },
          include: { receipt: true, allocations: true, refunds: true },
          orderBy: { claimedAt: "desc" },
        }),
        tx.studentCredit.findMany({
          where: { schoolId: scope.schoolId, studentId: student.id },
          include: { allocations: true, refunds: true },
        }),
        tx.studentFeeConcession.findMany({
          where: { schoolId: scope.schoolId, studentId: student.id },
          include: { discount: true },
        }),
        tx.studentScholarship.findMany({
          where: { schoolId: scope.schoolId, studentId: student.id },
          include: { scholarship: true },
        }),
        tx.paymentOrder.findMany({
          where: { schoolId: scope.schoolId, studentId: student.id },
          orderBy: { createdAt: "desc" },
          take: 100,
          select: { id: true, providerOrderId: true, providerPaymentId: true, amountMinor: true, currency: true, status: true, createdAt: true, expiresAt: true, gatewayAccount: { select: { provider: true } } },
        }),
        tx.paymentGatewayAccount.findMany({
          where: { schoolId: scope.schoolId, enabled: true },
          select: { provider: true, mode: true, credentialSecretRef: true },
        }),
      ]);

      const ledgerEvents = [
        ...invoices
          .filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED")
          .map((i) => ({
            date: i.issuedAt ?? i.dueDate,
            reference: i.invoiceNumber,
            description: `Fee Invoice (${i.billingPeriodKey})`,
            kind: "CHARGE" as const,
            chargeMinor: i.totalMinor,
          })),
        ...payments
          .filter((p) => p.status === "VERIFIED")
          .map((p) => ({
            date: p.verifiedAt ?? p.claimedAt,
            reference: p.receipt?.receiptNumber ?? p.reference ?? p.id.slice(0, 8),
            description: `Fee Payment (${p.method})`,
            kind: "PAYMENT" as const,
            paymentMinor: p.amountMinor,
          })),
      ];

      const ledger = buildStudentFinancialLedger(ledgerEvents);
      const availableCreditMinor = credits.reduce((acc, cr) => {
        const used = cr.allocations.reduce((s, a) => s + a.amountMinor, 0n);
        const ref = cr.refunds
          .filter((r) => r.status === "COMPLETED")
          .reduce((s, r) => s + r.refundedMinor, 0n);
        return acc + (cr.amountMinor - used - ref);
      }, 0n);

      // Due dates are calendar days. An invoice stays current throughout the school's due date.
      const asOfDate = new Date(studentSchoolDate(new Date(), scope.timezone) + "T00:00:00Z");
      const enrichedInvoices = invoices.map((inv) => {
        const settled =
          inv.paymentAllocations.reduce((s, a) => s + a.amountMinor, 0n) +
          inv.creditAllocations.reduce((s, a) => s + a.amountMinor, 0n);
        const life = invoiceLifecycleStatus({
          totalMinor: inv.subtotalMinor,
          discountMinor: inv.discountMinor,
          adjustmentMinor: inv.adjustmentMinor,
          allocatedMinor: settled,
          dueDate: inv.dueDate,
          asOfDate,
          isCancelled: inv.status === "CANCELLED",
          isDraft: inv.status === "DRAFT",
        });
        const aging = classifyInvoiceAging({
          status: life.status,
          dueDate: inv.dueDate,
          asOfDate,
        });
        return {
          ...inv,
          paidMinor: settled,
          outstandingMinor: life.outstandingMinor,
          derivedStatus: life.status,
          agingBucket: aging.bucket,
          daysOverdue: aging.daysOverdue,
        };
      });

      const totalOutstandingMinor = enrichedInvoices.reduce((s, i) => s + i.outstandingMinor, 0n);
      const totalOverdueMinor = enrichedInvoices
        .filter((i) => i.derivedStatus === "OVERDUE")
        .reduce((s, i) => s + i.outstandingMinor, 0n);

      return serializeBigIntFields({
        currency: scope.currency,
        student: {
          id: student.id,
          admissionNumber: student.admissionNumber,
          name: student.preferredDisplayName,
          className: student.enrollments[0]?.className ?? "Unplaced",
          sectionName: student.enrollments[0]?.sectionName ?? null,
          branchName: student.enrollments[0]?.branch?.name ?? "Main",
        },
        totals: {
          totalInvoicedMinor: ledger.totalChargesMinor,
          totalCollectedMinor: ledger.totalPaymentsMinor,
          availableCreditMinor,
          totalOutstandingMinor,
          totalOverdueMinor,
        },
        ledger,
        invoices: enrichedInvoices,
        payments,
        onlinePaymentOrders: paymentOrders.map((order) => ({
          id: order.id,
          provider: order.gatewayAccount.provider,
          providerOrderId: order.providerOrderId,
          providerPaymentId: order.providerPaymentId,
          amountMinor: order.amountMinor,
          currency: order.currency,
          status: order.status,
          createdAt: order.createdAt,
          expiresAt: order.expiresAt,
        })),
        onlinePaymentProviders: [...new Set(paymentProviders.filter((gateway) => {
          if (gateway.provider !== "RAZORPAY" && gateway.provider !== "CASHFREE") return false;
          if (gateway.mode === "LIVE" && process.env.FINANCE_GATEWAY_ENABLED !== "true") return false;
          const secretName = gateway.provider === "RAZORPAY" ? "RAZORPAY_SCHOOL_API_SECRET" : "CASHFREE_SCHOOL_API_SECRET";
          const hasSecret = Boolean((gateway.credentialSecretRef ? process.env[gateway.credentialSecretRef] : undefined) ?? process.env[secretName]);
          const allowLocalSandbox = gateway.mode === "SANDBOX" && process.env.FINANCE_GATEWAY_ENABLED !== "true" && process.env.NODE_ENV !== "production";
          return hasSecret || allowLocalSandbox;
        }).map((gateway) => gateway.provider as "RAZORPAY" | "CASHFREE"))],
        concessions,
        scholarships,
      });
    },
    { allowLinkedGuardianAccess: true },
  );
}

export async function getOutstandingFeesAndAging(options?: { branchId?: string | null }) {
  return runFinanceTransaction(
    ["school.fees.view", "fees.view"],
    async (tx, scope) => {
      const asOfDate = new Date();
      const invoices = await tx.studentFeeInvoice.findMany({
        where: {
          schoolId: scope.schoolId,
          status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
          ...(options?.branchId ? { branchId: options.branchId } : {}),
          ...(scope.accessMode === "LINKED_GUARDIAN"
            ? { studentId: { in: scope.linkedStudentIds } }
            : {}),
        },
        include: {
          student: true,
          branch: true,
          paymentAllocations: { where: { payment: { is: { status: "VERIFIED" } } } },
          creditAllocations: true,
        },
        orderBy: { dueDate: "asc" },
      });

      const buckets = {
        CURRENT: 0n,
        DAYS_1_30: 0n,
        DAYS_31_60: 0n,
        DAYS_61_90: 0n,
        ABOVE_90: 0n,
      };

      const items = [];
      for (const inv of invoices) {
        const paid =
          inv.paymentAllocations.reduce((s, a) => s + a.amountMinor, 0n) +
          inv.creditAllocations.reduce((s, a) => s + a.amountMinor, 0n);
        const life = invoiceLifecycleStatus({
          totalMinor: inv.subtotalMinor,
          discountMinor: inv.discountMinor,
          adjustmentMinor: inv.adjustmentMinor,
          allocatedMinor: paid,
          dueDate: inv.dueDate,
          asOfDate,
          isCancelled: false,
          isDraft: false,
        });
        if (life.outstandingMinor <= 0n) continue;
        const aging = classifyInvoiceAging({ status: life.status, dueDate: inv.dueDate, asOfDate });
        buckets[aging.bucket] += life.outstandingMinor;

        items.push({
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          studentId: inv.studentId,
          studentName: inv.student.preferredDisplayName,
          admissionNumber: inv.student.admissionNumber,
          branchName: inv.branch.name,
          dueDate: inv.dueDate,
          totalMinor: inv.totalMinor,
          paidMinor: paid,
          outstandingMinor: life.outstandingMinor,
          status: life.status,
          agingBucket: aging.bucket,
          daysOverdue: aging.daysOverdue,
        });
      }

      return serializeBigIntFields({
        currency: scope.currency,
        buckets,
        totalOutstandingMinor: items.reduce((s, i) => s + i.outstandingMinor, 0n),
        items,
      });
    },
    { allowLinkedGuardianAccess: true },
  );
}

export async function getReceiptAndDownloadPdf(
  receiptId: string,
  layout: "A4" | "COMPACT_80MM" = "A4",
) {
  return runFinanceTransaction(
    ["school.fees.issue_receipt", "school.fees.view", "fees.view"],
    async (tx, scope) => {
      const receipt = await tx.feeReceipt.findFirst({
        where: { id: receiptId, schoolId: scope.schoolId },
        include: { payment: true },
      });
      if (!receipt)
        throw new FinanceServiceError("Fee receipt not found.", 404, "RECEIPT_NOT_FOUND");
      assertLinkedStudentScope(scope, receipt.payment.studentId);
      if (scope.accessMode === "LINKED_GUARDIAN" && (receipt.cancelledAt || receipt.payment.status !== "VERIFIED")) {
        throw new FinanceServiceError("No verified receipt available.", 404, "RECEIPT_NOT_FOUND");
      }

      const updated = await tx.feeReceipt.update({
        where: { id: receipt.id },
        data: { reprintCount: { increment: 1 }, lastReprintedAt: new Date() },
      });

      const snap = receipt.snapshot as unknown as Record<string, unknown>;
      const pdfData: FeeReceiptSnapshotData = {
        schoolName: String(snap.schoolName ?? "School"),
        schoolAddress: String(snap.schoolAddress ?? ""),
        branchName: String(snap.branchName ?? "Main"),
        receiptNumber: receipt.receiptNumber,
        studentName: String(snap.studentName ?? "Student"),
        admissionNumber: String(snap.admissionNumber ?? ""),
        className: String(snap.className ?? ""),
        sectionName: snap.sectionName ? String(snap.sectionName) : null,
        academicSessionName: String(snap.academicSessionName ?? ""),
        paymentDateIso: String(snap.paymentDateIso ?? new Date().toISOString()),
        currency: scope.currency,
        paymentAmountMinor: BigInt(String(snap.paymentAmountMinor ?? receipt.payment.amountMinor)),
        allocatedAmountMinor: BigInt(
          String(snap.allocatedAmountMinor ?? receipt.payment.amountMinor),
        ),
        unappliedCreditMinor: BigInt(String(snap.unappliedCreditMinor ?? 0)),
        remainingBalanceMinor: BigInt(String(snap.remainingBalanceMinor ?? 0)),
        paymentMethod: receipt.payment.method as FeeReceiptSnapshotData["paymentMethod"],
        paymentReference: String(
          snap.paymentReference ?? receipt.payment.reference ?? receipt.receiptNumber,
        ),
        collectorName: String(snap.collectorName ?? "Accounts Office"),
        breakdown: Array.isArray(snap.breakdown)
          ? snap.breakdown.map((b: Record<string, unknown>) => ({
              categoryCode: String(b.categoryCode ?? "FEE"),
              categoryName: String(b.categoryName ?? "Fee"),
              amountMinor: BigInt(String(b.amountMinor ?? 0)),
            }))
          : [],
        cancelled: Boolean(receipt.cancelledAt),
        reprintCount: updated.reprintCount,
      };
      const buffer = await renderFeeReceiptPdfBuffer(pdfData, {
        layout,
        duplicate: updated.reprintCount > 1,
      });
      return { receiptNumber: receipt.receiptNumber, base64: buffer.toString("base64") };
    },
    { allowLinkedGuardianAccess: true },
  );
}

export async function getFinanceDashboardSummary(options?: { branchId?: string | null }) {
  return runFinanceTransaction(
    ["school.finance.dashboard.view", "school.fees.view", "accounts.view", "fees.view"],
    async (tx, scope) => {
      const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
      const now = new Date();
      const todayStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

      const branchFilter = options?.branchId ? { branchId: options.branchId } : {};

      const [
        todayPayments,
        monthPayments,
        pendingVerifCount,
        pendingExpensesCount,
        pendingRefundsCount,
        invoices,
        credits,
        accounts,
        journalLines,
        unpaidVendorBills,
        pendingPayrollRuns,
      ] = await Promise.all([
        tx.feePayment.aggregate({
          where: {
            schoolId: scope.schoolId,
            status: "VERIFIED",
            verifiedAt: { gte: todayStart },
            ...branchFilter,
          },
          _sum: { amountMinor: true },
        }),
        tx.feePayment.aggregate({
          where: {
            schoolId: scope.schoolId,
            status: "VERIFIED",
            verifiedAt: { gte: monthStart },
            ...branchFilter,
          },
          _sum: { amountMinor: true },
        }),
        tx.feePayment.count({
          where: { schoolId: scope.schoolId, status: "PENDING_VERIFICATION", ...branchFilter },
        }),
        tx.expenseRecord.count({
          where: {
            schoolId: scope.schoolId,
            status: { in: ["SUBMITTED", "PENDING_ACCOUNTS_APPROVAL"] },
            ...branchFilter,
          },
        }),
        tx.feeRefund.count({
          where: { schoolId: scope.schoolId, status: { in: ["REQUESTED", "APPROVED"] } },
        }),
        tx.studentFeeInvoice.findMany({
          where: {
            schoolId: scope.schoolId,
            status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
            ...branchFilter,
          },
          include: {
            paymentAllocations: { where: { payment: { is: { status: "VERIFIED" } } } },
            creditAllocations: true,
          },
        }),
        tx.studentCredit.findMany({
          where: { schoolId: scope.schoolId },
          include: { allocations: true, refunds: true },
        }),
        tx.chartOfAccount.findMany({ where: { schoolId: scope.schoolId } }),
        tx.accountingJournalLine.findMany({
          where: {
            schoolId: scope.schoolId,
            journal: { is: { status: { in: ["POSTED", "REVERSED"] } } },
          },
          select: { accountId: true, debitMinor: true, creditMinor: true },
        }),
        tx.vendorBill.aggregate({
          where: {
            schoolId: scope.schoolId,
            status: { in: ["APPROVED", "PARTIALLY_PAID", "POSTED"] },
            ...branchFilter,
          },
          _sum: { totalMinor: true, paidMinor: true },
        }),
        tx.payrollRun.findMany({
          where: {
            schoolId: scope.schoolId,
            status: { in: ["POSTED", "PARTIALLY_PAID", "APPROVED", "PAID"] },
            ...branchFilter,
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        }),
      ]);

      let totalBilledMinor = 0n;
      let totalOutstandingMinor = 0n;
      let totalOverdueMinor = 0n;
      for (const inv of invoices) {
        totalBilledMinor += inv.totalMinor;
        const paid =
          inv.paymentAllocations.reduce((s, a) => s + a.amountMinor, 0n) +
          inv.creditAllocations.reduce((s, a) => s + a.amountMinor, 0n);
        const rem = inv.totalMinor - paid > 0n ? inv.totalMinor - paid : 0n;
        totalOutstandingMinor += rem;
        if (rem > 0n && inv.dueDate.getTime() < now.getTime()) totalOverdueMinor += rem;
      }

      const totalStudentCreditMinor = credits.reduce((acc, cr) => {
        const used = cr.allocations.reduce((s, a) => s + a.amountMinor, 0n);
        const ref = cr.refunds
          .filter((r) => r.status === "COMPLETED")
          .reduce((s, r) => s + r.refundedMinor, 0n);
        return acc + (cr.amountMinor - used - ref);
      }, 0n);

      const lineSumByAcc = new Map<string, { dr: bigint; cr: bigint }>();
      for (const l of journalLines) {
        const prev = lineSumByAcc.get(l.accountId) ?? { dr: 0n, cr: 0n };
        prev.dr += l.debitMinor;
        prev.cr += l.creditMinor;
        lineSumByAcc.set(l.accountId, prev);
      }

      let cashBalanceMinor = 0n;
      let bankBalanceMinor = 0n;
      let incomeTotalMinor = 0n;
      let expenseTotalMinor = 0n;
      for (const acc of accounts) {
        const s = lineSumByAcc.get(acc.id) ?? { dr: 0n, cr: 0n };
        const dr = acc.openingDebitMinor + s.dr;
        const cr = acc.openingCreditMinor + s.cr;
        if (acc.code === "1010") cashBalanceMinor += dr - cr;
        else if (acc.code.startsWith("10") && acc.code !== "1010") bankBalanceMinor += dr - cr;
        else if (acc.accountType === "INCOME") incomeTotalMinor += cr - dr;
        else if (acc.accountType === "EXPENSE") expenseTotalMinor += dr - cr;
      }

      const collectionRatePct =
        totalBilledMinor > 0n
          ? Math.min(
              100,
              Math.round(
                Number(((totalBilledMinor - totalOutstandingMinor) * 10_000n) / totalBilledMinor),
              ) / 100,
            )
          : 0;

      return serializeBigIntFields({
        currency: baseline.currency,
        feesCollectedTodayMinor: todayPayments._sum.amountMinor ?? 0n,
        feesCollectedThisMonthMinor: monthPayments._sum.amountMinor ?? 0n,
        totalOutstandingMinor,
        totalOverdueMinor,
        collectionPercentage: collectionRatePct,
        studentCreditBalanceMinor: totalStudentCreditMinor,
        schoolIncomeMinor: incomeTotalMinor,
        schoolExpensesMinor: expenseTotalMinor,
        netSurplusOrDeficitMinor: incomeTotalMinor - expenseTotalMinor,
        cashBalanceMinor,
        bankBalanceMinor,
        accountsReceivableMinor: totalOutstandingMinor,
        accountsPayableMinor:
          (unpaidVendorBills._sum.totalMinor ?? 0n) - (unpaidVendorBills._sum.paidMinor ?? 0n),
        latestPayrollTotalMinor: pendingPayrollRuns[0]?.totalNetMinor ?? 0n,
        pendingSalaryPaymentsMinor:
          pendingPayrollRuns[0] &&
          ["POSTED", "PARTIALLY_PAID"].includes(pendingPayrollRuns[0].status)
            ? pendingPayrollRuns[0].totalNetMinor
            : 0n,
        expensesAwaitingApprovalCount: pendingExpensesCount,
        pendingPaymentVerificationCount: pendingVerifCount,
        pendingRefundCount: pendingRefundsCount,
      });
    },
  );
}
