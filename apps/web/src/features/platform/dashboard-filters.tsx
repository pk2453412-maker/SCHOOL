"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button, NativeSelect } from "@arclivo/ui";
import { periodLabels } from "./reporting-period";

export function DashboardFilters({ preset, group, from, to, today, keep }: {
  preset: keyof typeof periodLabels;
  group: string;
  from: string;
  to: string;
  today: string;
  keep: [string, string][];
}) {
  const [custom, setCustom] = useState(preset === "custom");
  return <form className="dashboard-period" action="/admin">
    {keep.map(([key, value]) => <input key={key} name={key} type="hidden" value={value} />)}
    <label className="relative">
      <CalendarDays size={15} aria-hidden className="pointer-events-none absolute left-3 top-2.5 text-muted-foreground" />
      <NativeSelect className="pl-9" name="period" aria-label="Reporting period" defaultValue={preset}
        onChange={(event) => setCustom(event.target.value === "custom")}>
        {Object.entries(periodLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </NativeSelect>
    </label>
    {custom && <>
      <label>From <input type="date" name="from" defaultValue={from} min="1900-01-01" max={today} required /></label>
      <label>To <input type="date" name="to" defaultValue={to} min="1900-01-01" max={today} required /></label>
    </>}
    <NativeSelect name="group" aria-label="Chart interval" defaultValue={group}>
      <option value="">Auto interval</option>
      <option value="day">Daily</option><option value="week">Weekly</option>
      <option value="month">Monthly</option><option value="year">Yearly</option>
    </NativeSelect>
    <Button type="submit">Apply</Button>
  </form>;
}
