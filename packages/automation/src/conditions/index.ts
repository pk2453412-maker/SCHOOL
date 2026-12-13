import { conditionGroupSchema } from "../schemas/index.js";
import type { AutomationConditionGroup, AutomationConditionRule } from "../types/index.js";
import { resolveVariablePath } from "../variables/index.js";

function isEmptyValue(val: unknown): boolean {
  if (val === null || val === undefined || val === "") return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
}

function evaluateSingleRule(rule: AutomationConditionRule, context: Record<string, unknown>): boolean {
  const actual = resolveVariablePath(context, rule.field, { enforceAllowlist: false });
  const expected = rule.value;

  switch (rule.operator) {
    case "IS_EMPTY":
      return isEmptyValue(actual);
    case "IS_NOT_EMPTY":
      return !isEmptyValue(actual);
    case "EQUALS":
      return actual === expected;
    case "NOT_EQUALS":
      return actual !== expected;
    case "GREATER_THAN":
      return Number(actual) > Number(expected);
    case "LESS_THAN":
      return Number(actual) < Number(expected);
    case "GREATER_OR_EQUAL":
      return Number(actual) >= Number(expected);
    case "LESS_OR_EQUAL":
      return Number(actual) <= Number(expected);
    case "CONTAINS":
      if (Array.isArray(actual)) return actual.includes(expected);
      return typeof actual === "string" && typeof expected === "string"
        ? actual.toLowerCase().includes(expected.toLowerCase())
        : false;
    case "NOT_CONTAINS":
      if (Array.isArray(actual)) return !actual.includes(expected);
      return typeof actual === "string" && typeof expected === "string"
        ? !actual.toLowerCase().includes(expected.toLowerCase())
        : true;
    case "DATE_BEFORE": {
      const a = new Date(String(actual ?? ""));
      const b = new Date(String(expected ?? ""));
      return !Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime()) && a.getTime() < b.getTime();
    }
    case "DATE_AFTER": {
      const a = new Date(String(actual ?? ""));
      const b = new Date(String(expected ?? ""));
      return !Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime()) && a.getTime() > b.getTime();
    }
    case "IN_LIST":
      return Array.isArray(expected) ? expected.includes(actual as string | number) : false;
  }
}

export function evaluateConditionGroup(
  rawGroup: AutomationConditionGroup,
  context: Record<string, unknown>,
): { matched: boolean; selectedHandle: "true" | "false" } {
  const group = conditionGroupSchema.parse(rawGroup);
  const evalEntry = (entry: AutomationConditionRule | AutomationConditionGroup): boolean => {
    if ("combinator" in entry) {
      return evaluateConditionGroup(entry, context).matched;
    }
    return evaluateSingleRule(entry, context);
  };

  const matched =
    group.combinator === "AND" ? group.rules.every(evalEntry) : group.rules.some(evalEntry);
  return {
    matched,
    selectedHandle: matched ? "true" : "false",
  };
}
