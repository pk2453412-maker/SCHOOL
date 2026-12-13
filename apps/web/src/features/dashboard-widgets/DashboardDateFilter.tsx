"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button, Input, NativeSelect } from "@arclivo/ui";

export function DashboardDateFilter({
  preset,
  startIso,
  endIso,
  onApply,
}: {
  preset: string;
  startIso: string;
  endIso: string;
  onApply: (next: { dateRange: string; startDate?: string; endDate?: string }) => void;
}) {
  const [selected, setSelected] = useState(preset);
  const [customStart, setCustomStart] = useState(startIso.slice(0, 10));
  const [customEnd, setCustomEnd] = useState(endIso.slice(0, 10));

  const handlePresetChange = (value: string) => {
    setSelected(value);
    if (value !== "custom") {
      onApply({ dateRange: value });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex items-center">
        <CalendarDays aria-hidden="true" className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
        <NativeSelect
          aria-label="Filter dashboard period"
          value={selected}
          onChange={(e) => handlePresetChange(e.currentTarget.value)}
          className="h-8 w-44 pl-8 text-xs font-medium"
        >
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="this_week">This week</option>
          <option value="this_month">This month</option>
          <option value="previous_month">Previous month</option>
          <option value="current_session">Current academic session</option>
          <option value="custom">Custom date range</option>
        </NativeSelect>
      </div>

      {selected === "custom" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            type="date"
            aria-label="Start date"
            value={customStart}
            onChange={(e) => setCustomStart(e.currentTarget.value)}
            className="h-8 w-36 text-xs"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="End date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.currentTarget.value)}
            className="h-8 w-36 text-xs"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8"
            onClick={() =>
              onApply({ dateRange: "custom", startDate: customStart, endDate: customEnd })
            }
          >
            Apply
          </Button>
        </div>
      )}
    </div>
  );
}
