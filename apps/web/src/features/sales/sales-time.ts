// CRM dates use the same calendar as partner targets and reports.
export function salesDay(value: Date | string = new Date()) {
  return new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 10);
}
export function salesDayBounds(value: Date = new Date()) {
  const startOfToday = new Date(salesDay(value) + "T00:00:00+05:30");
  const endOfToday = new Date(startOfToday.getTime() + 86400000 - 1);
  return { startOfToday, endOfToday };
}
export function salesInstant(local: string) {
  return new Date((local.length === 10 ? local + "T00:00" : local) + "+05:30").toISOString();
}
