"use client";

export function formatMinorString(
  minorInput: string | number | bigint | null | undefined,
  currency = "INR",
): string {
  if (minorInput === null || minorInput === undefined || minorInput === "") {
    return currency === "INR" ? "₹0.00" : `${currency} 0.00`;
  }
  const raw = typeof minorInput === "bigint" ? minorInput : BigInt(String(minorInput));
  const negative = raw < 0n;
  const abs = negative ? -raw : raw;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, "0");
  const wholeFmt = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${negative ? "-" : ""}${symbol}${wholeFmt}.${frac}`;
}

export function minorStringToMajorNumber(minorInput: string | number | bigint | null | undefined): number {
  if (!minorInput) return 0;
  return Number(BigInt(String(minorInput))) / 100;
}
