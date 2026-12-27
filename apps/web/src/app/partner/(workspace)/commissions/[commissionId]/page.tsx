import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPartnerCommissionEvent } from "@/server/billing/partner-financial.service";

function rupees(value: unknown) {
  let minor = 0n;
  try { minor = BigInt(String(value ?? "0")); } catch { minor = 0n; }
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const major = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(absolute / 100n);
  return `${negative ? "−" : ""}₹${major}.${String(absolute % 100n).padStart(2, "0")}`;
}

export default async function PartnerCommissionDetailPage({ params }: { params: Promise<{ commissionId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) notFound();
  let commission: Record<string, unknown>;
  try { commission = await getPartnerCommissionEvent(actor, (await params).commissionId); }
  catch { notFound(); }
  return <PageContainer width="content" className="pa-record space-y-4">
    <Link href="/partner/commissions" className="text-sm text-primary hover:underline">← Commission history</Link>
    <PageHeader title={String(commission.event_reference)} description={`${String(commission.school_name)} · ${String(commission.kind).replaceAll("_", " ")}`} />
    <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
      <div><p className="text-sm text-muted-foreground">Status</p><p className="font-medium">{String(commission.status).replaceAll("_", " ")}</p></div>
      <div><p className="text-sm text-muted-foreground">Commission amount</p><p className="font-medium">{rupees(commission.commission_minor)}</p></div>
      <div><p className="text-sm text-muted-foreground">Eligible collected amount</p><p className="font-medium">{rupees(commission.eligible_basis_minor)}</p></div>
      <div><p className="text-sm text-muted-foreground">Applied rate</p><p className="font-medium">{(Number(commission.rate_basis_points) / 100).toFixed(2)}%</p></div>
      <div><p className="text-sm text-muted-foreground">Policy version</p><p className="font-medium">v{String(commission.policy_version)}</p></div>
      <div><p className="text-sm text-muted-foreground">Holding period ends</p><p className="font-medium">{commission.hold_until instanceof Date ? commission.hold_until.toLocaleString("en-IN") : String(commission.hold_until)}</p></div>
      <div><p className="text-sm text-muted-foreground">Source payment</p><p className="font-mono text-xs">{String(commission.payment_id)}</p></div>
      <div><p className="text-sm text-muted-foreground">Invoice</p><p className="font-mono text-xs">{String(commission.invoice_id)}</p></div>
    </CardContent></Card>
    <p className="text-xs text-muted-foreground">Commission history reflects the original school attribution and the policy version applied when the confirmed payment was recorded.</p>
  </PageContainer>;
}
