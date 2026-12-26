import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanySchoolCatalog } from "@/server/platform/school-catalog.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";
import { schoolLink } from "@/features/platform/school-links";
import { formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export default async function SchoolOnboardingQueue({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string; followUp?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const status = query.status === "DRAFT" ? "DRAFT" : query.status === "TRIAL" ? "TRIAL" : "PENDING";
  const page = Math.min(parseBillingPage(query.page), 10000);
  const followUp = query.followUp === "due" || query.followUp === "scheduled" ? query.followUp : undefined;
  try {
    const [queue, canCreate] = await Promise.all([
      getCompanySchoolCatalog(actor, { q: q || undefined, status, page, followUp }),
      authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
    ]);
    const href = (next: number, stage: string = status) => "/admin/schools/onboarding?" + new URLSearchParams({
      ...(q && { q }), status: stage, ...(followUp && { followUp }), page: String(next),
    });
    const from = href(page);
    const today = new Date().toISOString().slice(0, 10);
    const stages = { PENDING: "Pending activation", DRAFT: "Draft", TRIAL: "Trial" };
    return <PageContainer className="space-y-5">
      <PageHeader title="School onboarding" description="Review account setup and follow up with schools before activation."
        actions={<><Button asChild variant="outline"><Link href="/admin/schools">School directory</Link></Button>
          {canCreate.allowed && <Button asChild><Link href={schoolLink("/admin/schools/new", from)}>Add school</Link></Button>}</>} />
      <nav aria-label="Onboarding stage" className="school-tabs">
        {Object.entries(stages).map(([stage,label]) => <Link key={stage} href={href(0,stage)} aria-current={status === stage ? "page" : undefined}>{label}</Link>)}
      </nav>
      <Card className="school-filters"><CardContent className="p-4">
        <form key={from} className="school-quick">
          <input type="hidden" name="status" value={status} />
          <label>Find a school<Input name="q" maxLength={120} defaultValue={q} placeholder="School name, code or contact" /></label>
          <label>Follow-up<NativeSelect name="followUp" defaultValue={followUp ?? ""}>
            <option value="">All dates</option><option value="scheduled">Scheduled</option><option value="due">Due or overdue</option>
          </NativeSelect></label>
          <Button type="submit">Apply</Button>
          {(q || followUp) && <Button asChild variant="outline"><Link href={"?status=" + status}>Clear filters</Link></Button>}
        </form>
      </CardContent></Card>
      {queue.items.length ? <Card className="school-results">
        <table className="school-table">
          <thead><tr>{["School", "Owner", "Subscription", "Responsible", "Follow-up", "Review"].map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
          <tbody>{queue.items.map((row) => <tr key={row.id}>
            <th scope="row"><Link href={schoolLink("/admin/schools/" + row.id, from)}>{row.name}</Link><small>{row.code}</small></th>
            <td data-label="Owner">{row.owner || <Badge variant="outline">Owner needed</Badge>}</td>
            <td data-label="Subscription">{row.subscription?.replaceAll("_", " ") || "Pending setup"}</td>
            <td data-label="Responsible">{row.responsible || "Unassigned"}</td>
            <td data-label="Follow-up">{row.follow_up ? <div>{formatBillingDate(row.follow_up)}
              {row.follow_up <= today && <small><Badge variant={row.follow_up < today ? "destructive" : "outline"}>{row.follow_up < today ? "Overdue" : "Today"}</Badge></small>}</div> : "Not scheduled"}</td>
            <td data-label="Review"><Link prefetch={false} href={schoolLink("/admin/schools/" + row.id + "/onboarding",from)}>Open checklist →</Link></td>
          </tr>)}</tbody>
        </table>
      </Card> : <Card className="school-empty"><p>No schools match this stage and search.</p>
        {page > 0 && <Link href={href(0)}>Return to first page</Link>}</Card>}
      <nav className="school-pages" aria-label="School onboarding pages">
        <span>{queue.total.toLocaleString("en-IN")} schools · {stages[status]}</span>
        {page > 0 && <Link href={href(page - 1)}>Previous</Link>}
        {page < 10000 && (page + 1) * queue.size < queue.total && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
