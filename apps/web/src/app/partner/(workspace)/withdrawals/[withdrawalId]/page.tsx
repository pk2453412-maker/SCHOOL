import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPartnerWithdrawalDetail } from "@/server/billing/partner-financial.service";

function rupees(value: unknown) {
  let minor = 0n;
  try { minor = BigInt(String(value ?? "0")); } catch { minor = 0n; }
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const major = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(absolute / 100n);
  return `${negative ? "−" : ""}₹${major}.${String(absolute % 100n).padStart(2, "0")}`;
}

export default async function PartnerWithdrawalDetailPage({ params }: { params: Promise<{ withdrawalId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) notFound();
  let request: Record<string, unknown>;
  try { request = await getPartnerWithdrawalDetail(actor, (await params).withdrawalId); }
  catch { notFound(); }
  const destination = request.paymentDestination as Record<string, unknown> | undefined;
  const attempts = Array.isArray(request.payout_attempts) ? request.payout_attempts as Array<Record<string, unknown>> : [];
  return <PageContainer width="content" className="pa-record space-y-4">
    <Link href="/partner/withdrawals" className="text-sm text-primary hover:underline">← Withdrawal history</Link>
    <PageHeader title={String(request.request_reference)} description={`${rupees(request.amount_minor)} · ${String(request.status).replaceAll("_", " ")}`} />
    <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
      <div><p className="text-sm text-muted-foreground">Requested</p><p className="font-medium">{request.requested_at instanceof Date ? request.requested_at.toLocaleString("en-IN") : String(request.requested_at)}</p></div>
      <div><p className="text-sm text-muted-foreground">Payout destination</p><p className="font-medium">{String(destination?.methodType)} · {String(destination?.beneficiaryName)} · {String(destination?.maskedDestination)}</p></div>
      <div><p className="text-sm text-muted-foreground">Approved</p><p className="font-medium">{request.approved_at instanceof Date ? request.approved_at.toLocaleString("en-IN") : "Awaiting review"}</p></div>
      <div><p className="text-sm text-muted-foreground">Transfer reference</p><p className="font-mono text-sm">{String(request.settlement_reference ?? "Not confirmed")}</p></div>
      {typeof request.reason === "string" && request.reason.trim().length > 0 && <div className="sm:col-span-2"><p className="text-sm text-muted-foreground">Review note</p><p className="font-medium">{request.reason}</p></div>}
    </CardContent></Card>
    <section className="rounded-2xl border border-border bg-card p-4"><h2 className="font-semibold">Payout attempts</h2>{attempts.length ? <ul className="mt-3 divide-y divide-border">{attempts.map((attempt) => <li key={String(attempt.id)} className="py-3 text-sm"><p className="font-medium">Attempt {String(attempt.attemptNumber)} · {String(attempt.status)}</p><p className="mt-1 text-xs text-muted-foreground">{String(attempt.transferReference ?? "No transfer reference")} · {String(attempt.reason ?? "No note")}</p></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No payout attempt has started.</p>}</section>
    {request.status === "PAID" && <a className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 text-sm font-medium" href={`/api/v1/partner/withdrawals/${String(request.id)}/receipt`}>Download payout receipt</a>}
  </PageContainer>;
}
