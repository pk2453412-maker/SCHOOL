"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageSkeleton } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface ReferralSummary {
  referralCode: string;
  applications: { submitted: number; underReview: number; approved: number; rejected: number };
  schoolInquiries: number;
  convertedSchools: number;
  attributedSchools: number;
}

export function SalesPartnerReferralsWorkspace() {
  const [data, setData] = useState<ReferralSummary | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setError(null);
    try { setData(await salesApiFetch<ReferralSummary>("/api/v1/partner/referrals")); }
    catch (err) { setError(err); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);
  const url = data && typeof window !== "undefined" ? `${window.location.origin}/book-demo?ref=${encodeURIComponent(data.referralCode)}` : "";
  useEffect(() => {
    if (!url) return;
    let current = true;
    void QRCode.toDataURL(url, { errorCorrectionLevel: "Q", margin: 2, width: 280 }).then((value) => { if (current) setQr(value); }).catch(() => { if (current) setQr(null); });
    return () => { current = false; };
  }, [url]);
  async function copyLink() {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); setMessage("Referral link copied."); }
    catch { setMessage("Copy failed. Select and copy the referral link below."); }
  }
  async function shareLink() {
    if (!url) return;
    if (navigator.share) {
      try { await navigator.share({ title: "Book an Arclivo school consultation", url }); }
      catch { /* A user can dismiss the native share sheet. */ }
    } else await copyLink();
  }
  if (!data && !error) return <PageSkeleton />;
  return <div className="space-y-4">
    <SalesErrorBanner error={error} />
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    {data && <>
      <Card><CardHeader><CardTitle>Your partner referral</CardTitle></CardHeader><CardContent className="space-y-4">
        <div><p className="text-xs text-muted-foreground">Referral code</p><p className="font-mono text-lg font-semibold">{data.referralCode}</p></div>
        <label className="grid gap-1 text-sm"><span>School consultation referral link</span><input readOnly value={url} onFocus={(event) => event.target.select()} className="min-h-10 rounded-md border border-input bg-background px-3" /></label>
        <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => void copyLink()}>Copy link</Button><Button type="button" variant="outline" onClick={() => void shareLink()}>Share link</Button>{qr && <a className="inline-flex min-h-10 items-center rounded-md border px-4 text-sm font-medium" href={qr} download={`arclivo-referral-${data.referralCode}.png`}>Download QR</a>}</div>
        {qr && <Image src={qr} unoptimized alt="QR code for this partner referral link" width={180} height={180} className="rounded border bg-white p-2" />}
        <p className="text-xs text-muted-foreground">This link assigns submitted school consultations to you and preserves the original partner attribution through conversion. Link visits are not counted. Partner recruitment applications use the same code and are shown separately.</p>
      </CardContent></Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["School inquiries", data.schoolInquiries], ["Converted schools", data.convertedSchools], ["Attributed schools", data.attributedSchools], ["Recruitment applications", data.applications.submitted]].map(([label, value]) => <Card key={String(label)}><CardContent className="space-y-2 p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums">{value}</p></CardContent></Card>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[["Applications under review", data.applications.underReview], ["Applications approved", data.applications.approved], ["Applications rejected", data.applications.rejected]].map(([label, value]) => <Card key={String(label)}><CardContent className="space-y-2 p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-xl font-semibold tabular-nums">{value}</p></CardContent></Card>)}
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Badge variant="outline">Privacy</Badge>Only aggregate application, inquiry and attributed-school counts appear here.</div>
    </>}
  </div>;
}
