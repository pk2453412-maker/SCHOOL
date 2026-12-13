import type { AutomationScheduleMissedPolicy } from "../../types/index.js";

function parseCronSegment(segment: string, min: number, max: number): Set<number> {
  const result = new Set<number>();
  for (const part of segment.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) throw new Error("Empty cron segment");
    const [rangePart, stepStr] = trimmed.split("/");
    const step = stepStr ? Number(stepStr) : 1;
    if (!Number.isInteger(step) || step < 1) {
      throw new Error(`Invalid cron step "${stepStr}"`);
    }
    let start = min;
    let end = max;
    if (rangePart !== "*") {
      if (rangePart?.includes("-")) {
        const [a, b] = rangePart.split("-").map(Number);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a! < min || b! > max || a! > b!) {
          throw new Error(`Invalid cron range "${rangePart}"`);
        }
        start = a!;
        end = b!;
      } else {
        const val = Number(rangePart);
        if (!Number.isInteger(val) || val < min || val > max) {
          throw new Error(`Cron value "${rangePart}" out of range [${min}, ${max}]`);
        }
        start = val;
        end = stepStr ? max : val;
      }
    }
    for (let i = start; i <= end; i += step) {
      result.add(i);
    }
  }
  return result;
}

export interface ParsedCronSchedule {
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
}

export function parseValidatedCronExpression(expr: string): ParsedCronSchedule {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new Error("Cron expression must have exactly 5 fields: min hour dom month dow.");
  }
  const [m, h, dom, mon, dow] = fields as [string, string, string, string, string];
  return {
    minutes: parseCronSegment(m, 0, 59),
    hours: parseCronSegment(h, 0, 23),
    daysOfMonth: parseCronSegment(dom, 1, 31),
    months: parseCronSegment(mon, 1, 12),
    daysOfWeek: parseCronSegment(dow, 0, 6),
  };
}

function getLocalDateParts(date: Date, timezone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const val = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const dowMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    month: Number(val("month")),
    dayOfMonth: Number(val("day")),
    hour: Number(val("hour")) % 24,
    minute: Number(val("minute")),
    dayOfWeek: dowMap[val("weekday")] ?? date.getUTCDay(),
  };
}

export function computeNextCronRunUtc(input: {
  cronExpression: string;
  timezone: string;
  fromDate?: Date;
  maxLookaheadMinutes?: number;
}): Date {
  const parsed = parseValidatedCronExpression(input.cronExpression);
  const from = input.fromDate ?? new Date();
  const baseMs = Math.ceil(from.getTime() / 60_000) * 60_000 + 60_000;
  const maxMinutes = input.maxLookaheadMinutes ?? 45 * 24 * 60;

  for (let offset = 0; offset < maxMinutes; offset += 1) {
    const candidate = new Date(baseMs + offset * 60_000);
    const local = getLocalDateParts(candidate, input.timezone);
    if (
      parsed.minutes.has(local.minute) &&
      parsed.hours.has(local.hour) &&
      parsed.daysOfMonth.has(local.dayOfMonth) &&
      parsed.months.has(local.month) &&
      parsed.daysOfWeek.has(local.dayOfWeek)
    ) {
      return candidate;
    }
  }
  throw new Error("Unable to find next matching cron run within 45-day lookahead window.");
}

export function evaluateMissedScheduleRecovery(input: {
  nextRunAt: Date;
  lastScheduledSlotKey?: string | null;
  intervalMinutes?: number;
  missedPolicy: AutomationScheduleMissedPolicy;
  now?: Date;
  maxCatchUpRuns?: number;
}): {
  missedCount: number;
  slotsToDispatch: Array<{ slotKey: string; scheduledForUtc: string }>;
  requiresManualReview: boolean;
} {
  const now = input.now ?? new Date();
  if (input.nextRunAt.getTime() > now.getTime()) {
    return { missedCount: 0, slotsToDispatch: [], requiresManualReview: false };
  }

  const intervalMs = Math.max(5, input.intervalMinutes ?? 24 * 60) * 60_000;
  const elapsedMs = now.getTime() - input.nextRunAt.getTime();
  const missedCount = Math.max(1, Math.floor(elapsedMs / intervalMs) + 1);
  const maxCatchUp = Math.min(input.maxCatchUpRuns ?? 5, 10);

  if (input.missedPolicy === "SKIP_MISSED") {
    return { missedCount, slotsToDispatch: [], requiresManualReview: false };
  }

  if (input.missedPolicy === "MANUAL_REVIEW") {
    return { missedCount, slotsToDispatch: [], requiresManualReview: true };
  }

  if (input.missedPolicy === "RUN_ONCE_AFTER_RECOVERY") {
    const slotTime = new Date(input.nextRunAt.getTime() + (missedCount - 1) * intervalMs);
    const slotKey = slotTime.toISOString().slice(0, 16);
    if (slotKey === input.lastScheduledSlotKey) {
      return { missedCount: 0, slotsToDispatch: [], requiresManualReview: false };
    }
    return {
      missedCount,
      slotsToDispatch: [{ slotKey, scheduledForUtc: slotTime.toISOString() }],
      requiresManualReview: false,
    };
  }

  // CATCH_UP_BOUNDED: recover at most bounded count (default <= 5) avoiding thunder-herd storms
  const catchUpCount = Math.min(missedCount, maxCatchUp);
  const slots: Array<{ slotKey: string; scheduledForUtc: string }> = [];
  const startOffset = missedCount - catchUpCount;
  for (let i = startOffset; i < missedCount; i += 1) {
    const ts = new Date(input.nextRunAt.getTime() + i * intervalMs);
    const slotKey = ts.toISOString().slice(0, 16);
    if (slotKey !== input.lastScheduledSlotKey) {
      slots.push({ slotKey, scheduledForUtc: ts.toISOString() });
    }
  }
  return { missedCount, slotsToDispatch: slots, requiresManualReview: false };
}
