"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";

type EventRow = { event: string; count: number; school?: string };
const labels: Record<string, string> = {
  DOWNLOAD_PAGE_VIEW: "Download page visits",
  ANDROID_DOWNLOAD_REQUESTED: "APK requests",
  ANDROID_TRANSFER_STARTED: "APK responses started",
  ANDROID_TRANSFER_FAILED: "APK response failures",
  IPHONE_INSTALL_PAGE_VIEW: "iPhone guide visits",
  PWA_STANDALONE_LAUNCH: "Observed standalone launches",
  FIRST_AUTHENTICATED_ACTIVATION: "First authenticated Android activations",
  UPDATE_CHECK: "Android update checks",
};

export function DownloadAnalyticsDashboard({ endpoint }: { endpoint: string }) {
  const [query, setQuery] = useState("days=30");
  const [rows, setRows] = useState<EventRow[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("30");
  useEffect(() => {
    const control = new AbortController();
    void fetch(endpoint + "?" + query, { cache: "no-store", signal: control.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "Activity data is unavailable.");
      if (!control.signal.aborted) setRows(body.data);
    }).catch(error => {
      if (!control.signal.aborted) setError(error.message);
    });
    return () => control.abort();
  }, [endpoint, query]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dates = new FormData(event.currentTarget);
    const next = filter === "custom" ? new URLSearchParams({ from: String(dates.get("from")), to: String(dates.get("to")) }).toString() : "days=" + filter;
    if (next === query && rows) return;
    setRows(null);
    setError("");
    setQuery(next);
  }

  return <Card>
    <CardHeader><CardTitle>Observed distribution activity</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label>Period (UTC)<select value={filter} onChange={event => setFilter(event.target.value)} className="block w-full rounded-md border bg-background p-2">
          <option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Custom dates</option>
        </select></label>
        {filter === "custom" && <>
          <label>From<Input name="from" type="date" required /></label>
          <label>Through<Input name="to" type="date" required /></label>
        </>}
        <Button type="submit">Apply filter</Button>
      </form>
      {error ? <p role="alert">{error}</p> : !rows ? <p role="status">Loading activity…</p> : rows.length ? <ul className="space-y-1">
        {rows.map(row => <li key={(row.school ?? "") + row.event}>{row.school ? row.school + " · " : ""}{labels[row.event] ?? row.event}: {row.count}</li>)}
      </ul> : <p>No activity was recorded in this period.</p>}
      <p className="text-sm text-muted-foreground">Installation totals are unavailable. A download response may be resumed or interrupted.</p>
    </CardContent>
  </Card>;
}
