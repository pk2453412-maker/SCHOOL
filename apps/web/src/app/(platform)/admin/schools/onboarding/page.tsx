import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanySchoolCatalog } from "@/server/platform/school-catalog.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";
import { parseBillingPage } from "@/features/platform/billing-format";

export default async function SchoolOnboardingQueue({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const status = query.status === "DRAFT" ? "DRAFT" : query.status === "TRIAL" ? "TRIAL" : "PENDING";
  const page = Math.min(parseBillingPage(query.page), 10000);
  try {
    const [queue, canCreate] = await Promise.all([
      getCompanySchoolCatalog(actor, { q: q || undefined, status, page }),
      authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
    ]);
    const href = (next: number) => "?" + new URLSearchParams({ q, status, page: String(next) });
    return <PageContainer className="space-y-4">
      <PageHeader title="School onboarding" description="Review school setup, assign follow-up and check readiness for activation."
        actions={canCreate.allowed && <Button asChild><Link href="/admin/schools/new">Add school</Link></Button>} />
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Find a school<Input name="q" maxLength={120} defaultValue={q} /></label>
        <label className="grid gap-1 text-sm">Stage<NativeSelect name="status" defaultValue={status}>
          <option value="PENDING">Pending activation</option><option value="DRAFT">Draft</option><option value="TRIAL">Trial</option>
        </NativeSelect></label>
        <Button type="submit">Apply</Button>
      </form>
      <Card><CardContent className="overflow-x-auto">{queue.items.length ? <table className="w-full min-w-[43rem] text-left text-sm">
        <thead><tr className="border-b border-border">{["School", "Owner", "Subscription", "Responsible", "Follow-up", "Checklist"].map((heading) => <th key={heading} className="p-2" scope="col">{heading}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{queue.items.map((row) => <tr key={row.id}>
          <td className="p-2"><p className="font-medium">{row.name}</p><p className="text-xs text-muted-foreground">{row.code}</p></td>
          <td className="p-2">{row.owner || <Badge variant="outline">Owner needed</Badge>}</td>
          <td className="p-2">{row.subscription?.replaceAll("_", " ") || "Pending setup"}</td>
          <td className="p-2">{row.responsible || "Unassigned"}</td><td className="p-2">{row.follow_up || "—"}</td>
          <td className="p-2"><Link className="text-primary hover:underline" href={"/admin/schools/" + row.id + "/onboarding"}>Open checklist</Link></td>
        </tr>)}</tbody></table> : <p className="text-sm text-muted-foreground">No schools match this stage and search.</p>}</CardContent></Card>
      <nav className="flex items-center gap-4 text-sm" aria-label="School onboarding pages">
        {page > 0 && <Link className="text-primary" href={href(page - 1)}>Previous</Link>}
        <span>{queue.total.toLocaleString()} schools</span>
        {(page + 1) * queue.size < queue.total && <Link className="text-primary" href={href(page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
