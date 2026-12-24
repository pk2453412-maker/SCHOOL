import Link from "next/link";
import { z } from "zod";
import { AccessDeniedState, Badge, Button, Card, CardContent, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listAttributedPartnerSchools, partnerSchoolStatuses } from "@/server/marketing/sales-partner-schools.service";
import { formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

const labels = { TRIALING: "Trial", ACTIVE: "Active", PENDING_PAYMENT: "Payment pending", RENEWING: "Upcoming renewal", EXPIRED: "Expired", SUSPENDED: "Suspended" };
export default async function PartnerSchoolsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = z.enum(partnerSchoolStatuses).safeParse(query.status).data;
  const result = await listAttributedPartnerSchools(actor, { q, status, page: Math.min(10000, parseBillingPage(query.page)) });
  const href = (page: number) => "?" + new URLSearchParams({ q, status: status ?? "", page: String(page) });
  return <PageContainer className="space-y-4">
    <PageHeader title="My schools" description="School onboarding, subscriptions and renewals attributed to your partner account." />
    <form className="flex flex-wrap items-end gap-3">
      <label className="grid flex-1 gap-1 text-sm">Find a school<Input name="q" defaultValue={q} maxLength={100} /></label>
      <label className="grid gap-1 text-sm">Status<NativeSelect name="status" defaultValue={status ?? ""}>
        <option value="">All schools</option>{partnerSchoolStatuses.map((key) => <option key={key} value={key}>{labels[key]}</option>)}
      </NativeSelect></label>
      <Button size="sm" type="submit">Apply</Button>
    </form>
    {result.items.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {result.items.map((school) => <Card key={school.school_id}><CardContent className="space-y-2">
        <h2 className="font-semibold"><Link href={`/partner/schools/${school.school_id}`} className="hover:text-primary hover:underline">{school.school_name}</Link></h2>
        <p className="text-sm text-muted-foreground">{[school.school_code, school.location].filter(Boolean).join(" · ")}</p>
        <Badge variant="outline">{school.lifecycle === "SUSPENDED" ? "Suspended" : (school.subscription_status ?? "Subscription pending").replaceAll("_", " ")}</Badge>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt>Plan</dt><dd className="text-muted-foreground">{school.plan_name || "Pending"}</dd></div>
          <div><dt>Attributed</dt><dd className="text-muted-foreground">{formatBillingDate(school.attributed_at)}</dd></div>
          {school.renewal_at && <div><dt>Renewal</dt><dd className="text-muted-foreground">{formatBillingDate(school.renewal_at)}</dd></div>}
        </dl>
      </CardContent></Card>)}
    </div> : <Card><CardContent className="space-y-2"><p>No attributed schools match this view.</p>
      <Link className="text-sm text-primary hover:underline" href="/partner/onboarding">Review school onboarding</Link></CardContent></Card>}
    <nav aria-label="My schools pages" className="flex gap-4 text-sm text-primary">
      {result.page > 0 && <Link href={href(result.page - 1)}>Previous</Link>}
      {BigInt((result.page + 1) * result.size) < result.total && <Link href={href(result.page + 1)}>Next</Link>}
    </nav>
  </PageContainer>;
}
