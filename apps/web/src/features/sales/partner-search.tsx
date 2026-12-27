"use client";

import { useEffect, useState } from "react";
import { Button, Input, NativeSelect } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

type Partner = {
  userId: string; partnerId: string; displayName: string; email: string | null; phone: string | null;
  state: string | null; district: string | null; city: string | null; status: string; roleActive: boolean; attributedSchools: number;
};
type Directory = { items: Partner[]; total: number; page: number; pageSize: number };

export function activePartner(partner: Partner) {
  return partner.roleActive && partner.status === "ACTIVE";
}

export function usePartnerSearch() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: Directory; error?: unknown }>();
  const key = new URLSearchParams({ page: String(page), pageSize: "25", q: query.trim() }).toString();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const data = await salesApiFetch<Directory>("/api/v1/platform/sales/partners?" + key, { signal });
        if (!signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!signal.aborted) setResult({ key, error });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, attempt]);
  const current = result?.key === key ? result : undefined;
  const data = current?.data;
  return {
    query, data,
    search: (next: string) => { setQuery(next); setPage(0); },
    feedback: current ? <SalesErrorBanner error={current.error ?? null} onRetry={() => {
      setResult(undefined); setAttempt((value) => value + 1);
    }} /> : <p role="status" className="text-sm text-muted-foreground">Finding partners…</p>,
    pagination: data && (page > 0 || data.total > data.pageSize) && (
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Button type="button" variant="outline" size="sm" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>Page {page + 1}</span>
        <Button type="button" variant="outline" size="sm" disabled={(page + 1) * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</Button>
      </div>
    ),
  };
}

export function PartnerPicker({ currentId, pending, onAssign }: {
  currentId: string | null; pending: boolean; onAssign: (userId: string, partner: boolean) => Promise<void>;
}) {
  const { query, data, search, feedback, pagination } = usePartnerSearch();
  const [manual, setManual] = useState(false);
  const [selection, setSelection] = useState("");
  const selected = data?.items.find((item) => item.userId === selection && activePartner(item));
  const target = manual ? selection.trim() : selected?.userId;
  const eligible = !!target && currentId !== target.toLowerCase();
  return <form className="space-y-3 border-t border-border pt-4" onSubmit={(event) => {
    event.preventDefault();
    if (eligible && !pending) void onAssign(target, !manual);
  }}>
    <fieldset disabled={pending} className="grid min-w-0 gap-3">
      <legend className="mb-2 text-sm font-semibold">{currentId ? "Reassign lead" : "Assign lead"}</legend>
      <NativeSelect aria-label="Assignment method" value={manual ? "manual" : "partner"}
        onChange={(event) => { setSelection(""); setManual(event.target.value === "manual"); }}>
        <option value="partner">Sales partner</option><option value="manual">Platform representative by user ID</option>
      </NativeSelect>
      {manual ? <Input aria-label="Platform user ID" placeholder="Platform user UUID" required value={selection}
        onChange={(event) => setSelection(event.target.value)} /> : <>
        <Input type="search" maxLength={120} aria-label="Find a sales partner" placeholder="Name, partner ID or territory"
          value={query} onChange={(event) => { setSelection(""); search(event.target.value); }} />
        {feedback}
        {data && <NativeSelect required aria-label="Select a partner" value={selected?.userId ?? ""} onChange={(event) => setSelection(event.target.value)}>
          <option value="">{data.items.length ? "Choose an active partner" : "No matching partners"}</option>
          {data.items.map((item) => <option key={item.userId} value={item.userId} disabled={!activePartner(item) || item.userId === currentId}>
            {item.displayName} · {item.partnerId} {item.userId === currentId ? "(current)" : !activePartner(item) ? "(inactive)" : ""}
          </option>)}
        </NativeSelect>}
        {pagination}
      </>}
      {selected && <p className="text-xs text-muted-foreground">{[selected.displayName, selected.city, selected.state].filter(Boolean).join(" · ")}</p>}
      <Button type="submit" disabled={!eligible || pending} loading={pending} size="sm">{currentId ? "Confirm reassignment" : "Assign lead"}</Button>
    </fieldset>
  </form>;
}
