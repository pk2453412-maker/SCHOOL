import { z } from "zod";

const query = z.object({ days: z.enum(["1", "7", "30"]).default("30"), from: z.iso.date().optional(), to: z.iso.date().optional() });

export function schoolAppAnalyticsWindow(params: URLSearchParams, now = new Date()) {
  const value = query.safeParse(Object.fromEntries(params));
  if (!value.success || Boolean(value.data.from) !== Boolean(value.data.to)) return null;
  const { from, to, days } = value.data;
  let start: Date;
  let end: Date;
  if (from && to) {
    start = new Date(from);
    end = new Date(new Date(to).getTime() + 86_400_000);
  } else if (days === "1") {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    end = now;
  } else {
    end = now;
    start = new Date(end.getTime() - Number(days) * 86_400_000);
  }
  return end > start && end.getTime() - start.getTime() <= 366 * 86_400_000 ? { start, end } : null;
}
