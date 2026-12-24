export const periodLabels = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "Current month",
  previousMonth: "Previous month",
  financialYear: "Current financial year",
  custom: "Custom range",
} as const;

type Period = keyof typeof periodLabels;
export type ReportingPeriod = ReturnType<typeof getReportingPeriod>;
const day = 86_400_000;

function dateFromInput(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01") return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function getReportingPeriod(params: { period?: string; from?: string; to?: string; group?: string }, now = new Date()) {
  const utc = (year: number, month: number, date = 1) => new Date(Date.UTC(year, month, date));
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const today = utc(year, month, now.getUTCDate());
  const tomorrow = new Date(today.getTime() + day);
  const shift = (value: Date, days: number) => new Date(value.getTime() + days * day);
  const preset = params.period && Object.hasOwn(periodLabels, params.period) ? params.period as Period : "30d";
  let start = shift(tomorrow, -30);
  let end = tomorrow;
  let error = "";
  switch (preset) {
    case "today": start = today; break;
    case "yesterday": start = shift(today, -1); end = today; break;
    case "7d": start = shift(tomorrow, -7); break;
    case "month": start = utc(year, month); break;
    case "previousMonth": start = utc(year, month - 1); end = utc(year, month); break;
    case "financialYear": start = utc(month >= 3 ? year : year - 1, 3); break;
    case "custom": {
      const from = dateFromInput(params.from);
      const to = dateFromInput(params.to);
      if (!from || !to || from > to || to > today || to.getTime() - from.getTime() >= 366 * day) {
        error = "Use a valid date range of up to 366 days ending today or earlier. Showing the last 30 days.";
      } else {
        start = from;
        end = shift(to, 1);
      }
      break;
    }
  }
  const days = (end.getTime() - start.getTime()) / day;
  const group = params.group === "day" || params.group === "week" || params.group === "month" || params.group === "year"
    ? params.group : days > 90 ? "month" : days > 35 ? "week" : "day";
  return { preset: error ? "30d" as const : preset, start, end, previousStart: shift(start, -days), today, tomorrow, now, group, error };
}


export function reportingBuckets(range: ReportingPeriod) {
  const start = new Date(range.start);
  if (range.group === "year") start.setUTCMonth(0, 1);
  if (range.group === "month") start.setUTCDate(1);
  if (range.group === "week") start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  const buckets: string[] = [];
  for (const date = start; date < range.end;) {
    buckets.push(date.toISOString().slice(0, 10));
    if (range.group === "year") date.setUTCFullYear(date.getUTCFullYear() + 1);
    else if (range.group === "month") date.setUTCMonth(date.getUTCMonth() + 1);
    else date.setUTCDate(date.getUTCDate() + (range.group === "week" ? 7 : 1));
  }
  return buckets;
}
