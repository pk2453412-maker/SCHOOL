import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import {
  DEFAULT_SCHOOL_CHART_OF_ACCOUNTS,
  assertAcyclicAccountHierarchy,
  assertExpenseApprovalAllowed,
  assertExpenseApprovedBeforePayment,
  assertMatchingSchoolCurrency,
  assertPeriodAllowsPosting,
  assertValidIncomeRecordPolicy,
  buildBankbookStatement,
  buildExpenseOrVendorBillPostingLines,
  buildFinanceXlsxBuffer,
  buildFullFinancialStatementPack,
  buildGeneralLedgerStatement,
  buildInterBankTransferJournalLines,
  buildNonFeeIncomeJournalLines,
  buildTrialBalance,
  calculateCashRegisterSession,
  determineRequiredExpenseApprovalLevels,
  encryptSensitiveFinancialField,
  evaluateBudgetVariance,
  extractLast4Digits,
  formatMinorUnits,
  hashBankStatementLine,
  maskAccountNumber,
  numberJournalLines,
  parseFinanceCsv,
  parseFinanceXlsxBuffer,
  parseMinorUnits,
  renderStructuredFinancePdfBuffer,
  reverseJournalLines,
  serializeFinanceCsv,
  suggestBankReconciliationMatches,
  validateJournalLines,
  type CurrencyCode,
  type FinanceAccountType,
  type JournalLineInput,
} from "@arclivo/finance";
import {
  assertFinanceBranchAuthorized,
  FinanceServiceError,
  invalidateFinanceAndDashboardCaches,
  nextFinanceSequenceNumber,
  runFinanceTransaction,
  saveFinancePrivateFile,
  writeFinanceAudit,
  type FinanceTransactionScope,
} from "./finance-auth";

const accountTypeValues = new Set(["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"]);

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

export async function ensureSchoolFinanceBaselineInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  currency: CurrencyCode = "INR",
): Promise<{
  settingsId: string;
  currency: CurrencyCode;
  accountByRoleKey: Map<string, { id: string; code: string; name: string; accountType: FinanceAccountType }>;
}> {
  let settings = await tx.schoolFinanceSettings.findUnique({ where: { schoolId } });
  const existingAccounts = await tx.chartOfAccount.findMany({ where: { schoolId } });

  const accountByCode = new Map(existingAccounts.map((a) => [a.code, a]));
  const accountByRoleKey = new Map<
    string,
    { id: string; code: string; name: string; accountType: FinanceAccountType }
  >();

  for (const seed of DEFAULT_SCHOOL_CHART_OF_ACCOUNTS) {
    let row = accountByCode.get(seed.code);
    if (!row) {
      row = await tx.chartOfAccount.create({
        data: {
          schoolId,
          code: seed.code,
          name: seed.name,
          accountType: seed.type,
          currency,
          isControlAccount: seed.code === "1100" || seed.code === "2200" || seed.code === "2100",
          isSystemAccount: seed.isSystemProtected,
          allowManualPosting: !seed.isSystemProtected,
        },
      });
      accountByCode.set(seed.code, row);
    }
    accountByRoleKey.set(seed.roleKey, {
      id: row.id,
      code: row.code,
      name: row.name,
      accountType: row.accountType as FinanceAccountType,
    });
  }

  if (!settings) {
    const defaultsObj: Record<string, string> = {};
    for (const [k, v] of accountByRoleKey.entries()) defaultsObj[k] = v.id;
    settings = await tx.schoolFinanceSettings.create({
      data: {
        schoolId,
        currency,
        defaultAccounts: defaultsObj,
      },
    });
  }

  return {
    settingsId: settings.id,
    currency: ((settings.currency ?? currency).trim() || currency) as CurrencyCode,
    accountByRoleKey,
  };
}

export async function createFinancialYearWithPeriodsInTx(
  tx: Prisma.TransactionClient,
  scope: Pick<FinanceTransactionScope, "schoolId" | "actorId" | "actorMembershipId" | "currency">,
  input: { code: string; name: string; startDate: string; endDate: string; currency?: string },
) {
  const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
  const effectiveCurrency = assertMatchingSchoolCurrency(
    baseline.currency,
    input.currency ?? baseline.currency,
    "financial-year",
  );
  const start = new Date(`${input.startDate.slice(0, 10)}T00:00:00.000Z`);
  const end = new Date(`${input.endDate.slice(0, 10)}T00:00:00.000Z`);
  if (end.getTime() <= start.getTime()) {
    throw new FinanceServiceError("Financial year end date must be after start date.", 400, "INVALID_DATE_RANGE");
  }

  const fy = await tx.financialYear.create({
    data: {
      schoolId: scope.schoolId,
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      startDate: start,
      endDate: end,
      currency: effectiveCurrency,
      status: "OPEN",
    },
  });

  const periods: Array<{
    schoolId: string;
    financialYearId: string;
    periodNumber: number;
    name: string;
    startDate: Date;
    endDate: Date;
  }> = [];

  for (let i = 0; i < 12; i += 1) {
    const pStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    if (pStart.getTime() > end.getTime()) break;
    const nextMonthStart = new Date(Date.UTC(pStart.getUTCFullYear(), pStart.getUTCMonth() + 1, 1));
    const pEnd = new Date(Math.min(end.getTime(), nextMonthStart.getTime() - 86_400_000));
    periods.push({
      schoolId: scope.schoolId,
      financialYearId: fy.id,
      periodNumber: i + 1,
      name: pStart.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
      startDate: pStart,
      endDate: pEnd,
    });
  }

  if (periods.length > 0) {
    await tx.accountingPeriod.createMany({ data: periods });
  }

  await writeFinanceAudit(tx, scope, {
    action: "finance.financial_year.created",
    entityType: "FinancialYear",
    entityId: fy.id,
    metadata: { code: fy.code, periodsCount: periods.length },
  });

  return fy;
}

export async function resolveOpenAccountingPeriodInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  txDate: Date,
  allowReopened = true,
) {
  const period = await tx.accountingPeriod.findFirst({
    where: {
      schoolId,
      startDate: { lte: txDate },
      endDate: { gte: txDate },
    },
    orderBy: { periodNumber: "asc" },
  });
  if (!period) {
    throw new FinanceServiceError(
      `No accounting period found covering ${txDate.toISOString().slice(0, 10)}. Configure a Financial Year first.`,
      400,
      "MISSING_ACCOUNTING_PERIOD",
    );
  }
  assertPeriodAllowsPosting(period.status as "OPEN" | "UNDER_REVIEW" | "CLOSED" | "REOPENED");
  if (period.status === "REOPENED" && !allowReopened) {
    throw new FinanceServiceError("Reopened accounting period is restricted.", 403, "PERIOD_RESTRICTED");
  }
  return period;
}

