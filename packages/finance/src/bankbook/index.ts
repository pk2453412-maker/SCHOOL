export interface BankbookRow {
  dateIso: string;
  reference: string;
  description: string;
  debitInflowMinor: bigint;
  creditOutflowMinor: bigint;
  runningBalanceMinor: bigint;
}

export function buildBankbookStatement(input: {
  openingBalanceMinor: bigint;
  entries: readonly {
    date: Date;
    reference: string;
    description: string;
    debitInflowMinor: bigint;
    creditOutflowMinor: bigint;
  }[];
}): {
  openingBalanceMinor: bigint;
  totalInflowsMinor: bigint;
  totalOutflowsMinor: bigint;
  closingBalanceMinor: bigint;
  rows: BankbookRow[];
} {
  let running = input.openingBalanceMinor;
  let totalInflowsMinor = 0n;
  let totalOutflowsMinor = 0n;
  const rows: BankbookRow[] = [...input.entries]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((entry) => {
      totalInflowsMinor += entry.debitInflowMinor;
      totalOutflowsMinor += entry.creditOutflowMinor;
      running += entry.debitInflowMinor - entry.creditOutflowMinor;
      return {
        dateIso: entry.date.toISOString().slice(0, 10),
        reference: entry.reference,
        description: entry.description,
        debitInflowMinor: entry.debitInflowMinor,
        creditOutflowMinor: entry.creditOutflowMinor,
        runningBalanceMinor: running,
      };
    });

  return {
    openingBalanceMinor: input.openingBalanceMinor,
    totalInflowsMinor,
    totalOutflowsMinor,
    closingBalanceMinor: running,
    rows,
  };
}
