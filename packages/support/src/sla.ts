export interface SlaTarget {
  firstResponseMinutes: number;
  resolutionMinutes: number;
}

export const defaultSlaTargets: Record<"LOW"|"MEDIUM"|"HIGH"|"URGENT"|"CRITICAL", SlaTarget> = {
  LOW: { firstResponseMinutes: 480, resolutionMinutes: 2880 },
  MEDIUM: { firstResponseMinutes: 240, resolutionMinutes: 1440 },
  HIGH: { firstResponseMinutes: 60, resolutionMinutes: 720 },
  URGENT: { firstResponseMinutes: 15, resolutionMinutes: 240 },
  CRITICAL: { firstResponseMinutes: 15, resolutionMinutes: 240 },
};

export function calculateSlaDeadline(createdAt: Date, targetMinutes: number, pausedMinutes = 0): Date {
  if (!Number.isFinite(createdAt.getTime())) throw new TypeError("SLA start must be valid");
  if (!Number.isSafeInteger(targetMinutes) || targetMinutes < 0) throw new RangeError("SLA target is invalid");
  if (!Number.isSafeInteger(pausedMinutes) || pausedMinutes < 0) throw new RangeError("Paused duration is invalid");
  return new Date(createdAt.getTime() + (targetMinutes + pausedMinutes) * 60_000);
}

export function evaluateSla(
  deadline: Date,
  now: Date,
  completedAt: Date | null,
): "OPEN" | "BREACHED" | "MET" {
  if (!Number.isFinite(deadline.getTime()) || !Number.isFinite(now.getTime())) throw new TypeError("SLA timestamps are invalid");
  if (completedAt) return completedAt.getTime() <= deadline.getTime() ? "MET" : "BREACHED";
  return now.getTime() > deadline.getTime() ? "BREACHED" : "OPEN";
}

export interface BusinessCalendarOptions {
  timezone: string;
  workingWeekdays?: readonly number[];
  holidays?: readonly string[];
}

export function calculateBusinessSlaDeadline(
  start: Date,
  targetMinutes: number,
  options: BusinessCalendarOptions,
): Date {
  if (!Number.isFinite(start.getTime()) || !Number.isSafeInteger(targetMinutes) || targetMinutes < 0) {
    throw new TypeError("SLA inputs are invalid");
  }
  const workingWeekdays = new Set(options.workingWeekdays ?? [1, 2, 3, 4, 5]);
  const holidays = new Set(options.holidays ?? []);
  let remaining = targetMinutes;
  let cursor = new Date(start);
  if (remaining === 0) return cursor;
  while (remaining > 0) {
    const weekday = cursor.getUTCDay();
    const dateKey = cursor.toISOString().slice(0, 10);
    if (!workingWeekdays.has(weekday) || holidays.has(dateKey)) {
      cursor = new Date(cursor.getTime() + 86_400_000);
      continue;
    }
    const usable = Math.min(remaining, 1_440);
    cursor = new Date(cursor.getTime() + usable * 60_000);
    remaining -= usable;
  }
  return cursor;
}
