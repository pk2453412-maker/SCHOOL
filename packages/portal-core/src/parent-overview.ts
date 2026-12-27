/** The guardian timetable is already ordered in school time, including overrides. */
export function parentSchedule<
  T extends {
    isBreak: boolean;
    isCancelled: boolean;
    isCurrentPeriod: boolean;
    startMinute: number;
    endMinute: number;
  },
>(slots: readonly T[], minutes?: number) {
  const lessons = slots.filter((slot) => !slot.isBreak && !slot.isCancelled);
  const current = lessons.find((slot) => slot.isCurrentPeriod);
  const next = minutes == null ? undefined : lessons.find((slot) => slot.startMinute > minutes);
  const focus = current ?? next;
  const start = focus ? lessons.indexOf(focus) : Math.max(0, lessons.length - 4);
  return {
    focus,
    // Refresh at a school-time boundary, including midnight on closed days.
    refreshAfterMs:
      minutes == null
        ? undefined
        : Math.max(1, (current?.endMinute ?? next?.startMinute ?? 1440) - minutes) * 60_000,
    periods: lessons.length,
    visible: lessons.slice(start, start + 4),
    label: current
      ? "In session"
      : next
        ? "Next Class"
        : lessons.length && minutes != null
          ? "Classes finished for today"
          : "Today's Schedule",
  };
}
