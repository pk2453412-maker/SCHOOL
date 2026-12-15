export interface FeeCalculatorInput {
  students: number;
  monthlyFeeInput: string;
  billingMonths: number;
  collectionPercent: number;
  discountPercent: number;
}

export interface FeeCalculatorResult {
  valid: boolean;
  validationError?: string;
  students: number;
  billingMonths: number;
  monthlyFeePaise: bigint;
  grossExpectedPaise: bigint;
  discountPaise: bigint;
  netExpectedPaise: bigint;
  expectedCollectedPaise: bigint;
  expectedOutstandingPaise: bigint;
  collectionPercent: number;
  discountPercent: number;
}

export function parseDecimalInrToPaise(raw: string): bigint | null {
  const cleaned = raw.trim().replaceAll(",", "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const [wholePart = "0", fracPart = ""] = cleaned.split(".");
  const paddedFrac = fracPart.padEnd(2, "0").slice(0, 2);
  return BigInt(wholePart) * 100n + BigInt(paddedFrac);
}

export function formatPaiseInr(paise: bigint): string {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  const whole = abs / 100n;
  const cents = abs % 100n;
  return `${negative ? "-" : ""}₹${whole.toLocaleString("en-IN")}${cents === 0n ? "" : `.${cents.toString().padStart(2, "0")}`}`;
}

export function calculateSchoolFeeProjection(
  input: FeeCalculatorInput,
): FeeCalculatorResult {
  const monthlyFeePaise = parseDecimalInrToPaise(input.monthlyFeeInput);
  if (monthlyFeePaise === null) {
    return {
      valid: false,
      validationError: "Enter a valid non-negative fee amount (up to 2 decimal places).",
      students: 0,
      billingMonths: 0,
      monthlyFeePaise: 0n,
      grossExpectedPaise: 0n,
      discountPaise: 0n,
      netExpectedPaise: 0n,
      expectedCollectedPaise: 0n,
      expectedOutstandingPaise: 0n,
      collectionPercent: 0,
      discountPercent: 0,
    };
  }

  const students = Math.max(0, Math.min(50000, Math.trunc(input.students || 0)));
  const billingMonths = Math.max(1, Math.min(12, Math.trunc(input.billingMonths || 12)));
  const collectionPercent = Math.max(0, Math.min(100, Number(input.collectionPercent || 0)));
  const discountPercent = Math.max(0, Math.min(50, Number(input.discountPercent || 0)));

  const discountBps = BigInt(Math.round(discountPercent * 100));
  const collectionBps = BigInt(Math.round(collectionPercent * 100));

  const grossExpectedPaise = BigInt(students) * monthlyFeePaise * BigInt(billingMonths);
  const discountPaise = (grossExpectedPaise * discountBps + 5000n) / 10000n;
  const netExpectedPaise = grossExpectedPaise - discountPaise;
  const expectedCollectedPaise = (netExpectedPaise * collectionBps + 5000n) / 10000n;
  const expectedOutstandingPaise = netExpectedPaise - expectedCollectedPaise;

  return {
    valid: true,
    students,
    billingMonths,
    monthlyFeePaise,
    grossExpectedPaise,
    discountPaise,
    netExpectedPaise,
    expectedCollectedPaise,
    expectedOutstandingPaise,
    collectionPercent,
    discountPercent,
  };
}