export async function postSystemJournalInTx(
  tx: Prisma.TransactionClient,
  scope: Pick<FinanceTransactionScope, "schoolId" | "actorId" | "actorMembershipId" | "currency">,
  input: {
    transactionDate: Date;
    description: string;
    sourceModule: string;
    sourceId: string;
    idempotencyKey: string;
    lines: readonly JournalLineInput[];
    voucherType?: "RECEIPT" | "PAYMENT" | "JOURNAL" | "CONTRA";
    branchId?: string | null;
    costCenterId?: string | null;
    payeeOrPayerName?: string | null;
    approvedByUserId?: string;
  },
) {
  const existing = await tx.accountingJournal.findUnique({
    where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
    include: { lines: true },
  });
  if (existing) {
    return existing;
  }

  const check = validateJournalLines(input.lines);
  if (!check.valid) {
    throw new FinanceServiceError(check.error ?? "Journal lines are not balanced.", 400, "UNBALANCED_JOURNAL");
  }

  const period = await resolveOpenAccountingPeriodInTx(tx, scope.schoolId, input.transactionDate);
  const settings = await tx.schoolFinanceSettings.findUnique({ where: { schoolId: scope.schoolId } });
  const journalPrefix = settings?.journalPrefix ?? "JRN-";
  const voucherPrefix = settings?.voucherPrefix ?? "VCH-";
  const journalNumber = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_JOURNAL", journalPrefix, 6);
  const numbered = numberJournalLines(input.lines);

  const journal = await tx.accountingJournal.create({
    data: {
      schoolId: scope.schoolId,
      journalNumber,
      accountingPeriodId: period.id,
      transactionDate: input.transactionDate,
      currency: scope.currency,
      description: input.description.slice(0, 400),
      sourceModule: input.sourceModule,
      sourceId: input.sourceId,
      idempotencyKey: input.idempotencyKey,
      status: "POSTED",
      totalDebitMinor: check.totalDebitMinor,
      totalCreditMinor: check.totalCreditMinor,
      createdByUserId: scope.actorId,
      approvedByUserId: input.approvedByUserId ?? scope.actorId,
      postedAt: new Date(),
    },
  });
  await tx.accountingJournalLine.createMany({
    data: numbered.map((l) => ({
      schoolId: scope.schoolId,
      journalId: journal.id,
      lineNumber: l.lineNumber,
      accountId: l.accountId,
      branchId: l.branchId ?? input.branchId ?? null,
      costCenterId: l.costCenterId ?? input.costCenterId ?? null,
      accountCodeSnapshot: l.accountCode,
      accountNameSnapshot: l.accountName,
      description: l.description ?? input.description.slice(0, 240),
      currency: scope.currency,
      debitMinor: l.debitMinor,
      creditMinor: l.creditMinor,
    })),
  });
  const journalWithLines = await tx.accountingJournal.findUniqueOrThrow({
    where: { id: journal.id },
    include: { lines: true },
  });

  if (input.voucherType) {
    const voucherNumber = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_VOUCHER", voucherPrefix, 6);
    await tx.accountingVoucher.create({
      data: {
        schoolId: scope.schoolId,
        voucherNumber,
        voucherType: input.voucherType,
        journalId: journal.id,
        branchId: input.branchId ?? null,
        costCenterId: input.costCenterId ?? null,
        payeeOrPayerName: input.payeeOrPayerName ?? null,
        narration: input.description.slice(0, 500),
        issuedByUserId: scope.actorId,
      },
    });
  }

  return journalWithLines;
}

export async function listFinancialYearsAndPeriods() {
  return runFinanceTransaction(["school.accounting.view", "accounts.view"], async (tx, scope) => {
    await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    const years = await tx.financialYear.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { startDate: "desc" },
      include: { periods: { orderBy: { periodNumber: "asc" } } },
    });
    return serializeBigIntFields({ currency: scope.currency, financialYears: years });
  });
}

export async function createFinancialYear(input: {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  currency?: string;
}) {
  return runFinanceTransaction(["school.accounting.accounts.manage", "accounts.approve"], async (tx, scope) => {
    const fy = await createFinancialYearWithPeriodsInTx(tx, scope, input);
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(fy);
  });
}

