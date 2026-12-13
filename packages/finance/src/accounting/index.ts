import type {
  FinanceAccountType,
  FinancialPeriodStatus,
  JournalLineInput,
  TrialBalanceRow,
} from "../types/index";
import { sumMinor } from "../money";

export type { FinanceAccountType, FinancialPeriodStatus, JournalLineInput, TrialBalanceRow };

export function accountNormalSide(type: FinanceAccountType): "DEBIT" | "CREDIT" {
  return type === "ASSET" || type === "EXPENSE" ? "DEBIT" : "CREDIT";
}

export function validateJournalLines(lines: readonly JournalLineInput[]): {
  valid: boolean;
  totalDebitMinor: bigint;
  totalCreditMinor: bigint;
  error?: string;
} {
  if (lines.length < 2) {
    return {
      valid: false,
      totalDebitMinor: 0n,
      totalCreditMinor: 0n,
      error: "Double-entry journal requires at least two lines",
    };
  }
  for (const [idx, line] of lines.entries()) {
    if (line.debitMinor < 0n || line.creditMinor < 0n) {
      return {
        valid: false,
        totalDebitMinor: 0n,
        totalCreditMinor: 0n,
        error: `Line ${idx + 1} cannot contain negative debit or credit amounts`,
      };
    }
    if ((line.debitMinor > 0n && line.creditMinor > 0n) || (line.debitMinor === 0n && line.creditMinor === 0n)) {
      return {
        valid: false,
        totalDebitMinor: 0n,
        totalCreditMinor: 0n,
        error: `Line ${idx + 1} (${line.accountCode}) must carry either a positive debit or a positive credit`,
      };
    }
  }
  const totalDebitMinor = sumMinor(lines.map((l) => l.debitMinor));
  const totalCreditMinor = sumMinor(lines.map((l) => l.creditMinor));
  if (totalDebitMinor <= 0n || totalDebitMinor !== totalCreditMinor) {
    return {
      valid: false,
      totalDebitMinor,
      totalCreditMinor,
      error: `Unbalanced journal entry: debits (${totalDebitMinor}) !== credits (${totalCreditMinor})`,
    };
  }
  return { valid: true, totalDebitMinor, totalCreditMinor };
}

export function numberJournalLines<T extends JournalLineInput>(lines: readonly T[]) {
  return lines.map((line, index) => ({ ...line, lineNumber: index + 1 }));
}

export function reverseJournalLines(lines: readonly JournalLineInput[]): JournalLineInput[] {
  return lines.map((line) => ({
    ...line,
    debitMinor: line.creditMinor,
    creditMinor: line.debitMinor,
    description: line.description ? `REVERSAL: ${line.description}` : "REVERSAL ENTRY",
  }));
}

export function assertPeriodAllowsPosting(status: FinancialPeriodStatus): void {
  if (status === "CLOSED") {
    throw new Error("Closed accounting period rejects ordinary postings. Use an authorized adjustment or reopen workflow.");
  }
  if (status === "UNDER_REVIEW") {
    throw new Error("Accounting period under review cannot accept ordinary postings without authorization.");
  }
}

export function assertAcyclicAccountHierarchy(
  accountId: string,
  proposedParentId: string | null,
  parentLookup: ReadonlyMap<string, string | null>,
): void {
  if (!proposedParentId) return;
  let current: string | null = proposedParentId;
  const visited = new Set<string>([accountId]);
  while (current) {
    if (visited.has(current)) {
      throw new Error(`Circular Chart of Accounts hierarchy detected involving account ${current}`);
    }
    visited.add(current);
    current = parentLookup.get(current) ?? null;
  }
}

export function buildTrialBalance(
  accounts: readonly {
    id: string;
    code: string;
    name: string;
    type: FinanceAccountType;
    openingDebitMinor?: bigint;
    openingCreditMinor?: bigint;
  }[],
  postedLines: readonly { accountId: string; debitMinor: bigint; creditMinor: bigint }[],
): {
  rows: TrialBalanceRow[];
  totalOpeningDebitMinor: bigint;
  totalOpeningCreditMinor: bigint;
  totalPeriodDebitMinor: bigint;
  totalPeriodCreditMinor: bigint;
  totalClosingDebitMinor: bigint;
  totalClosingCreditMinor: bigint;
  reconciles: boolean;
  discrepancyMinor: bigint;
} {
  const periodDebits = new Map<string, bigint>();
  const periodCredits = new Map<string, bigint>();
  for (const line of postedLines) {
    periodDebits.set(line.accountId, (periodDebits.get(line.accountId) ?? 0n) + line.debitMinor);
    periodCredits.set(line.accountId, (periodCredits.get(line.accountId) ?? 0n) + line.creditMinor);
  }

  const rows: TrialBalanceRow[] = [];
  let totalOpeningDebitMinor = 0n;
  let totalOpeningCreditMinor = 0n;
  let totalPeriodDebitMinor = 0n;
  let totalPeriodCreditMinor = 0n;
  let totalClosingDebitMinor = 0n;
  let totalClosingCreditMinor = 0n;

  for (const acc of [...accounts].sort((a, b) => a.code.localeCompare(b.code))) {
    const openDr = acc.openingDebitMinor ?? 0n;
    const openCr = acc.openingCreditMinor ?? 0n;
    const perDr = periodDebits.get(acc.id) ?? 0n;
    const perCr = periodCredits.get(acc.id) ?? 0n;
    const net = openDr + perDr - (openCr + perCr);
    const closingDebitMinor = net > 0n ? net : 0n;
    const closingCreditMinor = net < 0n ? -net : 0n;

    totalOpeningDebitMinor += openDr;
    totalOpeningCreditMinor += openCr;
    totalPeriodDebitMinor += perDr;
    totalPeriodCreditMinor += perCr;
    totalClosingDebitMinor += closingDebitMinor;
    totalClosingCreditMinor += closingCreditMinor;

    rows.push({
      accountId: acc.id,
      accountCode: acc.code,
      accountName: acc.name,
      type: acc.type,
      openingDebitMinor: openDr,
      openingCreditMinor: openCr,
      periodDebitMinor: perDr,
      periodCreditMinor: perCr,
      closingDebitMinor,
      closingCreditMinor,
    });
  }

  const discrepancyMinor = totalClosingDebitMinor - totalClosingCreditMinor;
  return {
    rows,
    totalOpeningDebitMinor,
    totalOpeningCreditMinor,
    totalPeriodDebitMinor,
    totalPeriodCreditMinor,
    totalClosingDebitMinor,
    totalClosingCreditMinor,
    reconciles:
      totalPeriodDebitMinor === totalPeriodCreditMinor &&
      totalClosingDebitMinor === totalClosingCreditMinor,
    discrepancyMinor,
  };
}
