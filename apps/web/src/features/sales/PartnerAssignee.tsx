"use client";
import { useEffect, useState } from "react";
import { Input, NativeSelect } from "@arclivo/ui";
import { salesApiFetch } from "./sales-ui-helpers";

type Partner = { userId: string; displayName: string; partnerId: string; city: string | null; roleActive: boolean; status: string };
export function PartnerAssignee({ value, change }: { value: string; change: (id: string) => void }) {
  const [query,setQuery] = useState("");
  const [rows,setRows] = useState<Partner[]>([]);
  const [error,setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await salesApiFetch<{items:Partner[]}>("/api/v1/platform/sales/partners?pageSize=50&q=" + encodeURIComponent(query), {signal:controller.signal});
        setRows(result.items.filter(p=>p.roleActive && p.status==="ACTIVE"));
        setError(false);
      } catch { if (!controller.signal.aborted) setError(true); }
    },200);
    return () => {clearTimeout(timer);controller.abort();};
  },[query]);
  return <div className="grid min-w-0 flex-1 gap-2">
    <Input id="lead-assignee-input" placeholder="Partner name, ID or territory" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);change("");setRows([]);}} />
    {error && <p role="alert">Partner directory unavailable.</p>}
    <NativeSelect required aria-label="Select partner" value={value} onChange={e=>change(e.target.value)}>
      <option value="">Select partner</option>{rows.map(p=><option key={p.userId} value={p.userId}>{p.displayName} · {p.partnerId} · {p.city}</option>)}
    </NativeSelect>
  </div>;
}
