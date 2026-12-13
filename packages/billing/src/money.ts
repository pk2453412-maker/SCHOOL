export const MAX_MINOR_UNITS = 9_223_372_036_854_775_807n;

export interface BillingAmount {
  currency: string;
  amountMinor: bigint;
}

export function assertCurrencyCode(currency: string): string {
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new TypeError("Currency must be an uppercase three-letter code");
  }
  return currency;
}

export function roundRatioHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (numerator < 0n || denominator <= 0n) {
    throw new RangeError("Rounding requires a non-negative numerator and positive denominator");
  }
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

export function assertMinorUnits(value: bigint): bigint {
  if (value < 0n || value > MAX_MINOR_UNITS) {
    throw new RangeError("Money must be a non-negative PostgreSQL BIGINT value in minor units");
  }
  return value;
}

export function parseMajorAmountToMinorUnits(value: string, fractionDigits = 2): bigint {
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 6) {
    throw new RangeError("Currency fraction digits must be an integer from zero to six");
  }
  if (typeof value !== "string" || value.length > 26) {
    throw new TypeError("Amount must be a bounded decimal string");
  }
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(value);
  if (!match) {
    throw new TypeError("Amount must be a non-negative decimal string without grouping separators");
  }

  const fraction = match[2] ?? "";
  if (fraction.length > fractionDigits) {
    throw new RangeError("Amount has more decimal places than the currency permits");
  }

  const scale = 10n ** BigInt(fractionDigits);
  const minorUnits = BigInt(match[1]) * scale + BigInt(fraction.padEnd(fractionDigits, "0") || "0");
  return assertMinorUnits(minorUnits);
}

export function formatMinorUnits(value: bigint, fractionDigits = 2): string {
  assertMinorUnits(value);
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 6) {
    throw new RangeError("Currency fraction digits must be an integer from zero to six");
  }

  const scale = 10n ** BigInt(fractionDigits);
  const major = value / scale;
  if (fractionDigits === 0) return major.toString();
  const fraction = (value % scale).toString().padStart(fractionDigits, "0");
  return `${major}.${fraction}`;
}
