"use client";

import { useEffect, useState } from "react";
import { Input, NativeSelect, Button } from "@arclivo/ui";
import { salesApiFetch } from "./sales-ui-helpers";

type Row = { id: string; schoolName: string; city: string; referenceCode: string };
export function SalesLeadPicker({ value, change, handoff = false }: { value: string; change: (id:string)=>void; handoff?:boolean }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [data,setData] = useState<{items:Row[];total:number} | null>(null);
  const [error,setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q, page:String(page), pageSize:"25", handoff: handoff ? "1":"0" });
        setData(await salesApiFetch<{items:Row[];total:number}>("/api/v1/platform/sales/leads?" + params,{signal:controller.signal}));
        setError(false);
      } catch { if (!controller.signal.aborted) setError(true); }
    },200);
    return () => {clearTimeout(timer);controller.abort();};
  }, [q,page,handoff]);
  function go(next:number) { change(""); setPage(next); setData(null); }
  return <div className="grid gap-2">
    <Input aria-label="Find lead" placeholder="Search by school, phone or city" value={q} onChange={e=>{go(0);setQ(e.target.value);}} />
    <NativeSelect aria-label="School lead" required value={value} onChange={e=>change(e.target.value)}>
      <option value="">{!data ? "Loading…" : data.total ? "Choose school" : "No matching schools"}</option>
      {data?.items.map(row=><option key={row.id} value={row.id}>{row.schoolName} · {row.city} · {row.referenceCode}</option>)}
    </NativeSelect>
    {error && <p role="alert">Could not load leads. Change the search to retry.</p>}
    {data && data.total > 25 && <div className="flex justify-between">
      <Button size="sm" type="button" variant="outline" disabled={!page} onClick={()=>go(page-1)}>Previous</Button>
      <Button size="sm" type="button" variant="outline" disabled={(page+1)*25 >= data.total} onClick={()=>go(page+1)}>Next</Button>
    </div>}
  </div>;
}
