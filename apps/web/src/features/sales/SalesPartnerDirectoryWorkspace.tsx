"use client";

import { PartnerVerification } from "./PartnerVerification";
import { Dialog,DialogContent,DialogTitle } from "@arclivo/ui";
import Link from "next/link";
import { startTransition, useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, DataTable, Input, type DataTableProps } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface PartnerItem {
  userId: string; partnerId: string; displayName: string; email: string | null; phone: string | null;
  state: string | null; district: string | null; city: string | null; status: string; roleActive: boolean; attributedSchools: number;
}
interface DirectoryResponse { items: PartnerItem[]; total: number; page: number; pageSize: number }

export function SalesPartnerDirectoryWorkspace() {
  const [selected,setSelected] = useState<PartnerItem>();
  const [data, setData] = useState<DirectoryResponse | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const params = new URLSearchParams({ page: String(page), pageSize: "25" });
    if (q.trim()) params.set("q", q.trim());
    try { setData(await salesApiFetch<DirectoryResponse>(`/api/v1/platform/sales/partners?${params}`)); }
    catch (err) { setError(err); }
    finally { setLoading(false); }
  }, [page, q]);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);
  const columns: DataTableProps<PartnerItem>["columns"] = [
    { accessorKey: "partnerId", header: "Partner ID", cell: ({ row }) => <span className="font-mono text-xs">{row.original.partnerId}</span> },
    { accessorKey: "displayName", header: "Partner", cell: ({ row }) => <div><p className="font-medium">{row.original.displayName}</p><p className="text-xs text-muted-foreground">{row.original.email ?? "Email unavailable"}</p></div> },
    { id: "territory", header: "Territory", cell: ({ row }) => [row.original.city, row.original.district, row.original.state].filter(Boolean).join(", ") || "Not set" },
    { id: "access", header: "Workspace access", cell: ({ row }) => <Badge variant={row.original.roleActive && row.original.status === "ACTIVE" ? "success" : "warning"}>{row.original.roleActive && row.original.status === "ACTIVE" ? "Active" : "Revoked or suspended"}</Badge> },
    { accessorKey: "attributedSchools", header: "Attributed schools" },
    { id:"review",header:"Review",cell: ({row})=><Button size="sm" variant="outline" onClick={()=>setSelected(row.original)}>Territory &amp; KYC</Button> },
    { id: "manage", header: "Admin", cell: () => <Link className="text-sm text-primary hover:underline" href="/platform/roles">Manage platform access</Link> },
  ];
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3"><Input aria-label="Search partners" value={q} onChange={(event) => { setQ(event.target.value); setPage(0); }} placeholder="Search name, Partner ID, phone or territory" className="max-w-md" /><Button asChild variant="outline"><Link href="/admin/sales/partners/applications">Review applications</Link></Button><Button asChild variant="outline"><Link href="/platform/roles">Manage access</Link></Button></div>
    <Dialog open={!!selected} onOpenChange={open=>{if(!open)setSelected(undefined);}}><DialogContent><DialogTitle>{selected?.displayName} · {selected?.partnerId}</DialogTitle>{selected && <PartnerVerification key={selected.userId} partnerId={selected.userId}/>}</DialogContent></Dialog>
    <SalesErrorBanner error={error} />
    <Card><CardContent className="p-0"><DataTable columns={columns} data={data?.items ?? []} loading={loading} showSearch={false} initialPageSize={25} pageSizeOptions={[25]} emptyTitle="No Sales Partners found" emptyDescription="Approved users appear here after Admin assigns the Sales Partner role." /></CardContent></Card>
    <div className="flex items-center justify-between text-sm"><span>{data?.total ?? 0} partner(s)</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 0 || loading} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={!data || (page + 1) * data.pageSize >= data.total || loading} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div>
  </div>;
}
