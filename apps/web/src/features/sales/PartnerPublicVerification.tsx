"use client";

import { useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, PageSkeleton } from "@arclivo/ui";

interface Identity { partnerId: string; displayName: string; territory: string; verificationStatus: string }

export function PartnerPublicVerification({ partnerId }: { partnerId: string }) {
  const [data, setData] = useState<Identity | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch(`/api/v1/public/partner/${encodeURIComponent(partnerId)}`, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) { if (active) setMissing(true); return; }
      const result = await response.json() as { data: Identity };
      if (active) setData(result.data);
    }).catch(() => { if (active) setMissing(true); });
    return () => { active = false; };
  }, [partnerId]);
  if (!data && !missing) return <PageSkeleton />;
  if (missing || !data) return <Card><CardHeader><CardTitle>Partner identity unavailable</CardTitle></CardHeader><CardContent>This ID could not be verified.</CardContent></Card>;
  const valid = data.verificationStatus === "VALID";
  return <Card><CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>Sales Partner verification</CardTitle><Badge variant={valid ? "success" : "destructive"}>{valid ? "Valid" : data.verificationStatus}</Badge></div></CardHeader><CardContent className="space-y-3 text-sm">
    <p className="text-xl font-semibold">{data.displayName}</p>
    <p className="font-mono">{data.partnerId}</p>
    {data.territory && <p>Authorized territory: {data.territory}</p>}
    <p className="text-xs text-muted-foreground">This page shows the partner account’s current verification status.</p>
  </CardContent></Card>;
}
