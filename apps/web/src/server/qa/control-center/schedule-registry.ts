import { createHash } from "node:crypto";

const fieldRanges = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12 },
  { min: 0, max: 7 },
] as const;

interface ParsedField { values: Set<number>; wildcard: boolean }

function parseField(field: string, min: number, max: number): ParsedField {
  const wildcard = field === "*" || field.startsWith("*/");
  const values = new Set<number>();
  const parts = field.split(",");
  if (!field || parts.some((part) => !part)) throw new Error("Cron fields cannot be empty.");
  for (const part of parts) {
    const segments = part.split("/");
    if (segments.length > 2 || segments.some((segment) => !segment)) throw new Error("Cron fields may contain one step separator.");
    const [rangeText, stepText] = segments;
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1 || step > max - min + 1) throw new Error("Cron step is outside the supported range.");
    let start: number;
    let end: number;
    if (rangeText === "*") { start = min; end = max; }
    else if (rangeText.includes("-")) {
      const range = rangeText.split("-");
      if (range.length !== 2) throw new Error("Cron range is invalid.");
      start = Number(range[0]);
      end = Number(range[1]);
    } else {
      if (!/^\d+$/.test(rangeText)) throw new Error("Cron values must be integers.");
      start = Number(rangeText);
      end = stepText === undefined ? start : max;
    }
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < min || end > max || start > end)
      throw new Error("Cron value is outside the supported range.");
    for (let value = start; value <= end; value += step) values.add(value);
  }
  return { values, wildcard };
}

export function validateQaSchedule(cronExpression: string, timezone: string) {
  const fields = cronExpression.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error("Schedules must use a five-field cron expression: minute hour day month weekday.");
  const parsed = fields.map((field, index) => parseField(field, fieldRanges[index].min, fieldRanges[index].max));
  try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date()); }
  catch { throw new Error("Choose a valid IANA time zone."); }
  const nextRunAt = nextQaScheduleOccurrence(cronExpression, timezone);
  if (!nextRunAt) throw new Error("The schedule has no occurrence within the next seven days.");
  return { cronExpression: fields.join(" "), timezone, nextRunAt, parsed };
}

export function nextQaScheduleOccurrence(cronExpression: string, timezone: string, from = new Date()): Date | null {
  const fields = cronExpression.trim().split(/\s+/);
  if (fields.length !== 5) return null;
  let parsed: ParsedField[];
  try { parsed = fields.map((field, index) => parseField(field, fieldRanges[index].min, fieldRanges[index].max)); }
  catch { return null; }
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      minute: "numeric",
      hour: "numeric",
      day: "numeric",
      month: "numeric",
      weekday: "short",
      hourCycle: "h23",
    });
  } catch { return null; }
  const weekdayNumbers: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const cursor = new Date(from);
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  for (let index = 0; index < 60 * 24 * 7; index += 1, cursor.setMinutes(cursor.getMinutes() + 1)) {
    const parts = Object.fromEntries(formatter.formatToParts(cursor).map((part) => [part.type, part.value]));
    const minute = Number(parts.minute);
    const hour = Number(parts.hour);
    const day = Number(parts.day);
    const month = Number(parts.month);
    const weekday = weekdayNumbers[parts.weekday];
    const dayOfMonthMatch = parsed[2].values.has(day);
    const weekdayMatch = parsed[4].values.has(weekday) || (weekday === 0 && parsed[4].values.has(7));
    const dayMatch = !parsed[2].wildcard && !parsed[4].wildcard
      ? dayOfMonthMatch || weekdayMatch
      : dayOfMonthMatch && weekdayMatch;
    if (parsed[0].values.has(minute) && parsed[1].values.has(hour) && dayMatch && parsed[3].values.has(month)) return new Date(cursor);
  }
  return null;
}
export function stableQaScheduleOccurrenceKey(scheduleId: string, occurrenceId: string): string {
  const hex = createHash("sha256").update(`${scheduleId}:${occurrenceId}`).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
