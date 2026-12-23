import type { RoundingMode } from "../types/index";

/** Converts decimal scores to integer hundredths before calculation. */
export function toScaledHundredths(value: number): bigint {
  return BigInt(Math.round(value * 100));
}

export function fromScaledHundredths(scaled: bigint): number {
  return Number(scaled) / 100;
}

export function applyRoundingRatio(
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode = "HALF_UP",
): bigint {
  if (denominator <= 0n) return 0n;
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder === 0n || mode === "FLOOR") return quotient;
  if (mode === "CEIL") return numerator > 0n ? quotient + 1n : quotient;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}
