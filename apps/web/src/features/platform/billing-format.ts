export function formatBillingAmount(currency: string, amountMinor: string | bigint): string {
  const amount = typeof amountMinor === "bigint" ? amountMinor : BigInt(amountMinor);
  const currencyFormat = new Intl.NumberFormat("en", { style: "currency", currency });
  const fractionDigits = currencyFormat.resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10n ** BigInt(fractionDigits);
  const unsigned = amount < 0n ? -amount : amount;
  const whole = unsigned / scale;
  const fraction = unsigned % scale;
  const groupedWhole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(whole);
  const decimalSeparator = fractionDigits > 0
    ? new Intl.NumberFormat("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        .formatToParts(1.1)
        .find((part) => part.type === "decimal")?.value ?? "."
    : "";

  return `${currency} ${amount < 0n ? "-" : ""}${groupedWhole}${fractionDigits > 0
    ? `${decimalSeparator}${fraction.toString().padStart(fractionDigits, "0")}`
    : ""}`;
}

export function formatBillingDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export function parseBillingPage(value: string | string[] | undefined): number {
  const candidate = Array.isArray(value) ? value[0] : value;
  const page = Number(candidate ?? 0);
  return Number.isSafeInteger(page) && page >= 0 && page <= 10_000 ? page : 0;
}

export function parseBillingAmount(currency: string, input: string): string | null {
  const value = input.trim();
  if (!/^\d{1,19}(?:\.\d{1,6})?$/.test(value)) return null;
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > digits) return null;
  const minor = BigInt(whole + fraction.padEnd(digits, "0")).toString();
  return minor !== "0" && minor.length <= 19 ? minor : null;
}
