import type { AnalyticsDatePreset } from "../types/index.js";

export interface ResolvedAnalyticsDateWindow {
  preset: AnalyticsDatePreset;
  startUtc: Date;
  endUtc: Date;
  label: string;
}

function getZonedYmd(date: Date, timezone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  });
  const parts = fmt.formatToParts(date);
  const val = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  const wdMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return {
    year: Number(val("year")),
    month: Number(val("month")),
    day: Number(val("day")),
    weekday: wdMap[val("weekday")] ?? 1,
  };
}

export function resolveAnalyticsDateWindow(input: {
  preset: AnalyticsDatePreset;
  timezone?: string;
  now?: Date;
  financialYearRange?: { start: Date; end: Date } | null;
  academicSessionRange?: { start: Date; end: Date } | null;
  customRange?: { fromIso: string; toIso: string } | null;
}): ResolvedAnalyticsDateWindow {
  const now = input.now ?? new Date();
  const tz = input.timezone || "Asia/Kolkata";
  const { year, month, day, weekday } = getZonedYmd(now, tz);
  const dayStart = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  const dayEnd = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));

  switch (input.preset) {
    case "today":
      return { preset: "today", startUtc: dayStart(year, month, day), endUtc: dayEnd(year, month, day), label: "Today" };
    case "yesterday": {
      const d = new Date(Date.UTC(year, month - 1, day - 1));
      return {
        preset: "yesterday",
        startUtc: dayStart(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
        endUtc: dayEnd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
        label: "Yesterday",
      };
    }
    case "current_week": {
      const monday = new Date(Date.UTC(year, month - 1, day - (weekday - 1)));
      return {
        preset: "current_week",
        startUtc: dayStart(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate()),
        endUtc: dayEnd(year, month, day),
        label: "Current Week",
      };
    }
    case "previous_week": {
      const mondayPrev = new Date(Date.UTC(year, month - 1, day - (weekday - 1) - 7));
      const sundayPrev = new Date(Date.UTC(mondayPrev.getUTCFullYear(), mondayPrev.getUTCMonth(), mondayPrev.getUTCDate() + 6));
      return {
        preset: "previous_week",
        startUtc: dayStart(mondayPrev.getUTCFullYear(), mondayPrev.getUTCMonth() + 1, mondayPrev.getUTCDate()),
        endUtc: dayEnd(sundayPrev.getUTCFullYear(), sundayPrev.getUTCMonth() + 1, sundayPrev.getUTCDate()),
        label: "Previous Week",
      };
    }
    case "previous_month": {
      const s = new Date(Date.UTC(year, month - 2, 1));
      const e = new Date(Date.UTC(year, month - 1, 0));
      return {
        preset: "previous_month",
        startUtc: dayStart(s.getUTCFullYear(), s.getUTCMonth() + 1, 1),
        endUtc: dayEnd(e.getUTCFullYear(), e.getUTCMonth() + 1, e.getUTCDate()),
        label: "Previous Month",
      };
    }
    case "current_quarter": {
      const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      return {
        preset: "current_quarter",
        startUtc: dayStart(year, qStartMonth, 1),
        endUtc: dayEnd(year, month, day),
        label: "Current Quarter",
      };
    }
    case "financial_year": {
      if (input.financialYearRange) {
        return {
          preset: "financial_year",
          startUtc: input.financialYearRange.start,
          endUtc: input.financialYearRange.end,
          label: "Active Financial Year",
        };
      }
      // India/Standard Apr-Mar fallback when FY record omitted in dry validation
      const fyYear = month >= 4 ? year : year - 1;
      return {
        preset: "financial_year",
        startUtc: dayStart(fyYear, 4, 1),
        endUtc: dayEnd(fyYear + 1, 3, 31),
        label: `FY ${fyYear}-${String((fyYear + 1) % 100).padStart(2, "0")}`,
      };
    }
    case "academic_session": {
      if (input.academicSessionRange) {
        return {
          preset: "academic_session",
          startUtc: input.academicSessionRange.start,
          endUtc: input.academicSessionRange.end,
          label: "Active Academic Session",
        };
      }
      return { preset: "academic_session", startUtc: dayStart(year, 1, 1), endUtc: dayEnd(year, 12, 31), label: "Academic Session" };
    }
    case "custom": {
      if (!input.customRange) {
        throw new Error("Custom date preset requires explicit fromIso and toIso bounds.");
      }
      const s = new Date(input.customRange.fromIso);
      const e = new Date(input.customRange.toIso);
      if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
        throw new Error("Invalid custom date range.");
      }
      if (e.getTime() - s.getTime() > 731 * 86_400_000) {
        throw new Error("Custom date range cannot exceed 24 months.");
      }
      return { preset: "custom", startUtc: s, endUtc: e, label: `${s.toISOString().slice(0, 10)} to ${e.toISOString().slice(0, 10)}` };
    }
    case "current_month":
    default:
      return {
        preset: "current_month",
        startUtc: dayStart(year, month, 1),
        endUtc: dayEnd(year, month, day),
        label: "Current Month",
      };
  }
}