export async function updateAccountingPeriodStatus(
  periodId: string,
  input: { action: "CLOSE" | "REOPEN" | "MARK_UNDER_REVIEW"; reason?: string },
) {
  const reqPerm =
    input.action === "REOPEN"
      ? "school.accounting.periods.reopen"
      : "school.accounting.periods.close";

  return runFinanceTransaction(reqPerm, async (tx, scope) => {
    // Lock row inside transaction to protect against concurrent accounting-period closure
    await tx.$executeRaw`SELECT id FROM "accounting_periods" WHERE id = ${periodId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const period = await tx.accountingPeriod.findFirst({
      where: { id: periodId, schoolId: scope.schoolId },
    });
    if (!period) {
      throw new FinanceServiceError("Accounting period not found.", 404, "PERIOD_NOT_FOUND");
    }

    if (input.action === "CLOSE") {
      if (period.status === "CLOSED") {
        throw new FinanceServiceError("Accounting period is already closed.", 409, "ALREADY_CLOSED");
      }
      const unposted = await tx.accountingJournal.count({
        where: {
          schoolId: scope.schoolId,
          accountingPeriodId: period.id,
          status: { in: ["DRAFT", "PENDING_APPROVAL", "APPROVED"] },
        },
      });
      if (unposted > 0) {
        throw new FinanceServiceError(
          `Cannot close period while ${unposted} unposted journal drafts exist.`,
          409,
          "UNPOSTED_JOURNALS_EXIST",
        );
      }
      const updated = await tx.accountingPeriod.update({
        where: { id: period.id },
        data: { status: "CLOSED", closedAt: new Date(), closedByUserId: scope.actorId },
      });
      await writeFinanceAudit(tx, scope, {
        action: "finance.period.closed",
        entityType: "AccountingPeriod",
        entityId: period.id,
        metadata: { periodNumber: period.periodNumber },
      });
      return serializeBigIntFields(updated);
    }

    if (input.action === "REOPEN") {
      if (!input.reason || input.reason.trim().length < 5) {
        throw new FinanceServiceError("Audited reopen reason is mandatory.", 400, "REASON_REQUIRED");
      }
      const updated = await tx.accountingPeriod.update({
        where: { id: period.id },
        data: {
          status: "REOPENED",
          reopenedAt: new Date(),
          reopenedByUserId: scope.actorId,
          reopenReason: input.reason.trim(),
        },
      });
      await writeFinanceAudit(tx, scope, {
        action: "finance.period.reopened",
        entityType: "AccountingPeriod",
        entityId: period.id,
        metadata: { periodNumber: period.periodNumber, reason: input.reason.trim() },
      });
      return serializeBigIntFields(updated);
    }

    const updated = await tx.accountingPeriod.update({
      where: { id: period.id },
      data: { status: "UNDER_REVIEW" },
    });
    return serializeBigIntFields(updated);
  });
}

export async function listChartOfAccounts() {
  return runFinanceTransaction(["school.accounting.view", "accounts.view"], async (tx, scope) => {
    await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    const accounts = await tx.chartOfAccount.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ code: "asc" }],
    });
    const postedAgg = await tx.accountingJournalLine.groupBy({
      by: ["accountId"],
      where: {
        schoolId: scope.schoolId,
        journal: { is: { status: { in: ["POSTED", "REVERSED"] } } },
      },
      _sum: { debitMinor: true, creditMinor: true },
    });
    const aggMap = new Map(postedAgg.map((r) => [r.accountId, r._sum]));
    return serializeBigIntFields(
      accounts.map((acc) => {
        const sum = aggMap.get(acc.id);
        const dr = acc.openingDebitMinor + (sum?.debitMinor ?? 0n);
        const cr = acc.openingCreditMinor + (sum?.creditMinor ?? 0n);
        const normal = acc.accountType === "ASSET" || acc.accountType === "EXPENSE" ? dr - cr : cr - dr;
        return {
          ...acc,
          postedDebitMinor: dr,
          postedCreditMinor: cr,
          currentBalanceMinor: normal,
          currentBalanceFormatted: formatMinorUnits(normal, scope.currency),
        };
      }),
    );
  });
}

export async function createChartOfAccount(input: {
  code: string;
  name: string;
  type: FinanceAccountType;
  parentAccountId?: string | null;
  openingBalanceDecimal?: string;
  openingBalanceSide?: "DEBIT" | "CREDIT";
}) {
  return runFinanceTransaction(["school.accounting.accounts.manage"], async (tx, scope) => {
    if (!accountTypeValues.has(input.type)) {
      throw new FinanceServiceError("Invalid account category type.", 400, "INVALID_ACCOUNT_TYPE");
    }
    const existing = await tx.chartOfAccount.findMany({
      where: { schoolId: scope.schoolId },
      select: { id: true, parentAccountId: true, code: true },
    });
    if (existing.some((a) => a.code === input.code.trim().toUpperCase())) {
      throw new FinanceServiceError("Account code must be unique within school.", 409, "DUPLICATE_ACCOUNT_CODE");
    }
    const parentLookup = new Map(existing.map((a) => [a.id, a.parentAccountId]));
    const newId = randomUUID();
    if (input.parentAccountId) {
      if (!parentLookup.has(input.parentAccountId)) {
        throw new FinanceServiceError("Parent account not found.", 404, "PARENT_NOT_FOUND");
      }
      assertAcyclicAccountHierarchy(newId, input.parentAccountId, parentLookup);
    }

    const openAmt = input.openingBalanceDecimal
      ? parseMinorUnits(input.openingBalanceDecimal, scope.currency).amountMinor
      : 0n;
    const side = input.openingBalanceSide ?? (input.type === "ASSET" || input.type === "EXPENSE" ? "DEBIT" : "CREDIT");

    const acc = await tx.chartOfAccount.create({
      data: {
        id: newId,
        schoolId: scope.schoolId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        accountType: input.type,
        parentAccountId: input.parentAccountId ?? null,
        currency: scope.currency,
        openingDebitMinor: side === "DEBIT" ? openAmt : 0n,
        openingCreditMinor: side === "CREDIT" ? openAmt : 0n,
      },
    });
    await writeFinanceAudit(tx, scope, {
      action: "finance.coa.created",
      entityType: "ChartOfAccount",
      entityId: acc.id,
      metadata: { code: acc.code, type: acc.accountType },
    });
    return serializeBigIntFields(acc);
  });
}

export async function deactivateChartOfAccount(accountId: string) {
  return runFinanceTransaction(["school.accounting.accounts.manage"], async (tx, scope) => {
    const account = await tx.chartOfAccount.findFirst({ where: { id: accountId, schoolId: scope.schoolId } });
    if (!account) throw new FinanceServiceError("Account not found.", 404, "ACCOUNT_NOT_FOUND");
    if (account.isSystemAccount) {
      throw new FinanceServiceError("Protected system control accounts cannot be deleted.", 409, "SYSTEM_ACCOUNT_PROTECTED");
    }
    const postedLinesCount = await tx.accountingJournalLine.count({
      where: { schoolId: scope.schoolId, accountId: account.id },
    });
    if (postedLinesCount > 0) {
      throw new FinanceServiceError(
        "Accounts containing posted transactions cannot be deleted; disable manual posting instead.",
        409,
        "ACCOUNT_HAS_TRANSACTIONS",
      );
    }
    const updated = await tx.chartOfAccount.update({
      where: { id: account.id },
      data: { isActive: false, allowManualPosting: false },
    });
    return serializeBigIntFields(updated);
  });
}

export async function listAccountingJournals(options?: { status?: string; page?: number; pageSize?: number }) {
  return runFinanceTransaction(["school.accounting.view", "accounts.view"], async (tx, scope) => {
    const page = Math.max(0, options?.page ?? 0);
    const pageSize = Math.min(100, Math.max(10, options?.pageSize ?? 25));
    const where: Prisma.AccountingJournalWhereInput = {
      schoolId: scope.schoolId,
      ...(options?.status ? { status: options.status as "POSTED" } : {}),
    };
    const [total, items] = await Promise.all([
      tx.accountingJournal.count({ where }),
      tx.accountingJournal.findMany({
        where,
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        skip: page * pageSize,
        take: pageSize,
        include: { lines: { orderBy: { lineNumber: "asc" } }, vouchers: true },
      }),
    ]);
    return serializeBigIntFields({ total, page, pageSize, currency: scope.currency, items });
  });
}

export async function createManualJournalDraft(input: {
  transactionDate: string;
  branchId?: string | null;
  costCenterId?: string | null;
  description: string;
  lines: Array<{
    accountId: string;
    branchId?: string | null;
    costCenterId?: string | null;
    description?: string;
    debitDecimal?: string;
    creditDecimal?: string;
  }>;
}) {
  return runFinanceTransaction(
    ["school.accounting.journals.create"],
    async (tx, scope) => {
      assertFinanceBranchAuthorized(scope, input.branchId);
      const txDate = new Date(`${input.transactionDate.slice(0, 10)}T00:00:00.000Z`);
      const period = await resolveOpenAccountingPeriodInTx(tx, scope.schoolId, txDate);
      const accountIds = Array.from(new Set(input.lines.map((l) => l.accountId)));
      const accounts = await tx.chartOfAccount.findMany({
        where: { schoolId: scope.schoolId, id: { in: accountIds }, isActive: true },
      });
      const accMap = new Map(accounts.map((a) => [a.id, a]));

      const preparedLines: JournalLineInput[] = input.lines.map((l) => {
        const acc = accMap.get(l.accountId);
        if (!acc) throw new FinanceServiceError("Referenced Chart of Account not found or inactive.", 404, "ACCOUNT_NOT_FOUND");
        return {
          accountId: acc.id,
          accountCode: acc.code,
          accountName: acc.name,
          accountType: acc.accountType as FinanceAccountType,
          branchId: l.branchId ?? input.branchId ?? null,
          costCenterId: l.costCenterId ?? input.costCenterId ?? null,
          description: l.description ?? input.description,
          debitMinor: l.debitDecimal ? parseMinorUnits(l.debitDecimal, scope.currency).amountMinor : 0n,
          creditMinor: l.creditDecimal ? parseMinorUnits(l.creditDecimal, scope.currency).amountMinor : 0n,
        };
      });

      const validation = validateJournalLines(preparedLines);
      if (!validation.valid) {
        throw new FinanceServiceError(validation.error ?? "Unbalanced journal entry.", 400, "UNBALANCED_JOURNAL");
      }

      const settings = await tx.schoolFinanceSettings.findUnique({ where: { schoolId: scope.schoolId } });
      const journalNumber = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_JOURNAL", settings?.journalPrefix ?? "JRN-", 6);
      const journalId = randomUUID();
      const numbered = numberJournalLines(preparedLines);

      const created = await tx.accountingJournal.create({
        data: {
          id: journalId,
          schoolId: scope.schoolId,
          journalNumber,
          accountingPeriodId: period.id,
          transactionDate: txDate,
          currency: scope.currency,
          description: input.description.trim(),
          sourceModule: "MANUAL",
          sourceId: journalId,
          idempotencyKey: `MANUAL:${journalId}`,
          status: "PENDING_APPROVAL",
          totalDebitMinor: validation.totalDebitMinor,
          totalCreditMinor: validation.totalCreditMinor,
          createdByUserId: scope.actorId,
          lines: {
            create: numbered.map((l) => ({
              schoolId: scope.schoolId,
              lineNumber: l.lineNumber,
              accountId: l.accountId,
              branchId: l.branchId ?? null,
              costCenterId: l.costCenterId ?? null,
              accountCodeSnapshot: l.accountCode,
              accountNameSnapshot: l.accountName,
              description: l.description ?? null,
              currency: scope.currency,
              debitMinor: l.debitMinor,
              creditMinor: l.creditMinor,
            })),
          },
        },
        include: { lines: true },
      });
      await writeFinanceAudit(tx, scope, {
        action: "finance.journal.created",
        entityType: "AccountingJournal",
        entityId: created.id,
        metadata: { journalNumber: created.journalNumber },
      });
      return serializeBigIntFields(created);
    },
    { requestedBranchId: input.branchId },
  );
}

export async function postAccountingJournal(journalId: string) {
  return runFinanceTransaction(["school.accounting.journals.post"], async (tx, scope) => {
    await tx.$executeRaw`SELECT id FROM "accounting_journals" WHERE id = ${journalId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const journal = await tx.accountingJournal.findFirst({
      where: { id: journalId, schoolId: scope.schoolId },
      include: { lines: true, accountingPeriod: true },
    });
    if (!journal) throw new FinanceServiceError("Journal entry not found.", 404, "JOURNAL_NOT_FOUND");
    if (journal.status === "POSTED") return serializeBigIntFields(journal);
    if (journal.status !== "APPROVED" && journal.status !== "PENDING_APPROVAL" && journal.status !== "DRAFT") {
      throw new FinanceServiceError(`Cannot post journal from status ${journal.status}.`, 409, "INVALID_STATUS");
    }
    assertPeriodAllowsPosting(journal.accountingPeriod.status as "OPEN" | "REOPENED");
    const check = validateJournalLines(
      journal.lines.map((l) => ({
        accountId: l.accountId,
        accountCode: l.accountCodeSnapshot,
        accountName: l.accountNameSnapshot,
        debitMinor: l.debitMinor,
        creditMinor: l.creditMinor,
      })),
    );
    if (!check.valid) throw new FinanceServiceError(check.error ?? "Journal is unbalanced.", 400, "UNBALANCED_JOURNAL");

    const updated = await tx.accountingJournal.update({
      where: { id: journal.id },
      data: { status: "POSTED", approvedByUserId: scope.actorId, postedAt: new Date() },
      include: { lines: true },
    });
    await writeFinanceAudit(tx, scope, {
      action: "finance.journal.posted",
      entityType: "AccountingJournal",
      entityId: journal.id,
      metadata: { journalNumber: journal.journalNumber },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(updated);
  });
}

export async function reverseAccountingJournal(journalId: string, reason: string) {
  return runFinanceTransaction(["school.accounting.journals.reverse"], async (tx, scope) => {
    if (!reason || reason.trim().length < 5) {
      throw new FinanceServiceError("Reversal reason is mandatory.", 400, "REASON_REQUIRED");
    }
    await tx.$executeRaw`SELECT id FROM "accounting_journals" WHERE id = ${journalId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const orig = await tx.accountingJournal.findFirst({
      where: { id: journalId, schoolId: scope.schoolId },
      include: { lines: { orderBy: { lineNumber: "asc" } } },
    });
    if (!orig) throw new FinanceServiceError("Journal entry not found.", 404, "JOURNAL_NOT_FOUND");
    if (orig.status !== "POSTED") {
      throw new FinanceServiceError("Only posted journals can be reversed via reversal entry.", 409, "INVALID_STATUS");
    }

    const revLines = reverseJournalLines(
      orig.lines.map((l) => ({
        accountId: l.accountId,
        accountCode: l.accountCodeSnapshot,
        accountName: l.accountNameSnapshot,
        branchId: l.branchId,
        costCenterId: l.costCenterId,
        description: l.description,
        debitMinor: l.debitMinor,
        creditMinor: l.creditMinor,
      })),
    );
    const revJournal = await postSystemJournalInTx(tx, scope, {
      transactionDate: new Date(),
      description: `Reversal of ${orig.journalNumber}: ${reason.trim()}`,
      sourceModule: "JOURNAL_REVERSAL",
      sourceId: orig.id,
      idempotencyKey: `REV:${orig.id}`,
      lines: revLines,
      voucherType: "JOURNAL",
    });
    await tx.accountingJournal.update({
      where: { id: orig.id },
      data: { status: "REVERSED", reversedJournalId: revJournal.id },
    });
    await writeFinanceAudit(tx, scope, {
      action: "finance.journal.reversed",
      entityType: "AccountingJournal",
      entityId: orig.id,
      metadata: { journalNumber: orig.journalNumber, reversalJournalNumber: revJournal.journalNumber },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(revJournal);
  });
}

export async function getGeneralLedger(options?: {
  accountId?: string;
  branchId?: string | null;
  costCenterId?: string | null;
  fromDate?: string;
  toDate?: string;
}) {
  return runFinanceTransaction(["school.accounting.view", "accounts.view", "school.finance.reports.view"], async (tx, scope) => {
    await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    const accounts = await tx.chartOfAccount.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(options?.accountId ? { id: options.accountId } : {}),
      },
      orderBy: { code: "asc" },
    });
    const lineWhere: Prisma.AccountingJournalLineWhereInput = {
      schoolId: scope.schoolId,
      ...(options?.accountId ? { accountId: options.accountId } : {}),
      ...(options?.branchId ? { branchId: options.branchId } : {}),
      ...(options?.costCenterId ? { costCenterId: options.costCenterId } : {}),
      journal: {
        is: {
          status: { in: ["POSTED", "REVERSED"] },
          ...(options?.fromDate || options?.toDate
            ? {
                transactionDate: {
                  ...(options?.fromDate ? { gte: new Date(`${options.fromDate}T00:00:00Z`) } : {}),
                  ...(options?.toDate ? { lte: new Date(`${options.toDate}T23:59:59Z`) } : {}),
                },
              }
            : {}),
        },
      },
    };

    const lines = await tx.accountingJournalLine.findMany({
      where: lineWhere,
      include: { journal: true },
    });

    const linesByAccount = new Map<string, typeof lines>();
    for (const l of lines) {
      const arr = linesByAccount.get(l.accountId) ?? [];
      arr.push(l);
      linesByAccount.set(l.accountId, arr);
    }

    const statements = accounts.map((acc) => {
      const statement = buildGeneralLedgerStatement({
        accountType: acc.accountType as FinanceAccountType,
        openingDebitMinor: acc.openingDebitMinor,
        openingCreditMinor: acc.openingCreditMinor,
        lines: (linesByAccount.get(acc.id) ?? []).map((l) => ({
          journalId: l.journalId,
          journalNumber: l.journal.journalNumber,
          transactionDate: l.journal.transactionDate,
          description: l.description ?? l.journal.description,
          sourceModule: l.journal.sourceModule,
          sourceTransactionId: l.journal.sourceId,
          branchId: l.branchId,
          costCenterId: l.costCenterId,
          debitMinor: l.debitMinor,
          creditMinor: l.creditMinor,
        })),
      });
      return {
        accountId: acc.id,
        accountCode: acc.code,
        accountName: acc.name,
        accountType: acc.accountType,
        ...statement,
      };
    });

    return serializeBigIntFields({ currency: scope.currency, accounts: statements });
  });
}

export async function getTrialBalanceAndStatements(options?: { financialYearId?: string; branchId?: string | null }) {
  return runFinanceTransaction(["school.accounting.view", "school.finance.reports.view", "accounts.view"], async (tx, scope) => {
    const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    const settings = await tx.schoolFinanceSettings.findUnique({ where: { schoolId: scope.schoolId } });
    const accounts = await tx.chartOfAccount.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { code: "asc" },
    });
    const bankAndCashIds = new Set(
      accounts.filter((a) => a.code.startsWith("10")).map((a) => a.id),
    );
    const lines = await tx.accountingJournalLine.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(options?.branchId ? { branchId: options.branchId } : {}),
        journal: {
          is: {
            status: { in: ["POSTED", "REVERSED"] },
            ...(options?.financialYearId
              ? { accountingPeriod: { is: { financialYearId: options.financialYearId } } }
              : {}),
          },
        },
      },
      select: { accountId: true, debitMinor: true, creditMinor: true },
    });

    const pack = buildFullFinancialStatementPack({
      accounts: accounts.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        type: a.accountType as FinanceAccountType,
        openingDebitMinor: a.openingDebitMinor,
        openingCreditMinor: a.openingCreditMinor,
      })),
      postedLines: lines,
      cashAndBankAccountIds: bankAndCashIds,
      basis: (settings?.accountingBasis ?? "ACCRUAL") as "ACCRUAL" | "CASH",
    });

    return serializeBigIntFields({
      currency: baseline.currency,
      ...pack,
    });
  });
}

export async function recordNonFeeIncome(input: {
  category: string;
  payerName?: string;
  description: string;
  transactionDate: string;
  amountDecimal: string;
  paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
  accountId: string;
  depositAccountId?: string | null;
  branchId?: string | null;
  costCenterId?: string | null;
  restrictedGrant?: boolean;
  isInterAccountTransfer?: boolean;
}) {
  return runFinanceTransaction(["school.finance.expenses.create", "accounts.manage_income"], async (tx, scope) => {
    assertFinanceBranchAuthorized(scope, input.branchId);
    const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    assertValidIncomeRecordPolicy({
      categoryCode: input.category,
      isRestrictedGrantOrDonation: Boolean(input.restrictedGrant),
      isInterAccountTransfer: Boolean(input.isInterAccountTransfer),
    });

    const amountMinor = parseMinorUnits(input.amountDecimal, scope.currency).amountMinor;
    if (amountMinor <= 0n) throw new FinanceServiceError("Income amount must be positive.", 400, "INVALID_AMOUNT");

    const incomeAccount = await tx.chartOfAccount.findFirst({
      where: { id: input.accountId, schoolId: scope.schoolId, accountType: "INCOME" },
    });
    if (!incomeAccount) throw new FinanceServiceError("Valid INCOME ledger account is required.", 404, "ACCOUNT_NOT_FOUND");

    const cashOrBankRole = input.paymentMethod === "CASH" ? "CASH" : "BANK";
    const defaultDeposit = baseline.accountByRoleKey.get(cashOrBankRole)!;
    const depositAcc = input.depositAccountId
      ? await tx.chartOfAccount.findFirst({ where: { id: input.depositAccountId, schoolId: scope.schoolId } })
      : null;

    const incomeNumber = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_INCOME", "INC-", 6);
    const id = randomUUID();
    const txDate = new Date(`${input.transactionDate.slice(0, 10)}T00:00:00.000Z`);

    const journal = await postSystemJournalInTx(tx, scope, {
      transactionDate: txDate,
      description: `Income ${incomeNumber} (${input.category}): ${input.description}`,
      sourceModule: "INCOME_RECORD",
      sourceId: id,
      idempotencyKey: `INCOME:${id}`,
      voucherType: "RECEIPT",
      branchId: input.branchId,
      costCenterId: input.costCenterId,
      payeeOrPayerName: input.payerName ?? null,
      lines: buildNonFeeIncomeJournalLines({
        cashOrBankAccount: depositAcc
          ? { accountId: depositAcc.id, accountCode: depositAcc.code, accountName: depositAcc.name }
          : { accountId: defaultDeposit.id, accountCode: defaultDeposit.code, accountName: defaultDeposit.name },
        incomeAccount: { accountId: incomeAccount.id, accountCode: incomeAccount.code, accountName: incomeAccount.name },
        amountMinor,
        branchId: input.branchId,
        costCenterId: input.costCenterId,
        description: `${input.category}: ${input.description}`,
      }),
    });

    const created = await tx.incomeRecord.create({
      data: {
        id,
        schoolId: scope.schoolId,
        incomeNumber,
        category: input.category,
        payerName: input.payerName ?? null,
        description: input.description,
        transactionDate: txDate,
        currency: scope.currency,
        amountMinor,
        accountId: incomeAccount.id,
        depositAccountId: depositAcc?.id ?? defaultDeposit.id,
        paymentMethod: input.paymentMethod,
        branchId: input.branchId ?? null,
        costCenterId: input.costCenterId ?? null,
        restrictedGrant: Boolean(input.restrictedGrant),
        status: "APPROVED",
        postedJournalId: journal.id,
        createdByUserId: scope.actorId,
        approvedByUserId: scope.actorId,
        approvedAt: new Date(),
      },
    });
    await writeFinanceAudit(tx, scope, {
      action: "finance.income.recorded",
      entityType: "IncomeRecord",
      entityId: created.id,
      metadata: { incomeNumber, amountMinor: amountMinor.toString(), restrictedGrant: Boolean(input.restrictedGrant) },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(created);
  });
}

export async function listExpensesAndIncome() {
  return runFinanceTransaction(["school.accounting.view", "accounts.view", "school.finance.expenses.create"], async (tx, scope) => {
    const [categories, expenses, income, vendors] = await Promise.all([
      tx.expenseCategory.findMany({ where: { schoolId: scope.schoolId }, orderBy: { code: "asc" } }),
      tx.expenseRecord.findMany({
        where: { schoolId: scope.schoolId },
        include: { category: true, vendor: true, approvals: true },
        orderBy: { transactionDate: "desc" },
        take: 100,
      }),
      tx.incomeRecord.findMany({ where: { schoolId: scope.schoolId }, orderBy: { transactionDate: "desc" }, take: 100 }),
      tx.vendor.findMany({ where: { schoolId: scope.schoolId }, orderBy: { name: "asc" } }),
    ]);
    return serializeBigIntFields({ currency: scope.currency, categories, expenses, income, vendors });
  });
}

export async function createExpenseRecord(input: {
  expenseCategoryId: string;
  vendorId?: string | null;
  branchId: string;
  costCenterId?: string | null;
  transactionDate: string;
  amountDecimal: string;
  paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
  description: string;
  billReference?: string;
}) {
  return runFinanceTransaction(["school.finance.expenses.create", "accounts.manage_expenses"], async (tx, scope) => {
    assertFinanceBranchAuthorized(scope, input.branchId);
    const category = await tx.expenseCategory.findFirst({
      where: { id: input.expenseCategoryId, schoolId: scope.schoolId },
    });
    if (!category) throw new FinanceServiceError("Expense category not found.", 404, "CATEGORY_NOT_FOUND");
    const amountMinor = parseMinorUnits(input.amountDecimal, scope.currency).amountMinor;
    if (amountMinor <= 0n) throw new FinanceServiceError("Expense amount must be positive.", 400, "INVALID_AMOUNT");

    const expenseNumber = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_EXP", "EXP-", 6);
    const levels = determineRequiredExpenseApprovalLevels(amountMinor);

    const created = await tx.expenseRecord.create({
      data: {
        schoolId: scope.schoolId,
        expenseNumber,
        categoryId: category.id,
        vendorId: input.vendorId ?? null,
        branchId: input.branchId,
        costCenterId: input.costCenterId ?? null,
        description: input.description,
        transactionDate: new Date(`${input.transactionDate.slice(0, 10)}T00:00:00.000Z`),
        currency: scope.currency,
        amountMinor,
        paymentMethod: input.paymentMethod,
        status: "SUBMITTED",
        createdByUserId: scope.actorId,
        approvals: {
          create: Array.from({ length: levels }, (_, idx) => ({
            schoolId: scope.schoolId,
            stepNumber: idx + 1,
            status: "PENDING",
          })),
        },
      },
      include: { approvals: true, category: true },
    });

    await writeFinanceAudit(tx, scope, {
      action: "finance.expense.submitted",
      entityType: "ExpenseRecord",
      entityId: created.id,
      metadata: { expenseNumber, amountMinor: amountMinor.toString(), approvalLevels: levels },
    });
    return serializeBigIntFields(created);
  });
}

export async function decideExpenseApproval(
  expenseId: string,
  input: { decision: "APPROVE" | "REJECT" | "REQUEST_CHANGES"; reason?: string },
) {
  return runFinanceTransaction(["school.finance.expenses.approve", "accounts.approve"], async (tx, scope) => {
    const expense = await tx.expenseRecord.findFirst({
      where: { id: expenseId, schoolId: scope.schoolId },
      include: { approvals: { orderBy: { stepNumber: "asc" } } },
    });
    if (!expense) throw new FinanceServiceError("Expense record not found.", 404, "EXPENSE_NOT_FOUND");
    const pendingStep = expense.approvals.find((a) => a.status === "PENDING");
    if (!pendingStep) throw new FinanceServiceError("No pending expense approval step remains.", 409, "NO_PENDING_STEP");

    assertExpenseApprovalAllowed({
      submittedByUserId: expense.createdByUserId,
      approverUserId: scope.actorId,
      currentStatus: "PENDING",
      allowSelfApproval: false,
    });

    const stepStatus =
      input.decision === "APPROVE"
        ? "APPROVED"
        : input.decision === "REJECT"
          ? "REJECTED"
          : "CHANGES_REQUESTED";

    await tx.expenseApproval.update({
      where: { id: pendingStep.id },
      data: {
        status: stepStatus,
        actorUserId: scope.actorId,
        reason: input.reason ?? null,
        decidedAt: new Date(),
      },
    });

    const remainingPending =
      input.decision === "APPROVE"
        ? expense.approvals.filter((a) => a.id !== pendingStep.id && a.status === "PENDING").length
        : 0;

    const nextStatus =
      input.decision === "APPROVE"
        ? remainingPending === 0
          ? "APPROVED"
          : "PENDING_ACCOUNTS_APPROVAL"
        : input.decision === "REJECT"
          ? "REJECTED"
          : "CHANGES_REQUESTED";

    const updated = await tx.expenseRecord.update({
      where: { id: expense.id },
      data: { status: nextStatus },
      include: { approvals: true },
    });
    await writeFinanceAudit(tx, scope, {
      action: `finance.expense.${input.decision.toLowerCase()}`,
      entityType: "ExpenseRecord",
      entityId: expense.id,
      metadata: { expenseNumber: expense.expenseNumber, nextStatus },
    });
    return serializeBigIntFields(updated);
  });
}

export async function payApprovedExpense(expenseId: string, bankAccountId?: string | null) {
  return runFinanceTransaction(["school.finance.expenses.pay", "accounts.manage_expenses"], async (tx, scope) => {
    const baseline = await ensureSchoolFinanceBaselineInTx(tx, scope.schoolId, scope.currency);
    await tx.$executeRaw`SELECT id FROM "expense_records" WHERE id = ${expenseId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const expense = await tx.expenseRecord.findFirst({
      where: { id: expenseId, schoolId: scope.schoolId },
      include: { category: true, vendor: true },
    });
    if (!expense) throw new FinanceServiceError("Expense record not found.", 404, "EXPENSE_NOT_FOUND");
    assertExpenseApprovedBeforePayment({
      approvalStatus: expense.status === "APPROVED" ? "APPROVED" : "PENDING",
      paymentStatus: expense.paidAt ? "PAID" : "UNPAID",
    });

    const expenseAcc = await tx.chartOfAccount.findFirst({
      where: { id: expense.category.expenseAccountId, schoolId: scope.schoolId },
    });
    const bankOrCashRole = expense.paymentMethod === "CASH" ? "CASH" : "BANK";
    let creditAcc = baseline.accountByRoleKey.get(bankOrCashRole)!;
    if (bankAccountId) {
      const ba = await tx.bankAccount.findFirst({
        where: { id: bankAccountId, schoolId: scope.schoolId },
      });
      if (ba) {
        const baLedger = await tx.chartOfAccount.findFirst({
          where: { id: ba.accountId, schoolId: scope.schoolId },
        });
        if (baLedger) {
          creditAcc = {
            id: baLedger.id,
            code: baLedger.code,
            name: baLedger.name,
            accountType: baLedger.accountType as FinanceAccountType,
          };
        }
      }
    }

    const journal = await postSystemJournalInTx(tx, scope, {
      transactionDate: new Date(),
      description: `Expense payment ${expense.expenseNumber}: ${expense.description}`,
      sourceModule: "EXPENSE_PAYMENT",
      sourceId: expense.id,
      idempotencyKey: `EXPPAY:${expense.id}`,
      voucherType: "PAYMENT",
      branchId: expense.branchId,
      costCenterId: expense.costCenterId,
      payeeOrPayerName: expense.vendor?.name ?? null,
      lines: buildExpenseOrVendorBillPostingLines({
        expenseAccount: {
          accountId: expenseAcc!.id,
          accountCode: expenseAcc!.code,
          accountName: expenseAcc!.name,
        },
        creditAccount: {
          accountId: creditAcc.id,
          accountCode: creditAcc.code,
          accountName: creditAcc.name,
        },
        amountMinor: expense.amountMinor,
        branchId: expense.branchId,
        costCenterId: expense.costCenterId,
        description: expense.description,
      }),
    });

    const updated = await tx.expenseRecord.update({
      where: { id: expense.id },
      data: {
        status: "PAID",
        paidMinor: expense.amountMinor,
        paidByUserId: scope.actorId,
        paidAt: new Date(),
        postedJournalId: journal.id,
        paymentAccountId: creditAcc.id,
      },
    });
    await writeFinanceAudit(tx, scope, {
      action: "finance.expense.paid",
      entityType: "ExpenseRecord",
      entityId: expense.id,
      metadata: { expenseNumber: expense.expenseNumber, journalNumber: journal.journalNumber },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(updated);
  });
}

export async function createBankAccountRecord(input: {
  accountId: string;
  branchId?: string | null;
  label: string;
  bankName: string;
  accountNumber: string;
  routingCode?: string;
  openingBalanceDecimal?: string;
}) {
  return runFinanceTransaction(["school.finance.bank_accounts.manage"], async (tx, scope) => {
    const ledgerAcc = await tx.chartOfAccount.findFirst({
      where: { id: input.accountId, schoolId: scope.schoolId, accountType: "ASSET" },
    });
    if (!ledgerAcc) throw new FinanceServiceError("Valid ASSET ledger account required.", 404, "ACCOUNT_NOT_FOUND");
    const last4 = extractLast4Digits(input.accountNumber);
    const enc = encryptSensitiveFinancialField(input.accountNumber);
    const routingLast4 = input.routingCode ? extractLast4Digits(input.routingCode) : null;
    const routingEnc = input.routingCode ? encryptSensitiveFinancialField(input.routingCode) : null;
    const code = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_BANK", "BNK-", 4);
    const openMinor = input.openingBalanceDecimal
      ? parseMinorUnits(input.openingBalanceDecimal, scope.currency).amountMinor
      : 0n;

    const created = await tx.bankAccount.create({
      data: {
        schoolId: scope.schoolId,
        branchId: input.branchId ?? null,
        code,
        label: input.label.trim(),
        bankName: input.bankName.trim(),
        accountNumberEncrypted: enc,
        accountNumberLast4: last4,
        routingCodeEncrypted: routingEnc,
        routingCodeLast4: routingLast4,
        currency: scope.currency,
        openingBalanceMinor: openMinor,
        accountId: ledgerAcc.id,
      },
    });

    await writeFinanceAudit(tx, scope, {
      action: "finance.bank_account.created",
      entityType: "BankAccount",
      entityId: created.id,
      metadata: { code: created.code, bankName: created.bankName, masked: maskAccountNumber(last4) },
    });
    return serializeBigIntFields({
      id: created.id,
      code: created.code,
      label: created.label,
      bankName: created.bankName,
      maskedNumber: maskAccountNumber(last4),
      currency: created.currency,
      openingBalanceMinor: created.openingBalanceMinor,
    });
  });
}

export async function recordBankContraTransfer(input: {
  fromBankAccountId: string;
  toBankAccountId: string;
  amountDecimal: string;
  transferDate: string;
  reference?: string;
  notes?: string;
}) {
  return runFinanceTransaction(["school.finance.bank_accounts.manage", "school.accounting.journals.post"], async (tx, scope) => {
    const [fromAcc, toAcc] = await Promise.all([
      tx.bankAccount.findFirst({ where: { id: input.fromBankAccountId, schoolId: scope.schoolId } }),
      tx.bankAccount.findFirst({ where: { id: input.toBankAccountId, schoolId: scope.schoolId } }),
    ]);
    if (!fromAcc || !toAcc) throw new FinanceServiceError("Both bank accounts must belong to this school.", 404, "BANK_NOT_FOUND");
    const [fromLedger, toLedger] = await Promise.all([
      tx.chartOfAccount.findFirst({ where: { id: fromAcc.accountId, schoolId: scope.schoolId } }),
      tx.chartOfAccount.findFirst({ where: { id: toAcc.accountId, schoolId: scope.schoolId } }),
    ]);
    if (!fromLedger || !toLedger) throw new FinanceServiceError("Ledger accounts missing for bank accounts.", 404, "ACCOUNT_NOT_FOUND");
    const amountMinor = parseMinorUnits(input.amountDecimal, scope.currency).amountMinor;
    if (amountMinor <= 0n) throw new FinanceServiceError("Transfer amount must be positive.", 400, "INVALID_AMOUNT");

    const transferNumber = await nextFinanceSequenceNumber(tx, scope.schoolId, "FIN_XFER", "TRF-", 6);
    const id = randomUUID();
    const txDate = new Date(`${input.transferDate.slice(0, 10)}T00:00:00.000Z`);

    const journal = await postSystemJournalInTx(tx, scope, {
      transactionDate: txDate,
      description: `Bank contra transfer ${transferNumber}: ${fromAcc.label} -> ${toAcc.label}`,
      sourceModule: "BANK_TRANSFER",
      sourceId: id,
      idempotencyKey: `XFER:${id}`,
      voucherType: "CONTRA",
      lines: buildInterBankTransferJournalLines({
        destinationBankAccount: {
          accountId: toLedger.id,
          accountCode: toLedger.code,
          accountName: toLedger.name,
        },
        sourceBankAccount: {
          accountId: fromLedger.id,
          accountCode: fromLedger.code,
          accountName: fromLedger.name,
        },
        amountMinor,
        transferNumber,
      }),
    });

    const created = await tx.bankTransfer.create({
      data: {
        id,
        schoolId: scope.schoolId,
        transferNumber,
        fromBankAccountId: fromAcc.id,
        toBankAccountId: toAcc.id,
        transferDate: txDate,
        currency: scope.currency,
        amountMinor,
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        idempotencyKey: `XFER:${id}`,
        postedJournalId: journal.id,
        createdByUserId: scope.actorId,
      },
    });
    await invalidateFinanceAndDashboardCaches(scope.schoolId);
    return serializeBigIntFields(created);
  });
}

export async function importBankStatementAndSuggestMatches(input: {
  bankAccountId: string;
  statementReference: string;
  fileName: string;
  fileBytesBase64?: string;
  csvText?: string;
}) {
  return runFinanceTransaction(["school.finance.reconcile", "payments.reconcile"], async (tx, scope) => {
    const bankAccount = await tx.bankAccount.findFirst({
      where: { id: input.bankAccountId, schoolId: scope.schoolId },
    });
    if (!bankAccount) throw new FinanceServiceError("Bank account not found.", 404, "BANK_NOT_FOUND");

    let parsed;
    if (input.csvText) {
      parsed = parseFinanceCsv(input.csvText);
    } else if (input.fileBytesBase64) {
      const buf = Buffer.from(input.fileBytesBase64, "base64");
      if (input.fileName.toLowerCase().endsWith(".xlsx")) {
        parsed = parseFinanceXlsxBuffer(buf);
      } else {
        parsed = parseFinanceCsv(buf.toString("utf8"));
      }
    } else {
      throw new FinanceServiceError("CSV or XLSX bank statement content is required.", 400, "MISSING_FILE");
    }

    if (parsed.rows.length === 0) {
      throw new FinanceServiceError("Statement contains no transaction rows.", 400, "EMPTY_STATEMENT");
    }

    const lines = parsed.rows.map((r, idx) => {
      const txDateStr = r.transaction_date || r.date || new Date().toISOString().slice(0, 10);
      const description = r.description || r.narration || `Row ${idx + 1}`;
      const ref = r.reference_number || r.reference || r.utr || null;
      const dr = parseMinorUnits(r.debit_amount || r.debit || "0", scope.currency).amountMinor;
      const cr = parseMinorUnits(r.credit_amount || r.credit || "0", scope.currency).amountMinor;
      const balStr = r.running_balance || r.balance;
      const bal = balStr ? parseMinorUnits(balStr, scope.currency).amountMinor : null;
      const bankTransactionId = hashBankStatementLine({
        bankAccountId: bankAccount.id,
        transactionDateIso: txDateStr,
        description,
        referenceNumber: ref,
        debitMinor: dr,
        creditMinor: cr,
      });
      return {
        bankTransactionId,
        transactionDate: new Date(`${txDateStr.slice(0, 10)}T00:00:00.000Z`),
        description,
        reference: ref,
        debitMinor: dr,
        creditMinor: cr,
        runningBalanceMinor: bal,
      };
    });

    const sortedDates = [...lines].sort((a, b) => a.transactionDate.getTime() - b.transactionDate.getTime());
    const statement = await tx.bankStatement.create({
      data: {
        schoolId: scope.schoolId,
        bankAccountId: bankAccount.id,
        statementReference: input.statementReference,
        startDate: sortedDates[0]!.transactionDate,
        endDate: sortedDates[sortedDates.length - 1]!.transactionDate,
        currency: scope.currency,
        openingBalanceMinor: bankAccount.openingBalanceMinor,
        closingBalanceMinor:
          lines[lines.length - 1]?.runningBalanceMinor ?? bankAccount.openingBalanceMinor,
        importedByUserId: scope.actorId,
      },
    });

    let duplicateCount = 0;
    const insertedLines = [];
    for (const l of lines) {
      const exists = await tx.bankStatementTransaction.findFirst({
        where: { schoolId: scope.schoolId, bankTransactionId: l.bankTransactionId },
      });
      if (exists) {
        duplicateCount += 1;
        continue;
      }
      const created = await tx.bankStatementTransaction.create({
        data: {
          schoolId: scope.schoolId,
          statementId: statement.id,
          bankTransactionId: l.bankTransactionId,
          transactionDate: l.transactionDate,
          description: l.description,
          reference: l.reference,
          currency: scope.currency,
          debitMinor: l.debitMinor,
          creditMinor: l.creditMinor,
          runningBalanceMinor: l.runningBalanceMinor,
        },
      });
      insertedLines.push(created);
    }

    const [feePayments, expenses] = await Promise.all([
      tx.feePayment.findMany({
        where: { schoolId: scope.schoolId, status: "VERIFIED" },
        take: 250,
        orderBy: { claimedAt: "desc" },
      }),
      tx.expenseRecord.findMany({
        where: { schoolId: scope.schoolId, status: "PAID" },
        take: 250,
        orderBy: { transactionDate: "desc" },
      }),
    ]);

    const candidates = [
      ...feePayments.map((p) => ({
        id: p.id,
        sourceType: "FEE_PAYMENT" as const,
        dateIso: p.claimedAt.toISOString().slice(0, 10),
        reference: p.reference,
        direction: "INFLOW" as const,
        amountMinor: p.amountMinor,
      })),
      ...expenses.map((e) => ({
        id: e.id,
        sourceType: "EXPENSE" as const,
        dateIso: e.transactionDate.toISOString().slice(0, 10),
        reference: e.expenseNumber,
        direction: "OUTFLOW" as const,
        amountMinor: e.amountMinor,
      })),
    ];

    const suggestions = suggestBankReconciliationMatches({
      statementLines: insertedLines.map((l) => ({
        id: l.id,
        transactionDateIso: l.transactionDate.toISOString().slice(0, 10),
        referenceNumber: l.reference,
        debitMinor: l.debitMinor,
        creditMinor: l.creditMinor,
        isMatched: false,
      })),
      candidates,
    });

    return serializeBigIntFields({
      statementId: statement.id,
      importedCount: insertedLines.length,
      duplicateCount,
      rejectedFormulasCount: parsed.rejectedFormulasCount,
      suggestions,
    });
  });
}

export async function confirmBankReconciliation(input: {
  bankAccountId: string;
  statementId: string;
  matches: Array<{
    statementTransactionId: string;
    matchedEntityType: "JOURNAL_LINE" | "FEE_PAYMENT" | "EXPENSE" | "VENDOR_PAYMENT" | "BANK_TRANSFER";
    matchedEntityId: string;
    matchedAmountDecimal: string;
  }>;
}) {
  return runFinanceTransaction(["school.finance.reconcile", "payments.reconcile"], async (tx, scope) => {
    const rec = await tx.bankReconciliation.create({
      data: {
        schoolId: scope.schoolId,
        statementId: input.statementId,
        status: "CONFIRMED",
        startedByUserId: scope.actorId,
        completedByUserId: scope.actorId,
        completedAt: new Date(),
        matches: {
          create: input.matches.map((m) => ({
            schoolId: scope.schoolId,
            statementTransactionId: m.statementTransactionId,
            sourceModule: m.matchedEntityType,
            sourceId: m.matchedEntityId,
            amountMinor: parseMinorUnits(m.matchedAmountDecimal, scope.currency).amountMinor,
            status: "CONFIRMED",
            confirmedByUserId: scope.actorId,
            confirmedAt: new Date(),
          })),
        },
      },
      include: { matches: true },
    });

    await writeFinanceAudit(tx, scope, {
      action: "finance.bank_reconciliation.confirmed",
      entityType: "BankReconciliation",
      entityId: rec.id,
      metadata: { matchedCount: rec.matches.length },
    });
    return serializeBigIntFields(rec);
  });
}

export async function getCashbookAndBankbook(options?: { branchId?: string | null }) {
  return runFinanceTransaction(["school.accounting.view", "school.finance.reports.view"], async (tx, scope) => {
    const [registers, sessions, bankAccounts, transfers] = await Promise.all([
      tx.cashRegister.findMany({ where: { schoolId: scope.schoolId } }),
      tx.cashRegisterSession.findMany({
        where: { schoolId: scope.schoolId },
        include: { transactions: true, register: true },
        orderBy: { openedAt: "desc" },
        take: 25,
      }),
      tx.bankAccount.findMany({ where: { schoolId: scope.schoolId } }),
      tx.bankTransfer.findMany({ where: { schoolId: scope.schoolId }, orderBy: { transferDate: "desc" }, take: 50 }),
    ]);

    const journalBankLines = await tx.accountingJournalLine.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(options?.branchId ? { branchId: options.branchId } : {}),
        accountId: { in: bankAccounts.map((b) => b.accountId) },
        journal: { is: { status: { in: ["POSTED", "REVERSED"] } } },
      },
      include: { journal: true },
    });

    const bankbooks = bankAccounts.map((ba) => {
      const statement = buildBankbookStatement({
        openingBalanceMinor: ba.openingBalanceMinor,
        entries: journalBankLines
          .filter((l) => l.accountId === ba.accountId)
          .map((l) => ({
            date: l.journal.transactionDate,
            reference: l.journal.journalNumber,
            description: l.description ?? l.journal.description,
            debitInflowMinor: l.debitMinor,
            creditOutflowMinor: l.creditMinor,
          })),
      });
      return {
        bankAccountId: ba.id,
        label: ba.label,
        bankName: ba.bankName,
        maskedAccount: maskAccountNumber(ba.accountNumberLast4),
        ...statement,
      };
    });

    const sessionSummaries = sessions.map((s) => ({
      id: s.id,
      registerName: s.register.name,
      status: s.status,
      openedAt: s.openedAt,
      closedAt: s.closedAt,
      ...calculateCashRegisterSession({
        openingBalanceMinor: s.openingBalanceMinor,
        transactions: s.transactions.map((t) => ({
          direction: t.direction as "IN" | "OUT",
          amountMinor: t.amountMinor,
        })),
        countedClosingMinor: s.countedClosingMinor,
      }),
    }));

    return serializeBigIntFields({
      currency: scope.currency,
      registers,
      cashSessions: sessionSummaries,
      bankbooks,
      transfers,
    });
  });
}

export async function getBudgetsAndVariance(financialYearId?: string) {
  return runFinanceTransaction(["school.accounting.view", "school.finance.reports.view"], async (tx, scope) => {
    const budgets = await tx.budget.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(financialYearId ? { financialYearId } : {}),
      },
      include: { lines: { include: { account: true } }, financialYear: true },
      orderBy: { createdAt: "desc" },
    });
    const postedByAcc = await tx.accountingJournalLine.groupBy({
      by: ["accountId"],
      where: {
        schoolId: scope.schoolId,
        journal: { is: { status: { in: ["POSTED", "REVERSED"] } } },
      },
      _sum: { debitMinor: true, creditMinor: true },
    });
    const postedMap = new Map(postedByAcc.map((p) => [p.accountId, p._sum]));

    const evaluated = budgets.map((b) => {
      const variance = evaluateBudgetVariance({
        warningThresholdPercent: b.warningThresholdPercent,
        lines: b.lines.map((l) => {
          const sum = postedMap.get(l.accountId);
          const actual = (sum?.debitMinor ?? 0n) - (sum?.creditMinor ?? 0n);
          return {
            id: l.id,
            accountCode: l.account.code,
            accountName: l.account.name,
            approvedMinor: l.approvedAmountMinor,
            actualPostedMinor: actual > 0n ? actual : 0n,
          };
        }),
      });
      return { id: b.id, name: b.name, status: b.status, financialYear: b.financialYear.code, ...variance };
    });
    return serializeBigIntFields({ currency: scope.currency, budgets: evaluated });
  });
}

