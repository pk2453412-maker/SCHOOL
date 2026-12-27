import { z } from "zod";

export const financeRegisters = ["income", "expenses", "transactions", "receivables"] as const;
export type FinanceRegister = typeof financeRegisters[number];
export type FinanceView = FinanceRegister | "overview" | "profit-loss" | "reports";
export type FinancePeriod = { from: string; through: string; currency: string };
export type FinanceParams = Record<string, string | string[] | undefined>;

export function readFinancePeriod(query: FinanceParams, today = new Date().toISOString().slice(0, 10)): FinancePeriod | null {
  const through = query.through ?? today;
  if (typeof through !== "string" || !z.iso.date().safeParse(through).success || through.startsWith("0000")) return null;
  const from = query.from ?? through.slice(0, 7) + "-01";
  if (typeof from !== "string" || !z.iso.date().safeParse(from).success || from.startsWith("0000") || from > through) return null;
  const code = query.currency ?? "";
  if (typeof code !== "string" || !/^(?:[a-zA-Z]{3})?$/.test(code.trim())) return null;
  return { from, through, currency: code.trim().toUpperCase() };
}

export function financeQuery(period: FinancePeriod) {
  const params = new URLSearchParams({ from: period.from, through: period.through });
  if (period.currency) params.set("currency", period.currency);
  return params;
}

export function financeHref(view: FinanceView, period?: FinancePeriod) {
  const path = "/admin/finance" + (view === "overview" ? "" : "/" + view);
  return period ? path + "?" + financeQuery(period) : path;
}

export function exportHref(report: FinanceRegister | "profit-loss", period: FinancePeriod) {
  const params = financeQuery(period);
  params.set("report", report);
  return "/api/platform/finance/reports/journal-register?" + params;
}
