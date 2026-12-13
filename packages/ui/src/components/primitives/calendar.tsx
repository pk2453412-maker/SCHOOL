"use client";

import { DayPicker, type DateRange, type DayPickerProps } from "react-day-picker";
import { cn } from "../../lib/cn";

const calendarClasses: NonNullable<DayPickerProps["classNames"]> = {
  months: "flex flex-col gap-4 sm:flex-row",
  month: "space-y-4",
  month_caption: "relative flex items-center justify-center pt-1",
  caption_label: "text-sm font-medium",
  nav: "flex items-center gap-1",
  button_previous: "absolute left-1 inline-grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
  button_next: "absolute right-1 inline-grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
  month_grid: "w-full border-collapse",
  weekdays: "flex",
  weekday: "w-9 rounded-md text-center text-[0.75rem] font-normal text-muted-foreground",
  week: "mt-1 flex w-full",
  day: "relative size-9 p-0 text-center text-sm",
  day_button: "inline-grid size-9 place-items-center rounded-md font-normal outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-selected:bg-primary aria-selected:text-primary-foreground",
  today: "font-semibold text-primary",
  selected: "bg-primary text-primary-foreground",
  outside: "text-muted-foreground opacity-50",
  disabled: "text-muted-foreground opacity-40",
  range_start: "rounded-l-md bg-primary text-primary-foreground",
  range_middle: "bg-accent text-accent-foreground",
  range_end: "rounded-r-md bg-primary text-primary-foreground",
  hidden: "invisible",
};

export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: DayPickerProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("w-fit p-3", className)}
      classNames={{ ...calendarClasses, ...classNames }}
      {...props}
    />
  );
}

export type { DateRange };
