"use client";

import { useState } from "react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input, NativeSelect } from "@arclivo/ui";
import { salesApiFetch } from "./sales-ui-helpers";

type Plan = { code: string; name: string; billingCycles: string[] };

export function SalesQuote({ leadId, students, refresh }: { leadId: string; students: number | null; refresh: () => Promise<void> }) {
  const [open,setOpen] = useState(false);
  const [plans,setPlans] = useState<Plan[]>([]);
  const [code,setCode] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function show() {
    setOpen(true);
    setBusy(true);
    setError("");
    try {
      const catalog = await salesApiFetch<{plans:Plan[]}>("/api/v1/public/plans");
      setPlans(catalog.plans);
      setCode(catalog.plans[0]?.code || "");
      if (!catalog.plans.length) setError("No published plans are available. Contact your administrator for pricing.");
    } catch { setError("Unable to load approved pricing."); }
    finally { setBusy(false); }
  }
  return <>
    <Button size="sm" variant="outline" onClick={() => void show()}>Quotation</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent>
      <DialogHeader><DialogTitle>School quotation</DialogTitle></DialogHeader>
      <form className="grid gap-4 text-sm" onSubmit={async event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
          const res = await fetch("/api/v1/platform/sales/quotes",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({leadId,code,cycle:form.get("cycle"), students:Number(form.get("students")),coupon:form.get("coupon")}),
          });
          if (!res.ok || !res.headers.get("content-type")?.includes("application/pdf")) {
            const failure = await res.json().catch(()=>null);
            throw new Error(failure?.error?.message || "Could not generate quotation.");
          }
          const link = document.createElement("a");
          link.href = URL.createObjectURL(await res.blob());
          link.download = res.headers.get("content-disposition")?.split("filename=")[1] || "quotation.pdf";
          link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),30000);
          setOpen(false);
          await refresh();
        } catch (err) { setError(err instanceof Error ? err.message : "Unable to generate quotation."); }
        finally { setBusy(false); }
      }}>
        <label>Published plan<NativeSelect value={code} required onChange={e=>setCode(e.target.value)}>{plans.map(plan=><option key={plan.code} value={plan.code}>{plan.name}</option>)}</NativeSelect></label>
        <label>Billing cycle<NativeSelect key={code} required name="cycle">{plans.find(plan=>plan.code===code)?.billingCycles.map(cycle=><option key={cycle} value={cycle}>{cycle.replaceAll("_"," ")}</option>)}</NativeSelect></label>
        <label>Students<Input type="number" min={1} max={100000} required name="students" defaultValue={students ?? ""} /></label>
        <label>Coupon (optional)<Input name="coupon" maxLength={64} /></label>
        <p className="text-muted-foreground">The PDF is an estimate before taxes. Discounts are rechecked at invoicing.</p>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button type="submit" disabled={!code || busy}>Download quotation PDF</Button>
      </form>
    </DialogContent></Dialog>
  </>;
}
