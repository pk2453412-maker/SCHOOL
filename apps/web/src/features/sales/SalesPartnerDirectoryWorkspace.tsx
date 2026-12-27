"use client";

import { PartnerVerification } from "./PartnerVerification";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin, Users } from "lucide-react";
import { Badge, Button, Card, Dialog, DialogContent, DialogTitle, EmptyState, Input } from "@arclivo/ui";
import { activePartner, usePartnerSearch } from "./partner-search";

export function SalesPartnerDirectoryWorkspace({ canManageRoles, canViewLeads }: { canManageRoles: boolean; canViewLeads: boolean }) {
  const [selected,setSelected] = useState<{userId:string;displayName:string;partnerId:string}>();
  const { query, search, data, feedback, pagination } = usePartnerSearch();
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
      <Input type="search" aria-label="Search partners" value={query} maxLength={120} onChange={(event) => search(event.target.value)}
        placeholder="Name, partner ID, phone or territory" className="min-w-0 flex-[1_1_18rem]" />
      <Button asChild variant="outline"><Link href="/admin/sales/partners/applications">Review applications</Link></Button>
      {canManageRoles && <Button asChild variant="outline"><Link href="/platform/roles">Manage access</Link></Button>}
    </div>
    <Dialog open={!!selected} onOpenChange={open=>{if(!open)setSelected(undefined);}}><DialogContent><DialogTitle>{selected?.displayName} · {selected?.partnerId}</DialogTitle>{selected && <PartnerVerification key={selected.userId} partnerId={selected.userId}/>}</DialogContent></Dialog>
    {feedback}
    {data && <>
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Users size={16} /> {data.total} {data.total === 1 ? "partner" : "partners"}</p>
      {!data.items.length ? <EmptyState title="No partners found" description={query ? "Try another partner ID, name or territory." : "Approved partners appear here after role assignment."} /> :
        <div className="grid gap-4 xl:grid-cols-2">
          {data.items.map((item) => <Card key={item.userId} className="flex min-w-0 flex-col gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 break-words">
                <p className="font-mono text-xs text-muted-foreground">{item.partnerId}</p>
                <h2 className="mt-1 font-semibold">{item.displayName}</h2>
                <p className="text-sm text-muted-foreground">{item.email ?? item.phone ?? "No contact details"}</p>
              </div>
              <Badge variant={activePartner(item) ? "success" : "warning"}>{activePartner(item) ? "Active" : "Access inactive"}</Badge>
            </div>
            <p className="flex items-center gap-2 text-sm"><MapPin className="shrink-0" size={15} />{[item.city, item.district, item.state].filter(Boolean).join(", ") || "No territory assigned"}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
              <span><strong className="tabular-nums">{item.attributedSchools}</strong> attributed schools</span>
              <Button size="sm" variant="outline" onClick={()=>setSelected(item)}>Territory &amp; KYC</Button>
              {canViewLeads && <Link className="inline-flex items-center gap-1 font-medium text-primary hover:underline" href={"/admin/sales/leads?assignedToUserId=" + item.userId}>
                View assigned leads <ArrowUpRight size={16} />
              </Link>}
            </div>
          </Card>)}
        </div>}
      {pagination}
    </>}
  </div>;
}
