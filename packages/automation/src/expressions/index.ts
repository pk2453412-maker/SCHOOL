import { assertNoUnsafeExpressionCode } from "../schemas/index.js";
import { resolveVariablePath } from "../variables/index.js";

export function formatDateSafe(isoInput: string | Date, timezone = "Asia/Kolkata"): string {
  const d = isoInput instanceof Date ? isoInput : new Date(isoInput);
  if (Number.isNaN(d.getTime())) {
    throw new Error("Invalid date passed to formatDate transform.");
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function formatMinorUnitsSafe(amountMinor: number | bigint, currency = "INR"): string {
  const n = typeof amountMinor === "bigint" ? Number(amountMinor) : amountMinor;
  if (!Number.isFinite(n)) throw new Error("Invalid minor unit amount");
  const major = (Math.trunc(n) / 100).toFixed(2);
  return `${currency.toUpperCase()} ${major}`;
}

export function concatSafeText(parts: Array<string | number | boolean | null | undefined>, sep = " "): string {
  return parts
    .filter((p) => p !== null && p !== undefined && String(p).trim() !== "")
    .map((p) => String(p).replace(/[\r\n]+/g, " ").trim())
    .join(sep);
}

/**
 * Deterministic safe integer/decimal arithmetic supporting +, -, *, / over two numbers
 * without using JavaScript eval() or dynamic code execution.
 */
export function evaluateSafeArithmetic(input: {
  left: number;
  operator: "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE";
  right: number;
  scale?: number;
}): number {
  if (!Number.isFinite(input.left) || !Number.isFinite(input.right)) {
    throw new Error("Operands must be finite numbers.");
  }
  const scale = input.scale ?? 2;
  const factor = 10 ** scale;
  const a = Math.round(input.left * factor);
  const b = Math.round(input.right * factor);

  switch (input.operator) {
    case "ADD":
      return (a + b) / factor;
    case "SUBTRACT":
      return (a - b) / factor;
    case "MULTIPLY":
      return Math.round((a * b) / factor) / factor;
    case "DIVIDE":
      if (b === 0) throw new Error("Division by zero is not permitted.");
      return Math.round((a * factor) / b) / factor;
  }
}

export function applySafeTransformOperation(
  operation:
    | "FORMAT_DATE"
    | "FORMAT_AMOUNT"
    | "COMBINE_TEXT"
    | "SELECT_FIELDS"
    | "COUNT_RECORDS"
    | "FILTER_EQUALS"
    | "ARITHMETIC"
    | "DEDUPLICATE"
    | "MAP_VALUE",
  params: Record<string, unknown>,
  context: Record<string, unknown>,
): unknown {
  switch (operation) {
    case "FORMAT_DATE":
      return formatDateSafe(String(params.date ?? new Date().toISOString()), String(params.timezone ?? "Asia/Kolkata"));
    case "FORMAT_AMOUNT":
      return formatMinorUnitsSafe(Number(params.amountMinor ?? 0), String(params.currency ?? "INR"));
    case "COMBINE_TEXT": {
      const parts = Array.isArray(params.parts) ? params.parts : [];
      parts.forEach((p) => assertNoUnsafeExpressionCode(String(p ?? "")));
      return concatSafeText(parts as string[], String(params.separator ?? " "));
    }
    case "SELECT_FIELDS": {
      const fields = Array.isArray(params.fields) ? (params.fields as string[]) : [];
      const selected: Record<string, unknown> = {};
      for (const f of fields) {
        selected[f] = resolveVariablePath(context, f, { enforceAllowlist: false });
      }
      return selected;
    }
    case "COUNT_RECORDS":
      return Array.isArray(params.items) ? params.items.length : 0;
    case "FILTER_EQUALS": {
      const items = Array.isArray(params.items) ? (params.items as Array<Record<string, unknown>>) : [];
      const key = String(params.field ?? "");
      return items.filter((item) => item[key] === params.expected);
    }
    case "ARITHMETIC":
      return evaluateSafeArithmetic({
        left: Number(params.left ?? 0),
        operator: (params.operator as "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE") ?? "ADD",
        right: Number(params.right ?? 0),
        scale: Number(params.scale ?? 2),
      });
    case "DEDUPLICATE": {
      const items = Array.isArray(params.items) ? params.items : [];
      const key = String(params.keyField ?? "id");
      const seen = new Set<unknown>();
      const unique: unknown[] = [];
      for (const item of items) {
        const val = typeof item === "object" && item ? (item as Record<string, unknown>)[key] : item;
        if (!seen.has(val)) {
          seen.add(val);
          unique.push(item);
        }
      }
      return unique;
    }
    case "MAP_VALUE": {
      const mapping = (params.mapping ?? {}) as Record<string, unknown>;
      const inputKey = String(params.value ?? "");
      return inputKey in mapping ? mapping[inputKey] : params.fallback ?? inputKey;
    }
  }
}
