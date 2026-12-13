"use client";

import { format } from "date-fns";
import { CalendarDays } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { useState } from "react";
import { Button } from "../button";
import { Calendar } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export interface DatePickerProps {
  value?: Date;
  onChange?(date: Date | undefined): void;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
  "aria-describedby"?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  disabled,
  label,
  "aria-describedby": describedBy,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          aria-label={label}
          aria-describedby={describedBy}
          className="w-full justify-start text-left font-normal"
          leadingIcon={<CalendarDays aria-hidden="true" size={16} />}
        >
          {value ? format(value, "PPP") : <span className="text-muted-foreground">{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={value}
          onSelect={(date) => {
            onChange?.(date);
            if (date) setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export interface DateRangePickerProps {
  value?: DateRange;
  onChange?(range: DateRange | undefined): void;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
  "aria-describedby"?: string;
}

export function DateRangePicker({
  value,
  onChange,
  placeholder = "Select date range",
  disabled,
  label: accessibleLabel,
  "aria-describedby": describedBy,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const displayLabel =
    value?.from && value.to
      ? `${format(value.from, "MMM d, yyyy")} – ${format(value.to, "MMM d, yyyy")}`
      : value?.from
        ? format(value.from, "MMM d, yyyy")
        : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          aria-label={accessibleLabel ?? displayLabel}
          aria-describedby={describedBy}
          className="w-full justify-start text-left font-normal"
          leadingIcon={<CalendarDays aria-hidden="true" size={16} />}
        >
          <span className={value?.from ? undefined : "text-muted-foreground"}>{displayLabel}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="range"
          selected={value}
          onSelect={(range) => {
            onChange?.(range);
            if (range?.from && range.to) setOpen(false);
          }}
          numberOfMonths={2}
        />
      </PopoverContent>
    </Popover>
  );
}
