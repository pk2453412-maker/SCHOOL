import "server-only";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { visitorControls } from "./visitor-controls";

export const budgetKey = "support.assistant.daily";
const daily = z.number().int().min(0).max(100000);
export const limitsSchema = z.strictObject({ tickets: daily, notices: daily, preview: daily });
export function ceiling() {
  const { tickets, notices, preview } = visitorControls();
  return { tickets, notices, preview };
}
export function effectiveLimits(value: unknown) {
  const max = ceiling();
  if (value === null) return max;
  const draft = limitsSchema.parse(value);
  return {
    tickets: Math.min(max.tickets, draft.tickets),
    notices: Math.min(max.notices, draft.notices),
    preview: Math.min(max.preview, draft.preview),
  };
}
export async function currentLimits(tx: Prisma.TransactionClient) {
  const [row] = await tx.$queryRaw<
    { limits: unknown }[]
  >`SELECT public.assistant_daily_limits() AS limits`;
  if (!row) throw new Error("Assistant budget unavailable");
  return effectiveLimits(row.limits);
}
