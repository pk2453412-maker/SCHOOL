"use client";

import { useMemo, useState } from "react";

const panel = "mx-auto max-w-3xl rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7";
const input = "min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";

export function PartnerFinancialStatementWorkspace() {
  const today = new Date().toISOString().slice(0, 10);
  const [to, setTo] = useState(today);
  const [from, setFrom] = useState(() => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - 29);
    return date.toISOString().slice(0, 10);
  });
  const pdfHref = useMemo(() => `/api/v1/partner/statements?${new URLSearchParams({ from, to, format: "pdf" })}`, [from, to]);
  const href = useMemo(() => `/api/v1/partner/statements?${new URLSearchParams({ from, to })}`, [from, to]);
  return <main className={panel}>
    <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Sales Partner finance</p>
    <h1 className="mt-1 text-2xl font-semibold tracking-tight">Financial statements</h1>
    <p className="mt-2 text-sm text-muted-foreground">Download a CSV statement with ledger references, school labels, opening balance and closing balance. A statement can cover up to 366 days.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">From<input className={input} type="date" max={to} value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label className="grid gap-1 text-sm">To<input className={input} type="date" min={from} max={today} value={to} onChange={(event) => setTo(event.target.value)} /></label>
    </div>
    <div className="mt-5 flex flex-wrap gap-2">
      <a className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" href={href}>Download CSV statement</a>
      <a className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 text-sm font-semibold" href={pdfHref}>Download PDF statement</a>
    </div>
  </main>;
}
