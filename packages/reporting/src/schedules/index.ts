import { z } from "zod";

export const SCHEDULE_FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY", "END_OF_TERM", "CRON_CUSTOM"] as const;
export type ReportScheduleFrequency = (typeof SCHEDULE_FREQUENCIES)[number];

export const reportScheduleConfigSchema = z.object({
  frequency: z.enum(SCHEDULE_FREQUENCIES),
  timezone: z.string().min(3).max(80).default("Asia/Kolkata"),
  runAtHourUtc: z.number().int().min(0).max(23).default(3),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  dayOfMonth: z.number().int().min(1).max(28).optional(),
  format: z.enum(["CSV", "XLSX", "PDF"]).default("PDF"),
  deliveryMode: z.enum(["SECURE_PORTAL_LINK", "PORTAL_NOTIFICATION"]).default("SECURE_PORTAL_LINK"),
});

export type ReportScheduleConfig = z.infer<typeof reportScheduleConfigSchema>;

export function computeNextReportScheduleRunUtc(config: ReportScheduleConfig, fromDate = new Date()): Date {
  const next = new Date(fromDate);
  next.setUTCHours(config.runAtHourUtc, 0, 0, 0);
  if (next <= fromDate) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  if (config.frequency === "WEEKLY" && config.dayOfWeek !== undefined) {
    while (next.getUTCDay() !== config.dayOfWeek) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
  }
  if (config.frequency === "MONTHLY" && config.dayOfMonth !== undefined) {
    if (next.getUTCDate() > config.dayOfMonth) {
      next.setUTCMonth(next.getUTCMonth() + 1);
    }
    next.setUTCDate(config.dayOfMonth);
  }
  return next;
}

export function buildScheduledReportIdempotencyKey(scheduleId: string, runAtUtc: Date): string {
  return `rep-sched:${scheduleId}:${runAtUtc.toISOString().slice(0, 13)}`;
}
