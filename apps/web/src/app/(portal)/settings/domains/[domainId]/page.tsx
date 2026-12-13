import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolDomains, SchoolDomainError } from "@/server/school/school-domain.service";

export const dynamic = "force-dynamic";

export default async function SchoolDomainDetailPage({ params }: { params: Promise<{ domainId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  const { domainId } = await params;
  let result;
  try { result = await getSchoolDomains(actor); }
  catch (error) { if (error instanceof SchoolDomainError && error.status === 403) return <AccessDeniedState />; throw error; }
  const domain = result.domains.find((item) => item.id === domainId);
  if (!domain) return <PageContainer><PageHeader title="Domain not found" description="This domain is not accessible in your school context." /></PageContainer>;
  return (
    <PageContainer className="space-y-5">
      <PageHeader title={domain.hostname} description="Ownership, DNS, certificate, routing, and lifecycle status." />
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3"><CardTitle>Overview</CardTitle><Badge variant={domain.routingStatus === "ACTIVE" ? "success" : "secondary"}>{domain.routingStatus}</Badge></CardHeader>
        <CardContent className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
          <p>Lifecycle: {domain.lifecycleStatus}</p>
          <p>Ownership: {domain.verificationStatus}</p>
          <p>DNS: {domain.dnsStatus}</p>
          <p>Certificate: {domain.certificateStatus}</p>
          <p>Primary: {domain.isPrimary ? "Yes" : "No"}</p>
          <p>Last checked: {domain.lastCheckedAt?.toISOString() ?? "Not checked"}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Next step</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {domain.verificationStatus !== "VERIFIED"
            ? "Configure the generated TXT ownership record, then use the verify endpoint."
            : domain.dnsStatus !== "CONFIGURED"
              ? "Configure the approved public DNS routing record, then run DNS verification."
              : "Domain DNS and ownership are configured. Certificate and routing activation require the infrastructure agent."}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
