/**
 * Shared local clock & ISO-week date helpers for Parent, Teacher, and Dashboard workspaces.
 */
export function getLocalClockInTimezone(timezone: string, referenceDate = new Date()) {
  try {
    const dateFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const timeFmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const dateIso = dateFmt.format(referenceDate);
    const timeStr = timeFmt.format(referenceDate);
    const [hh, mm] = timeStr.split(":").map(Number);
    const weekday = new Date(`${dateIso}T12:00:00Z`).getUTCDay();
    return {
      dateIso,
      monthIso: dateIso.slice(0, 7),
      timeStr,
      minutesOfDay: (hh ?? 0) * 60 + (mm ?? 0),
      weekday,
    };
  } catch {
    const dateIso = referenceDate.toISOString().slice(0, 10);
    const minutesOfDay = referenceDate.getUTCHours() * 60 + referenceDate.getUTCMinutes();
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      dateIso,
      monthIso: dateIso.slice(0, 7),
      timeStr: `${pad(Math.floor(minutesOfDay / 60))}:${pad(minutesOfDay % 60)}`,
      minutesOfDay,
      weekday: referenceDate.getUTCDay(),
    };
  }
}

export function getIsoWeekRange(dateIso: string): {
  targetDate: Date;
  weekday: number;
  weekStart: Date;
  weekEnd: Date;
} {
  const targetDate = new Date(`${dateIso}T00:00:00.000Z`);
  const weekday = targetDate.getUTCDay();
  const weekStart = new Date(targetDate);
  const diffToMon = weekday === 0 ? -6 : 1 - weekday;
  weekStart.setUTCDate(weekStart.getUTCDate() + diffToMon);
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  return { targetDate, weekday, weekStart, weekEnd };
}
