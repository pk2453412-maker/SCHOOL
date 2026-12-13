import { z } from "zod";

const FORBIDDEN_CODE_REGEX = /\b(eval|Function|require|import|process|child_process|fs|exec|spawn|SELECT|DROP|INSERT|UPDATE|DELETE|UNION)\b/i;

export type CalculatedExprNode =
  | { kind: "literal"; value: number }
  | { kind: "field"; fieldKey: string }
  | { kind: "binary"; op: "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE" | "PERCENTAGE"; left: CalculatedExprNode; right: CalculatedExprNode }
  | { kind: "round"; expr: CalculatedExprNode; decimals?: number }
  | { kind: "coalesce"; expr: CalculatedExprNode; fallback: number }
  | { kind: "date_diff_days"; fromField: string; toField: string }
  | { kind: "if_positive"; condition: CalculatedExprNode; whenTrue: CalculatedExprNode; whenFalse: CalculatedExprNode };

const exprSchema: z.ZodType<CalculatedExprNode> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("literal"), value: z.number().finite() }),
    z.object({ kind: z.literal("field"), fieldKey: z.string().regex(/^[a-z0-9_.]{1,80}$/i) }),
    z.object({
      kind: z.literal("binary"),
      op: z.enum(["ADD", "SUBTRACT", "MULTIPLY", "DIVIDE", "PERCENTAGE"]),
      left: exprSchema,
      right: exprSchema,
    }),
    z.object({
      kind: z.literal("round"),
      expr: exprSchema,
      decimals: z.number().int().min(0).max(6).optional(),
    }),
    z.object({
      kind: z.literal("coalesce"),
      expr: exprSchema,
      fallback: z.number().finite(),
    }),
    z.object({
      kind: z.literal("date_diff_days"),
      fromField: z.string().regex(/^[a-z0-9_.]{1,80}$/i),
      toField: z.string().regex(/^[a-z0-9_.]{1,80}$/i),
    }),
    z.object({
      kind: z.literal("if_positive"),
      condition: exprSchema,
      whenTrue: exprSchema,
      whenFalse: exprSchema,
    }),
  ]),
);

export function assertNoUnsafeFormulaText(rawText: string): void {
  if (FORBIDDEN_CODE_REGEX.test(rawText)) {
    throw new Error("SECURITY_VIOLATION: Executable scripting or raw SQL keywords are forbidden in calculated fields.");
  }
}

export function validateCalculatedExpressionTree(
  rawExpr: unknown,
  allowedFieldKeys?: ReadonlySet<string>,
): CalculatedExprNode {
  assertNoUnsafeFormulaText(JSON.stringify(rawExpr));
  const parsed = exprSchema.parse(rawExpr);

  const checkFields = (node: CalculatedExprNode) => {
    if (node.kind === "field") {
      if (allowedFieldKeys && !allowedFieldKeys.has(node.fieldKey)) {
        throw new Error(`Unauthorized calculated field reference: "${node.fieldKey}".`);
      }
    } else if (node.kind === "date_diff_days") {
      if (allowedFieldKeys && (!allowedFieldKeys.has(node.fromField) || !allowedFieldKeys.has(node.toField))) {
        throw new Error("Unauthorized date field reference in DATE_DIFF expression.");
      }
    } else if (node.kind === "binary") {
      checkFields(node.left);
      checkFields(node.right);
    } else if (node.kind === "round" || node.kind === "coalesce") {
      checkFields(node.expr);
    } else if (node.kind === "if_positive") {
      checkFields(node.condition);
      checkFields(node.whenTrue);
      checkFields(node.whenFalse);
    }
  };

  checkFields(parsed);
  return parsed;
}

export function evaluateCalculatedExpression(
  node: CalculatedExprNode,
  row: Record<string, unknown>,
): number | null {
  switch (node.kind) {
    case "literal":
      return node.value;
    case "field": {
      const raw = row[node.fieldKey];
      if (raw === null || raw === undefined || raw === "") return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    }
    case "coalesce": {
      const v = evaluateCalculatedExpression(node.expr, row);
      return v === null ? node.fallback : v;
    }
    case "round": {
      const v = evaluateCalculatedExpression(node.expr, row);
      if (v === null) return null;
      const factor = 10 ** (node.decimals ?? 2);
      return Math.round(v * factor) / factor;
    }
    case "date_diff_days": {
      const a = new Date(String(row[node.fromField] ?? ""));
      const b = new Date(String(row[node.toField] ?? ""));
      if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
      return Math.round((b.getTime() - a.getTime()) / 86_400_000);
    }
    case "if_positive": {
      const cond = evaluateCalculatedExpression(node.condition, row);
      return evaluateCalculatedExpression(cond !== null && cond > 0 ? node.whenTrue : node.whenFalse, row);
    }
    case "binary": {
      const left = evaluateCalculatedExpression(node.left, row);
      const right = evaluateCalculatedExpression(node.right, row);
      if (left === null || right === null) return null;
      switch (node.op) {
        case "ADD":
          return Math.round((left + right) * 10000) / 10000;
        case "SUBTRACT":
          return Math.round((left - right) * 10000) / 10000;
        case "MULTIPLY":
          return Math.round(left * right * 10000) / 10000;
        case "DIVIDE":
          if (right === 0) return null; // Explicit safe zero division null handling
          return Math.round((left / right) * 10000) / 10000;
        case "PERCENTAGE":
          if (right === 0) return null;
          return Math.round(((left / right) * 100) * 100) / 100;
      }
    }
  }
}
