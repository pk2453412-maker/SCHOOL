import type { CurrencyCode, Money, SerializedMoney } from "./types/index";

export type { CurrencyCode, Money, SerializedMoney };

const SUPPORTED_CURRENCIES: ReadonlySet<string> = new Set([
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SGD",
]);

export function isValidCurrencyCode(code: string): code is CurrencyCode {
  return SUPPORTED_CURRENCIES.has(code);
}

export function currencyExponent(currency: CurrencyCode): number {
  switch (currency) {
    case "INR":
    case "USD":
    case "EUR":
    case "GBP":
    case "AED":
    case "SGD":
      return 2;
    default:
      return 2;
  }
}

export function zeroMoney(currency: CurrencyCode = "INR"): Money {
  return { amountMinor: 0n, currency };
}

export function toMinorUnitsBigInt(value: bigint | number | string): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new RangeError("Monetary numeric inputs must be safe integers (minor units) or decimal strings");
    }
    return BigInt(value);
  }
  const trimmed = value.trim();
  if (/^-?\d+$/.test(trimmed)) return BigInt(trimmed);
  throw new RangeError(`Invalid integer minor unit string: ${value}`);
}

export function parseMinorUnits(decimalString: string, currency: CurrencyCode = "INR"): Money {
  const trimmed = decimalString.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new RangeError(`Invalid monetary amount: ${decimalString}`);
  }
  const exp = currencyExponent(currency);
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [whole, frac = ""] = unsigned.split(".");
  if (frac.length > exp) {
    throw new RangeError(`Too many decimal places for ${currency} (max ${exp}): ${decimalString}`);
  }
  const paddedFrac = frac.padEnd(exp, "0");
  const raw = BigInt(`${whole}${paddedFrac}`);
  return {
    amountMinor: negative ? -raw : raw,
    currency,
  };
}

export function formatMinorUnits(
  amountMinor: bigint,
  currency: CurrencyCode = "INR",
  currencyDisplay: "symbol" | "code" = "symbol",
): string {
  const exp = currencyExponent(currency);
  const divisor = 10n ** BigInt(exp);
  const negative = amountMinor < 0n;
  const abs = negative ? -amountMinor : amountMinor;
  const whole = abs / divisor;
  const frac = (abs % divisor).toString().padStart(exp, "0");
  const prefix = negative ? "-" : "";
  const formattedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const symbol = currency === "INR" && currencyDisplay === "symbol" ? "₹" : `${currency} `;
  return `${prefix}${symbol}${formattedWhole}.${frac}`;
}

export function serializeMoney(amountMinor: bigint, currency: CurrencyCode = "INR"): SerializedMoney {
  return {
    amountMinor: amountMinor.toString(),
    currency,
    formatted: formatMinorUnits(amountMinor, currency),
  };
}

export function assertSameCurrency(a: Money, b: Money): CurrencyCode {
  if (a.currency !== b.currency) {
    throw new Error(`Currency mismatch: ${a.currency} vs ${b.currency}. Cross-currency arithmetic is prohibited.`);
  }
  return a.currency;
}

export function assertMatchingSchoolCurrency(expected: string, actual: string, context = "transaction"): CurrencyCode {
  if (!isValidCurrencyCode(expected) || !isValidCurrencyCode(actual)) {
    throw new Error(`Unsupported currency code during ${context}`);
  }
  if (expected !== actual) {
    throw new Error(`School currency mismatch in ${context}: expected ${expected}, received ${actual}`);
  }
  return actual;
}

export function addMoney(a: Money, b: Money): Money {
  const currency = assertSameCurrency(a, b);
  return { amountMinor: a.amountMinor + b.amountMinor, currency };
}

export function subtractMoney(a: Money, b: Money): Money {
  const currency = assertSameCurrency(a, b);
  return { amountMinor: a.amountMinor - b.amountMinor, currency };
}

export function sumMinor(values: readonly bigint[]): bigint {
  let acc = 0n;
  for (const v of values) acc += v;
  return acc;
}

export function minBigInt(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

export function maxBigInt(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

export function absBigInt(a: bigint): bigint {
  return a < 0n ? -a : a;
}

/**
 * Computes round-half-up (amountMinor * numerator) / denominator using strict integer BigInt math.
 */
export function multiplyRatioRoundHalfUp(
  amountMinor: bigint,
  numerator: bigint,
  denominator: bigint,
): bigint {
  if (denominator <= 0n) {
    throw new RangeError("Denominator must be greater than zero");
  }
  if (amountMinor === 0n || numerator === 0n) return 0n;
  const sign = (amountMinor < 0n) !== (numerator < 0n) ? -1n : 1n;
  const absNum = absBigInt(amountMinor) * absBigInt(numerator);
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return sign * rounded;
}

/**
 * Splits `totalMinor` proportionally according to positive `weights`, absorbing any integer rounding
 * remainder deterministically on the final positive weight so sum(result) === totalMinor.
 */
export function splitMinorProportionalWithoutDrift(
  totalMinor: bigint,
  weights: readonly bigint[],
): bigint[] {
  if (weights.length === 0) return [];
  const totalWeight = sumMinor(weights);
  if (totalWeight <= 0n) {
    throw new RangeError("Proportional split requires positive total weight");
  }
  const result: bigint[] = [];
  let allocated = 0n;
  const lastPositiveIdx = (() => {
    for (let i = weights.length - 1; i >= 0; i -= 1) {
      if ((weights[i] ?? 0n) > 0n) return i;
    }
    return weights.length - 1;
  })();

  for (let i = 0; i < weights.length; i += 1) {
    if (i === lastPositiveIdx) {
      result.push(totalMinor - allocated);
    } else {
      const share = multiplyRatioRoundHalfUp(totalMinor, weights[i] ?? 0n, totalWeight);
      result.push(share);
      allocated += share;
    }
  }
  return result;
}
