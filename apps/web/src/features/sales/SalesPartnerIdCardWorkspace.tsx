"use client";

import Link from "next/link";
import Image from "next/image";
import { brandAssets } from "../marketing/brand/identity";
import { startTransition, useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageSkeleton } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface IdProfile { partnerId: string; referralCode: string; displayName: string; state: string | null; city: string | null; workingArea: string | null; status: string }

export function SalesPartnerIdCardWorkspace() {
  const [profile, setProfile] = useState<IdProfile | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [verification, setVerification] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await salesApiFetch<IdProfile>("/api/v1/partner/profile");
      setProfile(data);
      const result = await fetch(`/api/v1/public/partner/${encodeURIComponent(data.partnerId)}`, { cache: "no-store" });
      const body = await result.json() as { data?: { verificationStatus: string } };
      setVerification(result.ok ? body.data?.verificationStatus ?? "Unavailable" : "Unavailable");
    } catch (err) { setError(err); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);
  const verifyUrl = profile && typeof window !== "undefined" ? `${window.location.origin}/partner/verify/${encodeURIComponent(profile.partnerId)}` : "";
  useEffect(() => {
    if (!verifyUrl) return;
    let current = true;
    void QRCode.toDataURL(verifyUrl, { errorCorrectionLevel: "Q", width: 280, margin: 2 }).then((value) => { if (current) setQr(value); }).catch(() => { if (current) setQr(null); });
    return () => { current = false; };
  }, [verifyUrl]);
  if (!profile && !error) return <PageSkeleton />;
  return <div className="space-y-4">
    <SalesErrorBanner error={error} />
    {profile && <Card className="max-w-xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 bg-[#0f172a] px-5 py-4 text-white">
        <div><p className="text-lg font-bold tracking-wide">ARCLIVO</p><p className="text-xs tracking-wide text-slate-300">SALES PARTNER IDENTIFICATION</p></div>
        <Image src={brandAssets.darkSymbol} alt="" width={48} height={48} className="shrink-0" unoptimized />
      </div>
      <CardHeader className="pb-2"><div className="flex items-start justify-between gap-3"><div><CardTitle>{profile.displayName}</CardTitle><p className="mt-1 text-sm text-muted-foreground">Sales Partner · {profile.partnerId}</p></div><Badge variant={verification === "VALID" ? "success" : "warning"}>{verification ?? "Checking"}</Badge></div></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">Territory: {[profile.city, profile.workingArea, profile.state].filter(Boolean).join(", ") || "Not assigned"}</p>
        {qr && <div className="flex items-center gap-4"><Image src={qr} unoptimized width={140} height={140} alt="QR code to verify current Sales Partner status" className="rounded border bg-white p-2" /><p className="text-sm text-muted-foreground">Scan to check current account validity and authorized territory.</p></div>}
        <p className="text-xs text-muted-foreground">This card does not show a photo or fixed expiry date. Verification reflects current account status.</p>
        <div className="flex flex-wrap gap-2"><Button asChild><a href="/api/v1/partner/id-card/pdf">Download ID card PDF</a></Button><Button asChild variant="outline"><a href="/api/v1/partner/id-card/image">Download ID card image</a></Button><Button asChild variant="outline"><Link href={`/partner/verify/${encodeURIComponent(profile.partnerId)}`}>Open verification page</Link></Button></div>
      </CardContent>
    </Card>}
  </div>;
}