export async function exportTrialBalanceFile(format: "CSV" | "XLSX" | "PDF") {
  return runFinanceTransaction(["school.finance.reports.export", "accounts.export"], async (tx, scope) => {
    const accounts = await tx.chartOfAccount.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { code: "asc" },
    });
    const lines = await tx.accountingJournalLine.findMany({
      where: { schoolId: scope.schoolId, journal: { is: { status: { in: ["POSTED", "REVERSED"] } } } },
      select: { accountId: true, debitMinor: true, creditMinor: true },
    });
    const tb = buildTrialBalance(
      accounts.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        type: a.accountType as FinanceAccountType,
        openingDebitMinor: a.openingDebitMinor,
        openingCreditMinor: a.openingCreditMinor,
      })),
      lines,
    );

    const headers = ["Account Code", "Account Name", "Type", "Period Debit", "Period Credit", "Closing Debit", "Closing Credit"];
    const rows = tb.rows.map((r) => [
      r.accountCode,
      r.accountName,
      r.type,
      formatMinorUnits(r.periodDebitMinor, scope.currency),
      formatMinorUnits(r.periodCreditMinor, scope.currency),
      formatMinorUnits(r.closingDebitMinor, scope.currency),
      formatMinorUnits(r.closingCreditMinor, scope.currency),
    ]);

    let buffer: Buffer;
    let mimeType: string;
    let ext: string;
    if (format === "CSV") {
      buffer = Buffer.from(serializeFinanceCsv(headers, rows), "utf8");
      mimeType = "text/csv";
      ext = "csv";
    } else if (format === "XLSX") {
      buffer = buildFinanceXlsxBuffer("TrialBalance", headers, rows);
      mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      ext = "xlsx";
    } else {
      buffer = await renderStructuredFinancePdfBuffer({
        title: "Trial Balance Statement",
        subtitle: `Reconciles: ${tb.reconciles ? "YES" : "NO"}`,
        metadataRows: [{ label: "Currency", value: scope.currency }],
        sections: [
          {
            heading: "Account Balances",
            rows: tb.rows.map((r) => ({
              label: `${r.accountCode} ${r.accountName}`,
              value: `Dr ${formatMinorUnits(r.closingDebitMinor, scope.currency)} / Cr ${formatMinorUnits(r.closingCreditMinor, scope.currency)}`,
            })),
          },
        ],
        footerNote: "Authoritative double-entry Trial Balance — Arclivo School Cloud",
      });
      mimeType = "application/pdf";
      ext = "pdf";
    }

    const stored = await saveFinancePrivateFile({
      tx,
      schoolId: scope.schoolId,
      actorUserId: scope.actorId,
      bucket: "exports",
      originalName: `trial-balance.${ext}`,
      mimeType,
      data: buffer,
    });

    await writeFinanceAudit(tx, scope, {
      action: "finance.report.exported",
      entityType: "TrialBalance",
      entityId: stored.fileAssetId,
      metadata: { format, reconciles: tb.reconciles },
    });

    return { fileAssetId: stored.fileAssetId, fileName: `trial-balance.${ext}`, mimeType, base64: buffer.toString("base64") };
  });
}
