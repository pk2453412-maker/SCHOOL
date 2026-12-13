import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import Link from "next/link";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolDomains, SchoolDomainError } from "@/server/school/school-domain.service";

export const dynamic = "force-dynamic";

export default async function SchoolDomainsPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await getSchoolDomains(actor); }
  catch (error) { if (error instanceof SchoolDomainError && error.status === 403) return <AccessDeniedState />; throw error; }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Domains" description="Manage the verified public hostnames for this school." />
      <div className="flex justify-end">
        <Link href="/portal/settings/domains/connect" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Connect domain</Link>
      </div>
      {result.domains.length === 0 ? (
        <EmptyState title="No domains" description="Connect a custom domain or use the automatically provisioned school subdomain." />
      ) : (
        <div className="grid gap-3">
          {result.domains.map((domain) => (
            <Card key={domain.id}>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <div><CardTitle>{domain.hostname}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{domain.type}</p></div>
                <Badge variant={domain.routingStatus === "ACTIVE" ? "success" : "secondary"}>{domain.routingStatus}</Badge>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
                <p>Ownership: {domain.verificationStatus}</p>
                <p>DNS: {domain.dnsStatus}</p>
                <p>SSL: {domain.certificateStatus}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
