import type { CommPurpose } from "../types/index.js";

export interface QuietHoursConfig {
  timezone: string;
  quietStartHour?: number; // e.g. 21 (9 PM)
  quietEndHour?: number; // e.g. 7 (7 AM)
}

export function getHourInTimezone(date: Date, timezone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "Asia/Kolkata",
    hour12: false,
    hour: "2-digit",
  });
  const formatted = formatter.format(date);
  const parsed = Number(formatted);
  return Number.isFinite(parsed) ? parsed % 24 : date.getUTCHours();
}

export function evaluateQuietHoursWindow(input: {
  now?: Date;
  purpose: CommPurpose;
  config: QuietHoursConfig;
}): { allowedNow: boolean; localHour: number; reason: string } {
  const now = input.now ?? new Date();
  const localHour = getHourInTimezone(now, input.config.timezone);
  if (input.purpose === "EMERGENCY") {
    return {
      allowedNow: true,
      localHour,
      reason: "Emergency communications bypass quiet-hour deferrals.",
    };
  }
  const start = input.config.quietStartHour;
  const end = input.config.quietEndHour;
  if (start === undefined || end === undefined) {
    return {
      allowedNow: true,
      localHour,
      reason: "Quiet hours not configured.",
    };
  }
  const inQuiet =
    start < end ? localHour >= start && localHour < end : localHour >= start || localHour < end;

  return {
    allowedNow: !inQuiet,
    localHour,
    reason: inQuiet
      ? `Deferred by school quiet hours (${start}:00-${end}:00 ${input.config.timezone}).`
      : `Within allowed sending window (${localHour}:00 ${input.config.timezone}).`,
  };
}
